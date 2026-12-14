import { describe, expect, it } from "vitest";

import { etikettSynlig } from "@/lib/etiketter";
import { høyesteVarianter, matchFiler, oppføringerFor } from "@/lib/symbolmatching";
import {
  gyldigSkala,
  lagSymbolpakke,
  sanitizeSvg,
  svgFraTekst,
  symbolKey,
  tolkSymbolpakke,
} from "@/lib/symbolregister";
import { codeKeyFor, erKjentCodeKey } from "@/utils/symbolMapper";

describe("etikettmodus", () => {
  it("skjuler alle faste etiketter når modusen er av", () => {
    expect(etikettSynlig("off", false)).toBe(false);
    expect(etikettSynlig("off", true)).toBe(false);
  });

  it("viser bare etiketten på det valgte objektet i «Kun valgt»", () => {
    expect(etikettSynlig("selected", true)).toBe(true);
    expect(etikettSynlig("selected", false)).toBe(false);
  });

  it("viser alle etiketter i «Alle»", () => {
    expect(etikettSynlig("all", false)).toBe(true);
  });
});

describe("sikker SVG", () => {
  const svg = (innhold: string, attributter = "") =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" ${attributter}>${innhold}</svg>`;

  it("fjerner script-tagger og on*-attributter", () => {
    const vasket = sanitizeSvg(
      svg('<script>alert(1)</script><circle r="4" onclick="alert(2)"/>', 'onload="alert(3)"'),
    );
    expect(vasket).not.toBeNull();
    expect(vasket).not.toMatch(/script|onclick|onload|alert/);
    expect(vasket).toContain("<circle");
  });

  it("fjerner javascript-lenker", () => {
    expect(sanitizeSvg(svg('<a href="javascript:alert(1)"><rect/></a>'))).not.toContain("javascript");
  });

  it("avviser filer uten gyldig svg-rot", () => {
    expect(sanitizeSvg("<html><body>hei</body></html>")).toBeNull();
    expect(sanitizeSvg("ikke xml")).toBeNull();
  });

  it("gir en data-URL med kodet innhold", () => {
    const resultat = svgFraTekst("nytt.svg", svg("<rect/>"));
    expect(resultat.ok && resultat.dataUrl.startsWith("data:image/svg+xml;charset=utf-8,%3Csvg")).toBe(true);
  });

  it("avviser andre filtyper", () => {
    expect(svgFraTekst("bilde.png", svg("<rect/>")).ok).toBe(false);
  });
});

describe("symbolstørrelse", () => {
  it("holder seg mellom 75 % og 150 % med 100 % som standard", () => {
    expect(gyldigSkala(0.2)).toBe(0.75);
    expect(gyldigSkala(3)).toBe(1.5);
    expect(gyldigSkala("1.25")).toBe(1.25);
    expect(gyldigSkala("tull")).toBe(1);
  });
});

describe("matching av filnavn", () => {
  const jernbane = symbolKey("Hendelser", "TypeUlykke", "jernbaneulykke");

  it("matcher på kodenavn uten hensyn til store bokstaver, mellomrom, understrek og bindestrek", () => {
    expect(oppføringerFor("Jernbane-Ulykke.svg").map(codeKeyFor)).toEqual([jernbane]);
    expect(oppføringerFor("hendelse_jernbaneulykke_alt7_ub.svg").map(codeKeyFor)).toEqual([jernbane]);
  });

  it("matcher på navnet til standardfilen", () => {
    expect(oppføringerFor("HENDELSE SKOGBRANN.svg").map(codeKeyFor)).toEqual([
      symbolKey("Hendelser", "TypeNaturhendelse", "skogGressMarkbrann"),
    ]);
  });

  it("velger høyeste nummerering når flere varianter slippes samtidig", () => {
    const { valgt, forkastet } = høyesteVarianter([
      "jernbaneulykke_alt2.svg",
      "jernbaneulykke_alt11.svg",
      "jernbaneulykke.svg",
    ]);
    expect(valgt).toEqual(["jernbaneulykke_alt11.svg"]);
    expect(forkastet).toHaveLength(2);
  });

  it("skiller filer med og uten treff", () => {
    const resultat = matchFiler(["jernbaneulykke_alt3.svg", "noe-helt-annet.svg"]);
    expect(resultat.treff).toEqual([{ fil: "jernbaneulykke_alt3.svg", codeKeys: [jernbane] }]);
    expect(resultat.utenTreff).toEqual(["noe-helt-annet.svg"]);
  });
});

describe("symbolpakke", () => {
  const nøkkel = symbolKey("Hendelser", "TypeUlykke", "jernbaneulykke");
  const symbol = svgFraTekst("ny.svg", '<svg xmlns="http://www.w3.org/2000/svg"><rect/></svg>');
  const dataUrl = symbol.ok ? symbol.dataUrl : "";
  const pakke = lagSymbolpakke(
    {
      symbolScale: 1.25,
      customSymbols: {
        [nøkkel]: { codeKey: nøkkel, fileName: "ny.svg", dataUrl, updatedAt: "2026-12-14T17:00:00.000Z" },
      },
    },
    "2026-12-14T17:05:00.000Z",
  );

  it("kan eksporteres og importeres igjen med symboler og størrelse", () => {
    const resultat = tolkSymbolpakke(JSON.stringify(pakke), erKjentCodeKey);
    expect(resultat.ok).toBe(true);
    if (!resultat.ok) return;
    expect(resultat.tilstand.symbolScale).toBe(1.25);
    expect(resultat.tilstand.customSymbols[nøkkel]?.fileName).toBe("ny.svg");
    expect(resultat.forkastet).toBe(0);
  });

  it("hopper over ukjente nøkler og innhold som ikke er SVG", () => {
    const resultat = tolkSymbolpakke(
      JSON.stringify({
        ...pakke,
        customSymbols: {
          "Hendelser/TypeUlykke/finnesIkke": pakke.customSymbols[nøkkel],
          [nøkkel]: { codeKey: nøkkel, fileName: "x.svg", dataUrl: "data:text/html,<p>hei</p>" },
        },
      }),
      erKjentCodeKey,
    );
    expect(resultat.ok && Object.keys(resultat.tilstand.customSymbols)).toEqual([]);
    expect(resultat.ok && resultat.forkastet).toBe(2);
  });

  it("avviser filer som ikke er en symbolpakke", () => {
    expect(tolkSymbolpakke("{}", erKjentCodeKey).ok).toBe(false);
    expect(tolkSymbolpakke("ikke json", erKjentCodeKey).ok).toBe(false);
  });
});
