import { describe, expect, it } from "vitest";
import { KODELISTER } from "@/data/codelists";
import { ringerikeScenario } from "@/data/scenarios/ringerikeScenario";
import {
  DIAGRAMNAVN,
  SCHEMA_DIAGRAMS,
  SCHEMA_ENTITIES,
  ankerFor,
  diagramrelasjoner,
  finnEntitet,
  fokussti,
} from "@/data/schemaGraph";
import { SKJEMAMERKNADER } from "@/data/skjemamerknader";
import { diagramrektangler, overlapper, relasjonslinjer, zoomRundt } from "@/lib/skjemadiagram";
import { byggRegister } from "@/lib/situasjonsbilde";
import {
  antallInstanser,
  eksempelFor,
  kartmål,
  tidsstegFor,
  treffFor,
} from "@/lib/skjemautforsker";
import { medTiltakslokasjon } from "@/utils/schemaValidation";

const s = ringerikeScenario;
const register = byggRegister(s);
const ider = (mål: Parameters<typeof treffFor>[1]) => treffFor(s, mål).map((i) => i.id);
const klasser = (liste: string[]) => [...new Set(liste.map((id) => register.get(id)?.klasse))];

describe("skjemagrafen", () => {
  it("har seks diagramfaner", () => {
    expect(SCHEMA_DIAGRAMS.map((d) => d.navn)).toEqual([...DIAGRAMNAVN]);
    expect(DIAGRAMNAVN).toHaveLength(6);
  });

  it("har ingen bokser som overlapper, med og uten Fellesegenskaper", () => {
    for (const diagram of SCHEMA_DIAGRAMS) {
      for (const visFelles of [false, true]) {
        const rektangler = [...diagramrektangler(diagram, visFelles)];
        for (const [a, ra] of rektangler)
          for (const [b, rb] of rektangler)
            if (a < b) expect(overlapper(ra, rb, 24), `${diagram.navn}: ${a} og ${b}`).toBe(false);
      }
    }
  });

  it("bruker bare klasser som finnes, og ingen utkast-elementer med understrek", () => {
    for (const diagram of SCHEMA_DIAGRAMS) {
      for (const node of diagram.noder) expect(finnEntitet(node.id), node.id).toBeDefined();
      for (const relasjon of diagramrelasjoner(diagram, true)) {
        expect(
          diagram.noder.some((n) => n.id === relasjon.fra),
          relasjon.fra,
        ).toBe(true);
        expect(
          diagram.noder.some((n) => n.id === relasjon.til),
          relasjon.til,
        ).toBe(true);
      }
      expect(relasjonslinjer(diagram, true)).toHaveLength(diagramrelasjoner(diagram, true).length);
    }
    for (const entitet of SCHEMA_ENTITIES) {
      expect(entitet.umlName).not.toMatch(/^_/);
      for (const attributt of entitet.attributter) expect(attributt.umlName).not.toMatch(/^_/);
    }
  });

  it("har definisjon, fagnavn og anker på hvert element", () => {
    for (const entitet of SCHEMA_ENTITIES) {
      expect(entitet.definisjon.length, entitet.id).toBeGreaterThan(10);
      expect(entitet.fagNavn, entitet.id).not.toBe("");
      expect(ankerFor({ entityId: entitet.id }), entitet.id).not.toBe("");
      for (const del of [...entitet.attributter, ...entitet.restriksjoner]) {
        expect(del.definisjon.length, `${entitet.id}.${del.umlName}`).toBeGreaterThan(10);
        expect(del.uiAnchor, `${entitet.id}.${del.umlName}`).not.toBe("");
      }
    }
  });

  it("viser alle kodelister med alle verdiene sine", () => {
    for (const [navn, liste] of Object.entries(KODELISTER)) {
      expect(finnEntitet(navn)?.verdier, navn).toHaveLength(liste.verdier.length);
      expect(
        SCHEMA_DIAGRAMS.some((d) => d.noder.some((n) => n.id === navn)),
        `${navn} mangler i diagrammene`,
      ).toBe(true);
    }
    expect(finnEntitet("TypeTiltakslokasjon")?.verdier).toHaveLength(36);
    expect(finnEntitet("TypeUlykke")?.verdier).toHaveLength(18);
    expect(finnEntitet("TypeKontekst")?.verdier).toHaveLength(8);
    expect(finnEntitet("Aktør")?.verdier).toHaveLength(10);
  });

  it("peker bare på skjema-merknader som finnes", () => {
    const numre = SKJEMAMERKNADER.map((m) => m.nummer);
    const merket = (id: string) => finnEntitet(id)?.schemaNoteId;
    for (const entitet of SCHEMA_ENTITIES)
      for (const nummer of [
        entitet.schemaNoteId,
        ...entitet.attributter.map((x) => x.schemaNoteId),
        ...entitet.restriksjoner.map((x) => x.schemaNoteId),
      ])
        if (nummer !== undefined) expect(numre).toContain(nummer);
    expect(merket("FargekodeBygg")).toBe(1);
    expect(merket("TypeReferansesystem")).toBe(2);
    expect(merket("Objektgruppe")).toBe(3);
    expect(merket("Observasjon")).toBe(4);
    expect(merket("SammensattHendelse")).toBe(8);
    expect(
      finnEntitet("Tiltakslokasjon")?.attributter.find((x) => x.umlName === "prioritetTiltak")
        ?.schemaNoteId,
    ).toBe(5);
  });

  it("lar Objektgruppe stå uten arv fra Fellesegenskaper", () => {
    const tilFelles = (navn: (typeof DIAGRAMNAVN)[number]) =>
      diagramrelasjoner(
        SCHEMA_DIAGRAMS.find((d) => d.navn === navn)!,
        true,
      )
        .filter((r) => r.til === "Fellesegenskaper")
        .map((r) => r.fra);
    expect(tilFelles("Hendelsesrelatert")).not.toContain("Objektgruppe");
    expect(tilFelles("Hendelsesrelatert")).toContain("Objekt");
    expect(tilFelles("Hendelser")).not.toContain("Naturhendelse");
  });
});

describe("fra datamodell til kart", () => {
  it("teller forekomster rett fra scenarioet", () => {
    const antall = (id: string) => antallInstanser(s, finnEntitet(id)!);
    expect(antall("Hendelse")).toBe(s.hendelser.length);
    expect(antall("Tiltakslokasjon")).toBe(s.tiltakslokasjoner.length);
    expect(antall("Ressurs")).toBe(s.ressurser.length);
    expect(antall("TypeKontekst")).toBeNull();
    const [mal] = s.tiltakslokasjoner;
    const ny = { ...mal!, identifikasjon: { ...mal!.identifikasjon, lokalId: "ny-tiltak" } };
    expect(antallInstanser(medTiltakslokasjon(s, ny), finnEntitet("Tiltakslokasjon")!)).toBe(
      s.tiltakslokasjoner.length + 1,
    );
  });

  it("Tiltakslokasjon.typeFaresone treffer alle faresoner og bare dem", () => {
    const treff = ider({ entityId: "Tiltakslokasjon", attributeName: "typeFaresone" });
    const faresoner = s.tiltakslokasjoner.filter((t) => t.type === "faresone");
    expect(treff).toEqual(faresoner.map((t) => t.identifikasjon.lokalId));
    expect(treff.length).toBeGreaterThan(0);
    expect(ider({ entityId: "Tiltakslokasjon", constraintName: "Type faresone" })).toEqual(treff);
  });

  it("Drone.synsfelt treffer dronen med synsfelt", () => {
    const treff = ider({ entityId: "Drone", attributeName: "synsfelt" });
    expect(treff.map((id) => register.get(id)?.tittel)).toEqual(["P-DRONE-1 (dummy)"]);
  });

  it("Hendelse.øvelse treffer bare øvelsen", () => {
    const treff = ider({ entityId: "Hendelse", attributeName: "øvelse" });
    expect(treff).toEqual(s.hendelser.filter((h) => h.øvelse).map((h) => h.identifikasjon.lokalId));
    expect(treff).toHaveLength(1);
  });

  it("en kodeverdi treffer objektene som bruker den", () => {
    const treff = ider({ entityId: "TypeKontekst", codeValue: "spenningsløsKraftledning" });
    expect(treff).toEqual(
      s.kontekster
        .filter((k) => k.type === "spenningsløsKraftledning")
        .map((k) => k.identifikasjon.lokalId),
    );
    expect(treff.length).toBeGreaterThan(0);
    expect(klasser(ider({ entityId: "FargekodeBygg", codeValue: "rød" }))).toEqual([
      "LokaltReferansesystem",
    ]);
    expect(ider({ entityId: "Hovedaktør", codeValue: "brann" }).length).toBeGreaterThan(0);
  });

  it("Observasjon og restriksjonen {Enten Ressurs eller Observatør} treffer alle observasjoner", () => {
    const alle = s.observasjoner.map((o) => o.identifikasjon.lokalId);
    expect(ider({ entityId: "Observasjon" })).toEqual(alle);
    expect(
      ider({ entityId: "Observasjon", constraintName: "Enten Ressurs eller Observatør" }),
    ).toEqual(alle);
    expect(klasser(ider({ entityId: "Observatør" }))).toEqual(["Observasjon"]);
  });

  it("FramskrevetSkadested åpner prognosen lengst fram først", () => {
    const treff = ider({ entityId: "FramskrevetSkadested" });
    expect(treff.length).toBeGreaterThan(1);
    expect(tidsstegFor(register, treff[0]!)).toBe("+3t");
    expect(tidsstegFor(register, s.hendelser[0]!.identifikasjon.lokalId)).toBeNull();
  });

  it("en sammensatt hendelse lyser opp delhendelsene, og en objektgruppe objektene", () => {
    const [sammensatt] = s.sammensatteHendelser;
    const [gruppe] = s.objektgrupper;
    expect(kartmål(s, [sammensatt!.identifikasjon.lokalId])).toEqual(
      expect.arrayContaining(sammensatt!.hendelseIds),
    );
    expect(kartmål(s, [gruppe!.id])).toEqual(expect.arrayContaining(gruppe!.objektIds));
  });

  it("gir en levende eksempelverdi fra det uthevede objektet", () => {
    const mål = { entityId: "Tiltakslokasjon", attributeName: "typeFaresone" };
    const [første] = ider(mål);
    const faresone = s.tiltakslokasjoner.find((t) => t.identifikasjon.lokalId === første);
    expect(eksempelFor(s, register, mål, første!)?.verdi).toBe(faresone?.typeFaresone);
    expect(eksempelFor(s, register, mål, null)).toBeNull();
  });

  it("skriver stien slik fokusbanneret viser den", () => {
    expect(fokussti({ entityId: "Drone", attributeName: "synsfelt" })).toBe("Drone.synsfelt");
    expect(fokussti({ entityId: "Tiltakslokasjon", constraintName: "Type faresone" })).toBe(
      "{Type faresone}",
    );
    expect(ankerFor({ entityId: "Ressurs", attributeName: "tilgjengelighetHendelse" })).toBe(
      "tilgjengelighet-hendelse",
    );
    expect(ankerFor({ entityId: "TilgjengelighetOps", codeValue: "ledig" })).toBe(
      "tilgjengelighet-ops",
    );
  });
});

describe("diagramlerretet", () => {
  it("zoomer rundt pekeren, slik at punktet under den ligger i ro", () => {
    const før = { x: 40, y: -20, z: 0.8 };
    const punkt = { x: 300, y: 200 };
    const etter = zoomRundt(før, punkt, 1.2);
    const iDiagram = (u: typeof før) => ({ x: (punkt.x - u.x) / u.z, y: (punkt.y - u.y) / u.z });
    expect(iDiagram(etter).x).toBeCloseTo(iDiagram(før).x);
    expect(iDiagram(etter).y).toBeCloseTo(iDiagram(før).y);
  });
});
