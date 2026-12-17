import type * as GeoJSON from "geojson";

import {
  AKTØR,
  FARGEKODE_BYGG,
  POSISJONSKVALITET,
  STATUS,
  TYPE_ANNEN_RESSURS,
  TYPE_DRONE,
  TYPE_EKSPERT,
  TYPE_FARESONE,
  TYPE_KONTEKST,
  TYPE_OBJECT,
  TYPE_REFERANSESYSTEM,
  TYPE_ROLLE,
  TYPE_RUTE,
  TYPE_TILTAKSLOKASJON,
  TYPE_TRANSPORTMIDDEL,
  etikett,
  finnKodeverdi,
  type Kodeliste,
} from "@/data/codelists";
import { DUMMYMERKE, erDummy, medDummy, utenDummy } from "@/lib/dummy";
import { hendelsestall } from "@/lib/generalisering";
import { avstandMeter, observasjonerFor, observasjonskilde } from "@/lib/observasjonskjede";
import {
  alleKoordinater,
  hendelsestype,
  kodelisteFor,
  ressurstype,
  vurderingFor,
  type Perspektiv,
  type Vurdering,
} from "@/lib/situasjonsbilde";
import {
  HELIKOPTER_FLYFORBUD_MS,
  HELIKOPTER_GRENSE_MS,
  dronestatus,
  iLe,
  peiling,
  type Vindsektor,
} from "@/lib/vaerlag";
import type {
  FargekodeBygg,
  Hendelse,
  Kontekst,
  LokaltReferansesystem,
  Objekt,
  Objektgruppe,
  Ressurs,
  SammensattHendelse,
  Scenario,
  Tiltakslokasjon,
} from "@/types/geografiskeHendelser";

/* ───────────── Avstand, retning og ETA ───────────── */

const KOMPASS = ["N", "NØ", "Ø", "SØ", "S", "SV", "V", "NV"] as const;
export type Kompassretning = (typeof KOMPASS)[number];

/** Åttedelt kompassretning for en peiling i grader (0° = nord, 90° = øst). */
export const kompassretning = (grader: number): Kompassretning =>
  KOMPASS[Math.round((((grader % 360) + 360) % 360) / 45) % 8] ?? "N";

export interface Avstand {
  meter: number;
  /** Retningen fra utgangspunktet til treffet. */
  retning: Kompassretning;
}

/** Luftlinje (Haversine) og kompassretning fra `fra` til `til`. */
export const avstandOgRetning = (fra: GeoJSON.Position, til: GeoJSON.Position): Avstand => ({
  meter: avstandMeter(fra, til),
  retning: kompassretning(peiling(fra, til).retning),
});

const desimal = new Intl.NumberFormat("nb-NO", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export const formaterMeter = (meter: number): string =>
  meter < 1000 ? `${Math.round(meter / 10) * 10} m` : `${desimal.format(meter / 1000)} km`;

export const formaterAvstand = (a: Avstand): string =>
  a.meter < 25 ? "på stedet" : `${formaterMeter(a.meter)} ${a.retning}`;

/** Grove operative hastigheter. Kjøretøy følger vei, så luftlinjen ganges med en veifaktor. */
export const KJØRETØY_KMT = 55;
export const VEIFAKTOR = 1.3;
export const HELIKOPTER_KMT = 180;
export const DRONE_KMT = 45;

type Framkomst = "vei" | "helikopter" | "drone" | null;

function framkomst(ressurs: Ressurs): Framkomst {
  switch (ressurs.ressursType) {
    case "Transportmiddel":
      return ressurs.type === "helikopterMedLift" ||
        ressurs.type === "helikopterUtenLift" ||
        ressurs.type === "fly"
        ? "helikopter"
        : "vei";
    case "Drone":
      return "drone";
    case "Depot":
      return null;
    case "Personell":
    case "AnnenRessurs":
      return "vei";
  }
}

/** Grov ankomsttid i hele minutter (minst 1). null for ressurser som ikke flytter seg. */
export function etaMinutter(ressurs: Ressurs, meter: number): number | null {
  const måte = framkomst(ressurs);
  if (!måte) return null;
  const km = meter / 1000;
  const timer =
    måte === "vei"
      ? (km * VEIFAKTOR) / KJØRETØY_KMT
      : km / (måte === "helikopter" ? HELIKOPTER_KMT : DRONE_KMT);
  return Math.max(1, Math.round(timer * 60));
}

export const formaterEta = (minutter: number): string =>
  minutter < 60
    ? `~${minutter} min`
    : `~${Math.floor(minutter / 60)} t ${String(minutter % 60).padStart(2, "0")} min`;

/* ───────────── Vær: vindgrense for drone og helikopter ───────────── */

export interface Vindgrense {
  status: "gul" | "rød";
  tekst: string;
}

/** Varsel når vindkastene på valgt tidssteg er over terskelen for ressursens luftfartøy. */
export function vindgrense(ressurs: Ressurs, vindkast: number): Vindgrense | null {
  const måte = framkomst(ressurs);
  if (måte === "drone" && ressurs.ressursType === "Drone" && ressurs.dronetype === "droneLuft") {
    const { status, tekst } = dronestatus(vindkast);
    return status === "grønn" ? null : { status, tekst: `Drone: ${tekst.toLowerCase()}` };
  }
  if (måte === "helikopter") {
    if (vindkast > HELIKOPTER_FLYFORBUD_MS) return { status: "rød", tekst: "Helikopter: flyforbud" };
    if (vindkast >= HELIKOPTER_GRENSE_MS) return { status: "gul", tekst: "Helikopter: grense" };
  }
  return null;
}

/* ───────────── Ord, synonymer og intensjoner ───────────── */

const norm = (tekst: string) => tekst.toLocaleLowerCase("nb-NO").normalize("NFC");

/** Deler tekst i søkeord. Ord med bindestrek gir både helheten, delene og sammenskrevet form. */
export function søkeord(tekst: string): string[] {
  const ord: string[] = [];
  for (const rå of norm(tekst).split(/[^\p{L}\p{N}-]+/u)) {
    const helt = rå.replace(/^-+|-+$/g, "");
    if (!helt) continue;
    ord.push(helt);
    if (helt.includes("-")) ord.push(...helt.split("-").filter(Boolean), helt.replaceAll("-", ""));
  }
  return ord;
}

const BIL = ["bil", "kjøretøy"];
const HELIKOPTER = ["helikopter", "heli"];
const BEVAR_ÅSTED = ["bevar", "åsted", "åstedssikring", "sporsikring"];

/** Operative ord som peker på en ressurs, i tillegg til kodenavn og etiketter. */
function ressursord(r: Ressurs): string[] {
  const ord: string[] = [];
  if (r.ressursType === "Transportmiddel") {
    const bil = r.type === "litenBil" || r.type === "storBil";
    if (bil) ord.push(...BIL);
    if (bil && r.aktør === "politi") ord.push("politibil", "patrulje", "patruljebil");
    if (r.type === "storBil" && r.aktør === "helse") ord.push("ambulanse", "sykebil");
    if (r.type === "storBil" && r.aktør === "brann") ord.push("brannbil", "mannskapsbil");
    if (r.type === "helikopterMedLift" || r.type === "helikopterUtenLift") {
      ord.push(...HELIKOPTER);
      if (r.aktør === "helse") ord.push("luftambulanse");
      if (r.aktør === "HRS") ord.push("redningshelikopter");
    }
  }
  if (r.ressursType === "Personell") {
    ord.push("personell", "mannskap");
    if (r.rolle === "innsatsleder") ord.push("il");
    if (r.rolle === "lege") ord.push("doktor");
    if (r.typeEkspert) ord.push("ekspert", "fagekspert", "rådgiver");
  }
  if (r.ressursType === "Drone") ord.push("drone", "uas", "rpas");
  if (r.ressursType === "Depot") ord.push("depot", "lager");
  if (r.ressursType === "AnnenRessurs" && r.type === "hund") ord.push("redningshund");
  if (r.ressursType === "AnnenRessurs" && r.type === "aggregat") ord.push("strøm");
  return ord;
}

function tiltaksord(t: Tiltakslokasjon): string[] {
  const ord: string[] = [];
  if (t.type === "innsatsledersKO") ord.push("ko", "il-ko", "ilko", "kommandoplass");
  if (t.type === "kommandoplass") ord.push("ko", "kp");
  if (t.type === "helikopterlandingsplass") ord.push(...HELIKOPTER, "landingsplass", "hlp");
  if (t.type === "faresone") ord.push("sone", "fare");
  if (t.type === "kjørerute" || t.type === "sikkerRute") ord.push("rute", "vei");
  if (t.type === "avsperring") ord.push("sperring", "sperre");
  if (t.bevarÅsted || t.type === "bevarÅsted") ord.push(...BEVAR_ÅSTED);
  return ord;
}

function kontekstord(k: Kontekst): string[] {
  switch (k.type) {
    case "sårbartObjekt":
      return ["sykehjem", "sårbar", "omsorg", "institusjon"];
    case "spenningsløsKraftledning":
      return ["strøm", "kraft", "kraftlinje", "frakoblet", "høyspent"];
    case "farekilder":
      return ["farekilde", "fare", "farlig"];
    case "beskyttelsesverdigInfrastruktur":
      return ["infrastruktur", "kritisk"];
    case "hinderSperring":
      return ["hinder", "sperring", "stengt"];
    default:
      return [];
  }
}

const SIDEORD: Record<FargekodeBygg, string[]> = {
  hvit: ["framside", "front"],
  sort: ["bakside"],
  grønn: ["venstre"],
  rød: ["høyre"],
};

export type Hurtigfilter =
  | "ledige"
  | "nærmest"
  | "faresoner"
  | "bevarÅsted"
  | "sårbare"
  | "eksperter"
  | "arkiverte";

export const HURTIGFILTRE: readonly { id: Hurtigfilter; navn: string }[] = [
  { id: "ledige", navn: "Ledige ressurser" },
  { id: "nærmest", navn: "Nærmest hendelse" },
  { id: "faresoner", navn: "Faresoner" },
  { id: "bevarÅsted", navn: "Bevar åsted" },
  { id: "sårbare", navn: "Sårbare objekter" },
  { id: "eksperter", navn: "Eksperter" },
  { id: "arkiverte", navn: "Arkiverte" },
];

type Intensjon = "ledige" | "nærmest" | "arkiverte" | "frie";

/** Ord i søket som er en instruks og ikke noe å lete etter i teksten. */
const INTENSJONSORD: Record<string, Intensjon> = {
  ledig: "ledige",
  ledige: "ledige",
  tilgjengelig: "ledige",
  tilgjengelige: "ledige",
  nærmest: "nærmest",
  nærmeste: "nærmest",
  arkivert: "arkiverte",
  arkiverte: "arkiverte",
  arkiv: "arkiverte",
  avsluttet: "arkiverte",
  fri: "frie",
  frie: "frie",
};

const ENDELSER = ["ene", "er", "en", "et", "e", "r"];

/** Ordet og bøyningsstammene det kan stå for, f.eks. «ambulanser» → «ambulans…». */
function former(ord: string): string[] {
  const resultat = [ord];
  for (const endelse of ENDELSER)
    if (ord.endsWith(endelse) && ord.length - endelse.length >= 4)
      resultat.push(ord.slice(0, -endelse.length));
  return resultat;
}

const HELT_ORD = 4;
const FORSTAVELSE = 2;
const DELSTRENG = 1;
const TITTELBONUS = 3;

/* ───────────── Treff ───────────── */

export type Treffgruppe =
  | "Ressurs"
  | "Tiltakslokasjon"
  | "Hendelse"
  | "Objekt"
  | "Kontekst"
  | "LokaltReferansesystem";

export const GRUPPENAVN: Record<Treffgruppe, string> = {
  Ressurs: "Ressurser",
  Tiltakslokasjon: "Tiltakslokasjoner",
  Hendelse: "Hendelser",
  Objekt: "Objekter & objektgrupper",
  Kontekst: "Kontekst",
  LokaltReferansesystem: "Lokalt referansesystem · ruter og byggsider",
};

const GRUPPEREKKEFØLGE: readonly Treffgruppe[] = [
  "Ressurs",
  "Tiltakslokasjon",
  "Hendelse",
  "Objekt",
  "Kontekst",
  "LokaltReferansesystem",
];

interface Fellestreff {
  /** Unik innenfor trefflisten. Ruter og byggsider deler objekt-id med systemet sitt. */
  nøkkel: string;
  /** Id i registeret: objektet som velges når treffet åpnes. */
  id: string;
  gruppe: Treffgruppe;
  tittel: string;
  arkivert: boolean;
  /** Stedet kartet zoomer til, og som avstanden er målt til. */
  punkt: GeoJSON.Position | null;
  avstand: Avstand | null;
  poeng: number;
  /** Feltet i modellen som ga treffet, når søket ikke traff i selve tittelen. */
  treffI: Treffforklaring | null;
}

export interface Treffforklaring {
  /** Slik feltet heter i modellen, f.eks. `Ressurs.utstyr (åpen kodeliste)`. */
  felt: string;
  verdi: string;
}

export interface Ressurstreff extends Fellestreff {
  slag: "ressurs";
  ressurs: Ressurs;
  typenavn: string;
  ledig: boolean;
  /** Ikke knyttet til hendelse: kan tilordnes rett fra trefflisten. */
  fri: boolean;
  etaMinutter: number | null;
  vindgrense: Vindgrense | null;
}

export interface Tiltakstreff extends Fellestreff {
  slag: "tiltak";
  tiltak: Tiltakslokasjon;
  typenavn: string;
  statusnavn: string;
  antallRessurser: number;
  rute: "Enveis ➔" | "Toveis ⇄" | null;
}

export interface Hendelsestreff extends Fellestreff {
  slag: "hendelse";
  hendelse: Hendelse;
  typenavn: string;
  vurdering: Vurdering | null;
  oppsummering: string;
}

export interface Sammensatttreff extends Fellestreff {
  slag: "sammensatt";
  sammensatt: SammensattHendelse;
  antallHendelser: number;
}

export interface Objekttreff extends Fellestreff {
  slag: "objekt";
  objekt: Objekt;
  posisjonskvalitet: string;
  antallObservasjoner: number;
  /** XOR-kilden til nyeste observasjon. */
  kildetype: "Ressurs" | "Observatør" | null;
  observert: string | null;
}

export interface Objektgruppetreff extends Fellestreff {
  slag: "objektgruppe";
  gruppeobjekt: Objektgruppe;
  antallObjekter: number;
}

export interface Konteksttreff extends Fellestreff {
  slag: "kontekst";
  kontekst: Kontekst;
  typenavn: string;
  /** Meter til nærmeste Skadested. */
  tilSkadested: number | null;
  iVindsektor: boolean;
  strømFrakoblet: boolean;
}

export interface Referansetreff extends Fellestreff {
  slag: "rute" | "byggside" | "referansesystem";
  system: LokaltReferansesystem;
  undertittel: string;
  /** Kodenavnet for byggsiden, til fargeindikatoren. */
  side: FargekodeBygg | null;
}

export type Treff =
  | Ressurstreff
  | Tiltakstreff
  | Hendelsestreff
  | Sammensatttreff
  | Objekttreff
  | Objektgruppetreff
  | Konteksttreff
  | Referansetreff;

export interface Treffseksjon {
  gruppe: Treffgruppe;
  navn: string;
  /** Alle treff i gruppen, også de som ikke vises. */
  antall: number;
  treff: Treff[];
}

export interface Søkekontekst {
  /** Hele scenarioet, også arkiverte objekter. */
  scenario: Scenario;
  /** Id-ene som er ute av det aktive situasjonsbildet. */
  arkiverte: ReadonlySet<string>;
  perspektiv: Perspektiv;
  /** Aktiv hendelses punkt, eller kartsentrum når ingen hendelse er valgt. */
  origo: GeoJSON.Position | null;
  /** Vindkast på valgt tidssteg. null når værlaget er av. */
  vindkast: number | null;
  /** Aktiv vind- og spredningsvifte. Tom når viften ikke vises. */
  sektorer: readonly Vindsektor[];
}

export const MAKS_PER_GRUPPE = 8;

function representativtPunkt(geometri: GeoJSON.Geometry): GeoJSON.Position | null {
  if (geometri.type === "Point") return geometri.coordinates;
  let koordinater = alleKoordinater(geometri);
  if (geometri.type === "Polygon") koordinater = koordinater.slice(0, -1);
  if (koordinater.length === 0) return null;
  if (geometri.type === "LineString")
    return koordinater[Math.floor(koordinater.length / 2)] ?? null;
  const sum = koordinater.reduce<[number, number]>(
    (acc, c) => [acc[0] + (c[0] ?? 0), acc[1] + (c[1] ?? 0)],
    [0, 0],
  );
  return [sum[0] / koordinater.length, sum[1] / koordinater.length];
}

export const erLedig = (r: Pick<Ressurs, "tilgjengelighetOps" | "tilgjengelighetHendelse">) =>
  r.tilgjengelighetOps === "ledig" || r.tilgjengelighetHendelse === "ledig";

/** En tekst som hører til et navngitt felt i modellen, slik at et treff kan forklares. */
interface Felttekst {
  felt: string;
  verdi: string | undefined;
  /** Mer tekst som skal gi treff på feltet, f.eks. den norske etiketten til en kode. */
  søk?: string;
}

interface Søkefelt {
  felt: string;
  verdi: string;
  ord: string[];
}

interface Kandidat {
  treff: Treff;
  tittelord: string[];
  ord: string[];
  /** De navngitte feltene, i den rekkefølgen de foretrekkes som forklaring. */
  felt: Søkefelt[];
}

export const FELT_KOMMENTAR = "Fellesegenskaper.kommentar";
export const FELT_UTSTYR = "Ressurs.utstyr (åpen kodeliste)";
export const FELT_LOKALITETSTYPE = "Hendelse.lokalitetstype (åpen kodeliste)";
export const FELT_SYNONYM = "operativt synonym";

const felttekst = (felt: string, verdi: string | undefined): Felttekst => ({ felt, verdi });

/** En verdi fra en kodeliste i standarden. Både kodenavnet og etiketten gir treff. */
const kodefelt = (liste: Kodeliste, kode: string | undefined): Felttekst => ({
  felt: `${liste.navn} (standard)`,
  verdi: kode,
  ...(kode ? { søk: etikett(liste, kode) } : {}),
});

const UTDRAG_TEGN = 56;

/** Kort utdrag rundt ordet som traff. Et `(dummy)`-merke på slutten beholdes alltid. */
export function utdrag(verdi: string, ord: string): string {
  const ren = utenDummy(verdi);
  if (ren.length <= UTDRAG_TEGN) return verdi;
  const treffsted = Math.max(
    0,
    ...former(norm(ord)).map((form) => norm(ren).indexOf(form)),
  );
  const start = Math.max(0, Math.min(treffsted - 16, ren.length - UTDRAG_TEGN));
  const slutt = start + UTDRAG_TEGN;
  const kutt = `${start > 0 ? "…" : ""}${ren.slice(start, slutt).trim()}${slutt < ren.length ? "…" : ""}`;
  return erDummy(verdi) ? medDummy(kutt) : kutt;
}

/** Alle søkbare objekter med ferdig utfylte beslutningskort. Rangeringen settes i `søk`. */
function kandidater(k: Søkekontekst): Kandidat[] {
  const s = k.scenario;
  const liste: Kandidat[] = [];
  const felles = (
    id: string,
    gruppe: Treffgruppe,
    tittel: string,
    geometri: GeoJSON.Geometry | null,
    nøkkel = id,
  ): Fellestreff => {
    const punkt = geometri ? representativtPunkt(geometri) : null;
    return {
      nøkkel,
      id,
      gruppe,
      tittel,
      arkivert: k.arkiverte.has(id),
      punkt,
      avstand: punkt && k.origo ? avstandOgRetning(k.origo, punkt) : null,
      poeng: 0,
      treffI: null,
    };
  };
  const leggTil = (
    treff: Treff,
    tekster: (string | undefined | Felttekst)[],
    ekstraord: string[] = [],
  ) => {
    const felt: Søkefelt[] = [
      ...tekster.flatMap((t): Søkefelt[] =>
        typeof t === "object" && t.verdi
          ? [{ felt: t.felt, verdi: t.verdi, ord: søkeord(`${t.verdi} ${t.søk ?? ""}`) }]
          : [],
      ),
      ...ekstraord.map((ord) => ({ felt: FELT_SYNONYM, verdi: ord, ord: søkeord(ord) })),
    ];
    liste.push({
      treff,
      tittelord: søkeord(treff.tittel),
      ord: [
        ...tekster.flatMap((t) => (typeof t === "string" ? søkeord(t) : [])),
        ...felt.flatMap((f) => f.ord),
      ],
      felt,
    });
  };

  for (const r of s.ressurser) {
    const base = felles(r.identifikasjon.lokalId, "Ressurs", r.ressursID, r.posisjon);
    const typenavn = [
      ressurstype(r),
      r.ressursType === "Personell" && r.typeEkspert ? etikett(TYPE_EKSPERT, r.typeEkspert) : "",
    ]
      .filter(Boolean)
      .join(" · ");
    leggTil(
      {
        ...base,
        slag: "ressurs",
        ressurs: r,
        typenavn,
        ledig: erLedig(r),
        fri: r.hendelseId === null,
        etaMinutter: base.avstand ? etaMinutter(r, base.avstand.meter) : null,
        vindgrense: k.vindkast === null ? null : vindgrense(r, k.vindkast),
      },
      [
        felttekst("klasse (standard)", r.ressursType),
        typenavn,
        r.ressursType === "Transportmiddel" ? kodefelt(TYPE_TRANSPORTMIDDEL, r.type) : "",
        r.ressursType === "AnnenRessurs" ? kodefelt(TYPE_ANNEN_RESSURS, r.type) : "",
        r.ressursType === "Personell" ? kodefelt(TYPE_ROLLE, r.rolle) : "",
        r.ressursType === "Personell" ? kodefelt(TYPE_EKSPERT, r.typeEkspert) : "",
        r.ressursType === "Drone" ? kodefelt(TYPE_DRONE, r.dronetype) : "",
        kodefelt(AKTØR, r.aktør),
        ...r.utstyr.map((utstyr) => felttekst(FELT_UTSTYR, utstyr)),
        felttekst(FELT_KOMMENTAR, r.kommentar),
        "ressurs",
      ],
      ressursord(r),
    );
  }

  for (const t of s.tiltakslokasjoner) {
    const id = t.identifikasjon.lokalId;
    const typenavn = etikett(TYPE_TILTAKSLOKASJON, t.type);
    const sone = t.typeFaresone ? etikett(TYPE_FARESONE, t.typeFaresone) : "";
    const base = felles(id, "Tiltakslokasjon", sone ? `${typenavn} · ${sone}` : typenavn, t.posisjon);
    leggTil(
      {
        ...base,
        slag: "tiltak",
        tiltak: t,
        typenavn,
        statusnavn: base.arkivert
          ? "Arkivert"
          : t.status === "planlagt"
            ? "Planlagt"
            : t.status === "pågåendeEllerAktivt"
              ? "Pågående"
              : etikett(STATUS, t.status),
        antallRessurser: s.ressurser.filter((r) => r.tiltakslokasjonIds.includes(id)).length,
        rute: t.typeRute === "enveis" ? "Enveis ➔" : t.typeRute === "toveis" ? "Toveis ⇄" : null,
      },
      [
        kodefelt(TYPE_TILTAKSLOKASJON, t.type),
        kodefelt(TYPE_FARESONE, t.typeFaresone),
        kodefelt(TYPE_RUTE, t.typeRute),
        kodefelt(AKTØR, t.aktør),
        felttekst(FELT_KOMMENTAR, t.kommentar),
        "tiltak tiltakslokasjon",
      ],
      tiltaksord(t),
    );
  }

  for (const h of s.hendelser) {
    const id = h.identifikasjon.lokalId;
    const type = hendelsestype(h);
    const { tiltak, ressurser } = hendelsestall(s, id);
    leggTil(
      {
        ...felles(id, "Hendelse", h.betegnelse ?? type.undertype, h.punkt),
        slag: "hendelse",
        hendelse: h,
        typenavn: `${type.klasse} · ${type.undertype}`,
        vurdering: vurderingFor(h, k.perspektiv),
        oppsummering: `${tiltak} tiltak · ${ressurser} ress.`,
      },
      [
        type.klasse,
        type.undertype,
        felttekst("klasse (standard)", h.hendelsesType),
        ...Object.entries(h).flatMap(([nøkkel, verdi]): Felttekst[] => {
          if (nøkkel === "hendelsesType" || !nøkkel.endsWith("Type")) return [];
          const kodeliste = kodelisteFor(h.hendelsesType, nøkkel);
          return kodeliste && typeof verdi === "string" ? [kodefelt(kodeliste, verdi)] : [];
        }),
        felttekst(FELT_LOKALITETSTYPE, h.lokalitetstype),
        felttekst("Hendelse.beskrivelse", h.beskrivelse),
        felttekst(FELT_KOMMENTAR, h.kommentar),
        h.øvelse ? "øvelse" : "",
        "hendelse",
      ],
    );
  }

  for (const sh of s.sammensatteHendelser) {
    const første = s.hendelser.find((h) => sh.hendelseIds.includes(h.identifikasjon.lokalId));
    leggTil(
      {
        ...felles(
          sh.identifikasjon.lokalId,
          "Hendelse",
          sh.kommentar ?? "Sammensatt hendelse",
          første?.punkt ?? null,
        ),
        slag: "sammensatt",
        sammensatt: sh,
        antallHendelser: sh.hendelseIds.length,
      },
      ["sammensatt hendelse SammensattHendelse"],
    );
  }

  for (const o of s.objekter) {
    const observasjoner = observasjonerFor(s, o).sort((a, b) =>
      b.observasjonTilTid.localeCompare(a.observasjonTilTid),
    );
    const nyeste = observasjoner[0];
    const typenavn = etikett(TYPE_OBJECT, o.typeObjekt);
    leggTil(
      {
        ...felles(o.identifikasjon.lokalId, "Objekt", `Objekt · ${typenavn}`, o.posisjon),
        slag: "objekt",
        objekt: o,
        posisjonskvalitet: etikett(POSISJONSKVALITET, o.posisjonskvalitet),
        antallObservasjoner: observasjoner.length,
        kildetype: nyeste ? observasjonskilde(s, nyeste).type : null,
        observert: nyeste?.observasjonTilTid ?? null,
      },
      [
        kodefelt(TYPE_OBJECT, o.typeObjekt),
        felttekst(FELT_KOMMENTAR, o.kommentar),
        ...observasjoner.map((obs) => felttekst(`Observasjon · ${FELT_KOMMENTAR}`, obs.kommentar)),
        "observasjon",
      ],
    );
  }

  for (const g of s.objektgrupper) {
    const første = s.objekter.find((o) => g.objektIds.includes(o.identifikasjon.lokalId));
    leggTil(
      {
        ...felles(g.id, "Objekt", g.navn, første?.posisjon ?? null),
        slag: "objektgruppe",
        gruppeobjekt: g,
        antallObjekter: g.objektIds.length,
      },
      ["objektgruppe objekt gruppe"],
    );
  }

  const skadestedpunkter = s.skadesteder
    .filter((sk) => !k.arkiverte.has(sk.identifikasjon.lokalId))
    .flatMap((sk) => alleKoordinater(sk.sted));
  for (const kt of s.kontekster) {
    const koordinater = alleKoordinater(kt.posisjon);
    const avstander = koordinater.flatMap((a) => skadestedpunkter.map((b) => avstandMeter(a, b)));
    const typenavn = etikett(TYPE_KONTEKST, kt.type);
    leggTil(
      {
        ...felles(kt.identifikasjon.lokalId, "Kontekst", typenavn, kt.posisjon),
        slag: "kontekst",
        kontekst: kt,
        typenavn,
        tilSkadested: avstander.length > 0 ? Math.min(...avstander) : null,
        iVindsektor: koordinater.some((punkt) => k.sektorer.some((sektor) => iLe(sektor, punkt))),
        strømFrakoblet: kt.type === "spenningsløsKraftledning",
      },
      [
        kodefelt(TYPE_KONTEKST, kt.type),
        kodefelt(AKTØR, kt.aktør),
        felttekst(FELT_KOMMENTAR, kt.kommentar),
        "kontekst",
      ],
      kontekstord(kt),
    );
  }

  for (const l of s.lokaleReferansesystemer) {
    const id = l.identifikasjon.lokalId;
    const typenavn = etikett(TYPE_REFERANSESYSTEM, l.typeReferansesystem);
    const samletpunkt = (
      l.typeReferansesystem === "rutenett"
        ? l.referanseruter.map((r) => r.posisjon)
        : l.fargekodeBygg.map((side) => side.posisjon)
    ).flatMap(alleKoordinater);
    leggTil(
      {
        ...felles(id, "LokaltReferansesystem", l.navn, {
          type: "MultiPoint",
          coordinates: samletpunkt,
        }),
        slag: "referansesystem",
        system: l,
        undertittel: typenavn,
        side: null,
      },
      [
        kodefelt(TYPE_REFERANSESYSTEM, l.typeReferansesystem),
        felttekst(FELT_KOMMENTAR, l.kommentar),
        "referansesystem",
      ],
    );
    if (l.typeReferansesystem === "rutenett") {
      for (const rute of l.referanseruter)
        leggTil(
          {
            ...felles(
              id,
              "LokaltReferansesystem",
              `Rute ${rute.referanse}`,
              rute.posisjon,
              `${id}#${rute.referanse}`,
            ),
            slag: "rute",
            system: l,
            undertittel: l.navn,
            side: null,
          },
          ["rutenett"],
        );
    } else {
      for (const side of l.fargekodeBygg) {
        const kode = finnKodeverdi(FARGEKODE_BYGG, side.bygningsSide);
        /* «Høyre side av framside.» blir «Høyre side», slik sidene omtales i felt. */
        const forklaring = (kode?.definisjon ?? "").replace(/\.$/, "").replace(/ av framside$/, "");
        leggTil(
          {
            ...felles(
              id,
              "LokaltReferansesystem",
              `${kode?.etikett ?? side.bygningsSide} – ${forklaring}`,
              side.posisjon,
              `${id}#${side.bygningsSide}`,
            ),
            slag: "byggside",
            system: l,
            undertittel: l.navn,
            side: side.bygningsSide,
          },
          [kodefelt(FARGEKODE_BYGG, side.bygningsSide), "vegg side byggside bygg fargekode"],
          SIDEORD[side.bygningsSide],
        );
      }
    }
  }

  return liste;
}

/** Poeng for hvor godt ett søkeord treffer kandidaten. 0 betyr at ordet ikke finnes. */
function ordpoeng(ord: string, kandidat: Kandidat): number {
  let best = 0;
  for (const form of former(ord)) {
    const bøyd = form !== ord;
    const vurder = (liste: readonly string[], bonus: number) => {
      for (const kandidatord of liste) {
        let poeng = 0;
        if (kandidatord === form) poeng = HELT_ORD;
        else if (kandidatord.startsWith(form)) poeng = FORSTAVELSE;
        else if (form.length >= 3 && kandidatord.includes(form)) poeng = DELSTRENG;
        if (poeng > 0) best = Math.max(best, poeng + bonus - (bøyd ? 0.5 : 0));
      }
    };
    vurder(kandidat.tittelord, TITTELBONUS);
    /* Ett og to tegn («KO», «IL», «B2») må treffe et helt ord utenfor tittelen, ellers støyer de. */
    vurder(form.length <= 2 ? kandidat.ord.filter((o) => o === form) : kandidat.ord, 0);
  }
  return best;
}

/** Poeng for ordet i én ordliste. `kunHelt` krever helt ord for søk på ett og to tegn. */
function listepoeng(ord: string, liste: readonly string[], kunHelt: boolean): number {
  let best = 0;
  for (const form of former(ord)) {
    for (const kandidatord of liste) {
      let poeng = 0;
      if (kandidatord === form) poeng = HELT_ORD;
      else if (kunHelt && form.length <= 2) poeng = 0;
      else if (kandidatord.startsWith(form)) poeng = FORSTAVELSE;
      else if (form.length >= 3 && kandidatord.includes(form)) poeng = DELSTRENG;
      if (poeng > 0) best = Math.max(best, poeng - (form !== ord ? 0.5 : 0));
    }
  }
  return best;
}

/**
 * Feltet som forklarer treffet: det første søkeordet som ikke står i tittelen, og det navngitte
 * feltet der ordet treffer best. null når tittelen alene forklarer treffet.
 */
function treffforklaring(ord: readonly string[], kandidat: Kandidat): Treffforklaring | null {
  for (const enkeltord of ord) {
    if (listepoeng(enkeltord, kandidat.tittelord, false) > 0) continue;
    let beste: Søkefelt | null = null;
    let høyest = 0;
    for (const felt of kandidat.felt) {
      const poeng = listepoeng(enkeltord, felt.ord, true);
      if (poeng > høyest) {
        beste = felt;
        høyest = poeng;
      }
    }
    if (beste) return { felt: beste.felt, verdi: utdrag(beste.verdi, enkeltord) };
  }
  return null;
}

const FILTERTEST: Record<Exclude<Hurtigfilter, "nærmest">, (t: Treff) => boolean> = {
  ledige: (t) => t.slag === "ressurs" && t.ledig,
  faresoner: (t) => t.slag === "tiltak" && t.tiltak.type === "faresone",
  bevarÅsted: (t) => t.slag === "tiltak" && t.tiltak.bevarÅsted === true,
  sårbare: (t) => t.slag === "kontekst" && t.kontekst.type === "sårbartObjekt",
  eksperter: (t) =>
    t.slag === "ressurs" &&
    t.ressurs.ressursType === "Personell" &&
    t.ressurs.typeEkspert !== undefined,
  arkiverte: (t) => t.arkivert,
};

const uendelig = (a: Avstand | null) => a?.meter ?? Number.POSITIVE_INFINITY;

export interface Søkeresultat {
  seksjoner: Treffseksjon[];
  /** Antall treff totalt, før hver gruppe kuttes til det som vises. */
  antall: number;
}

/**
 * Søker i alle objektene i situasjonsbildet. Hvert søkeord må treffe, enten i objektets egne
 * tekster og kodenavn eller i de operative synonymene. Ord som «ledig», «frie», «nærmest» og
 * «arkiverte» er instrukser. Uten søketekst og filter vises de aktive hendelsene.
 */
export function søk(
  k: Søkekontekst,
  spørring: string,
  filtre: ReadonlySet<Hurtigfilter> = new Set(),
): Søkeresultat {
  const intensjoner = new Set<Intensjon>();
  const ord: string[] = [];
  /* Et innlimt navn som «A-09 (dummy)» skal treffe: merket og tegnsetting rundt ordene teller ikke. */
  for (const rått of norm(spørring).replaceAll(DUMMYMERKE, " ").split(/\s+/)) {
    const rå = rått.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
    if (!rå) continue;
    const intensjon = INTENSJONSORD[rå];
    if (intensjon) intensjoner.add(intensjon);
    else ord.push(rå);
  }
  const aktive = new Set(filtre);
  if (intensjoner.has("ledige")) aktive.add("ledige");
  if (intensjoner.has("arkiverte")) aktive.add("arkiverte");
  if (intensjoner.has("nærmest")) aktive.add("nærmest");
  const tomt = ord.length === 0 && aktive.size === 0 && !intensjoner.has("frie");

  const funnet: Treff[] = [];
  for (const kandidat of kandidater(k)) {
    const { treff } = kandidat;
    if (tomt && !(treff.slag === "hendelse" && !treff.arkivert)) continue;
    if (intensjoner.has("frie") && !(treff.slag === "ressurs" && treff.fri)) continue;
    let passer = true;
    for (const filter of aktive)
      if (filter !== "nærmest" && !FILTERTEST[filter](treff)) passer = false;
    if (!passer) continue;
    let poeng = 0;
    for (const enkeltord of ord) {
      const p = ordpoeng(enkeltord, kandidat);
      if (p === 0) {
        passer = false;
        break;
      }
      poeng += p;
    }
    if (!passer) continue;
    /* Enkeltruter og byggsider vises bare når brukeren søker etter dem, ikke i hurtigfiltrene. */
    if (ord.length === 0 && (treff.slag === "rute" || treff.slag === "byggside")) continue;
    funnet.push({ ...treff, poeng, treffI: treffforklaring(ord, kandidat) });
  }

  const nærmest = aktive.has("nærmest");
  const sorter = (a: Treff, b: Treff) => {
    if (a.arkivert !== b.arkivert) return a.arkivert ? 1 : -1;
    if (nærmest) return uendelig(a.avstand) - uendelig(b.avstand) || b.poeng - a.poeng;
    if (a.slag === "ressurs" && b.slag === "ressurs") {
      /* Et treff på selve ressursID-en går foran; ellers ledige først, og så de nærmeste. */
      const direkte = (t: Treff) => (t.poeng >= ord.length * (HELT_ORD + TITTELBONUS) && ord.length > 0 ? 1 : 0);
      return (
        direkte(b) - direkte(a) ||
        Number(b.ledig) - Number(a.ledig) ||
        uendelig(a.avstand) - uendelig(b.avstand)
      );
    }
    return b.poeng - a.poeng || uendelig(a.avstand) - uendelig(b.avstand);
  };

  const seksjoner = GRUPPEREKKEFØLGE.flatMap((gruppe): Treffseksjon[] => {
    const treff = funnet.filter((t) => t.gruppe === gruppe).sort(sorter);
    return treff.length === 0
      ? []
      : [
          {
            gruppe,
            navn: GRUPPENAVN[gruppe],
            antall: treff.length,
            treff: treff.slice(0, MAKS_PER_GRUPPE),
          },
        ];
  });
  /* Gruppen med det sikreste treffet først, f.eks. ruten «B2» foran alt som bare ligner. */
  if (ord.length > 0 && !nærmest)
    seksjoner.sort((a, b) => (b.treff[0]?.poeng ?? 0) - (a.treff[0]?.poeng ?? 0));
  return { seksjoner, antall: funnet.length };
}

/* ───────────── Kartverket: stedsnavn og adresser ───────────── */

export const STEDSSØK_MIN_TEGN = 3;
export const STEDSSØK_VENT_MS = 300;

export const stedsnavnUrl = (q: string) =>
  `https://api.kartverket.no/stedsnavn/v1/navn?sok=${encodeURIComponent(q)}*&treffPerSide=4`;
export const adresseUrl = (q: string) =>
  `https://ws.geonorge.no/adresser/v1/sok?sok=${encodeURIComponent(q)}*&treffPerSide=4`;

export interface Stedstreff {
  nøkkel: string;
  kilde: "stedsnavn" | "adresse";
  navn: string;
  /** Navneobjekttype (By, Gard, Vann …) eller adressetype. */
  type: string;
  kommune: string;
  /** [lengdegrad, breddegrad] */
  punkt: GeoJSON.Position;
}

const post = (verdi: unknown): Record<string, unknown> =>
  typeof verdi === "object" && verdi !== null ? (verdi as Record<string, unknown>) : {};
const tekst = (verdi: unknown) => (typeof verdi === "string" ? verdi : "");
const tall = (verdi: unknown) => (typeof verdi === "number" && Number.isFinite(verdi) ? verdi : null);
const rekke = (verdi: unknown): unknown[] => (Array.isArray(verdi) ? verdi : []);

const stor = (navn: string) =>
  navn
    .toLocaleLowerCase("nb-NO")
    .replace(/(^|[\s-])(\p{L})/gu, (_, skille: string, bokstav: string) => skille + bokstav.toLocaleUpperCase("nb-NO"));

/** Tolker svaret fra Stedsnavn-API-et. Poster uten navn eller posisjon hoppes over. */
export function tolkStedsnavn(svar: unknown): Stedstreff[] {
  return rekke(post(svar)["navn"]).flatMap((rå): Stedstreff[] => {
    const p = post(rå);
    const punkt = post(p["representasjonspunkt"]);
    const øst = tall(punkt["øst"]);
    const nord = tall(punkt["nord"]);
    const navn = tekst(p["skrivemåte"]);
    if (!navn || øst === null || nord === null) return [];
    const kommuner = rekke(p["kommuner"]).map((k) => tekst(post(k)["kommunenavn"])).filter(Boolean);
    return [
      {
        nøkkel: `stedsnavn:${String(p["stedsnummer"] ?? navn)}:${navn}`,
        kilde: "stedsnavn",
        navn,
        type: tekst(p["navneobjekttype"]) || "Stedsnavn",
        kommune: kommuner.join(", "),
        punkt: [øst, nord],
      },
    ];
  });
}

/** Tolker svaret fra Adresse-API-et. */
export function tolkAdresser(svar: unknown): Stedstreff[] {
  return rekke(post(svar)["adresser"]).flatMap((rå): Stedstreff[] => {
    const p = post(rå);
    const punkt = post(p["representasjonspunkt"]);
    const lon = tall(punkt["lon"]);
    const lat = tall(punkt["lat"]);
    const adresse = tekst(p["adressetekst"]);
    if (!adresse || lon === null || lat === null) return [];
    const poststed = [tekst(p["postnummer"]), stor(tekst(p["poststed"]))].filter(Boolean).join(" ");
    return [
      {
        nøkkel: `adresse:${String(p["adresseid"] ?? adresse)}`,
        kilde: "adresse",
        navn: poststed ? `${adresse}, ${poststed}` : adresse,
        type: tekst(p["objtype"]) || "Adresse",
        kommune: stor(tekst(p["kommunenavn"])),
        punkt: [lon, lat],
      },
    ];
  });
}

async function hent(url: string, signal: AbortSignal): Promise<unknown> {
  const svar = await fetch(url, { signal, headers: { Accept: "application/json" } });
  if (!svar.ok) throw new Error(String(svar.status));
  return svar.json();
}

/** Slår opp stedsnavn og adresser samtidig. En tjeneste som feiler gir bare færre treff. */
export async function søkSteder(q: string, signal: AbortSignal): Promise<Stedstreff[]> {
  const [navn, adresser] = await Promise.allSettled([
    hent(stedsnavnUrl(q), signal).then(tolkStedsnavn),
    hent(adresseUrl(q), signal).then(tolkAdresser),
  ]);
  return [
    ...(navn.status === "fulfilled" ? navn.value : []),
    ...(adresser.status === "fulfilled" ? adresser.value : []),
  ];
}
