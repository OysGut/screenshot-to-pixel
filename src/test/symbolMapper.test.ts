import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { KODELISTER } from "@/data/codelists";
import { ringerikeScenario } from "@/data/scenarios/ringerikeScenario";
import { SYMBOLFILER } from "@/data/symbolfiler";
import { aktivTegnforklaring } from "@/lib/tegnforklaring";
import {
  SYMBOLOPPFØRINGER,
  SYMBOLSTATISTIKK,
  finnSymbol,
  hendelsesnøkkel,
  symbolsti,
  tolkFilnavn,
  velgVinnere,
} from "@/utils/symbolMapper";

describe("versjonsregel for symbolfiler", () => {
  it("leser grunnnavn og nummerering ut av filnavnet", () => {
    expect(tolkFilnavn("hendelse_flom_ub.svg")).toEqual({ grunnnavn: "hendelse_flom", nummer: 0, bokstav: "" });
    expect(tolkFilnavn("hendelse_flom_alt7_ub.svg")).toEqual({ grunnnavn: "hendelse_flom", nummer: 7, bokstav: "" });
    expect(tolkFilnavn("hendelse_flom_alt9 B.svg")).toEqual({ grunnnavn: "hendelse_flom", nummer: 9, bokstav: "B" });
    expect(tolkFilnavn("navn_2.svg")).toEqual({ grunnnavn: "navn", nummer: 2, bokstav: "" });
    expect(tolkFilnavn("navn 3.svg")).toEqual({ grunnnavn: "navn", nummer: 3, bokstav: "" });
  });

  it("holder varianter av forskjellige symboler fra hverandre", () => {
    expect(tolkFilnavn("hendelse_annen_alt2_ub.svg").grunnnavn).toBe("hendelse_annen");
    expect(tolkFilnavn("hendelse_annen_hendelse_alt1_ub.svg").grunnnavn).toBe("hendelse_annen_hendelse");
    expect(tolkFilnavn("kontekst_spenningsløs_kraftledning_alt1_til_linje_ub.svg").grunnnavn).toBe(
      "kontekst_spenningsløs_kraftledning_til_linje",
    );
  });

  it("velger alltid filen med høyeste nummerering", () => {
    const vinnere = velgVinnere(["navn.svg", "navn_1.svg", "navn_2.svg", "navn 3.svg", "annet_alt2_ub.svg", "annet_ub.svg"]);
    expect(vinnere.get("navn")).toEqual({ fil: "navn 3.svg", forkastet: ["navn_2.svg", "navn_1.svg", "navn.svg"] });
    expect(vinnere.get("annet")?.fil).toBe("annet_alt2_ub.svg");
  });

  it("velger høyeste nummerering blant de faktiske filene", () => {
    const vinnere = velgVinnere(SYMBOLFILER);
    expect(vinnere.get("hendelse_skogbrann")?.fil).toBe("hendelse_skogbrann_alt5_ub.svg");
    expect(vinnere.get("hendelse_jernbaneulykke")?.fil).toBe("hendelse_jernbaneulykke_alt3_ub.svg");
    expect(vinnere.get("tiltak_vannslange")?.fil).toBe("tiltak_vannslange_alt8_ub.svg");
    expect(vinnere.get("ressurs_aggregat")?.fil).toBe("ressurs_aggregat_alt6_ub.svg");
  });

  it("velger A-varianten når samme nummer finnes som både A og B", () => {
    const vinnere = velgVinnere(SYMBOLFILER);
    expect(vinnere.get("hendelse_flom")).toMatchObject({ fil: "hendelse_flom_alt9 A.svg" });
    expect(vinnere.get("hendelse_flom")?.forkastet).toContain("hendelse_flom_alt9 B.svg");
    expect(vinnere.get("hendelse_person_i_vann")?.fil).toBe("hendelse_person_i_vann_alt4 A.svg");
  });
});

describe("kobling mellom kodelister og symbolfiler", () => {
  it("har en filliste som stemmer med public/symbols", () => {
    const påDisk = readdirSync("public/symbols")
      .filter((fil) => fil.toLowerCase().endsWith(".svg"))
      .map((fil) => fil.normalize("NFC"))
      .sort();
    expect([...SYMBOLFILER].sort()).toEqual(påDisk);
  });

  it("bruker bare filer som finnes, og aldri en eldre variant", () => {
    for (const oppføring of SYMBOLOPPFØRINGER) {
      for (const fil of [oppføring.fil, oppføring.linjefil]) {
        if (fil === null) continue;
        expect(SYMBOLFILER).toContain(fil);
        expect(SYMBOLSTATISTIKK.forkastet).not.toContain(fil);
      }
    }
  });

  it.each([
    ["Hendelser", "TypeNaturhendelse"],
    ["Hendelser", "TypeUlykke"],
    ["Hendelser", "TypeSikkerhetshendelse"],
    ["Hendelser", "TypePlanlagtHendelse"],
    ["Hendelser", "TypeHelsesamvirke"],
    ["Tiltak", "TypeTiltakslokasjon"],
    ["Ressurser", "TypeTransportmiddel"],
    ["Ressurser", "TypeRolle"],
    ["Ressurser", "TypeEkspert"],
    ["Ressurser", "TypeDrone"],
    ["Ressurser", "TypeAnnenRessurs"],
    ["Kontekst", "TypeKontekst"],
    ["Hendelsesrelatert", "TypeObject"],
  ] as const)("dekker alle verdier i %s/%s", (kategori, kodeliste) => {
    const koblet = SYMBOLOPPFØRINGER.filter((o) => o.kategori === kategori && o.kodeliste === kodeliste).map((o) => o.kode);
    expect(koblet).toEqual(KODELISTER[kodeliste].verdier.map((v) => v.kode));
  });

  it("har ingen doble oppføringer", () => {
    const nøkler = SYMBOLOPPFØRINGER.map((o) => `${o.kategori}/${o.kodeliste}/${o.kode}`);
    expect(new Set(nøkler).size).toBe(nøkler.length);
  });

  it("gir et reserveikon i stedet for et ødelagt bilde når verdien mangler symbol", () => {
    expect(finnSymbol({ category: "Tiltak", codelist: "TypeTiltakslokasjon", code: "vannbombing" }).fil).toBeNull();
    expect(finnSymbol({ category: "Tiltak", code: "finnesIkke" }).fil).toBeNull();
  });

  it("teller hver valgte fil enten som koblet eller ikke koblet", () => {
    const { antallFiler, antallValgt, forkastet, koblet, ukoblet } = SYMBOLSTATISTIKK;
    expect(antallValgt + forkastet.length).toBe(antallFiler);
    expect(koblet.length + ukoblet.length).toBe(antallValgt);
  });

  it("koder norske tegn og mellomrom i bildestien", () => {
    expect(symbolsti("hendelse_snøskred_alt6 B.svg")).toBe("/symbols/hendelse_sn%C3%B8skred_alt6%20B.svg");
  });
});

describe("symboler i Ringerike-scenarioet", () => {
  it("viser hver hendelse med sitt eget symbol fra symbolsettet", () => {
    const filer = ringerikeScenario.hendelser.map((h) => finnSymbol(hendelsesnøkkel(h)).fil);
    expect(filer).toEqual([
      "hendelse_skogbrann_alt5_ub.svg",
      "hendelse_jernbaneulykke_alt3_ub.svg",
      "hendelse_plivo_alt1_ub.svg",
    ]);
  });

  it("lister bare symboler og stiler som er i bruk", () => {
    const { symboler, stiler } = aktivTegnforklaring(ringerikeScenario);
    const koder = symboler.flatMap((gruppe) => gruppe.oppføringer.map((o) => o.kode));
    expect(koder).toContain("skogGressMarkbrann");
    expect(koder).toContain("avsperring");
    expect(koder).not.toContain("flom");
    expect(koder).not.toContain("vannbombing");
    const navn = stiler.flatMap((gruppe) => gruppe.stiler.map((stil) => stil.navn));
    expect(navn).toContain("Vannbombing");
    expect(new Set(navn).size).toBe(navn.length);
  });
});
