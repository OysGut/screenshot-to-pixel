import { describe, expect, it } from "vitest";

import { ringerikeScenario } from "@/data/scenarios/ringerikeScenario";
import { vindsektorer } from "@/lib/vaerlag";
import { tørkeserie, værVed } from "@/services/weatherService";
import type { Ressurs, Scenario } from "@/types/geografiskeHendelser";
import { arkivFor } from "@/utils/lifecycle";
import { tilordnetHendelse } from "@/utils/schemaValidation";
import {
  DRONE_KMT,
  avstandOgRetning,
  etaMinutter,
  formaterAvstand,
  formaterEta,
  kompassretning,
  søk,
  tolkAdresser,
  tolkStedsnavn,
  vindgrense,
  type Hurtigfilter,
  type Søkekontekst,
  type Treff,
} from "@/utils/searchEngine";

const skogbrann = ringerikeScenario.hendelser[0]!;
const NÅ = new Date("2030-01-01T00:00:00Z");

const kontekst = (s: Scenario = ringerikeScenario, ekstra: Partial<Søkekontekst> = {}): Søkekontekst => ({
  scenario: s,
  arkiverte: arkivFor(s, NÅ).alle,
  perspektiv: "felles",
  origo: skogbrann.punkt.coordinates,
  vindkast: null,
  sektorer: [],
  ...ekstra,
});

const finn = (tekst: string, filtre: Hurtigfilter[] = [], k = kontekst()) =>
  søk(k, tekst, new Set(filtre)).seksjoner.flatMap((s) => s.treff);
const ressurser = (treff: Treff[]) => treff.flatMap((t) => (t.slag === "ressurs" ? [t] : []));
const ressurs = (id: string): Ressurs => ringerikeScenario.ressurser.find((r) => r.ressursID === id)!;

describe("avstand, retning og ETA", () => {
  it("gir åttedelt kompassretning", () => {
    expect([0, 45, 90, 135, 180, 225, 270, 315, 350].map(kompassretning)).toEqual([
      "N", "NØ", "Ø", "SØ", "S", "SV", "V", "NV", "N",
    ]);
  });

  it("måler luftlinje og retning fra utgangspunktet", () => {
    const a = avstandOgRetning([10.3, 60.2], [10.3, 60.19]);
    expect(a.retning).toBe("S");
    expect(a.meter).toBeGreaterThan(1090);
    expect(a.meter).toBeLessThan(1130);
    expect(formaterAvstand({ meter: 2400, retning: "SV" })).toBe("2,4 km SV");
    expect(formaterAvstand({ meter: 850, retning: "N" })).toBe("850 m N");
  });

  it("regner ~55 km/t med veifaktor 1,3 for kjøretøy, 180 km/t for helikopter og 45 km/t for drone", () => {
    expect(etaMinutter(ressurs("A-09 (dummy)"), 5500)).toBe(8);
    expect(etaMinutter(ressurs("LN-OHE (dummy)"), 30_000)).toBe(10);
    expect(etaMinutter(ressurs("P-DRONE-1 (dummy)"), 3000)).toBe(Math.round((3 / DRONE_KMT) * 60));
    expect(etaMinutter(ressurs("SF-DEPOT-1 (dummy)"), 3000)).toBeNull();
    expect(formaterEta(3)).toBe("~3 min");
  });
});

describe("synonymer og intensjoner", () => {
  it("«ambulanse» gir storBil hos helse", () => {
    const treff = ressurser(finn("ambulanse"));
    expect(treff.length).toBeGreaterThan(0);
    for (const t of treff)
      expect(t.ressurs).toMatchObject({ ressursType: "Transportmiddel", type: "storBil", aktør: "helse" });
  });

  it("«politi» gir både politiressurser og polititiltak", () => {
    const treff = finn("politi");
    expect(treff.some((t) => t.slag === "ressurs" && t.ressurs.aktør === "politi")).toBe(true);
    expect(treff.some((t) => t.slag === "tiltak" && t.tiltak.aktør === "politi")).toBe(true);
    expect(ressurser(finn("politibil")).map((t) => t.tittel).sort()).toEqual(["P-01 (dummy)", "P-14 (dummy)", "P-22 (dummy)"]);
  });

  it("«helikopter» gir helikopterressursen og helikopterlandingsplassen", () => {
    const treff = finn("helikopter");
    expect(treff.some((t) => t.tittel === "LN-OHE (dummy)")).toBe(true);
    expect(treff.some((t) => t.slag === "tiltak" && t.tiltak.type === "helikopterlandingsplass")).toBe(true);
  });

  it("«KO» og «IL-KO» gir innsatsleders KO øverst blant tiltakene", () => {
    for (const tekst of ["KO", "IL-KO"]) {
      const første = finn(tekst).find((t) => t.slag === "tiltak");
      expect(første?.slag === "tiltak" && første.tiltak.type).toBe("innsatsledersKO");
    }
  });

  it("«ledig» filtrerer på OPS: ledig eller IL: ledig, også sammen med et annet ord", () => {
    const ledige = finn("ledig");
    expect(ledige.length).toBeGreaterThan(0);
    for (const t of ledige) {
      expect(t.slag).toBe("ressurs");
      if (t.slag === "ressurs")
        expect(
          t.ressurs.tilgjengelighetOps === "ledig" || t.ressurs.tilgjengelighetHendelse === "ledig",
        ).toBe(true);
    }
    expect(finn("ledig ambulanse").map((t) => t.tittel)).toEqual(["A-09 (dummy)"]);
    /* P-14 er delvis tilgjengelig i utgangspunktet og kommer først med når OPS setter den ledig. */
    expect(finn("ledig politi").map((t) => t.tittel)).not.toContain("P-14 (dummy)");
    const medLedigPoliti: Scenario = {
      ...ringerikeScenario,
      ressurser: ringerikeScenario.ressurser.map((r) =>
        r.ressursID === "P-14 (dummy)" ? { ...r, tilgjengelighetOps: "ledig" } : r,
      ),
    };
    const ledigPoliti = finn("ledig politi", [], kontekst(medLedigPoliti));
    expect(ledigPoliti.map((t) => t.tittel)).toContain("P-14 (dummy)");
    expect(ledigPoliti.every((t) => t.slag === "ressurs" && t.ressurs.aktør === "politi")).toBe(true);
  });

  it("«sykehjem», «strøm», «kraft» og «bevar åsted» treffer de riktige typene", () => {
    expect(finn("sykehjem").some((t) => t.slag === "kontekst" && t.kontekst.type === "sårbartObjekt")).toBe(true);
    for (const tekst of ["strøm", "kraft"])
      expect(
        finn(tekst).some((t) => t.slag === "kontekst" && t.kontekst.type === "spenningsløsKraftledning" && t.strømFrakoblet),
      ).toBe(true);
    const åsted = finn("bevar åsted");
    expect(åsted.length).toBeGreaterThan(0);
    for (const t of åsted) expect(t.slag === "tiltak" && t.tiltak.bevarÅsted).toBe(true);
  });

  it("«B2», «A1», «rød vegg» og «framside» treffer rett i LokaltReferansesystem", () => {
    expect(finn("B2")[0]).toMatchObject({ slag: "rute", tittel: "Rute B2", undertittel: "Rutenett Eggemoen sør (dummy)" });
    expect(finn("a1")[0]).toMatchObject({ slag: "rute", tittel: "Rute A1" });
    const rød = finn("rød vegg");
    expect(rød).toHaveLength(2);
    expect(rød[0]).toMatchObject({ slag: "byggside", tittel: "Rød – Høyre side", side: "rød" });
    expect(finn("framside").every((t) => t.slag === "byggside" && t.side === "hvit")).toBe(true);
    expect(finn("framside")).toHaveLength(2);
  });

  it("tåler bøyde former", () => {
    expect(ressurser(finn("ambulanser")).length).toBeGreaterThan(0);
  });
});

describe("rangering og hurtigfiltre", () => {
  it("setter ledige ressurser først, og deretter de nærmeste", () => {
    const treff = ressurser(finn("bil"));
    const førsteOpptatte = treff.findIndex((t) => !t.ledig);
    const sisteLedige = treff.map((t) => t.ledig).lastIndexOf(true);
    expect(sisteLedige).toBeGreaterThanOrEqual(0);
    if (førsteOpptatte >= 0) expect(sisteLedige).toBeLessThan(førsteOpptatte);
    const ledige = treff.filter((t) => t.ledig).map((t) => t.avstand?.meter ?? 0);
    expect(ledige).toEqual([...ledige].sort((a, b) => a - b));
  });

  it("viser de aktive hendelsene når søket er tomt", () => {
    const treff = finn("");
    expect(treff).toHaveLength(ringerikeScenario.hendelser.length);
    expect(treff.every((t) => t.slag === "hendelse")).toBe(true);
  });

  it("har hurtigfiltre som virker uten søketekst", () => {
    expect(finn("", ["faresoner"]).every((t) => t.slag === "tiltak" && t.tiltak.type === "faresone")).toBe(true);
    expect(finn("", ["faresoner"])).toHaveLength(
      ringerikeScenario.tiltakslokasjoner.filter((t) => t.type === "faresone").length,
    );
    expect(finn("", ["bevarÅsted"])).toHaveLength(
      ringerikeScenario.tiltakslokasjoner.filter((t) => t.bevarÅsted).length,
    );
    expect(finn("", ["sårbare"]).map((t) => t.slag)).toEqual(["kontekst"]);
    expect(finn("", ["eksperter"]).map((t) => t.tittel)).toContain("FL-BRANN (dummy)");
    const arkiverte = finn("", ["arkiverte"]);
    expect(arkiverte.length).toBeGreaterThan(0);
    expect(arkiverte.every((t) => t.arkivert)).toBe(true);
    const nær = finn("", ["nærmest"]).filter((t) => t.gruppe === "Tiltakslokasjon" && !t.arkivert);
    const meter = nær.map((t) => t.avstand?.meter ?? 0);
    expect(meter).toEqual([...meter].sort((a, b) => a - b));
  });

  it("viser arkiverte tiltak sist, merket som Arkivert", () => {
    const oppmøte = finn("oppmøtested").filter((t) => t.slag === "tiltak");
    expect(oppmøte.at(-1)).toMatchObject({ arkivert: true, statusnavn: "Arkivert" });
    expect(oppmøte[0]?.arkivert).toBe(false);
  });
});

describe("beslutningskort", () => {
  it("merker frie ressurser, og tilordning fjerner merket", () => {
    const fri = ressurser(finn("A-09 (dummy)"))[0];
    expect(fri).toMatchObject({ tittel: "A-09 (dummy)", fri: true, ledig: true });
    const s: Scenario = {
      ...ringerikeScenario,
      ressurser: ringerikeScenario.ressurser.map((r) =>
        r.ressursID === "A-09 (dummy)" ? tilordnetHendelse(r, skogbrann.identifikasjon.lokalId) : r,
      ),
    };
    expect(ressurser(finn("A-09 (dummy)", [], kontekst(s)))[0]).toMatchObject({ fri: false, ledig: true });
  });

  it("varsler vindgrense for drone og helikopter fra vindkastene på valgt tidssteg", () => {
    const tørke = tørkeserie();
    expect(vindgrense(ressurs("P-DRONE-1 (dummy)"), værVed(tørke, "nå").vindkast)?.status).toBe("gul");
    expect(vindgrense(ressurs("P-DRONE-1 (dummy)"), værVed(tørke, "+3t").vindkast)?.status).toBe("rød");
    expect(vindgrense(ressurs("LN-OHE (dummy)"), værVed(tørke, "nå").vindkast)).toBeNull();
    expect(vindgrense(ressurs("LN-OHE (dummy)"), værVed(tørke, "+3t").vindkast)?.status).toBe("gul");
    expect(vindgrense(ressurs("P-01 (dummy)"), 30)).toBeNull();
    expect(ressurser(finn("drone"))[0]?.vindgrense).toBeNull();
    const medVær = kontekst(ringerikeScenario, { vindkast: 16.2 });
    expect(ressurser(finn("P-DRONE-1 (dummy)", [], medVær))[0]?.vindgrense?.status).toBe("rød");
  });

  it("merker kontekst i aktiv vindsektor og viser avstand til nærmeste skadested", () => {
    const sektorer = vindsektorer(skogbrann.punkt.coordinates, tørkeserie(), "+3t");
    const sykehjem = finn("sykehjem", [], kontekst(ringerikeScenario, { sektorer }))[0];
    expect(sykehjem?.slag === "kontekst" && sykehjem.iVindsektor).toBe(true);
    expect(sykehjem?.slag === "kontekst" && sykehjem.tilSkadested).toBeGreaterThan(0);
    const uten = finn("sykehjem")[0];
    expect(uten?.slag === "kontekst" && uten.iVindsektor).toBe(false);
  });

  it("oppsummerer hendelser og objekter", () => {
    const hendelse = finn(skogbrann.betegnelse ?? "")[0];
    expect(hendelse?.slag).toBe("hendelse");
    if (hendelse?.slag === "hendelse") {
      expect(hendelse.oppsummering).toMatch(/^\d+ tiltak · \d+ ress\.$/);
      expect(hendelse.vurdering?.prioritet).toBe(skogbrann.prioritet);
    }
    const objekt = finn("", ["nærmest"]).find((t) => t.slag === "objekt");
    expect(objekt?.slag === "objekt" && objekt.antallObservasjoner).toBeGreaterThan(0);
    expect(objekt?.slag === "objekt" && ["Ressurs", "Observatør"].includes(objekt.kildetype ?? "")).toBe(true);
  });
});

describe("Kartverket", () => {
  it("tolker stedsnavn", () => {
    expect(
      tolkStedsnavn({
        navn: [
          {
            skrivemåte: "Hønefoss",
            navneobjekttype: "By",
            stedsnummer: 125620,
            kommuner: [{ kommunenavn: "Ringerike" }],
            representasjonspunkt: { nord: 60.16592, øst: 10.25576 },
          },
          { skrivemåte: "Uten punkt" },
        ],
      }),
    ).toEqual([
      {
        nøkkel: "stedsnavn:125620:Hønefoss",
        kilde: "stedsnavn",
        navn: "Hønefoss",
        type: "By",
        kommune: "Ringerike",
        punkt: [10.25576, 60.16592],
      },
    ]);
  });

  it("tolker adresser", () => {
    expect(
      tolkAdresser({
        adresser: [
          {
            adressetekst: "Hvalsmoveien 1",
            adresseid: "12192755",
            kommunenavn: "RINGERIKE",
            postnummer: "3515",
            poststed: "HØNEFOSS",
            objtype: "Vegadresse",
            representasjonspunkt: { lat: 60.1818, lon: 10.2725 },
          },
        ],
      }),
    ).toEqual([
      {
        nøkkel: "adresse:12192755",
        kilde: "adresse",
        navn: "Hvalsmoveien 1, 3515 Hønefoss",
        type: "Vegadresse",
        kommune: "Ringerike",
        punkt: [10.2725, 60.1818],
      },
    ]);
  });

  it("gir tom liste for uventede svar", () => {
    expect(tolkStedsnavn(null)).toEqual([]);
    expect(tolkAdresser({ adresser: "feil" })).toEqual([]);
  });
});
