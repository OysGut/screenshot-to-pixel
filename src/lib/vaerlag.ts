import type * as GeoJSON from "geojson";

import type { Tidssteg } from "@/lib/tidslinje";
import {
  akkumulert,
  nedstrøms,
  timerFor,
  type Nedbørsperiode,
  type Værserie,
  type Værtime,
} from "@/services/weatherService";

/* ───────────── Geometri ───────────── */

const METER_PER_GRAD = 111_320;
const rad = (grader: number) => (grader * Math.PI) / 180;

/** Punktet `meter` unna `origo` i kompassretningen `retning` (0° = nord, 90° = øst). */
export function forflyttet(
  origo: GeoJSON.Position,
  retning: number,
  meter: number,
): GeoJSON.Position {
  const lengde = origo[0] ?? 0;
  const bredde = origo[1] ?? 0;
  return [
    lengde + (meter * Math.sin(rad(retning))) / (METER_PER_GRAD * Math.cos(rad(bredde))),
    bredde + (meter * Math.cos(rad(retning))) / METER_PER_GRAD,
  ];
}

/** Kompassretning og avstand i meter fra `fra` til `til`. */
export function peiling(fra: GeoJSON.Position, til: GeoJSON.Position) {
  const bredde = fra[1] ?? 0;
  const øst = ((til[0] ?? 0) - (fra[0] ?? 0)) * METER_PER_GRAD * Math.cos(rad(bredde));
  const nord = ((til[1] ?? 0) - bredde) * METER_PER_GRAD;
  return {
    retning: ((Math.atan2(øst, nord) * 180) / Math.PI + 360) % 360,
    meter: Math.hypot(øst, nord),
  };
}

const vinkelavvik = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

/* ───────────── Vind- og spredningsvifte ───────────── */

/** Halv åpningsvinkel per tidssteg: usikkerheten vokser med prognosehorisonten. */
export const VINDSEKTOR_HALVVINKEL: Record<0 | 1 | 3, number> = { 0: 12, 1: 20, 3: 28 };
export const KJERNE_HALVVINKEL = 12;
/** Hvor langt nedstrøms sektoren tegnes, i meter. */
export const VINDSEKTOR_REKKEVIDDE: Record<0 | 1 | 3, number> = { 0: 3000, 1: 5000, 3: 6500 };
const KJERNEANDEL = 0.6;

export interface Vindsektor {
  timer: 0 | 1 | 3;
  kjerne: boolean;
  /** Retningen sektoren peker, altså dit vinden blåser. */
  retning: number;
  halvvinkel: number;
  rekkevidde: number;
  origo: GeoJSON.Position;
  ring: GeoJSON.Position[];
  etikett: string | null;
  etikettpunkt: GeoJSON.Position;
}

const stegnavn = (timer: 0 | 1 | 3) => (timer === 0 ? "T+0" : `+${timer}t`);

function sektor(
  origo: GeoJSON.Position,
  retning: number,
  halvvinkel: number,
  rekkevidde: number,
  timer: 0 | 1 | 3,
  kjerne: boolean,
  medEtikett: boolean,
): Vindsektor {
  const ring: GeoJSON.Position[] = [origo];
  for (let v = -halvvinkel; v <= halvvinkel; v += 2)
    ring.push(forflyttet(origo, retning + v, rekkevidde));
  ring.push(origo);
  return {
    timer,
    kjerne,
    retning,
    halvvinkel,
    rekkevidde,
    origo,
    ring,
    etikett: medEtikett ? `Vindsektor ${stegnavn(timer)} (±${halvvinkel}° usikkerhet)` : null,
    etikettpunkt: forflyttet(origo, retning, rekkevidde),
  };
}

/**
 * Sektorene som tegnes fra hendelsens punkt. Nåsituasjonen viser bare kjernen (±12°); en prognose
 * viser kjernen og en ytre usikkerhetsvifte, og «Sammenlign alle» viser begge prognoseviftene.
 */
export function vindsektorer(
  origo: GeoJSON.Position,
  s: Værserie,
  tidssteg: Tidssteg,
): Vindsektor[] {
  const retningVed = (timer: 0 | 1 | 3) =>
    nedstrøms(s.timer[Math.min(s.nåIndeks + timer, s.timer.length - 1)]?.vindretning ?? 0);
  const ytre = (timer: 1 | 3) =>
    sektor(
      origo,
      retningVed(timer),
      VINDSEKTOR_HALVVINKEL[timer],
      VINDSEKTOR_REKKEVIDDE[timer],
      timer,
      false,
      true,
    );
  const kjerne = (timer: 0 | 1 | 3, medEtikett: boolean) =>
    sektor(
      origo,
      retningVed(timer),
      KJERNE_HALVVINKEL,
      timer === 0 ? VINDSEKTOR_REKKEVIDDE[0] : VINDSEKTOR_REKKEVIDDE[timer] * KJERNEANDEL,
      timer,
      true,
      medEtikett,
    );
  if (tidssteg === "alle") return [ytre(3), ytre(1), kjerne(0, false)];
  const timer = timerFor(tidssteg);
  return timer === 0 ? [kjerne(0, true)] : [ytre(timer), kjerne(timer, false)];
}

/** Ligger punktet i le, altså inne i sektoren nedstrøms for hendelsen? */
export function iLe(s: Vindsektor, punkt: GeoJSON.Position): boolean {
  const { retning, meter } = peiling(s.origo, punkt);
  return meter <= s.rekkevidde && vinkelavvik(retning, s.retning) <= s.halvvinkel;
}

/* ───────────── Akkumulert nedbør: isohyeter ───────────── */

/** Under disse mengdene regnes nedbøren som ufarlig og skjules i terskelmodus. */
export const NEDBØRSTERSKEL: Record<Nedbørsperiode, number> = { 1: 5, 6: 15, 24: 20, 72: 40 };
export const GULT_VARSEL_MM = 30;
export const FLOMTERSKEL_MM = 50;

/** Sentrum for nedbørscellen i Ringerike-scenariet: Randselva mellom Hønefoss og Hval. */
export const NEDBØRSSENTRUM: GeoJSON.Position = [10.305, 60.186];
const CELLERADIUS_M = 4500;
/** Cellekjernen får litt mer nedbør enn målepunktet. */
const KJERNEFAKTOR = 1.08;
const NIVÅANDELER = [0.15, 0.4, 0.72, 1];

const pentNivå = (mm: number, ned = false) => {
  const steg = mm < 7.5 ? 1 : 5;
  return (ned ? Math.floor(mm / steg) : Math.round(mm / steg)) * steg;
};

export interface Isohyet {
  mm: number;
  ring: GeoJSON.Position[];
  etikettpunkt: GeoJSON.Position;
}

/** Konturnivåene i mm for en akkumulert mengde, fra ytterst til innerst. */
export function isohyetnivåer(
  total: number,
  periode: Nedbørsperiode,
  kunOverTerskel: boolean,
): number[] {
  const topp = total * KJERNEFAKTOR;
  const nivåer = NIVÅANDELER.map((andel) => pentNivå(topp * andel, andel === 1)).filter(
    (mm) => mm > 0,
  );
  const terskel = kunOverTerskel ? NEDBØRSTERSKEL[periode] : 0;
  return [...new Set(nivåer)].filter((mm) => mm >= terskel && mm <= topp);
}

/**
 * Kontursoner rundt nedbørscellen. Feltet er skjematisk: mengden avtar jevnt ut fra cellekjernen,
 * skalert etter den akkumulerte nedbøren i punktet.
 */
export function isohyeter(
  total: number,
  periode: Nedbørsperiode,
  kunOverTerskel: boolean,
  sentrum: GeoJSON.Position = NEDBØRSSENTRUM,
): Isohyet[] {
  const topp = total * KJERNEFAKTOR;
  return isohyetnivåer(total, periode, kunOverTerskel).map((mm) => {
    const radius = CELLERADIUS_M * Math.sqrt(Math.max(Math.log(topp / mm), 0.02));
    const ring: GeoJSON.Position[] = [];
    for (let v = 0; v <= 360; v += 6) {
      const bukting = 1 + 0.12 * Math.sin(rad(3 * v + 50)) + 0.07 * Math.cos(rad(5 * v));
      /* Cellen er strukket langs dalføret, fra sørvest mot nordøst. */
      const strekk = 1 + 0.28 * Math.cos(rad(2 * (v - 35)));
      ring.push(forflyttet(sentrum, v, radius * bukting * strekk));
    }
    return { mm, ring, etikettpunkt: ring[0] ?? sentrum };
  });
}

/* ───────────── Operative terskler ───────────── */

export type Lysstatus = "grønn" | "gul" | "rød";

export interface Terskelstatus {
  status: Lysstatus;
  tekst: string;
}

export const DRONE_GRENSE_MS = 10;
export const DRONE_FLYFORBUD_MS = 14;

export function dronestatus(vindkast: number): Terskelstatus {
  if (vindkast > DRONE_FLYFORBUD_MS) return { status: "rød", tekst: "Flyforbud" };
  if (vindkast >= DRONE_GRENSE_MS) return { status: "gul", tekst: "Grense" };
  return { status: "grønn", tekst: "Flyvær" };
}

export const HELIKOPTER_GRENSE_MS = 15;
export const HELIKOPTER_FLYFORBUD_MS = 20;

export function helikopterstatus(t: Værtime): Terskelstatus {
  const tettSkydekke = t.skydekke >= 95;
  if (t.vindkast > HELIKOPTER_FLYFORBUD_MS) return { status: "rød", tekst: "Flyforbud · vindkast" };
  if (tettSkydekke && t.nedbør >= 4) return { status: "rød", tekst: "Flyforbud · sikt og nedbør" };
  if (t.vindkast >= HELIKOPTER_GRENSE_MS) return { status: "gul", tekst: "Grense · vindkast" };
  if (tettSkydekke || t.nedbør >= 2) return { status: "gul", tekst: "Grense · skydekke/nedbør" };
  return { status: "grønn", tekst: "Flyvær" };
}

export function hendelsesrisiko(t: Værtime, nedbør24t: number): Terskelstatus {
  if (nedbør24t >= FLOMTERSKEL_MM)
    return { status: "rød", tekst: "Overvann / skredfare (akkumulert nedbør over terskel)" };
  if (nedbør24t >= GULT_VARSEL_MM)
    return { status: "gul", tekst: "Overvann / skredfare (akkumulert nedbør over gult varsel)" };
  if (t.luftfuktighet < 30 && t.vind >= 8)
    return { status: "rød", tekst: "Brannspredning (vind + lav luftfuktighet)" };
  if (t.luftfuktighet < 40 && t.vind >= 5)
    return { status: "gul", tekst: "Brannspredning (vind + lav luftfuktighet)" };
  return { status: "grønn", tekst: "Ingen værdrevet risiko over terskel" };
}

/* ───────────── Nedbørsgraf ───────────── */

export interface Grafpunkt {
  tid: string;
  nedbør: number;
  sum: number;
}

/** Time for time og løpende sum for de `timer` siste timene til og med `indeks`. */
export function nedbørsforløp(s: Værserie, timer: number, indeks: number): Grafpunkt[] {
  const fra = Math.max(0, indeks - timer + 1);
  return s.timer.slice(fra, indeks + 1).map((t, i) => ({
    tid: t.tid,
    nedbør: t.nedbør,
    sum: akkumulert(s, i + 1, fra + i),
  }));
}

const desimal = (tall: number) =>
  tall.toLocaleString("nb-NO", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const heltall = (tall: number) => Math.round(tall).toLocaleString("nb-NO");

export const formaterVind = (ms: number) => `${desimal(ms)} m/s`;

/** Kort oppsummering til Vær-knappen: nedbør når nedbørslaget viser noe, ellers vind og temperatur. */
export function knappesammendrag(
  t: Værtime,
  nedbør: { på: boolean; mm: number; periode: Nedbørsperiode },
): { type: "nedbør" | "vind"; tekst: string } {
  if (nedbør.på && nedbør.mm > 0)
    return { type: "nedbør", tekst: `${heltall(nedbør.mm)} mm/${nedbør.periode}t` };
  return { type: "vind", tekst: `${formaterVind(t.vind)} · ${heltall(t.temperatur)}°` };
}

/* ───────────── Det kartet tegner ───────────── */

export interface Værkartlag {
  sektorer: readonly Vindsektor[];
  /** Tilleggslinje på viftens etikett, f.eks. at et sårbart objekt ligger i le. */
  sektormerknad: string | null;
  isohyeter: readonly Isohyet[];
  /** Prognosehorisonten styrer dempingen: lenger fram gir lavere metning. */
  timer: 0 | 1 | 3;
}

/* ───────────── Hovedbryter for værvisningen ───────────── */

export interface Værlagvalg {
  vind: boolean;
  vifte: boolean;
  nedbør: boolean;
}

/** Underlagene som slås på når været skrus på uten at noe underlag var valgt. */
export const STANDARD_VÆRLAG: Værlagvalg = { vind: true, vifte: true, nedbør: false };

const INGEN_VÆRLAG: Værlagvalg = { vind: false, vifte: false, nedbør: false };

/** Det som faktisk tegnes i kartet: med hovedbryteren av er alle værlag borte. */
export function synligeVærlag(aktivert: boolean, valg: Værlagvalg): Værlagvalg {
  return aktivert ? valg : INGEN_VÆRLAG;
}

/** Underlagene når været skrus på igjen: de sist valgte, ellers vindstrømmer og spredningsvifte. */
export function værlagVedPåslag(valg: Værlagvalg): Værlagvalg {
  return valg.vind || valg.vifte || valg.nedbør ? valg : STANDARD_VÆRLAG;
}
