import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { gyldigSkala } from "@/lib/symbolregister";
import { fallbackFrame, luminans, parseSymbolFrame } from "@/utils/symbolFrameExtractor";
import { finnSymbol } from "@/utils/symbolMapper";

const les = (fil: string) => readFileSync(join(process.cwd(), "public/symbols", fil), "utf8");
const filFor = (
  codelist: string,
  code: string,
  category: "Hendelser" | "Ressurser" | "Kontekst" | "Tiltak",
) => finnSymbol({ category, codelist, code }).fil ?? "";

describe("ytterrammen i symbolfilene", () => {
  it("finner femkanten rundt en hendelse", () => {
    const ramme = parseSymbolFrame(les(filFor("TypeUlykke", "jernbaneulykke", "Hendelser")));
    expect(ramme?.shapeKind).toBe("femkant");
    expect(ramme?.borderColor).toBe("#010101");
    expect(ramme?.shapeSvgMarkup).toMatch(/^<polygon points="/);
  });

  it("finner femkanten i rammefilen, tegnet som fylt bane med indre kontur", () => {
    const ramme = parseSymbolFrame(les("_hendelse_femkant_ub.svg"));
    expect(ramme?.shapeKind).toBe("femkant");
    expect(ramme?.viewBox).toBe("0 0 1250 1250");
    expect(ramme?.shapeSvgMarkup).toBe(
      '<polygon points="0,477.5 238.7,1250 1011.2,1250 1249.9,477.5 625,0"/>',
    );
  });

  it("finner sirkelen rundt en ressurs", () => {
    const ramme = parseSymbolFrame(les(filFor("TypeAnnenRessurs", "hund", "Ressurser")));
    expect(ramme?.shapeKind).toBe("sirkel");
    expect(ramme?.borderColor).toBe("#010101");
    expect(ramme?.mørk).toBe(true);
  });

  it("finner diamanten rundt kontekst og kvadratet rundt tiltak", () => {
    expect(parseSymbolFrame(les("_kontekst_diamant_ub.svg"))?.shapeKind).toBe("diamant");
    expect(
      parseSymbolFrame(les(filFor("TypeKontekst", "hinderSperring", "Kontekst")))?.shapeKind,
    ).toBe("diamant");
    expect(parseSymbolFrame(les("_tiltak_firkant_ub.svg"))?.shapeKind).toBe("firkant");
  });

  it("bruker omrisset som egen form for symboler sett ovenfra", () => {
    const ramme = parseSymbolFrame(les("ressurs_liten_bil_ovenfra.svg"));
    expect(ramme?.shapeKind).toBe("annet");
    expect(ramme?.viewBox).toBe("0 0 222.1 494.7");
  });
});

describe("ytterrammen i opplastede SVG-er", () => {
  const svg = (innhold: string) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${innhold}</svg>`;

  it("bruker strekfargen på ytterformen", () => {
    const ramme = parseSymbolFrame(
      svg(
        '<polygon points="50,2 98,38 80,98 20,98 2,38" fill="#fff" stroke="#DC2626" stroke-width="4"/><circle cx="50" cy="55" r="10" fill="#000"/>',
      ),
    );
    expect(ramme).toMatchObject({ shapeKind: "femkant", borderColor: "#dc2626", mørk: false });
  });

  it("bruker fyllfargen når rammen er et ytre farget lag", () => {
    const ramme = parseSymbolFrame(
      svg(
        '<circle cx="50" cy="50" r="49" fill="#d4145a"/><circle cx="50" cy="50" r="40" fill="#fff"/>',
      ),
    );
    expect(ramme).toMatchObject({ shapeKind: "sirkel", borderColor: "#d4145a" });
  });

  it("skiller kvadrat fra diamant", () => {
    expect(
      parseSymbolFrame(
        svg('<rect x="2" y="2" width="96" height="96" stroke="#111827" fill="none"/>'),
      )?.shapeKind,
    ).toBe("firkant");
    expect(
      parseSymbolFrame(svg('<path d="M50 1 L99 50 L50 99 L1 50 Z" stroke="#111827" fill="none"/>'))
        ?.shapeKind,
    ).toBe("diamant");
  });

  it("gir null uten en form som dekker symbolet", () => {
    expect(parseSymbolFrame(svg('<circle cx="50" cy="50" r="12" fill="#000"/>'))).toBeNull();
  });
});

describe("reserverammer og kontrast", () => {
  it("gir femkant med spiss opp i #dc2626 for hendelser", () => {
    expect(fallbackFrame("femkant")).toMatchObject({
      shapeKind: "femkant",
      borderColor: "#dc2626",
    });
    expect(fallbackFrame("sirkel").shapeSvgMarkup).toContain("<circle");
  });

  it("regner sort som mørk og rød som lys nok", () => {
    expect(luminans("#000000")).toBe(0);
    expect((luminans("#dc2626") ?? 0) > 0.08).toBe(true);
  });
});

describe("symbolstørrelse", () => {
  it("går fra 50 % til 180 % med 100 % som standard", () => {
    expect(gyldigSkala(0.2)).toBe(0.5);
    expect(gyldigSkala(3)).toBe(1.8);
    expect(gyldigSkala("tull")).toBe(1);
  });
});
