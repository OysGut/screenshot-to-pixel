import { describe, expect, it } from "vitest";

import { SCENARIOSETT, scenariosett } from "@/data/scenarios";
import { hendelsessymbolSkjult } from "@/lib/generalisering";
import { byggRegister } from "@/lib/situasjonsbilde";
import { computeSymbolScenarioCoverage } from "@/lib/symboldekning";
import { SYMBOLOPPFØRINGER, codeKeyFor } from "@/utils/symbolMapper";

const dekning = computeSymbolScenarioCoverage(SCENARIOSETT);
const treff = (kategori: "Hendelser" | "Tiltak" | "Ressurser", kodeliste: string, kode: string) =>
  dekning.bySymbol.get(codeKeyFor({ kategori, kodeliste, kode })) ?? [];
const brikker = (...nøkkel: Parameters<typeof treff>) => treff(...nøkkel).map((t) => t.chipLabel);

describe("symboldekning på tvers av scenarioene", () => {
  it("gjør hver eneste symbolverdi testbar i minst ett av de fire scenarioene", () => {
    expect(dekning.scenarioCount).toBe(4);
    expect(dekning.missing.map((o) => `${o.kodeliste}.${o.kode}`)).toEqual([]);
    expect(dekning.testable).toBe(SYMBOLOPPFØRINGER.length);
    expect(dekning.percent).toBe(100);
  });

  it("viser brikkene for scenarioene der symbolet finnes", () => {
    expect(brikker("Ressurser", "TypeTransportmiddel", "hest")).toEqual(["Oslo"]);
    expect(brikker("Ressurser", "TypeDrone", "droneVann")).toEqual(["Drøbak"]);
    expect(brikker("Hendelser", "TypeUlykke", "tunnelbrannJernbane")).toEqual(["Oslo"]);
    expect(brikker("Tiltak", "TypeTiltakslokasjon", "presseOgMedia")).toEqual(["Oslo"]);
    expect(brikker("Tiltak", "TypeTiltakslokasjon", "faresone")).toEqual([
      "Ringerike",
      "Drammen",
      "Drøbak",
      "Oslo",
    ]);
  });

  it("lar hvert hopp lande på et objekt som finnes i scenariet", () => {
    for (const sett of SCENARIOSETT) {
      const register = byggRegister(sett.data);
      for (const liste of dekning.bySymbol.values())
        for (const t of liste.filter((x) => x.scenarioId === sett.id))
          expect(register.has(t.objectId), `${sett.id}: ${t.objectTitle}`).toBe(true);
    }
  });

  it("lander på hesten i Oslo og teller objektene med symbolet", () => {
    const [hest] = treff("Ressurser", "TypeTransportmiddel", "hest");
    expect(hest).toMatchObject({ scenarioId: "oslo", objectTitle: "P-HEST-1 (dummy)", count: 1 });
    const storBil = treff("Ressurser", "TypeTransportmiddel", "storBil").find((t) => t.scenarioId === "oslo");
    expect(storBil?.count).toBe(3);
  });

  it("hopper ikke til det forhåndsarkiverte oppmøtestedet i Ringerike når et aktivt finnes", () => {
    const ringerike = scenariosett("ringerike").data;
    const aktive = ringerike.tiltakslokasjoner.filter(
      (t) => t.type === "oppmøtested" && t.status !== "gjennomførtEllerAvsluttet",
    );
    const [oppmøte] = treff("Tiltak", "TypeTiltakslokasjon", "oppmøtested");
    expect(aktive.length).toBeGreaterThan(0);
    expect(aktive.map((t) => t.identifikasjon.lokalId)).toContain(oppmøte?.objectId);
  });

  it("regner ut dekningen på nytt for et utvalg av scenarioene", () => {
    const utenOslo = computeSymbolScenarioCoverage(SCENARIOSETT.filter((s) => s.id !== "oslo"));
    expect(utenOslo.scenarioCount).toBe(3);
    expect(utenOslo.missing.map((o) => o.kode)).toContain("hest");
    expect(utenOslo.percent).toBeLessThan(100);
  });
});

describe("hendelsessymbol etter scenario-hopp", () => {
  it("vises på taktisk nivå for hendelsen hoppet landet på, og er ellers skjult", () => {
    expect(hendelsessymbolSkjult(15, true, true)).toBe(false);
    expect(hendelsessymbolSkjult(15, true, false)).toBe(true);
  });
});
