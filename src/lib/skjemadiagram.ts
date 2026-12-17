import {
  KORTBREDDE,
  diagramrelasjoner,
  finnEntitet,
  korthøyde,
  synligeNoder,
  type SchemaDiagram,
  type SchemaRelation,
} from "@/data/schemaGraph";

export interface Rektangel {
  x: number;
  y: number;
  b: number;
  h: number;
}

export interface Punkt {
  x: number;
  y: number;
}

export function diagramrektangler(
  diagram: SchemaDiagram,
  visFelles: boolean,
): Map<string, Rektangel> {
  const rektangler = new Map<string, Rektangel>();
  for (const node of synligeNoder(diagram, visFelles)) {
    const entitet = finnEntitet(node.id);
    if (!entitet) continue;
    rektangler.set(node.id, {
      x: node.x,
      y: node.y,
      b: KORTBREDDE,
      h: korthøyde(entitet, node.kompakt ?? false),
    });
  }
  return rektangler;
}

export const overlapper = (a: Rektangel, b: Rektangel, margin = 0) =>
  a.x < b.x + b.b + margin &&
  b.x < a.x + a.b + margin &&
  a.y < b.y + b.h + margin &&
  b.y < a.y + a.h + margin;

export function omriss(rektangler: Iterable<Rektangel>): Rektangel {
  let vest = Infinity;
  let nord = Infinity;
  let øst = -Infinity;
  let sør = -Infinity;
  for (const r of rektangler) {
    vest = Math.min(vest, r.x);
    nord = Math.min(nord, r.y);
    øst = Math.max(øst, r.x + r.b);
    sør = Math.max(sør, r.y + r.h);
  }
  if (!Number.isFinite(vest)) return { x: 0, y: 0, b: 0, h: 0 };
  return { x: vest, y: nord, b: øst - vest, h: sør - nord };
}

/* ───────────── Utsnitt ───────────── */

export interface Utsnitt {
  x: number;
  y: number;
  z: number;
}

export const MIN_ZOOM = 0.25;
export const MAKS_ZOOM = 1.8;
/** Under denne skalaen blir teksten for liten; da vises hovedklassen i stedet for hele diagrammet. */
export const MINSTE_LESBARE_ZOOM = 0.6;

export const begrensZoom = (z: number) => Math.min(MAKS_ZOOM, Math.max(MIN_ZOOM, z));

/** Skalaen og forskyvningen som får hele flaten inn i lerretet, med luft rundt. */
export function tilpasset(flate: Rektangel, bredde: number, høyde: number, luft = 48): Utsnitt {
  if (bredde <= 0 || høyde <= 0 || flate.b <= 0 || flate.h <= 0) return { x: 0, y: 0, z: 1 };
  const z = begrensZoom(Math.min((bredde - luft * 2) / flate.b, (høyde - luft * 2) / flate.h, 1));
  return {
    x: (bredde - flate.b * z) / 2 - flate.x * z,
    y: (høyde - flate.h * z) / 2 - flate.y * z,
    z,
  };
}

/**
 * Utsnittet et diagram åpnes med: hele diagrammet når det er lesbart, ellers hovedklassen midt i
 * lerretet på minste lesbare skala.
 */
export function startutsnitt(
  rektangler: ReadonlyMap<string, Rektangel>,
  hovednode: string,
  bredde: number,
  høyde: number,
): Utsnitt {
  const flate = omriss(rektangler.values());
  const hele = tilpasset(flate, bredde, høyde);
  const hoved = rektangler.get(hovednode);
  if (hele.z >= MINSTE_LESBARE_ZOOM || !hoved) return hele;
  const z = MINSTE_LESBARE_ZOOM;
  return {
    x: bredde / 2 - (hoved.x + hoved.b / 2) * z,
    y: høyde / 2 - (hoved.y + hoved.h / 2) * z,
    z,
  };
}

/** Utsnittet som legger en klasse midt i lerretet, på en skala der egenskapene kan leses. */
export function sentrertPå(mål: Rektangel, bredde: number, høyde: number, zoom: number): Utsnitt {
  const ønsket = Math.min(1, Math.max(zoom, 0.8));
  const passer = Math.min((bredde - 64) / mål.b, (høyde - 64) / mål.h);
  const z = passer < ønsket ? Math.max(0.55, passer) : ønsket;
  /* Høye klasser forankres i toppen, slik at navnet og de første egenskapene alltid er synlige. */
  const y = mål.h * z > høyde - 48 ? 24 - mål.y * z : høyde / 2 - (mål.y + mål.h / 2) * z;
  return { x: bredde / 2 - (mål.x + mål.b / 2) * z, y, z };
}

/** Zoomer rundt et punkt i lerretet, slik at innholdet under punktet ligger i ro. */
export function zoomRundt(utsnitt: Utsnitt, punkt: Punkt, nyZoom: number): Utsnitt {
  const z = begrensZoom(nyZoom);
  const k = z / utsnitt.z;
  return { x: punkt.x - (punkt.x - utsnitt.x) * k, y: punkt.y - (punkt.y - utsnitt.y) * k, z };
}

/* ───────────── Relasjonslinjer ───────────── */

export type Side = "topp" | "bunn" | "venstre" | "høyre";

const NORMAL: Record<Side, Punkt> = {
  topp: { x: 0, y: -1 },
  bunn: { x: 0, y: 1 },
  venstre: { x: -1, y: 0 },
  høyre: { x: 1, y: 0 },
};

/** Lengden symbolet i enden av linjen opptar, slik at linjen starter der symbolet slutter. */
export const SYMBOLLENGDE = { trekant: 14, rombe: 18, pil: 0 } as const;
export type Endesymbol = keyof typeof SYMBOLLENGDE | "ingen";

export interface Linjeende extends Punkt {
  side: Side;
  /** Retningen ut fra kortet, i grader. */
  vinkel: number;
  symbol: Endesymbol;
}

export interface Relasjonslinje {
  nøkkel: string;
  relasjon: SchemaRelation;
  sti: string;
  fra: Linjeende;
  til: Linjeende;
  /** Kontrollpunktene i kurven, fra fra-enden til til-enden. */
  kurve: readonly [Punkt, Punkt, Punkt, Punkt];
  /** Rett avstand mellom endene. */
  spenn: number;
}

/** Tegnbredden i brikkene på linjene, som bruker en skrift med fast bredde. */
const TEGNBREDDE = 5.8;
const brikkebredde = (tekst: string) => tekst.length * TEGNBREDDE + 12;

/**
 * Hvor en brikke med rollenavn eller multiplisitet settes på linjen: så nær enden at den leses
 * sammen med klassen, men uten å havne under kortet.
 */
export function brikkested(linje: Relasjonslinje, ende: "fra" | "til", tekst: string): Punkt {
  const vannrett = linje[ende].side === "venstre" || linje[ende].side === "høyre";
  const avstand = (vannrett ? brikkebredde(tekst) / 2 + 12 : 26) + (ende === "til" ? 12 : 4);
  const andel = Math.min(0.5, Math.max(0.06, avstand / Math.max(linje.spenn, 1)));
  const [p0, p1, p2, p3] = linje.kurve;
  return kubisk(p0, p1, p2, p3, ende === "fra" ? andel : 1 - andel);
}

function velgSider(a: Rektangel, b: Rektangel): [Side, Side] {
  const overX = a.x < b.x + b.b && b.x < a.x + a.b;
  const overY = a.y < b.y + b.h && b.y < a.y + a.h;
  const avstandY = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h));
  const loddrett = !overY && (overX || avstandY >= 40);
  if (loddrett) return a.y < b.y ? ["bunn", "topp"] : ["topp", "bunn"];
  return a.x < b.x ? ["høyre", "venstre"] : ["venstre", "høyre"];
}

const midt = (r: Rektangel): Punkt => ({ x: r.x + r.b / 2, y: r.y + r.h / 2 });

function kantpunkt(r: Rektangel, side: Side, andel: number): Punkt {
  switch (side) {
    case "topp":
      return { x: r.x + r.b * andel, y: r.y };
    case "bunn":
      return { x: r.x + r.b * andel, y: r.y + r.h };
    case "venstre":
      return { x: r.x, y: r.y + r.h * andel };
    case "høyre":
      return { x: r.x + r.b, y: r.y + r.h * andel };
  }
}

function endesymboler(relasjon: SchemaRelation): [Endesymbol, Endesymbol] {
  if (relasjon.type === "arv") return ["ingen", "trekant"];
  if (relasjon.type === "assosiasjon") return ["ingen", relasjon.toveis ? "ingen" : "pil"];
  return ["rombe", "pil"];
}

const lengde = (symbol: Endesymbol) => (symbol === "ingen" ? 0 : SYMBOLLENGDE[symbol]);

function kubisk(p0: Punkt, p1: Punkt, p2: Punkt, p3: Punkt, t: number): Punkt {
  const u = 1 - t;
  return {
    x: u ** 3 * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t ** 3 * p3.x,
    y: u ** 3 * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t ** 3 * p3.y,
  };
}

export function relasjonslinjer(diagram: SchemaDiagram, visFelles: boolean): Relasjonslinje[] {
  const rektangler = diagramrektangler(diagram, visFelles);
  const kandidater = diagramrelasjoner(diagram, visFelles).flatMap((relasjon, indeks) => {
    const a = rektangler.get(relasjon.fra);
    const b = rektangler.get(relasjon.til);
    if (!a || !b) return [];
    const [sideA, sideB] = velgSider(a, b);
    return [{ relasjon, indeks, a, b, sideA, sideB }];
  });

  /* Flere linjer inn på samme side fordeles jevnt, sortert etter hvor den andre enden ligger. */
  const plasser = new Map<string, { nøkkel: string; sortering: number }[]>();
  const meld = (node: string, side: Side, nøkkel: string, annen: Rektangel) => {
    const liste = plasser.get(`${node}/${side}`) ?? [];
    const m = midt(annen);
    liste.push({ nøkkel, sortering: side === "topp" || side === "bunn" ? m.x : m.y });
    plasser.set(`${node}/${side}`, liste);
  };
  for (const k of kandidater) {
    meld(k.relasjon.fra, k.sideA, `${k.indeks}/fra`, k.b);
    meld(k.relasjon.til, k.sideB, `${k.indeks}/til`, k.a);
  }
  const andel = (node: string, side: Side, nøkkel: string) => {
    const liste = [...(plasser.get(`${node}/${side}`) ?? [])].sort(
      (x, y) => x.sortering - y.sortering,
    );
    const plass = liste.findIndex((p) => p.nøkkel === nøkkel);
    return (plass + 1) / (liste.length + 1);
  };

  return kandidater.map(({ relasjon, indeks, a, b, sideA, sideB }) => {
    const [symbolFra, symbolTil] = endesymboler(relasjon);
    const p0 = kantpunkt(a, sideA, andel(relasjon.fra, sideA, `${indeks}/fra`));
    const p3 = kantpunkt(b, sideB, andel(relasjon.til, sideB, `${indeks}/til`));
    const nA = NORMAL[sideA];
    const nB = NORMAL[sideB];
    const start = { x: p0.x + nA.x * lengde(symbolFra), y: p0.y + nA.y * lengde(symbolFra) };
    const slutt = { x: p3.x + nB.x * lengde(symbolTil), y: p3.y + nB.y * lengde(symbolTil) };
    const spenn = Math.hypot(slutt.x - start.x, slutt.y - start.y);
    const drag = Math.max(28, Math.min(140, spenn * 0.42));
    const c1 = { x: start.x + nA.x * drag, y: start.y + nA.y * drag };
    const c2 = { x: slutt.x + nB.x * drag, y: slutt.y + nB.y * drag };
    const vinkel = (normal: Punkt) => (Math.atan2(normal.y, normal.x) * 180) / Math.PI;
    return {
      nøkkel: `${relasjon.fra}-${relasjon.til}-${indeks}`,
      relasjon,
      sti: `M${start.x},${start.y} C${c1.x},${c1.y} ${c2.x},${c2.y} ${slutt.x},${slutt.y}`,
      fra: { ...p0, side: sideA, vinkel: vinkel(nA), symbol: symbolFra },
      til: { ...p3, side: sideB, vinkel: vinkel(nB), symbol: symbolTil },
      kurve: [start, c1, c2, slutt],
      spenn,
    };
  });
}

/* ───────────── Kobling fra egenskap til kodeliste ───────────── */

/**
 * Buen fra en attributtrad til kodelisten den henter verdier fra. Ligger kortene side om side går
 * buen mellom kantene som vender mot hverandre; står de over hverandre går den ut på høyre side.
 */
export function koblingslinje(fra: Rektangel, fraY: number, til: Rektangel, tilY: number): string {
  const tilHøyre = til.x >= fra.x + fra.b;
  const tilVenstre = til.x + til.b <= fra.x;
  if (!tilHøyre && !tilVenstre) {
    const start = fra.x + fra.b;
    const slutt = til.x + til.b;
    const ut = Math.max(start, slutt) + 70;
    return `M${start},${fraY} C${ut},${fraY} ${ut},${tilY} ${slutt},${tilY}`;
  }
  const start = tilHøyre ? fra.x + fra.b : fra.x;
  const slutt = tilHøyre ? til.x : til.x + til.b;
  const drag = Math.max(40, Math.abs(slutt - start) / 2) * (tilHøyre ? 1 : -1);
  return `M${start},${fraY} C${start + drag},${fraY} ${slutt - drag},${tilY} ${slutt},${tilY}`;
}

/**
 * Utsnittet som viser klassen i fokus sammen med naboene, når de får plass på lesbar skala.
 * Ellers sentreres klassen alene.
 */
export function sentrertMed(
  klasse: Rektangel,
  naboer: readonly Rektangel[],
  bredde: number,
  høyde: number,
  zoom: number,
): Utsnitt {
  if (naboer.length === 0) return sentrertPå(klasse, bredde, høyde, zoom);
  const samlet = omriss([klasse, ...naboer]);
  const passer = Math.min((bredde - 64) / samlet.b, (høyde - 64) / samlet.h);
  if (passer < MINSTE_LESBARE_ZOOM) return sentrertPå(klasse, bredde, høyde, zoom);
  const z = Math.min(passer, Math.min(1, Math.max(zoom, 0.8)));
  return {
    x: bredde / 2 - (samlet.x + samlet.b / 2) * z,
    y: høyde / 2 - (samlet.y + samlet.h / 2) * z,
    z,
  };
}
