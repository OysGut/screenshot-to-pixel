import { describe, expect, it } from "vitest";
import { TYPE_TILTAKSLOKASJON } from "@/data/codelists";
import { NAVNEROM, SCENARIOTID, ringerikeScenario } from "@/data/scenarios/ringerikeScenario";
import { SKJEMAMERKNADER, merknaderMed, merknaderSomMarkdown } from "@/data/skjemamerknader";
import {
  beskrivelseMangler,
  byggHendelse,
  byggObservasjon,
  byggTiltakslokasjon,
  geometriFraKlikk,
  geometritypeFor,
  hendelsesmangler,
  kildeOppfylt,
  nyeFellesegenskaper,
  observasjonsmangler,
  tiltaksmangler,
  tomtHendelsesutkast,
  tomtObservasjonsutkast,
  tomtTiltaksutkast,
  utkastMedKilde,
  utkastMedRessurs,
  utkastMedType,
} from "@/utils/registrering";
import {
  medHendelse,
  medObservasjon,
  medTiltakslokasjon,
  tiltaksrestriksjoner,
  validerScenario,
} from "@/utils/schemaValidation";

const hendelseId = ringerikeScenario.hendelser[0]?.identifikasjon.lokalId ?? "";
const felles = (id: string) => nyeFellesegenskaper(id, NAVNEROM, SCENARIOTID);
const punkt = { type: "Point" as const, coordinates: [10.3, 60.19] };

describe("restriksjoner på Tiltakslokasjon", () => {
  it("tillater typeFaresone bare for faresone", () => {
    const tillatt = TYPE_TILTAKSLOKASJON.verdier.filter(
      (v) => tiltaksrestriksjoner(v.kode).typeFaresone,
    );
    expect(tillatt.map((v) => v.kode)).toEqual(["faresone"]);
  });

  it("tillater typeRute bare for kjørerute og sikkerRute", () => {
    const tillatt = TYPE_TILTAKSLOKASJON.verdier.filter(
      (v) => tiltaksrestriksjoner(v.kode).typeRute,
    );
    expect(tillatt.map((v) => v.kode).sort()).toEqual(["kjørerute", "sikkerRute"]);
  });

  it("tillater bevarÅsted bare for de fem typene i restriksjonen", () => {
    const tillatt = TYPE_TILTAKSLOKASJON.verdier.filter(
      (v) => tiltaksrestriksjoner(v.kode).bevarÅsted,
    );
    expect(tillatt.map((v) => v.kode).sort()).toEqual(
      ["arbeidsområde", "avsperring", "faresone", "sikring", "søketeigsone"].sort(),
    );
  });

  it("tømmer de betingede egenskapene når en annen type velges", () => {
    const faresone = {
      ...utkastMedType(tomtTiltaksutkast(hendelseId, "brann"), "faresone"),
      typeFaresone: "rødSone" as const,
      bevarÅsted: true,
    };
    const rute = utkastMedType(faresone, "kjørerute");
    expect(rute.typeFaresone).toBeUndefined();
    expect(rute.bevarÅsted).toBeUndefined();
    const triage = utkastMedType({ ...rute, typeRute: "enveis" }, "triage");
    expect(triage.typeRute).toBeUndefined();
    expect("typeRute" in triage).toBe(false);
  });

  it("krever typeFaresone for faresone og typeRute for ruter før lagring", () => {
    const faresone = {
      ...utkastMedType(tomtTiltaksutkast(hendelseId, "brann"), "faresone"),
      posisjon: geometriFraKlikk("flate", [[10.3, 60.19]]),
    };
    expect(tiltaksmangler(faresone)).toEqual(["typeFaresone er påkrevd for faresone."]);
    expect(byggTiltakslokasjon(faresone, felles("a"))).toBeNull();
    expect(tiltaksmangler({ ...faresone, typeFaresone: "gulSone" })).toEqual([]);
  });

  it("lagrer et tiltak som består skjemavalideringen", () => {
    const utkast = {
      ...utkastMedType(tomtTiltaksutkast(hendelseId, "politi"), "avsperring"),
      posisjon: geometriFraKlikk("linje", [
        [10.3, 60.19],
        [10.31, 60.19],
      ]),
    };
    const tiltak = byggTiltakslokasjon(utkast, felles("nytt-tiltak"));
    expect(tiltak?.bevarÅsted).toBe(false);
    expect(tiltak?.identifikasjon.navnerom).toBe(NAVNEROM);
    const scenario = tiltak ? medTiltakslokasjon(ringerikeScenario, tiltak) : ringerikeScenario;
    expect(scenario.tiltakslokasjoner).toHaveLength(ringerikeScenario.tiltakslokasjoner.length + 1);
    expect(validerScenario(scenario)).toEqual([]);
  });
});

describe("geometri fra kartklikk", () => {
  it("gir linje for ruter, flate for soner og punkt ellers", () => {
    expect(geometritypeFor("kjørerute")).toBe("linje");
    expect(geometritypeFor("sikkerRute")).toBe("linje");
    expect(geometritypeFor("begrensningslinjeVåt")).toBe("linje");
    expect(geometritypeFor("faresone")).toBe("flate");
    expect(geometritypeFor("evakueringssone")).toBe("flate");
    expect(geometritypeFor("søketeigsone")).toBe("flate");
    expect(geometritypeFor("arbeidsområde")).toBe("flate");
    expect(geometritypeFor("vannbombing")).toBe("flate");
    expect(geometritypeFor("triage")).toBe("punkt");
  });

  it("lager en lukket flate på ca. 150 m rundt ett klikk", () => {
    const flate = geometriFraKlikk("flate", [[10.3, 60.19]]);
    expect(flate?.type).toBe("Polygon");
    const ring = flate?.type === "Polygon" ? (flate.coordinates[0] ?? []) : [];
    expect(ring[0]).toEqual(ring.at(-1));
    const nord = Math.max(...ring.map((c) => c[1] ?? 0));
    expect((nord - 60.19) * 111_320).toBeCloseTo(150, 0);
  });

  it("krever minst to punkter for en linje", () => {
    expect(geometriFraKlikk("linje", [[10.3, 60.19]])).toBeNull();
    expect(
      geometriFraKlikk("linje", [
        [10.3, 60.19],
        [10.31, 60.2],
      ])?.type,
    ).toBe("LineString");
  });
});

describe("restriksjonen {Enten Ressurs eller Observatør}", () => {
  const objekt = ringerikeScenario.objekter[0];
  const objektId = objekt?.identifikasjon.lokalId ?? "";
  const ressurs = ringerikeScenario.ressurser[0];
  const tomt = tomtObservasjonsutkast(objektId, hendelseId, SCENARIOTID);

  it("er ikke oppfylt uten kilde, og sperrer lagring", () => {
    expect(kildeOppfylt(tomt)).toBe(false);
    expect(observasjonsmangler(tomt)).toContain(
      "Velg kilde: enten en ressurs eller en observatør.",
    );
  });

  it("tømmer ressursen når observatør velges, og omvendt", () => {
    const medRessurs = utkastMedRessurs(tomt, ressurs);
    expect(kildeOppfylt(medRessurs)).toBe(true);
    expect(medRessurs.observertFraPosisjon).toEqual(ressurs?.posisjon);
    const medObservatør = utkastMedKilde(medRessurs, "observatør");
    expect(medObservatør.ressursId).toBe("");
    expect(medObservatør.observertFraPosisjon).toBeNull();
    expect(kildeOppfylt(medObservatør)).toBe(false);
    const tilbake = utkastMedKilde({ ...medObservatør, observatørId: "x" }, "ressurs");
    expect(tilbake.observatørId).toBe("");
  });

  it("utleder /posisjon og /posisjonskvalitet på nytt når en eksakt observasjon lagres", () => {
    const utkast = {
      ...utkastMedRessurs(tomt, ressurs),
      posisjonskvalitet: "eksakt" as const,
      objektPosisjon: punkt,
    };
    const ny = byggObservasjon(
      utkast,
      { observasjon: "ny-obs", objekt: "o", observatør: "v" },
      NAVNEROM,
      SCENARIOTID,
    );
    expect(ny?.observasjon.observertAvRessursId).toBe(ressurs?.identifikasjon.lokalId);
    expect(ny?.observasjon.observatørId).toBeUndefined();
    const scenario = ny ? medObservasjon(ringerikeScenario, ny.observasjon) : ringerikeScenario;
    const oppdatert = scenario.objekter.find((o) => o.identifikasjon.lokalId === objektId);
    expect(oppdatert?.observasjonIds).toContain("ny-obs");
    expect(oppdatert?.posisjon).toEqual(punkt);
    expect(oppdatert?.posisjonskvalitet).toBe("eksakt");
    expect(validerScenario(scenario)).toEqual([]);
  });

  it("oppretter nytt objekt og ny observatør sammen med observasjonen", () => {
    const utkast = {
      ...utkastMedKilde(tomt, "observatør"),
      nyttObjekt: true,
      nyObservatør: true,
      kontaktinformasjon: "Mobil 400 00 000",
      objektPosisjon: punkt,
      observertFraPosisjon: punkt,
    };
    expect(observasjonsmangler({ ...utkast, kontaktinformasjon: " " })).toContain(
      "kontaktinformasjon er påkrevd for en ny observatør.",
    );
    const ny = byggObservasjon(
      utkast,
      { observasjon: "obs", objekt: "obj", observatør: "obsv" },
      NAVNEROM,
      SCENARIOTID,
    );
    const scenario = ny
      ? medObservasjon(ringerikeScenario, ny.observasjon, {
          ...(ny.objekt ? { objekt: ny.objekt } : {}),
          ...(ny.observatør ? { observatør: ny.observatør } : {}),
        })
      : ringerikeScenario;
    const objektet = scenario.objekter.find((o) => o.identifikasjon.lokalId === "obj");
    expect(objektet?.observasjonIds).toEqual(["obs"]);
    expect(objektet?.posisjonskvalitet).toBe("eiendomAdresseKjentPunkt");
    expect(scenario.observatører.at(-1)?.identifikasjon.lokalId).toBe("obsv");
    expect(validerScenario(scenario)).toEqual([]);
  });
});

describe("restriksjonen på AnnenHendelse", () => {
  const utkast = { ...tomtHendelsesutkast("politi"), lokalitetstype: "vei", punkt };

  it("krever beskrivelse for AnnenHendelse og sperrer lagring uten", () => {
    const annen = { ...utkast, klasse: "AnnenHendelse" as const };
    expect(beskrivelseMangler(annen)).toBe(true);
    expect(hendelsesmangler(annen)).toEqual([
      "Restriksjon på AnnenHendelse: Beskrivelse er påkrevd",
    ]);
    expect(byggHendelse(annen, felles("h"))).toBeNull();
    expect(hendelsesmangler({ ...annen, beskrivelse: "Dambrudd" })).toEqual([]);
  });

  it("lar beskrivelse være valgfri for ordinære hendelser", () => {
    const ulykke = { ...utkast, klasse: "Ulykke" as const, undertype: "trafikkulykke" };
    expect(beskrivelseMangler(ulykke)).toBe(false);
    expect(hendelsesmangler(ulykke)).toEqual([]);
  });

  it("utleder /prioritet og /kompleksitet fra opphavsaktørens vurdering og bevarer øvelse", () => {
    const hendelse = byggHendelse(
      {
        ...utkast,
        klasse: "AnnenHendelse",
        beskrivelse: "Dambrudd",
        prioritet: "høy",
        kompleksitet: "komplisert",
        øvelse: true,
      },
      felles("ny-hendelse"),
    );
    expect(hendelse?.prioritet).toBe("høy");
    expect(hendelse?.kompleksitet).toBe("komplisert");
    expect(hendelse?.øvelse).toBe(true);
    expect(hendelse?.aktørPerspektiv).toEqual([
      { aktør: "politi", prioritet: "høy", kompleksitet: "komplisert" },
    ]);
    const scenario = hendelse ? medHendelse(ringerikeScenario, hendelse) : ringerikeScenario;
    expect(validerScenario(scenario)).toEqual([]);
  });
});

describe("skjema-merknader", () => {
  it("har ti merknader fordelt på alvorlighetsgrad", () => {
    expect(SKJEMAMERKNADER).toHaveLength(10);
    expect(merknaderMed("Kritisk")).toHaveLength(1);
    expect(merknaderMed("Høy")).toHaveLength(4);
    expect(merknaderMed("Middels")).toHaveLength(3);
    expect(merknaderMed("Rådgivende")).toHaveLength(2);
  });

  it("gir Markdown med én overskrift per merknad", () => {
    const markdown = merknaderSomMarkdown(SKJEMAMERKNADER);
    expect(markdown.match(/^## /gm)).toHaveLength(10);
    expect(markdown).toContain(
      "## 1. [Kritisk] Navnekollisjon: `FargekodeBygg` brukt på både DataType og CodeList",
    );
    expect(markdown).toContain(
      "- **Anbefaling til UML:** Oppdater definisjonene i kodelisten `TypeReferansesystem`.",
    );
  });
});
