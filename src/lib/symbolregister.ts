/**
 * Egendefinerte symboler og symbolstørrelse. Lageret ligger utenfor React, slik at både komponenter
 * og Leaflet-markørene (som gjengis til HTML uten kontekst) leser samme tilstand.
 */

export interface CustomSymbol {
  /** Nøkkelen symbolet gjelder: «kategori/kodeliste/kode». */
  codeKey: string;
  fileName: string;
  dataUrl: string;
  updatedAt: string;
}

export type CustomSymbols = Readonly<Record<string, CustomSymbol>>;

export interface Symboltilstand {
  customSymbols: CustomSymbols;
  symbolScale: number;
}

export const CUSTOM_SYMBOLS_KEY = "gh_custom_symbols_v1";
export const SYMBOL_SCALE_KEY = "gh_symbol_scale_v1";

export const MIN_SYMBOL_SCALE = 0.5;
export const MAX_SYMBOL_SCALE = 1.8;
export const STANDARD_SYMBOL_SCALE = 1;
/** Større filer fyller nettleserens lager uten å gi et bedre kartsymbol. */
export const MAKS_SVG_BYTE = 200_000;

export const symbolKey = (kategori: string, kodeliste: string, kode: string) =>
  `${kategori}/${kodeliste}/${kode}`;

export const gyldigSkala = (verdi: unknown): number => {
  const tall = typeof verdi === "number" ? verdi : Number(verdi);
  if (!Number.isFinite(tall)) return STANDARD_SYMBOL_SCALE;
  return Math.round(Math.min(MAX_SYMBOL_SCALE, Math.max(MIN_SYMBOL_SCALE, tall)) * 100) / 100;
};

/* ───────────── Lager ───────────── */

const TOM: Symboltilstand = { customSymbols: {}, symbolScale: STANDARD_SYMBOL_SCALE };

let tilstand: Symboltilstand = TOM;
const lyttere = new Set<() => void>();

export const symbolregister = {
  les: (): Symboltilstand => tilstand,
  abonner(lytter: () => void) {
    lyttere.add(lytter);
    return () => {
      lyttere.delete(lytter);
    };
  },
  sett(endre: (forrige: Symboltilstand) => Symboltilstand) {
    const neste = endre(tilstand);
    if (neste === tilstand) return;
    tilstand = neste;
    for (const lytter of lyttere) lytter();
  },
};

/* ───────────── Sikker SVG ───────────── */

const SVG_MIME = "data:image/svg+xml;charset=utf-8,";

export const svgTilDataUrl = (svg: string) => `${SVG_MIME}${encodeURIComponent(svg)}`;

const FARLIGE_ELEMENTER = "script, foreignObject, iframe, object, embed";
const LENKEATTRIBUTTER = ["href", "xlink:href"];

/**
 * Fjerner skript, innebygd fremmedinnhold, on*-attributter og javascript-lenker fra en SVG.
 * Returnerer null når teksten ikke er en gyldig SVG med <svg> som rot.
 */
export function sanitizeSvg(tekst: string): string | null {
  if (!/<svg[\s>]/i.test(tekst)) return null;
  const dokument = new DOMParser().parseFromString(tekst, "image/svg+xml");
  const rot = dokument.documentElement;
  if (rot.nodeName.toLowerCase() !== "svg" || dokument.querySelector("parsererror")) return null;
  for (const element of [...dokument.querySelectorAll(FARLIGE_ELEMENTER)]) element.remove();
  for (const element of [rot, ...dokument.querySelectorAll("*")]) {
    for (const attributt of [...element.attributes]) {
      const navn = attributt.name.toLowerCase();
      const verdi = attributt.value.replace(/\s+/g, "").toLowerCase();
      const farligLenke = LENKEATTRIBUTTER.includes(navn) && verdi.startsWith("javascript:");
      if (navn.startsWith("on") || farligLenke) element.removeAttribute(attributt.name);
    }
  }
  return new XMLSerializer().serializeToString(rot);
}

export type Svgresultat =
  { ok: true; dataUrl: string; svg: string } | { ok: false; feil: string };

/** Gjør innholdet i en opplastet fil om til en trygg data-URL. */
export function svgFraTekst(filnavn: string, tekst: string): Svgresultat {
  if (!/\.svg$/i.test(filnavn)) return { ok: false, feil: `${filnavn} er ikke en .svg-fil.` };
  if (tekst.length > MAKS_SVG_BYTE)
    return { ok: false, feil: `${filnavn} er større enn ${MAKS_SVG_BYTE / 1000} kB.` };
  const trygg = sanitizeSvg(tekst);
  if (!trygg) return { ok: false, feil: `${filnavn} inneholder ikke en gyldig <svg>-rot.` };
  return { ok: true, dataUrl: svgTilDataUrl(trygg), svg: trygg };
}

/* ───────────── Globale symboler i skyen ───────────── */

/** Innstillingen i `app_settings` som holder standard symbolstørrelse for alle besøkende. */
export const GLOBAL_SKALA_NØKKEL = "default_symbol_scale";

/** Kolonnene appen leser fra `custom_symbols`. */
export interface Symbolrad {
  code_key: string;
  file_name: string;
  svg_content: string;
  updated_at: string;
}

/** SVG-teksten i en data-URL laget av `svgTilDataUrl`, eller null når den ikke lar seg lese. */
export function svgFraDataUrl(dataUrl: string): string | null {
  try {
    return decodeURIComponent(dataUrl.slice(dataUrl.indexOf(",") + 1));
  } catch {
    return null;
  }
}

/** Raden som lagres for en kodelisteverdi. Nøkkelen er «kategori/kodeliste/kode». */
export function radFor(codeKey: string, fileName: string, svg: string) {
  const deler = codeKey.split("/");
  return {
    code_key: codeKey,
    category: deler[0] ?? "",
    code: deler[deler.length - 1] ?? "",
    file_name: fileName,
    svg_content: svg,
  };
}

/**
 * Gjør rader fra skyen om til symboler. Hver SVG vaskes på nytt i nettleseren, og rader med
 * ukjent nøkkel eller ugyldig innhold hoppes over, slik at standardsymbolet brukes i stedet.
 */
export function symbolerFraRader(
  rader: readonly Symbolrad[],
  kjentNøkkel: (codeKey: string) => boolean,
): Record<string, CustomSymbol> {
  const symboler: Record<string, CustomSymbol> = {};
  for (const rad of rader) {
    if (!kjentNøkkel(rad.code_key) || rad.svg_content.length > MAKS_SVG_BYTE) continue;
    const svg = sanitizeSvg(rad.svg_content);
    if (!svg) continue;
    symboler[rad.code_key] = {
      codeKey: rad.code_key,
      fileName: rad.file_name,
      dataUrl: svgTilDataUrl(svg),
      updatedAt: rad.updated_at,
    };
  }
  return symboler;
}

/** Sant når to sett viser de samme filene, slik at kartet slipper å tegnes på nytt. */
export function sammeSymboler(a: CustomSymbols, b: CustomSymbols): boolean {
  const nøkler = Object.keys(a);
  return (
    nøkler.length === Object.keys(b).length &&
    nøkler.every((n) => a[n]?.dataUrl === b[n]?.dataUrl && a[n]?.fileName === b[n]?.fileName)
  );
}

/* ───────────── Symbolpakke (eksport og import) ───────────── */

export const PAKKEFORMAT = "gh-symbolpakke";

export interface Symbolpakke {
  format: typeof PAKKEFORMAT;
  versjon: 1;
  eksportert: string;
  symbolScale: number;
  customSymbols: CustomSymbols;
}

export const lagSymbolpakke = (t: Symboltilstand, nå: string): Symbolpakke => ({
  format: PAKKEFORMAT,
  versjon: 1,
  eksportert: nå,
  symbolScale: t.symbolScale,
  customSymbols: t.customSymbols,
});

const erObjekt = (verdi: unknown): verdi is Record<string, unknown> =>
  typeof verdi === "object" && verdi !== null && !Array.isArray(verdi);

/**
 * Leser egendefinerte symboler fra lagret eller importert JSON. Hver SVG vaskes på nytt, og
 * oppføringer med ukjent nøkkel eller ugyldig innhold hoppes over.
 */
export function tolkCustomSymbols(
  verdi: unknown,
  kjentNøkkel: (codeKey: string) => boolean,
): { symboler: Record<string, CustomSymbol>; forkastet: number } {
  const symboler: Record<string, CustomSymbol> = {};
  let forkastet = 0;
  if (!erObjekt(verdi)) return { symboler, forkastet };
  for (const [nøkkel, oppføring] of Object.entries(verdi)) {
    const dataUrl = erObjekt(oppføring) ? oppføring["dataUrl"] : null;
    const filnavn = erObjekt(oppføring) ? oppføring["fileName"] : null;
    const oppdatert = erObjekt(oppføring) ? oppføring["updatedAt"] : null;
    if (
      !kjentNøkkel(nøkkel) ||
      typeof dataUrl !== "string" ||
      !dataUrl.startsWith("data:image/svg+xml") ||
      typeof filnavn !== "string"
    ) {
      forkastet += 1;
      continue;
    }
    let svg: string | null = null;
    try {
      svg = sanitizeSvg(decodeURIComponent(dataUrl.slice(dataUrl.indexOf(",") + 1)));
    } catch {
      svg = null;
    }
    if (!svg || svg.length > MAKS_SVG_BYTE) {
      forkastet += 1;
      continue;
    }
    symboler[nøkkel] = {
      codeKey: nøkkel,
      fileName: filnavn,
      dataUrl: svgTilDataUrl(svg),
      updatedAt: typeof oppdatert === "string" ? oppdatert : new Date(0).toISOString(),
    };
  }
  return { symboler, forkastet };
}

export type Pakkeresultat =
  { ok: true; tilstand: Symboltilstand; forkastet: number } | { ok: false; feil: string };

export function tolkSymbolpakke(
  tekst: string,
  kjentNøkkel: (codeKey: string) => boolean,
): Pakkeresultat {
  let json: unknown;
  try {
    json = JSON.parse(tekst);
  } catch {
    return { ok: false, feil: "Filen er ikke gyldig JSON." };
  }
  if (!erObjekt(json) || json["format"] !== PAKKEFORMAT)
    return { ok: false, feil: "Filen er ikke en symbolpakke eksportert fra Symbol-admin." };
  const { symboler, forkastet } = tolkCustomSymbols(json["customSymbols"], kjentNøkkel);
  return {
    ok: true,
    tilstand: { customSymbols: symboler, symbolScale: gyldigSkala(json["symbolScale"]) },
    forkastet,
  };
}
