import { describe, expect, it } from "vitest";

import { KODELISTER } from "@/data/codelists";
import { ringerikeScenario } from "@/data/scenarios/ringerikeScenario";
import { DUMMYMERKE, dummyHtml, dummydeler, erDummy, medDummy, utenDummy } from "@/lib/dummy";
import { byggRegister } from "@/lib/situasjonsbilde";
import { VÆRMODUSER } from "@/services/weatherService";
import { arkivFor } from "@/utils/lifecycle";
import {
  FELT_KOMMENTAR,
  FELT_SYNONYM,
  FELT_UTSTYR,
  søk,
  utdrag,
  type Søkekontekst,
} from "@/utils/searchEngine";

/** Feltene som bare har konstruert innhold i Ringerike-scenariet. */
const KONSTRUERTE = new Set([
  "betegnelse",
  "beskrivelse",
  "kommentar",
  "navn",
  "ressursID",
  "kontaktinformasjon",
  "virksomhet",
  "lokalitetstype",
  "utstyr",
]);

/** Alle tekstverdier i scenariet med navnet på feltet de står i. */
function tekster(verdi: unknown, felt = "", funn: [string, string][] = []): [string, string][] {
  if (typeof verdi === "string") funn.push([felt, verdi]);
  else if (Array.isArray(verdi)) for (const element of verdi) tekster(element, felt, funn);
  else if (typeof verdi === "object" && verdi !== null)
    for (const [nøkkel, innhold] of Object.entries(verdi)) tekster(innhold, nøkkel, funn);
  return funn;
}

const alle = tekster(ringerikeScenario);
const antallMerker = (tekst: string) => tekst.split(DUMMYMERKE).length - 1;

describe("merking av testdata", () => {
  it("merker hver konstruerte tekst i scenariet med nøyaktig ett (dummy) på slutten", () => {
    const konstruerte = alle.filter(([felt]) => KONSTRUERTE.has(felt));
    expect(konstruerte.length).toBeGreaterThan(100);
    for (const [felt, tekst] of konstruerte) {
      expect(erDummy(tekst), `${felt}: ${tekst}`).toBe(true);
      expect(antallMerker(tekst), `${felt}: ${tekst}`).toBe(1);
    }
  });

  it("merker alt utstyr og alle lokalitetstyper, som kommer fra åpne kodelister", () => {
    for (const r of ringerikeScenario.ressurser)
      for (const utstyr of r.utstyr) expect(utstyr.endsWith(" (dummy)"), utstyr).toBe(true);
    expect(ringerikeScenario.hendelser.map((h) => h.lokalitetstype)).toEqual([
      "skog (dummy)",
      "jernbane (dummy)",
      "militærtOmråde (dummy)",
    ]);
  });

  it("merker aldri kodeverdier, identifikatorer eller tidspunkt fra skjemaet", () => {
    for (const [felt, tekst] of alle.filter(([felt]) => !KONSTRUERTE.has(felt)))
      expect(tekst.includes(DUMMYMERKE), `${felt}: ${tekst}`).toBe(false);
    for (const liste of Object.values(KODELISTER))
      for (const verdi of liste.verdier)
        expect(`${liste.navn} ${verdi.kode} ${verdi.etikett} ${verdi.definisjon}`).not.toContain(
          "dummy",
        );
  });

  it("merker de to simulerte værmodusene, men ikke live vær", () => {
    const kort = Object.fromEntries(VÆRMODUSER.map((m) => [m.id, m.kort]));
    expect(kort).toEqual({
      tørke: "Tørke/Brann (dummy)",
      styrtregn: "Styrtregn (dummy)",
      live: "Live nå (Open-Meteo)",
    });
  });

  it("gir aldri doble merker", () => {
    expect(medDummy("B-11")).toBe("B-11 (dummy)");
    expect(medDummy("B-11 (dummy)")).toBe("B-11 (dummy)");
    expect(utenDummy("B-11 (dummy)")).toBe("B-11");
    for (const oppføring of byggRegister(ringerikeScenario).values())
      expect(oppføring.tittel).not.toMatch(/\(dummy\)\s*\(dummy\)/);
  });

  it("deler teksten slik at bare merket tones ned", () => {
    expect(dummydeler("B-11 (dummy) · Stor bil")).toEqual([
      { tekst: "B-11 ", dummy: false },
      { tekst: "(dummy)", dummy: true },
      { tekst: " · Stor bil", dummy: false },
    ]);
    expect(dummydeler("vannslange")).toEqual([{ tekst: "vannslange", dummy: false }]);
    expect(dummyHtml("B-11 (dummy)")).toBe('B-11 <span class="gh-dummy">(dummy)</span>');
  });
});

const kontekst: Søkekontekst = {
  scenario: ringerikeScenario,
  arkiverte: arkivFor(ringerikeScenario, new Date("2030-01-01T00:00:00Z")).alle,
  perspektiv: "felles",
  origo: ringerikeScenario.hendelser[0]!.punkt.coordinates,
  vindkast: null,
  sektorer: [],
};
const finn = (tekst: string) => søk(kontekst, tekst).seksjoner.flatMap((s) => s.treff);
const treff = (tekst: string, tittel: string) => finn(tekst).find((t) => t.tittel === tittel);

describe("«Treff i …» i det operative søket", () => {
  it("forklarer treff i den åpne kodelisten for utstyr", () => {
    expect(treff("slange", "B-11 (dummy)")?.treffI).toEqual({
      felt: FELT_UTSTYR,
      verdi: "1200 m slange (dummy)",
    });
    expect(FELT_UTSTYR).toBe("Ressurs.utstyr (åpen kodeliste)");
  });

  it("forklarer treff i kommentar, kodelister fra standarden og operative synonymer", () => {
    expect(treff("omsorgssenter", "Sårbart objekt")?.treffI).toEqual({
      felt: FELT_KOMMENTAR,
      verdi: "Hønefoss omsorgssenter / sykehjem. Sårbart for røyk. (dummy)",
    });
    expect(finn("toveis").find((t) => t.slag === "tiltak")?.treffI).toEqual({
      felt: "TypeRute (standard)",
      verdi: "toveis",
    });
    expect(treff("brannbil", "B-11 (dummy)")?.treffI).toEqual({
      felt: FELT_SYNONYM,
      verdi: "brannbil",
    });
  });

  it("viser ingen forklaring når tittelen selv traff", () => {
    expect(treff("B-11", "B-11 (dummy)")?.treffI).toBeNull();
    expect(finn("B2")[0]?.treffI).toBeNull();
  });

  it("finner et innlimt navn med merket på", () => {
    expect(finn("A-09 (dummy)")[0]?.tittel).toBe("A-09 (dummy)");
  });

  it("korter ned lange verdier rundt treffet og beholder merket", () => {
    const lang =
      "Skogbrannhelikopter stilt til disposisjon via HRS. Står på bakken og fyller drivstoff, klart for nytt oppdrag fra innsatsleder. (dummy)";
    const kort = utdrag(lang, "drivstoff");
    expect(kort).toContain("drivstoff");
    expect(kort.endsWith("… (dummy)")).toBe(true);
    expect(kort.length).toBeLessThan(75);
  });
});
