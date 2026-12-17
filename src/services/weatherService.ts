import { SCENARIOTID } from "@/data/scenarios/hjelpere";
import type { Tidssteg } from "@/lib/tidslinje";

export type Værmodus = "tørke" | "styrtregn" | "live";

export const VÆRMODUSER: readonly { id: Værmodus; navn: string; kort: string }[] = [
  { id: "tørke", navn: "Scenariovær: Tørke & skogbrann (dummy)", kort: "Tørke/Brann (dummy)" },
  { id: "styrtregn", navn: "Scenariovær: Styrtregn & flomfare (dummy)", kort: "Styrtregn (dummy)" },
  { id: "live", navn: "Live vær nå (Open-Meteo)", kort: "Live nå (Open-Meteo)" },
];

/** Ett timesteg. Vindretning er meteorologisk: retningen vinden blåser fra, i grader. */
export interface Værtime {
  tid: string;
  temperatur: number;
  luftfuktighet: number;
  vind: number;
  vindkast: number;
  vindretning: number;
  skydekke: number;
  /** Nedbør i timen som ender på `tid`, i mm. */
  nedbør: number;
}

export interface Værserie {
  modus: Værmodus;
  kilde: string;
  timer: readonly Værtime[];
  /** Indeksen til T+0. Timene før er historikk, timene etter er prognose. */
  nåIndeks: number;
}

export const HISTORIKK_TIMER = 72;
export const PROGNOSE_TIMER = 24;

export const NEDBØRSPERIODER = [1, 6, 24, 72] as const;
export type Nedbørsperiode = (typeof NEDBØRSPERIODER)[number];

const TIME_MS = 3_600_000;
const en = (tall: number) => Math.round(tall * 10) / 10;
const mellom = (fra: number, til: number, andel: number) => fra + (til - fra) * andel;

type Verdier = Omit<Værtime, "tid">;

function serie(
  modus: Værmodus,
  kilde: string,
  nå: string,
  verdierFor: (timerFraNå: number) => Verdier,
): Værserie {
  const start = Date.parse(nå);
  const timer: Værtime[] = [];
  for (let k = -HISTORIKK_TIMER; k <= PROGNOSE_TIMER; k += 1) {
    const v = verdierFor(k);
    timer.push({
      tid: new Date(start + k * TIME_MS).toISOString(),
      temperatur: en(v.temperatur),
      luftfuktighet: Math.round(v.luftfuktighet),
      vind: en(v.vind),
      vindkast: en(v.vindkast),
      vindretning: Math.round(v.vindretning),
      skydekke: Math.round(v.skydekke),
      nedbør: en(v.nedbør),
    });
  }
  return { modus, kilde, timer, nåIndeks: HISTORIKK_TIMER };
}

/** Timene brukeren har fastsatt for tørkescenarioet: T+0, +1t og +3t. */
const TØRKE_FASTE: Record<number, Verdier> = {
  0: {
    temperatur: 26,
    luftfuktighet: 28,
    vind: 7.5,
    vindkast: 11.2,
    vindretning: 30,
    skydekke: 10,
    nedbør: 0,
  },
  1: {
    temperatur: 27,
    luftfuktighet: 24,
    vind: 9.2,
    vindkast: 13.8,
    vindretning: 38,
    skydekke: 10,
    nedbør: 0,
  },
  3: {
    temperatur: 25,
    luftfuktighet: 22,
    vind: 10.8,
    vindkast: 16.2,
    vindretning: 45,
    skydekke: 10,
    nedbør: 0,
  },
};

function tørkeverdier(k: number): Verdier {
  const fast = TØRKE_FASTE[k];
  if (fast) return fast;
  const en1 = TØRKE_FASTE[1];
  const tre = TØRKE_FASTE[3];
  if (k === 2 && en1 && tre)
    return {
      temperatur: mellom(en1.temperatur, tre.temperatur, 0.5),
      luftfuktighet: mellom(en1.luftfuktighet, tre.luftfuktighet, 0.5),
      vind: mellom(en1.vind, tre.vind, 0.5),
      vindkast: mellom(en1.vindkast, tre.vindkast, 0.5),
      vindretning: mellom(en1.vindretning, tre.vindretning, 0.5),
      skydekke: 10,
      nedbør: 0,
    };
  if (k > 3) {
    /* Kvelden: vinden løyer, lufta kjølner og fuktigheten stiger. */
    const etter = k - 3;
    const vind = Math.max(4, 10.8 - etter * 0.45);
    return {
      temperatur: Math.max(14, 25 - etter * 0.7),
      luftfuktighet: Math.min(62, 22 + etter * 2.2),
      vind,
      vindkast: vind * 1.5,
      vindretning: 45,
      skydekke: 10,
      nedbør: 0,
    };
  }
  /* De tre tørre døgnene før hendelsen: døgnsvingning med varmest og mest vind om ettermiddagen. */
  const døgn = Math.cos((k / 24) * 2 * Math.PI);
  const temperatur = 19 + 7 * døgn;
  const vind = 4.5 + 3 * døgn;
  return {
    temperatur,
    luftfuktighet: 28 + (26 - temperatur) * 3.2,
    vind,
    vindkast: vind * 1.49,
    vindretning: 30 + 10 * Math.sin(k / 7),
    skydekke: 10 + 5 * Math.sin(k / 5),
    nedbør: 0,
  };
}

export const tørkeserie = (nå: string = SCENARIOTID): Værserie =>
  serie("tørke", "Scenariovær", nå, tørkeverdier);

/* Nedbørsforløpet gir 14 mm siste time, 34 mm på 6 timer, 58 mm på 24 timer og 86 mm på 72 timer. */
const STYRTREGN_6_TIL_23 = [1, 1.5, 1.5];
const STYRTREGN_24_TIL_71 = [1, 1, 0.5, 0, 0.5, 0.5];
const STYRTREGN_PROGNOSE = [9, 6, 4, 3, 2, 1.5, 1, 1, 0.5, 0.5];

function styrtregnnedbør(k: number): number {
  if (k > 0) return STYRTREGN_PROGNOSE[k - 1] ?? 0.2;
  const siden = -k;
  if (siden === 0) return 14;
  if (siden <= 5) return 4;
  if (siden <= 23) return STYRTREGN_6_TIL_23[(siden - 6) % 3] ?? 0;
  if (siden <= 71) return STYRTREGN_24_TIL_71[(siden - 24) % 6] ?? 0;
  return 0;
}

function styrtregnverdier(k: number): Verdier {
  const nedbør = styrtregnnedbør(k);
  /* Vinden tar seg opp inn mot bygen og holder seg de første prognosetimene. */
  const vind =
    k >= 0
      ? Math.max(5, 8.5 + Math.min(k, 3) * 0.35 - Math.max(0, k - 3) * 0.3)
      : Math.max(4.5, 8.5 + k * 0.08);
  return {
    temperatur: 13 + 1.5 * Math.cos((k / 24) * 2 * Math.PI),
    luftfuktighet: k >= -24 ? 94 : 88,
    vind,
    vindkast: vind * (13 / 8.5),
    vindretning: 135 + Math.max(-10, Math.min(k, 6)) * 1.5,
    skydekke: k >= -30 ? 100 : 90,
    nedbør,
  };
}

export const styrtregnserie = (nå: string = SCENARIOTID): Værserie =>
  serie("styrtregn", "Scenariovær", nå, styrtregnverdier);

export const scenarioserie = (modus: Exclude<Værmodus, "live">): Værserie =>
  modus === "tørke" ? tørkeserie() : styrtregnserie();

/* ───────────── Oppslag ───────────── */

/** Hele timer fram fra T+0 for et tidssteg. «Sammenlign alle» leses som nåsituasjonen. */
export const timerFor = (tidssteg: Tidssteg): 0 | 1 | 3 =>
  tidssteg === "+1t" ? 1 : tidssteg === "+3t" ? 3 : 0;

export const indeksFor = (s: Værserie, tidssteg: Tidssteg): number =>
  Math.min(s.nåIndeks + timerFor(tidssteg), s.timer.length - 1);

const TOM_TIME: Værtime = {
  tid: SCENARIOTID,
  temperatur: 0,
  luftfuktighet: 0,
  vind: 0,
  vindkast: 0,
  vindretning: 0,
  skydekke: 0,
  nedbør: 0,
};

export const værVed = (s: Værserie, tidssteg: Tidssteg): Værtime =>
  s.timer[indeksFor(s, tidssteg)] ?? TOM_TIME;

/** Sum nedbør i mm for de `periode` siste timene til og med `indeks`. */
export function akkumulert(s: Værserie, periode: number, indeks: number): number {
  const fra = Math.max(0, indeks - periode + 1);
  return en(s.timer.slice(fra, indeks + 1).reduce((sum, t) => sum + t.nedbør, 0));
}

export const akkumulertVed = (s: Værserie, periode: Nedbørsperiode, tidssteg: Tidssteg): number =>
  akkumulert(s, periode, indeksFor(s, tidssteg));

/** Retningen vinden blåser mot: meteorologisk vindretning snudd 180°. */
export const nedstrøms = (vindretning: number): number => (((vindretning + 180) % 360) + 360) % 360;

const HIMMELRETNINGER = [
  "N",
  "NNØ",
  "NØ",
  "ØNØ",
  "Ø",
  "ØSØ",
  "SØ",
  "SSØ",
  "S",
  "SSV",
  "SV",
  "VSV",
  "V",
  "VNV",
  "NV",
  "NNV",
] as const;

export const himmelretning = (grader: number): string =>
  HIMMELRETNINGER[Math.round((((grader % 360) + 360) % 360) / 22.5) % 16] ?? "N";

/* ───────────── Live vær fra Open-Meteo ───────────── */

/** Stedet live vær hentes for. Hvert scenariosett har sitt eget. */
export interface Værsted {
  navn: string;
  breddegrad: number;
  lengdegrad: number;
}

export const åpenMeteoUrl = ({ breddegrad, lengdegrad }: Værsted): string =>
  `https://api.open-meteo.com/v1/forecast?latitude=${breddegrad}&longitude=${lengdegrad}&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,wind_direction_10m,wind_gusts_10m,cloud_cover&hourly=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,wind_direction_10m,wind_gusts_10m,cloud_cover&past_days=3&forecast_days=2&wind_speed_unit=ms&timezone=Europe%2FOslo`;

const FELT = {
  temperatur: "temperature_2m",
  luftfuktighet: "relative_humidity_2m",
  nedbør: "precipitation",
  vind: "wind_speed_10m",
  vindretning: "wind_direction_10m",
  vindkast: "wind_gusts_10m",
  skydekke: "cloud_cover",
} as const satisfies Record<keyof Verdier, string>;

const erObjekt = (verdi: unknown): verdi is Record<string, unknown> =>
  typeof verdi === "object" && verdi !== null;

const tall = (verdi: unknown): number =>
  typeof verdi === "number" && Number.isFinite(verdi) ? verdi : 0;

/**
 * Gjør et svar fra Open-Meteo om til en værserie med 72 timer historikk og 24 timer prognose rundt
 * inneværende time. Kaster en feil når svaret ikke har formen som trengs.
 */
export function tolkÅpenMeteo(svar: unknown): Værserie {
  if (!erObjekt(svar) || !erObjekt(svar["hourly"]) || !erObjekt(svar["current"]))
    throw new Error("Uventet svar fra Open-Meteo");
  const timevis = svar["hourly"];
  const nå = svar["current"];
  const tider = timevis["time"];
  const nåtid = nå["time"];
  if (!Array.isArray(tider) || typeof nåtid !== "string")
    throw new Error("Open-Meteo-svaret mangler tidspunkter");

  const kolonne = (felt: string): unknown[] => {
    const verdier = timevis[felt];
    if (!Array.isArray(verdier) || verdier.length !== tider.length)
      throw new Error(`Open-Meteo-svaret mangler ${felt}`);
    return verdier;
  };
  const kolonner = {
    temperatur: kolonne(FELT.temperatur),
    luftfuktighet: kolonne(FELT.luftfuktighet),
    nedbør: kolonne(FELT.nedbør),
    vind: kolonne(FELT.vind),
    vindretning: kolonne(FELT.vindretning),
    vindkast: kolonne(FELT.vindkast),
    skydekke: kolonne(FELT.skydekke),
  };

  /* Tidspunktene er lokal tid uten sone og sorterer derfor riktig som tekst. */
  let nåIndeks = -1;
  tider.forEach((tid, i) => {
    if (typeof tid === "string" && tid <= nåtid) nåIndeks = i;
  });
  if (nåIndeks < 0) throw new Error("Open-Meteo-svaret dekker ikke inneværende time");

  const fra = Math.max(0, nåIndeks - HISTORIKK_TIMER);
  const til = Math.min(tider.length - 1, nåIndeks + PROGNOSE_TIMER);
  const timer: Værtime[] = [];
  for (let i = fra; i <= til; i += 1)
    timer.push({
      tid: String(tider[i]),
      temperatur: en(tall(kolonner.temperatur[i])),
      luftfuktighet: Math.round(tall(kolonner.luftfuktighet[i])),
      vind: en(tall(kolonner.vind[i])),
      vindkast: en(tall(kolonner.vindkast[i])),
      vindretning: Math.round(tall(kolonner.vindretning[i])),
      skydekke: Math.round(tall(kolonner.skydekke[i])),
      nedbør: en(tall(kolonner.nedbør[i])),
    });

  /* T+0 viser sanntidsmålingen; timesnedbøren beholdes så akkumuleringen stemmer med timeserien. */
  const indeks = nåIndeks - fra;
  const time = timer[indeks];
  if (time)
    timer[indeks] = {
      ...time,
      tid: nåtid,
      temperatur: en(tall(nå[FELT.temperatur])),
      luftfuktighet: Math.round(tall(nå[FELT.luftfuktighet])),
      vind: en(tall(nå[FELT.vind])),
      vindkast: en(tall(nå[FELT.vindkast])),
      vindretning: Math.round(tall(nå[FELT.vindretning])),
      skydekke: Math.round(tall(nå[FELT.skydekke])),
    };
  return { modus: "live", kilde: "Open-Meteo", timer, nåIndeks: indeks };
}

export async function hentLivevær(sted: Værsted, signal?: AbortSignal): Promise<Værserie> {
  const svar = await fetch(åpenMeteoUrl(sted), signal ? { signal } : {});
  if (!svar.ok) throw new Error(`Open-Meteo svarte ${svar.status}`);
  return tolkÅpenMeteo(await svar.json());
}
