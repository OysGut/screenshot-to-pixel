/**
 * Leser ytterrammen ut av en symbol-SVG: formen, fargen og viewBox. Fokuspulsen i kartet tegner
 * denne formen, slik at en femkant pulserer som femkant og en sirkel som sirkel.
 */

export type ShapeKind = "femkant" | "firkant" | "diamant" | "sirkel" | "annet";

export interface SymbolFrame {
  viewBox: string;
  /** Ytterformen som SVG-markup uten farge; fyll og strek settes der den tegnes. */
  shapeSvgMarkup: string;
  /** Rammefargen slik den står i SVG-en, som #rrggbb når den lar seg tolke. */
  borderColor: string;
  shapeKind: ShapeKind;
  /** Rammefargen er så mørk at pulsen trenger en lys glød på mørkt bakgrunnskart. */
  mørk: boolean;
}

export const SHAPE_NAVN: Record<ShapeKind, string> = {
  femkant: "Femkant",
  firkant: "Kvadrat",
  diamant: "Diamant",
  sirkel: "Sirkel",
  annet: "Egen form",
};

/* ───────────── Farger ───────────── */

const NAVNGITTE: Record<string, string> = { black: "#000000", white: "#ffffff", red: "#ff0000" };

/** #rgb, #rrggbb og rgb() til #rrggbb med små bokstaver. Andre verdier returneres uendret. */
export function normaliserFarge(farge: string): string {
  const f = farge.trim().toLowerCase();
  if (NAVNGITTE[f]) return NAVNGITTE[f];
  const kort = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(f);
  if (kort) return `#${kort[1]}${kort[1]}${kort[2]}${kort[2]}${kort[3]}${kort[3]}`;
  const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/.exec(f);
  if (rgb)
    return `#${[rgb[1], rgb[2], rgb[3]].map((d) => Number(d).toString(16).padStart(2, "0")).join("")}`;
  return f;
}

/** Relativ luminans 0–1 for en #rrggbb-farge. null når fargen ikke lar seg tolke. */
export function luminans(farge: string): number | null {
  const treff = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/.exec(normaliserFarge(farge));
  if (!treff) return null;
  const [r, g, b] = [treff[1], treff[2], treff[3]].map((hex) => {
    const v = parseInt(hex ?? "0", 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
}

export const MØRK_LUMINANS = 0.08;
const erMørk = (farge: string) => (luminans(farge) ?? 1) < MØRK_LUMINANS;

const synlig = (farge: string | undefined): farge is string =>
  farge !== undefined && !["", "none", "transparent"].includes(farge.trim().toLowerCase());

/* ───────────── Reserveformer per rammeform ───────────── */

const RESERVEVISNING = "0 0 100 100";

const RESERVE: Record<Exclude<ShapeKind, "annet">, { markup: string; farge: string }> = {
  femkant: {
    markup: '<polygon points="50,0 100,38.2 80.9,100 19.1,100 0,38.2"/>',
    farge: "#dc2626",
  },
  firkant: { markup: '<rect x="0" y="0" width="100" height="100"/>', farge: "#111827" },
  diamant: { markup: '<polygon points="50,0 100,50 50,100 0,50"/>', farge: "#111827" },
  sirkel: { markup: '<circle cx="50" cy="50" r="50"/>', farge: "#111827" },
};

/** Ramme for symboler uten egen SVG-ramme, f.eks. reserveikoner og symboler på rund skive. */
export function fallbackFrame(shapeKind: Exclude<ShapeKind, "annet">): SymbolFrame {
  const { markup, farge } = RESERVE[shapeKind];
  return {
    viewBox: RESERVEVISNING,
    shapeSvgMarkup: markup,
    borderColor: farge,
    shapeKind,
    mørk: erMørk(farge),
  };
}

/* ───────────── Geometri ───────────── */

interface Boks {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

type Punkt = [number, number];

const boksAv = (punkter: readonly Punkt[]): Boks | null =>
  punkter.length === 0
    ? null
    : {
        x0: Math.min(...punkter.map((p) => p[0])),
        y0: Math.min(...punkter.map((p) => p[1])),
        x1: Math.max(...punkter.map((p) => p[0])),
        y1: Math.max(...punkter.map((p) => p[1])),
      };

const tallIfra = (tekst: string): number[] =>
  (tekst.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi) ?? []).map(Number);

const parvis = (tall: readonly number[]): Punkt[] => {
  const punkter: Punkt[] = [];
  for (let i = 0; i + 1 < tall.length; i += 2) punkter.push([tall[i] ?? 0, tall[i + 1] ?? 0]);
  return punkter;
};

interface Delbane {
  punkter: Punkt[];
  /** Banen har bare rette linjer, så hjørnene beskriver formen fullt ut. */
  rett: boolean;
}

const ARGUMENTER: Record<string, number> = {
  m: 2,
  l: 2,
  h: 1,
  v: 1,
  c: 6,
  s: 4,
  q: 4,
  t: 2,
  a: 7,
  z: 0,
};

/** Deler en path i delbaner med absolutte punkter (ende- og kontrollpunkter). */
export function delbaner(d: string): Delbane[] {
  const baner: Delbane[] = [];
  let nå: Delbane | null = null;
  let x = 0;
  let y = 0;
  let startX = 0;
  let startY = 0;
  for (const [, bokstav = "", argumenter = ""] of d.matchAll(/([a-z])([^a-z]*)/gi)) {
    const kommando = bokstav.toLowerCase();
    const relativ = bokstav === kommando;
    const antall = ARGUMENTER[kommando];
    if (antall === undefined) continue;
    if (kommando === "z") {
      x = startX;
      y = startY;
      continue;
    }
    const tall = tallIfra(argumenter);
    for (let i = 0; i + antall <= tall.length; i += antall) {
      const a = tall.slice(i, i + antall);
      /* Etter første koordinatpar i en «M» regnes resten som linjer. */
      const flytt = kommando === "m" && i === 0;
      if (kommando === "h") x = relativ ? x + (a[0] ?? 0) : (a[0] ?? 0);
      else if (kommando === "v") y = relativ ? y + (a[0] ?? 0) : (a[0] ?? 0);
      else {
        const sisteX = a[antall - 2] ?? 0;
        const sisteY = a[antall - 1] ?? 0;
        if (nå && kommando !== "m" && kommando !== "l" && kommando !== "t" && kommando !== "a") {
          /* Kontrollpunktene tas med så boksen aldri blir for liten. */
          for (const [px, py] of parvis(a.slice(0, antall - 2)))
            nå.punkter.push(relativ ? [x + px, y + py] : [px, py]);
        }
        x = relativ ? x + sisteX : sisteX;
        y = relativ ? y + sisteY : sisteY;
      }
      if (flytt) {
        nå = { punkter: [[x, y]], rett: true };
        baner.push(nå);
        startX = x;
        startY = y;
        continue;
      }
      if (!nå) {
        nå = { punkter: [], rett: true };
        baner.push(nå);
      }
      nå.punkter.push([x, y]);
      if (!["m", "l", "h", "v"].includes(kommando)) nå.rett = false;
    }
  }
  return baner;
}

/** Fjerner gjentatt sluttpunkt og punkter som ligger på linje mellom naboene. */
function hjørner(punkter: readonly Punkt[]): Punkt[] {
  const unike = punkter.filter((p, i) => {
    const forrige = punkter[(i + punkter.length - 1) % punkter.length];
    return (
      !forrige || Math.hypot(p[0] - forrige[0], p[1] - forrige[1]) > 0.5 || punkter.length === 1
    );
  });
  return unike.filter((p, i) => {
    const a = unike[(i + unike.length - 1) % unike.length];
    const b = unike[(i + 1) % unike.length];
    if (!a || !b) return true;
    const kryss = (p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]);
    const lengde = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return Math.abs(kryss) / lengde > 1;
  });
}

function formAvHjørner(punkter: readonly Punkt[], boks: Boks): ShapeKind {
  if (punkter.length === 5) return "femkant";
  if (punkter.length !== 4) return "annet";
  /* Et kvadrat har hjørnene i boksens hjørner; en diamant har dem midt på sidene. */
  const toleranse = (boks.x1 - boks.x0) * 0.15;
  const iHjørne = punkter.every(
    (p) =>
      Math.min(Math.abs(p[0] - boks.x0), Math.abs(p[0] - boks.x1)) < toleranse &&
      Math.min(Math.abs(p[1] - boks.y0), Math.abs(p[1] - boks.y1)) < toleranse,
  );
  return iHjørne ? "firkant" : "diamant";
}

/* ───────────── Stil ───────────── */

type Stil = Record<string, string>;

const erklæringer = (tekst: string): Stil =>
  Object.fromEntries(
    tekst
      .split(";")
      .map((del) => del.split(":").map((s) => s.trim()))
      .filter((par): par is [string, string] => par.length === 2 && par[0] !== "" && par[1] !== ""),
  );

/** Klassereglene i SVG-ens <style>, slik Illustrator skriver dem (.st0, .st1 { … }). */
function klasseregler(dokument: Document): Map<string, Stil> {
  const regler = new Map<string, Stil>();
  for (const stil of dokument.querySelectorAll("style")) {
    for (const [, velgere = "", innhold = ""] of (stil.textContent ?? "").matchAll(
      /([^{}]+)\{([^}]*)\}/g,
    )) {
      for (const velger of velgere.split(",")) {
        const klasse = /^\s*\.([\w-]+)\s*$/.exec(velger)?.[1];
        if (klasse) regler.set(klasse, { ...regler.get(klasse), ...erklæringer(innhold) });
      }
    }
  }
  return regler;
}

function stilFor(element: Element, regler: Map<string, Stil>, egenskap: "fill" | "stroke") {
  for (
    let e: Element | null = element;
    e && e.nodeName.toLowerCase() !== "svg";
    e = e.parentElement
  ) {
    const inline = erklæringer(e.getAttribute("style") ?? "")[egenskap];
    if (inline) return inline;
    for (const klasse of (e.getAttribute("class") ?? "").split(/\s+/).reverse()) {
      const verdi = regler.get(klasse)?.[egenskap];
      if (verdi) return verdi;
    }
    const attributt = e.getAttribute(egenskap);
    if (attributt) return attributt;
  }
  return undefined;
}

/* ───────────── Kandidater ───────────── */

interface Kandidat {
  boks: Boks;
  markup: string;
  form: ShapeKind;
  element: Element;
}

const esc = (verdi: string) => verdi.replace(/[^\w\s.,()+\-]/g, "");

const attributter = (element: Element, navn: readonly string[]) =>
  navn
    .flatMap((n) => {
      const verdi = element.getAttribute(n);
      return verdi === null ? [] : [`${n}="${esc(verdi)}"`];
    })
    .join(" ");

const n = (element: Element, navn: string) => Number(element.getAttribute(navn) ?? 0) || 0;

const punktliste = (punkter: readonly Punkt[]) =>
  punkter.map((p) => `${Number(p[0].toFixed(2))},${Number(p[1].toFixed(2))}`).join(" ");

function kandidatFor(element: Element): Kandidat[] {
  const transform = element.getAttribute("transform") ?? "";
  const medTransform = (markup: string) =>
    transform ? markup.replace(/\/>$/, ` transform="${esc(transform)}"/>`) : markup;
  switch (element.nodeName.toLowerCase()) {
    case "circle":
    case "ellipse": {
      const sirkel = element.nodeName.toLowerCase() === "circle";
      const rx = sirkel ? n(element, "r") : n(element, "rx");
      const ry = sirkel ? n(element, "r") : n(element, "ry");
      const cx = n(element, "cx");
      const cy = n(element, "cy");
      return [
        {
          boks: { x0: cx - rx, y0: cy - ry, x1: cx + rx, y1: cy + ry },
          markup: `<${sirkel ? "circle" : "ellipse"} ${attributter(element, ["cx", "cy", "r", "rx", "ry"])}/>`,
          form: "sirkel",
          element,
        },
      ];
    }
    case "rect": {
      const x = n(element, "x");
      const y = n(element, "y");
      const b = n(element, "width");
      const h = n(element, "height");
      const markup = medTransform(
        `<rect ${attributter(element, ["x", "y", "width", "height", "rx", "ry"])}/>`,
      );
      /* Et kvadrat rotert 45° er en diamant som fyller hele diagonalen. */
      if (/rotate\(\s*-?45\b/.test(transform)) {
        const halv = (b + h) / (2 * Math.SQRT2);
        const cx = x + b / 2;
        const cy = y + h / 2;
        return [
          {
            boks: { x0: cx - halv, y0: cy - halv, x1: cx + halv, y1: cy + halv },
            markup,
            form: "diamant",
            element,
          },
        ];
      }
      return [{ boks: { x0: x, y0: y, x1: x + b, y1: y + h }, markup, form: "firkant", element }];
    }
    case "polygon": {
      const punkter = parvis(tallIfra(element.getAttribute("points") ?? ""));
      const boks = boksAv(punkter);
      if (!boks) return [];
      return [
        {
          boks,
          markup: medTransform(`<polygon points="${punktliste(punkter)}"/>`),
          form: formAvHjørner(hjørner(punkter), boks),
          element,
        },
      ];
    }
    case "path": {
      const d = element.getAttribute("d") ?? "";
      return delbaner(d).flatMap((bane): Kandidat[] => {
        const boks = boksAv(bane.punkter);
        if (!boks) return [];
        /* Rette delbaner tegnes som polygon; da følger ikke indre konturer av samme path med. */
        if (bane.rett) {
          const kanter = hjørner(bane.punkter);
          return [
            {
              boks,
              markup: medTransform(`<polygon points="${punktliste(kanter)}"/>`),
              form: formAvHjørner(kanter, boks),
              element,
            },
          ];
        }
        return [{ boks, markup: medTransform(`<path d="${esc(d)}"/>`), form: "annet", element }];
      });
    }
    default:
      return [];
  }
}

/** Minste andel av viewBox ytterformen må dekke i bredde og høyde for å regnes som ramme. */
const MIN_DEKNING = 0.8;
const TOLERANSE = 0.03;

/**
 * Tolker SVG-tekst og finner ytterrammen. Returnerer null når SVG-en ikke har en form som dekker
 * symbolet, f.eks. symboler sett ovenfra uten ramme.
 */
export function parseSymbolFrame(svgTekst: string): SymbolFrame | null {
  const dokument = new DOMParser().parseFromString(svgTekst, "image/svg+xml");
  const rot = dokument.documentElement;
  if (rot.nodeName.toLowerCase() !== "svg" || dokument.querySelector("parsererror")) return null;
  const visning = tallIfra(rot.getAttribute("viewBox") ?? "");
  const bredde = visning[2] ?? (Number.parseFloat(rot.getAttribute("width") ?? "") || 0);
  const høyde = visning[3] ?? (Number.parseFloat(rot.getAttribute("height") ?? "") || 0);
  if (bredde <= 0 || høyde <= 0) return null;
  const minX = visning.length === 4 ? (visning[0] ?? 0) : 0;
  const minY = visning.length === 4 ? (visning[1] ?? 0) : 0;
  const regler = klasseregler(dokument);

  const innenfor = (b: Boks) =>
    b.x0 >= minX - bredde * TOLERANSE &&
    b.y0 >= minY - høyde * TOLERANSE &&
    b.x1 <= minX + bredde * (1 + TOLERANSE) &&
    b.y1 <= minY + høyde * (1 + TOLERANSE);
  const areal = (b: Boks) => (b.x1 - b.x0) * (b.y1 - b.y0);

  let beste: (Kandidat & { farge: string }) | null = null;
  for (const element of dokument.querySelectorAll("polygon, path, circle, ellipse, rect")) {
    if (element.closest("defs, clipPath, mask, symbol")) continue;
    /* Former i en forskjøvet gruppe kan ikke måles uten å regne ut transformasjonen. */
    if (element.parentElement?.closest("[transform]")) continue;
    const strek = stilFor(element, regler, "stroke");
    const fyll = stilFor(element, regler, "fill");
    /* Rammen er tegnet enten som strek eller som et ytre fylt lag; uten fyll-angivelse er fyllet sort. */
    const farge = synlig(strek)
      ? strek
      : fyll === undefined
        ? "#000000"
        : synlig(fyll)
          ? fyll
          : null;
    if (!farge) continue;
    for (const kandidat of kandidatFor(element)) {
      const { boks } = kandidat;
      if (!innenfor(boks)) continue;
      if ((boks.x1 - boks.x0) / bredde < MIN_DEKNING || (boks.y1 - boks.y0) / høyde < MIN_DEKNING)
        continue;
      if (!beste || areal(boks) > areal(beste.boks)) beste = { ...kandidat, farge };
    }
  }
  if (!beste) return null;
  const borderColor = normaliserFarge(beste.farge);
  return {
    viewBox: `${minX} ${minY} ${bredde} ${høyde}`,
    shapeSvgMarkup: beste.markup,
    borderColor,
    shapeKind: beste.form,
    mørk: erMørk(borderColor),
  };
}

/* ───────────── Hurtiglager ───────────── */

/** undefined = ikke hentet ennå, null = SVG-en har ingen ramme. */
const rammer = new Map<string, SymbolFrame | null>();
const underveis = new Map<string, Promise<SymbolFrame | null>>();
const lyttere = new Set<() => void>();
let versjon = 0;
let varsel: ReturnType<typeof setTimeout> | null = null;

/** Mange rammer blir ferdige nesten samtidig; lytterne varsles én gang for hele bunken. */
function varsle() {
  if (varsel !== null) return;
  varsel = setTimeout(() => {
    varsel = null;
    versjon += 1;
    for (const lytter of lyttere) lytter();
  }, 40);
}

const DATA_SVG = /^data:image\/svg\+xml[^,]*,/i;

async function hentSvg(kilde: string): Promise<string> {
  const data = DATA_SVG.exec(kilde);
  if (data) {
    const innhold = kilde.slice(data[0].length);
    return /;base64/i.test(data[0]) ? atob(innhold) : decodeURIComponent(innhold);
  }
  const svar = await fetch(kilde);
  if (!svar.ok) throw new Error(`Kunne ikke hente ${kilde}`);
  return svar.text();
}

/** Henter og tolker rammen for en SVG-adresse eller data-URL. Resultatet huskes i minnet. */
export function extractSymbolFrame(svgUrlOrDataUrl: string): Promise<SymbolFrame | null> {
  const kjent = rammer.get(svgUrlOrDataUrl);
  if (kjent !== undefined) return Promise.resolve(kjent);
  const pågår = underveis.get(svgUrlOrDataUrl);
  if (pågår) return pågår;
  const løfte = hentSvg(svgUrlOrDataUrl)
    .then(parseSymbolFrame)
    .catch(() => null)
    .then((ramme) => {
      rammer.set(svgUrlOrDataUrl, ramme);
      underveis.delete(svgUrlOrDataUrl);
      varsle();
      return ramme;
    });
  underveis.set(svgUrlOrDataUrl, løfte);
  return løfte;
}

/**
 * Rammen slik den er kjent nå. Er den ikke hentet ennå, startes hentingen i nettleseren, og
 * lytterne i `symbolrammer` får beskjed når den er klar.
 */
export function kjentRamme(kilde: string): SymbolFrame | null | undefined {
  const kjent = rammer.get(kilde);
  if (kjent === undefined && typeof window !== "undefined") void extractSymbolFrame(kilde);
  return kjent;
}

export const symbolrammer = {
  versjon: () => versjon,
  abonner(lytter: () => void) {
    lyttere.add(lytter);
    return () => {
      lyttere.delete(lytter);
    };
  },
};
