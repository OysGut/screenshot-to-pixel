import { describe, expect, it } from "vitest";
import { KODELISTER } from "@/data/codelists";
import { ringerikeScenario } from "@/data/scenarios/ringerikeScenario";
import type {
  AnnenHendelse,
  Hendelse,
  FramskrevetSkadested,
  LokaltReferansesystem,
  Observasjon,
  Tiltakslokasjon,
} from "@/types/geografiskeHendelser";
import {
  utledKompleksitet,
  utledPrioritet,
  validerFramskrevetSkadested,
  validerHendelse,
  validerLokaltReferansesystem,
  validerObservasjon,
  validerScenario,
  validerTiltakslokasjon,
} from "@/utils/schemaValidation";

const regler = (feil: { regel: string }[]) => feil.map((f) => f.regel);
const finnHendelse = (navn: string): Hendelse => {
  const hendelse = ringerikeScenario.hendelser.find((h) => h.betegnelse?.includes(navn));
  if (!hendelse) throw new Error(`Fant ikke hendelse ${navn}`);
  return hendelse;
};
const finnTiltak = (type: Tiltakslokasjon["type"]) => {
  const tiltak = ringerikeScenario.tiltakslokasjoner.find((t) => t.type === type);
  if (!tiltak) throw new Error(`Fant ikke tiltak ${type}`);
  return tiltak;
};

describe("kodelister", () => {
  it("har antall verdier som i applikasjonsskjemaet", () => {
    const antall = Object.fromEntries(Object.entries(KODELISTER).map(([navn, l]) => [navn, l.verdier.length]));
    expect(antall).toEqual({
      Hovedaktør: 4,
      Aktør: 10,
      PrioritetHendelse: 5,
      Kompleksitet: 3,
      TypeSkadested: 5,
      TypeNaturhendelse: 6,
      TypeUlykke: 18,
      TypeSikkerhetshendelse: 8,
      TypePlanlagtHendelse: 4,
      TypeHelsesamvirke: 2,
      TypeObject: 10,
      Observasjonskvalitet: 4,
      Posisjonskvalitet: 6,
      Observasjonsmåte: 6,
      TilgjengelighetOps: 4,
      TilgjengelighetHendelse: 4,
      TypeTransportmiddel: 14,
      TypeRolle: 3,
      TypeEkspert: 10,
      TypeDrone: 4,
      TypeAnnenRessurs: 3,
      Status: 3,
      TypeFaresone: 3,
      TypeRute: 3,
      TypeReferansesystem: 2,
      FargekodeBygg: 4,
      TypeTiltakslokasjon: 36,
      TypeKontekst: 8,
    });
  });
});

describe("utledede egenskaper", () => {
  it("utleder høyeste prioritet og kompleksitet på tvers av aktørperspektiver", () => {
    const perspektiver = finnHendelse("Skogbrann").aktørPerspektiv;
    expect(utledPrioritet(perspektiver)).toBe("høy");
    expect(utledKompleksitet(perspektiver)).toBe("komplisert");
    expect(utledPrioritet([{ aktør: "HRS", prioritet: "ingen" }])).toBe("ingen");
    expect(utledKompleksitet([{ aktør: "HRS", prioritet: "ingen" }])).toBe("ikkeSatt");
  });

  it("utleder posisjonskvalitet eksakt for savnet passasjer fra droneobservasjonen", () => {
    const savnet = ringerikeScenario.objekter.find((o) => o.kommentar === "Savnet passasjer i sjokk (dummy)");
    expect(savnet?.posisjonskvalitet).toBe("eksakt");
    expect(savnet?.posisjon).toEqual({ type: "Point", coordinates: [10.3208, 60.1829] });
  });
});

describe("restriksjoner", () => {
  it("godkjenner hele Ringerike-scenariet", () => {
    expect(validerScenario(ringerikeScenario)).toEqual([]);
  });

  it("krever beskrivelse på AnnenHendelse", () => {
    const { ...base } = finnHendelse("Skogbrann");
    const annen = { ...base, hendelsesType: "AnnenHendelse", beskrivelse: " " } as unknown as AnnenHendelse;
    expect(regler(validerHendelse(annen))).toContain("AnnenHendelse.beskrivelse");
  });

  it("avviser observasjon med både observatør og ressurs, og uten noen av dem", () => {
    const gyldig = ringerikeScenario.observasjoner[0];
    if (!gyldig) throw new Error("Mangler observasjon");
    const begge = { ...gyldig, observertAvRessursId: "ressurs" } as unknown as Observasjon;
    const { observatørId: _fjernet, ...uten } = gyldig;
    expect(regler(validerObservasjon(begge))).toContain("Observasjon.XOR");
    expect(regler(validerObservasjon(uten as unknown as Observasjon))).toContain("Observasjon.XOR");
    expect(validerObservasjon(gyldig)).toEqual([]);
  });

  it("tillater typeFaresone, typeRute og bevarÅsted bare på riktige tiltakstyper", () => {
    const triage = finnTiltak("triage");
    expect(regler(validerTiltakslokasjon({ ...triage, typeFaresone: "rødSone" }))).toContain(
      "Tiltakslokasjon.typeFaresone",
    );
    expect(regler(validerTiltakslokasjon({ ...triage, typeRute: "enveis" }))).toContain("Tiltakslokasjon.typeRute");
    expect(regler(validerTiltakslokasjon({ ...triage, bevarÅsted: true }))).toContain("Tiltakslokasjon.bevarÅsted");
    expect(validerTiltakslokasjon({ ...finnTiltak("søketeigsone"), bevarÅsted: true })).toEqual([]);
    expect(regler(validerTiltakslokasjon({ ...triage, prioritetTiltak: 0 }))).toContain(
      "Tiltakslokasjon.prioritetTiltak",
    );
  });

  it("avviser lokalt referansesystem med både rutenett og fargekodeBygg", () => {
    const rutenett = ringerikeScenario.lokaleReferansesystemer.find((s) => s.typeReferansesystem === "rutenett");
    if (!rutenett) throw new Error("Mangler rutenett");
    const begge = { ...rutenett, fargekodeBygg: [] } as unknown as LokaltReferansesystem;
    expect(regler(validerLokaltReferansesystem(begge))).toContain("LokaltReferansesystem.XOR");
  });

  it("avviser framskrevet skadested av typen aktivtBrannområde og brentOmråde", () => {
    const front = ringerikeScenario.skadesteder.flatMap((s) => s.framskriving)[0];
    if (!front) throw new Error("Mangler framskriving");
    for (const type of ["aktivtBrannområde", "brentOmråde"]) {
      const ugyldig = { ...front, typeSkadested: type } as unknown as FramskrevetSkadested;
      expect(regler(validerFramskrevetSkadested(ugyldig))).toContain("FramskrevetSkadested.typeSkadested");
    }
    expect(validerFramskrevetSkadested(front)).toEqual([]);
  });
});

describe("sanntidsutledning fra aktørperspektiv", () => {
  it("utleder /prioritet og /kompleksitet på nytt når en etat endrer sin vurdering", async () => {
    const { medAktørPerspektiv, aktørerSomStyrerPrioritet } = await import("@/utils/schemaValidation");
    let øvelse = finnHendelse("PLIVO");
    expect(øvelse.prioritet).toBe("høy");
    expect(aktørerSomStyrerPrioritet(øvelse.aktørPerspektiv)).toEqual(["politi"]);

    øvelse = medAktørPerspektiv(øvelse, "politi", { prioritet: "lav" });
    expect(øvelse.prioritet).toBe("middels");
    expect(aktørerSomStyrerPrioritet(øvelse.aktørPerspektiv)).toEqual(["helse"]);

    øvelse = medAktørPerspektiv(øvelse, "politi", { kompleksitet: "rutine" });
    øvelse = medAktørPerspektiv(øvelse, "helse", { kompleksitet: "rutine" });
    expect(øvelse.kompleksitet).toBe("rutine");
    expect(validerHendelse(øvelse)).toEqual([]);
  });

  it("legger til et aktørperspektiv for en etat som ikke har vurdert hendelsen", async () => {
    const { medAktørPerspektiv } = await import("@/utils/schemaValidation");
    const øvelse = finnHendelse("PLIVO");
    expect(øvelse.aktørPerspektiv.some((p) => p.aktør === "HRS")).toBe(false);
    const endret = medAktørPerspektiv(øvelse, "HRS", { kompleksitet: "komplisert" });
    expect(endret.aktørPerspektiv.at(-1)).toEqual({ aktør: "HRS", prioritet: "ikkeSatt", kompleksitet: "komplisert" });
    expect(endret.prioritet).toBe("høy");
  });
});
