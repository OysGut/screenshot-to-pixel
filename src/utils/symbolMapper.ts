import { createElement, useSyncExternalStore, type CSSProperties, type ReactElement } from "react";
import {
  Ban,
  Building2,
  Car,
  CircleHelp,
  Crown,
  Droplets,
  Flame,
  Footprints,
  Grid2x2,
  HandHelping,
  HeartPulse,
  Layers,
  LifeBuoy,
  LogOut,
  MapPin,
  Package,
  PawPrint,
  Radio,
  Route,
  Search,
  Shield,
  ShieldAlert,
  Shovel,
  Truck,
  User,
  Users,
  Waves,
  type LucideIcon,
} from "lucide-react";

import { KODELISTER, type Kodelistenavn } from "@/data/codelists";
import { SYMBOLFILER } from "@/data/symbolfiler";
import { symbolKey, symbolregister, type CustomSymbols } from "@/lib/symbolregister";
import {
  fallbackFrame,
  kjentRamme,
  symbolrammer,
  type ShapeKind,
  type SymbolFrame,
} from "@/utils/symbolFrameExtractor";
import type {
  Aktør,
  Hendelse,
  Kontekst,
  Objekt,
  Ressurs,
  Tiltakslokasjon,
  TypeAnnenRessurs,
  TypeDrone,
  TypeEkspert,
  TypeHelsesamvirke,
  TypeKontekst,
  TypeNaturhendelse,
  TypeObject,
  TypePlanlagtHendelse,
  TypeRolle,
  TypeSikkerhetshendelse,
  TypeTiltakslokasjon,
  TypeTransportmiddel,
  TypeUlykke,
} from "@/types/geografiskeHendelser";

/* ───────────── Versjonsregel: høyeste nummerering vinner ───────────── */

export interface Filnavn {
  /** Filnavnet uten «.svg», «_ub» og nummerering. Filer med samme grunnnavn er varianter av samme symbol. */
  grunnnavn: string;
  nummer: number;
  /** Undervariant av samme nummer, f.eks. «alt9 A» og «alt9 B». */
  bokstav: string;
}

/** Leser grunnnavn og nummerering ut av filnavn som «navn_ub.svg», «navn_alt3_ub.svg», «navn_alt9 B.svg» og «navn_2.svg». */
export function tolkFilnavn(fil: string): Filnavn {
  const navn = fil.replace(/\.svg$/i, "").replace(/_ub$/, "");
  const alt = /_alt(\d+)(?:[ _]?([A-Z]))?(?=_|$)/.exec(navn);
  if (alt) {
    return {
      grunnnavn: navn.slice(0, alt.index) + navn.slice(alt.index + alt[0].length),
      nummer: Number(alt[1] ?? 0),
      bokstav: alt[2] ?? "",
    };
  }
  const hale = /[ _](\d+)$/.exec(navn);
  if (hale) return { grunnnavn: navn.slice(0, hale.index), nummer: Number(hale[1] ?? 0), bokstav: "" };
  return { grunnnavn: navn, nummer: 0, bokstav: "" };
}

export interface Vinner {
  fil: string;
  /** Eldre varianter av samme symbol, som ikke brukes. */
  forkastet: string[];
}

/** Velger filen med høyeste nummerering for hvert grunnnavn. Finnes samme nummer som både «A» og «B», vinner «A». */
export function velgVinnere(filer: readonly string[]): Map<string, Vinner> {
  const grupper = new Map<string, { fil: string; tolket: Filnavn }[]>();
  for (const fil of filer) {
    const tolket = tolkFilnavn(fil);
    grupper.set(tolket.grunnnavn, [...(grupper.get(tolket.grunnnavn) ?? []), { fil, tolket }]);
  }
  const vinnere = new Map<string, Vinner>();
  for (const [grunnnavn, varianter] of grupper) {
    const sortert = [...varianter].sort(
      (a, b) => b.tolket.nummer - a.tolket.nummer || a.tolket.bokstav.localeCompare(b.tolket.bokstav),
    );
    const [første, ...resten] = sortert;
    if (første) vinnere.set(grunnnavn, { fil: første.fil, forkastet: resten.map((v) => v.fil) });
  }
  return vinnere;
}

const VINNERE = velgVinnere(SYMBOLFILER);

/** Bildestien til en fil i public/symbols. Filnavnene inneholder æ, ø, å og mellomrom. */
export const symbolsti = (fil: string) => `/symbols/${encodeURIComponent(fil)}`;

/* ───────────── Kobling fra kodelisteverdier til symboler ───────────── */

export type Symbolkategori = "Hendelser" | "Tiltak" | "Ressurser" | "Kontekst" | "Hendelsesrelatert" | "Aktør";

export const SYMBOLKATEGORIER: readonly Symbolkategori[] = [
  "Hendelser",
  "Tiltak",
  "Ressurser",
  "Kontekst",
  "Hendelsesrelatert",
  "Aktør",
];

type Kilde = { grunnnavn: string; nærmeste: boolean } | { ikon: LucideIcon };

/** Symbolsettet har et eget symbol for denne verdien. */
const fil = (grunnnavn: string): Kilde => ({ grunnnavn, nærmeste: false });
/** Symbolsettet har ikke et eget symbol; nærmeste beslektede symbol brukes. */
const nær = (grunnnavn: string): Kilde => ({ grunnnavn, nærmeste: true });
/** Symbolsettet har ikke noe passende symbol; et reserveikon vises i kategoriens ramme. */
const reserve = (ikon: LucideIcon): Kilde => ({ ikon });

const NATURHENDELSE: Record<TypeNaturhendelse, Kilde> = {
  skred: fil("hendelse_skred"),
  snøskred: fil("hendelse_snøskred"),
  flom: fil("hendelse_flom"),
  skogGressMarkbrann: fil("hendelse_skogbrann"),
  ekstremvær: fil("hendelse_ekstremvær"),
  annenNaturhendelse: fil("hendelse_annen_naturhendelse"),
};

const ULYKKE: Record<TypeUlykke, Kilde> = {
  trafikkulykke: nær("hendelse_landhendelse"),
  jernbaneulykke: fil("hendelse_jernbaneulykke"),
  tunnelulykkeVei: reserve(Car),
  tunnelulykkeJernbane: nær("hendelse_jernbaneulykke"),
  tunnelbrannVei: nær("hendelse_brann"),
  tunnelbrannJernbane: nær("hendelse_brann"),
  bygningsulykke: fil("hendelse_bygningsulykke"),
  brann: fil("hendelse_brann"),
  brannABA: fil("hendelse_automatisk_brannalarm"),
  CBRNE: fil("hendelse_cbrne"),
  personskade: fil("hendelse_personskade"),
  savnetPerson: fil("hendelse_savnet_person"),
  personIFare: fil("hendelse_person_i_fare"),
  sjøhendelse: fil("hendelse_sjøhendelse"),
  personIVann: fil("hendelse_person_i_vann"),
  dykkerulykke: fil("hendelse_dykkerulykke"),
  lufthendelse: fil("hendelse_lufthendelse"),
  annenUlykke: fil("hendelse_annen_ulykke"),
};

const SIKKERHETSHENDELSE: Record<TypeSikkerhetshendelse, Kilde> = {
  vold: fil("hendelse_vold"),
  orden: fil("hendelse_orden"),
  PLIVO: fil("hendelse_plivo"),
  terror: fil("hendelse_terror"),
  sabotasje: fil("hendelse_sabotasje"),
  bombetrussel: fil("hendelse_bombetrussel"),
  helserelatertSikkerhetssituasjon: fil("hendelse_helserelatert_sikkerhetssituasjon"),
  annenSikkerhetshendelse: fil("hendelse_annen_sikkerhetstrussel"),
};

const PLANLAGT_HENDELSE: Record<TypePlanlagtHendelse, Kilde> = {
  arrangement: fil("hendelse_arrangement"),
  demonstrasjon: fil("hendelse_demonstrasjon"),
  VIP: reserve(Crown),
  annenPlanlagtHendelse: fil("hendelse_annen_planlagt"),
};

const HELSESAMVIRKE: Record<TypeHelsesamvirke, Kilde> = {
  firstResponder: reserve(HeartPulse),
  tvang: reserve(HandHelping),
};

const TILTAKSLOKASJON: Record<TypeTiltakslokasjon, Kilde> = {
  oppmøtested: fil("tiltak_oppmøtested"),
  bevarÅsted: reserve(Footprints),
  møtepunkt: fil("tiltak_møtepunkt"),
  leveringssted: fil("tiltak_leveringssted"),
  kontrollpunkt: fil("tiltak_kontrollpunkt"),
  kommandoplass: fil("tiltak_kommandoplass"),
  innsatsledersKO: fil("tiltak_kommandoplass"),
  helsehjelp: fil("tiltak_helsehjelp"),
  triage: fil("tiltak_triage"),
  dekontaminering: fil("tiltak_dekontaminering"),
  samleplass: fil("tiltak_samleplass"),
  mottakssenter: fil("tiltak_mottakssenter"),
  evakuerteOgPårørendesenter: fil("tiltak_EPS"),
  presseOgMedia: fil("tiltak_presse_og_media"),
  observasjonspost: fil("tiltak_observasjonspost"),
  helikopterlandingsplass: fil("tiltak_helikopterlandingsplass"),
  sambandsinstallasjon: fil("tiltak_sambandsinstallasjon"),
  depot: fil("tiltak_depot"),
  parkeringsplass: fil("tiltak_parkeringsplass"),
  kjørerute: reserve(Route),
  sikkerRute: reserve(Route),
  avsperring: fil("tiltak_avsperring"),
  evakueringssone: reserve(LogOut),
  evakueringspunkt: reserve(LogOut),
  søketeigsone: reserve(Search),
  faresone: reserve(ShieldAlert),
  sikring: reserve(Shield),
  arbeidsområde: reserve(Shovel),
  slukking: reserve(Flame),
  vannbombing: reserve(Droplets),
  begrensningslinjeVåt: reserve(Waves),
  begrensningslinjeTørr: reserve(Ban),
  vannslange: fil("tiltak_vannslange"),
  vannpumpe: fil("tiltak_vannpumpe"),
  sektorgrense: reserve(Grid2x2),
  annetTiltak: fil("tiltak_andre_tiltak"),
};

const TRANSPORTMIDDEL: Record<TypeTransportmiddel, Kilde> = {
  litenBil: fil("ressurs_liten_bil"),
  storBil: fil("ressurs_stor_bil"),
  båt: fil("ressurs_båt"),
  helikopterUtenLift: fil("ressurs_helikopter"),
  helikopterMedLift: fil("ressurs_helikopter_med_heis"),
  fly: fil("ressurs_fly"),
  tog: fil("ressurs_tog"),
  snøscooter: fil("ressurs_snøskuter"),
  vannscooter: fil("ressurs_vannskuter"),
  hest: fil("ressurs_hest"),
  motorsykkel: fil("ressurs_motorsykkel"),
  sykkel: fil("ressurs_sykkel"),
  buss: fil("ressurs_buss"),
  annetTransportmiddel: reserve(Truck),
};

const ROLLE: Record<TypeRolle, Kilde> = {
  innsatsleder: fil("ressurs_innsatsleder"),
  delleder: fil("ressurs_delleder"),
  lege: fil("ressurs_lege"),
};

const ekspert = fil("ressurs_ekspert");
const EKSPERT: Record<TypeEkspert, Kilde> = {
  CBRNE: ekspert,
  geotekniskRiskoOgNaturfare: ekspert,
  flom: ekspert,
  brannSkogbrann: ekspert,
  værKlimarisiko: ekspert,
  sjøKystfare: ekspert,
  epidemiologiSmittevern: ekspert,
  transportInfrastruktursikkerhet: ekspert,
  søkRedning: ekspert,
  annenEkspertise: ekspert,
};

const DRONE: Record<TypeDrone, Kilde> = {
  droneLuft: fil("ressurs_drone_luft"),
  droneVann: fil("ressurs_drone_vann"),
  droneLand: fil("ressurs_drone_land"),
  droneAnnen: fil("ressurs_drone"),
};

const ANNEN_RESSURS: Record<TypeAnnenRessurs, Kilde> = {
  hund: fil("ressurs_hund"),
  aggregat: fil("ressurs_aggregat"),
  annenRessurs: fil("ressurs_annen"),
};

const KONTEKST: Record<TypeKontekst, Kilde> = {
  farekilder: fil("kontekst_farekilder"),
  beskyttelsesverdigInfrastruktur: fil("kontekst_beskyttelsesverdig_infrastruktur"),
  sårbartObjekt: nær("kontekst_sårbar_infrastruktur"),
  ødelagtInfrastruktur: fil("kontekst_ødelagt_infrastruktur"),
  folkeansamling: fil("kontekst_folkeansamling"),
  hinderSperring: fil("kontekst_hinder_sperring"),
  spenningsløsKraftledning: fil("kontekst_spenningsløs_kraftledning"),
  annenKontekst: fil("kontekst_annen_kontekst"),
};

/** Egne varianter for objekter som er registrert som linje. */
const LINJEVARIANT: Partial<Record<string, string>> = {
  spenningsløsKraftledning: "kontekst_spenningsløs_kraftledning_til_linje",
};

const OBJEKT: Record<TypeObject, Kilde> = {
  nødsignal: reserve(Radio),
  spor: reserve(Footprints),
  funn: reserve(MapPin),
  person: reserve(User),
  last: reserve(Package),
  transportmiddel: reserve(Car),
  bygg: reserve(Building2),
  dyr: reserve(PawPrint),
  annet: reserve(CircleHelp),
  ikkeSatt: reserve(CircleHelp),
};

const AKTØR: Record<Aktør, Kilde> = {
  politi: fil("aktør_Politi"),
  brann: fil("aktør_Brann"),
  helse: fil("aktør_Helse"),
  HRS: reserve(LifeBuoy),
  forsvar: fil("aktør_Forsvar"),
  sivilforsvar: fil("aktør_Sivilforsvar"),
  industrivern: fil("aktør_Industrivern"),
  frivilligeOrganisasjoner: reserve(Users),
  offentligeAktører: reserve(Building2),
  andreAktører: reserve(Users),
};

/** Klasser som har eget symbol uten at en kodeliste velger det. Verdien er [kilde, norsk navn]. */
type Klassekilder = Record<string, readonly [Kilde, string]>;

const HENDELSESKLASSER: Klassekilder = {
  AnnenHendelse: [fil("hendelse_annen_hendelse"), "Annen hendelse"],
  SammensattHendelse: [nær("hendelse_annen"), "Sammensatt hendelse"],
};

const RESSURSKLASSER: Klassekilder = {
  Personell: [fil("ressurs_personell"), "Personell uten rolle"],
  Depot: [fil("ressurs_depot"), "Depot"],
};

const HENDELSESRELATERTE_KLASSER: Klassekilder = {
  Observasjon: [fil("hendelse_observasjon"), "Observasjon"],
  Observatør: [fil("hendelse_observatør"), "Observatør"],
};

/** Tomme rammer per kategori. Reserveikoner tegnes inni rammen, slik at formen fortsatt viser kategorien. */
const RAMME: Record<Symbolkategori, string | null> = {
  Hendelser: "_hendelse_femkant",
  Tiltak: "_tiltak_firkant",
  Ressurser: "_ressurs_sirkel",
  Kontekst: "_kontekst_diamant",
  Hendelsesrelatert: null,
  Aktør: null,
};

/** Formen på flaten som legges bak symbolet. Symbolfilene er svarte streker uten bakgrunn. */
export type Symbolform = "femkant" | "firkant" | "sirkel" | "diamant" | "skive" | "ingen";

const KATEGORIFORM: Record<Symbolkategori, Symbolform> = {
  Hendelser: "femkant",
  Tiltak: "firkant",
  Ressurser: "sirkel",
  Kontekst: "diamant",
  Hendelsesrelatert: "skive",
  Aktør: "skive",
};

/** Rammeformen leses av filnavnet, siden den følger symbolets pakke og ikke kodelisten det er koblet til. */
function filform(filnavn: string): Symbolform {
  if (/ B\.svg$/.test(filnavn)) return "sirkel";
  if (/_ovenfra|^aktør_/.test(filnavn)) return "ingen";
  if (/_til_linje_/.test(filnavn)) return "skive";
  if (/^_?hendelse_/.test(filnavn)) return "femkant";
  if (/^_?tiltak_/.test(filnavn)) return "firkant";
  if (/^_?ressurs_/.test(filnavn)) return "sirkel";
  if (/^_?kontekst_/.test(filnavn)) return "diamant";
  return "skive";
}

export interface Symboloppføring {
  kategori: Symbolkategori;
  /** Kodelisten verdien hører til, eller «Klasse» når symbolet følger klassen. */
  kodeliste: string;
  kode: string;
  etikett: string;
  /** Valgt fil i public/symbols, eller null når et reserveikon brukes. */
  fil: string | null;
  /** Variant som brukes når objektet er registrert som linje. */
  linjefil: string | null;
  /** Symbolsettet har ikke et eget symbol for verdien; nærmeste beslektede symbol er brukt. */
  nærmeste: boolean;
  /** Eldre varianter av valgt fil, som versjonsregelen har valgt bort. */
  forkastet: readonly string[];
  form: Symbolform;
  ikon: LucideIcon;
}

function oppføring(
  kategori: Symbolkategori,
  kodeliste: string,
  kode: string,
  etikett: string,
  kilde: Kilde,
): Symboloppføring {
  const vinner = "grunnnavn" in kilde ? VINNERE.get(kilde.grunnnavn) : undefined;
  const linjevinner = VINNERE.get(LINJEVARIANT[kode] ?? "");
  return {
    kategori,
    kodeliste,
    kode,
    etikett,
    fil: vinner?.fil ?? null,
    linjefil: kategori === "Kontekst" ? (linjevinner?.fil ?? null) : null,
    nærmeste: "grunnnavn" in kilde && kilde.nærmeste,
    forkastet: vinner?.forkastet ?? [],
    form: vinner ? filform(vinner.fil) : KATEGORIFORM[kategori],
    ikon: "ikon" in kilde ? kilde.ikon : CircleHelp,
  };
}

function fraKodeliste<K extends string>(
  kategori: Symbolkategori,
  navn: Kodelistenavn,
  kilder: Record<K, Kilde>,
): Symboloppføring[] {
  const etiketter = new Map<string, string>(KODELISTER[navn].verdier.map((v) => [v.kode, v.etikett]));
  return (Object.entries(kilder) as [K, Kilde][]).map(([kode, kilde]) =>
    oppføring(kategori, navn, kode, etiketter.get(kode) ?? kode, kilde),
  );
}

const fraKlasser = (kategori: Symbolkategori, kilder: Klassekilder): Symboloppføring[] =>
  Object.entries(kilder).map(([kode, [kilde, etikett]]) => oppføring(kategori, "Klasse", kode, etikett, kilde));

/** Alle koblede kodelisteverdier. Rekkefølgen er den symbolbiblioteket viser. */
export const SYMBOLOPPFØRINGER: readonly Symboloppføring[] = [
  ...fraKodeliste("Hendelser", "TypeNaturhendelse", NATURHENDELSE),
  ...fraKodeliste("Hendelser", "TypeUlykke", ULYKKE),
  ...fraKodeliste("Hendelser", "TypeSikkerhetshendelse", SIKKERHETSHENDELSE),
  ...fraKodeliste("Hendelser", "TypePlanlagtHendelse", PLANLAGT_HENDELSE),
  ...fraKodeliste("Hendelser", "TypeHelsesamvirke", HELSESAMVIRKE),
  ...fraKlasser("Hendelser", HENDELSESKLASSER),
  ...fraKodeliste("Tiltak", "TypeTiltakslokasjon", TILTAKSLOKASJON),
  ...fraKodeliste("Ressurser", "TypeTransportmiddel", TRANSPORTMIDDEL),
  ...fraKodeliste("Ressurser", "TypeRolle", ROLLE),
  ...fraKodeliste("Ressurser", "TypeEkspert", EKSPERT),
  ...fraKodeliste("Ressurser", "TypeDrone", DRONE),
  ...fraKodeliste("Ressurser", "TypeAnnenRessurs", ANNEN_RESSURS),
  ...fraKlasser("Ressurser", RESSURSKLASSER),
  ...fraKodeliste("Kontekst", "TypeKontekst", KONTEKST),
  ...fraKodeliste("Hendelsesrelatert", "TypeObject", OBJEKT),
  ...fraKlasser("Hendelsesrelatert", HENDELSESRELATERTE_KLASSER),
  ...fraKodeliste("Aktør", "Aktør", AKTØR),
];

/** Flere kodelister har like koder (f.eks. «flom» og «CBRNE»), derfor inngår kodelisten i nøkkelen. */
const nøkkel = symbolKey;

/** Nøkkelen en egendefinert SVG lagres under for denne oppføringen. */
export const codeKeyFor = (o: Pick<Symboloppføring, "kategori" | "kodeliste" | "kode">) =>
  symbolKey(o.kategori, o.kodeliste, o.kode);

export const erKjentCodeKey = (codeKey: string) => OPPSLAG.has(codeKey);

const OPPSLAG = new Map(SYMBOLOPPFØRINGER.map((o) => [nøkkel(o.kategori, o.kodeliste, o.kode), o]));

export interface Symbolnøkkel {
  category: Symbolkategori;
  /** Kodelisten koden hører til. Kan utelates når koden er entydig i kategorien. */
  codelist?: string;
  code: string;
}

export function finnSymbol({ category, codelist, code }: Symbolnøkkel): Symboloppføring {
  const funnet = codelist
    ? OPPSLAG.get(nøkkel(category, codelist, code))
    : SYMBOLOPPFØRINGER.find((o) => o.kategori === category && o.kode === code);
  return funnet ?? oppføring(category, codelist ?? "Ukjent", code, code, reserve(CircleHelp));
}

/* ───────────── Statistikk til symbolbiblioteket ───────────── */

const brukteFiler = new Set(
  [
    ...SYMBOLOPPFØRINGER.flatMap((o) => [o.fil, o.linjefil]),
    ...Object.values(RAMME).map((grunnnavn) => VINNERE.get(grunnnavn ?? "")?.fil ?? null),
  ].filter((f): f is string => f !== null),
);

const valgteFiler = [...VINNERE.values()].map((v) => v.fil);

export const SYMBOLSTATISTIKK = {
  /** Alle SVG-filer i public/symbols. */
  antallFiler: SYMBOLFILER.length,
  /** Filer igjen etter at høyeste nummerering er valgt for hvert grunnnavn. */
  antallValgt: valgteFiler.length,
  /** Eldre varianter som er valgt bort. */
  forkastet: [...VINNERE.values()].flatMap((v) => v.forkastet).sort((a, b) => a.localeCompare(b, "nb")),
  /** Valgte filer som er koblet til en kodelisteverdi, en klasse eller brukes som ramme. */
  koblet: valgteFiler.filter((f) => brukteFiler.has(f)).sort((a, b) => a.localeCompare(b, "nb")),
  /** Valgte filer som ikke er koblet til noe ennå. */
  ukoblet: valgteFiler.filter((f) => !brukteFiler.has(f)).sort((a, b) => a.localeCompare(b, "nb")),
} as const;

/* ───────────── Symbol for objekter i scenarioet ───────────── */

export function hendelsesnøkkel(hendelse: Hendelse): Symbolnøkkel {
  switch (hendelse.hendelsesType) {
    case "Naturhendelse":
      return { category: "Hendelser", codelist: "TypeNaturhendelse", code: hendelse.naturhendelseType };
    case "Ulykke":
      return { category: "Hendelser", codelist: "TypeUlykke", code: hendelse.ulykkeType };
    case "Sikkerhetshendelse":
      return { category: "Hendelser", codelist: "TypeSikkerhetshendelse", code: hendelse.sikkerhetshendelseType };
    case "PlanlagtHendelse":
      return { category: "Hendelser", codelist: "TypePlanlagtHendelse", code: hendelse.planlagtHendelsesType };
    case "Helsesamvirke":
      return { category: "Hendelser", codelist: "TypeHelsesamvirke", code: hendelse.samvirkeType };
    case "AnnenHendelse":
      return { category: "Hendelser", codelist: "Klasse", code: "AnnenHendelse" };
  }
}

/** Personell vises med rollen, deretter ekspertisen, og ellers det generelle personellsymbolet. */
export function ressursnøkkel(ressurs: Ressurs): Symbolnøkkel {
  switch (ressurs.ressursType) {
    case "Transportmiddel":
      return { category: "Ressurser", codelist: "TypeTransportmiddel", code: ressurs.type };
    case "Personell":
      if (ressurs.rolle) return { category: "Ressurser", codelist: "TypeRolle", code: ressurs.rolle };
      if (ressurs.typeEkspert) return { category: "Ressurser", codelist: "TypeEkspert", code: ressurs.typeEkspert };
      return { category: "Ressurser", codelist: "Klasse", code: "Personell" };
    case "Drone":
      return { category: "Ressurser", codelist: "TypeDrone", code: ressurs.dronetype };
    case "Depot":
      return { category: "Ressurser", codelist: "Klasse", code: "Depot" };
    case "AnnenRessurs":
      return { category: "Ressurser", codelist: "TypeAnnenRessurs", code: ressurs.type };
  }
}

export const tiltaksnøkkel = (tiltak: Pick<Tiltakslokasjon, "type">): Symbolnøkkel => ({
  category: "Tiltak",
  codelist: "TypeTiltakslokasjon",
  code: tiltak.type,
});

export const kontekstnøkkel = (kontekst: Pick<Kontekst, "type">): Symbolnøkkel => ({
  category: "Kontekst",
  codelist: "TypeKontekst",
  code: kontekst.type,
});

export const objektnøkkel = (objekt: Pick<Objekt, "typeObjekt">): Symbolnøkkel => ({
  category: "Hendelsesrelatert",
  codelist: "TypeObject",
  code: objekt.typeObjekt,
});

export const OBSERVASJONSNØKKEL: Symbolnøkkel = { category: "Hendelsesrelatert", codelist: "Klasse", code: "Observasjon" };

const HENDELSESTYPER = ["Naturhendelse", "Ulykke", "Sikkerhetshendelse", "PlanlagtHendelse", "Helsesamvirke", "AnnenHendelse"];
const RESSURSTYPER = ["Transportmiddel", "Personell", "Drone", "Depot", "AnnenRessurs"];

/** Symbolet for et vilkårlig objekt i registeret, ut fra klassenavnet. null for klasser uten symbol (flater, rutenett). */
export function nøkkelForObjekt(klasse: string, data: object): Symbolnøkkel | null {
  if (HENDELSESTYPER.includes(klasse)) return hendelsesnøkkel(data as Hendelse);
  if (RESSURSTYPER.includes(klasse)) return ressursnøkkel(data as Ressurs);
  switch (klasse) {
    case "SammensattHendelse":
      return { category: "Hendelser", codelist: "Klasse", code: klasse };
    case "Tiltakslokasjon":
      return tiltaksnøkkel(data as Tiltakslokasjon);
    case "Kontekst":
      return kontekstnøkkel(data as Kontekst);
    case "Objekt":
      return objektnøkkel(data as Objekt);
    case "Observasjon":
    case "Observatør":
      return { category: "Hendelsesrelatert", codelist: "Klasse", code: klasse };
    default:
      return null;
  }
}

/* ───────────── Visning ───────────── */

/** Lys bakgrunn tonet med en farge, f.eks. etatens. Tar navnet på en CSS-variabel. */
/** Symbolbakgrunn tonet med en farge. En sort farge kan ha en lysere `-ton`, så strekene i symbolet synes. */
export const tonetBakgrunn = (variabel: string) =>
  `color-mix(in oklch, var(${variabel}-ton, var(${variabel})) 42%, var(--symbol-bak))`;

const RESERVEFORM: Record<Symbolform, Exclude<ShapeKind, "annet">> = {
  femkant: "femkant",
  firkant: "firkant",
  diamant: "diamant",
  sirkel: "sirkel",
  skive: "sirkel",
  ingen: "sirkel",
};

/** Bildet som vises for et symbol akkurat nå: egendefinert SVG, standardfil eller kategoriens ramme. */
export function symbolbilde(symbol: Symboloppføring, customSymbols: CustomSymbols, linje = false) {
  const linjevariant = linje && symbol.linjefil !== null;
  /* En egendefinert SVG erstatter symbolet i samme ramme; linjevarianten har sin egen fil. */
  const egen = linjevariant ? undefined : customSymbols[codeKeyFor(symbol)];
  const symbolfil = egen ? egen.fileName : linjevariant ? symbol.linjefil : symbol.fil;
  const ramme = symbolfil ? null : (VINNERE.get(RAMME[symbol.kategori] ?? "")?.fil ?? null);
  const bilde = symbolfil ?? ramme;
  return {
    egen,
    symbolfil,
    ramme,
    form: linjevariant ? ("skive" as const) : symbol.form,
    src: egen ? egen.dataUrl : bilde ? symbolsti(bilde) : null,
  };
}

/**
 * Rammen fokuspulsen tegner. På skive ligger bildet innfelt, så der følger pulsen skiven. Ellers
 * leses ytterformen ut av SVG-en; til den er hentet, eller når den mangler, brukes symbolets form.
 */
export function rammeFor(form: Symbolform, src: string | null): SymbolFrame & { innfelt: boolean } {
  const reserve = { ...fallbackFrame(RESERVEFORM[form]), innfelt: false };
  if (form === "skive" || !src) return reserve;
  const lest = kjentRamme(src);
  return lest ? { ...lest, innfelt: true } : reserve;
}

export interface SchemaSymbolProps extends Symbolnøkkel {
  /** Bredde og høyde i piksler. */
  size?: number;
  /** CSS-farge på flaten bak symbolet. Standard er hvit. */
  bakgrunn?: string;
  /** CSS-farge på en kontur utenfor symbolet, f.eks. prioritetsfargen. */
  kant?: string;
  /** Bruk linjevarianten av symbolet når den finnes. */
  linje?: boolean;
  /** Tar med fokuspulsen i symbolets egen form og rammefarge. Den vises av stilen rundt symbolet. */
  puls?: boolean;
  className?: string;
}

/**
 * Viser symbolet for en kodelisteverdi. Brukes både i React-grensesnittet og, gjengitt til HTML, i Leaflet-markørene.
 * Stilen ligger i gh-sym-klassene i src/styles.css.
 */
export function SchemaSymbol({
  size = 32,
  bakgrunn,
  kant,
  linje = false,
  puls = false,
  className,
  ...symbolnøkkel
}: SchemaSymbolProps): ReactElement {
  const symbol = finnSymbol(symbolnøkkel);
  /* Lageret leses likt på tjener og klient: egendefinerte symboler lastes først etter hydrering. */
  const { customSymbols } = useSyncExternalStore(
    symbolregister.abonner,
    symbolregister.les,
    symbolregister.les,
  );
  /* Rammene hentes fra SVG-filene i bakgrunnen; symbolet tegnes på nytt når de er lest. */
  useSyncExternalStore(symbolrammer.abonner, symbolrammer.versjon, symbolrammer.versjon);
  const { egen, symbolfil, ramme, form, src: bildesti } = symbolbilde(symbol, customSymbols, linje);
  const pulsramme = puls ? rammeFor(form, bildesti) : null;
  const reservekant = !symbolfil && !ramme ? "var(--symbol-strek)" : undefined;
  const ytterkant = kant ?? reservekant;

  const stil = {
    "--s": `${size}px`,
    ...(bakgrunn ? { "--bak": bakgrunn } : {}),
    ...(ytterkant ? { "--kant": ytterkant } : {}),
  } as CSSProperties;

  return createElement(
    "span",
    {
      className: ["gh-sym", `gh-sym-${form}`, symbolfil ? "" : "gh-sym-reserve", className ?? ""].filter(Boolean).join(" "),
      style: stil,
      role: "img",
      "aria-label": symbol.etikett,
      "data-symbol": symbolfil ?? "reserveikon",
      ...(egen ? { "data-egendefinert": "" } : {}),
    },
    pulsramme
      ? createElement(
          "svg",
          {
            className: "symbol-focus-pulse",
            viewBox: pulsramme.viewBox,
            "aria-hidden": true,
            "data-form": pulsramme.shapeKind,
            /* Fargen er den ytre konturen når symbolet har en, ellers rammefargen i SVG-en. */
            style: { "--pulsfarge": kant ?? pulsramme.borderColor } as CSSProperties,
            ...(kant ? { "data-kant": "" } : {}),
            ...(!kant && pulsramme.mørk ? { "data-mork": "" } : {}),
            ...(pulsramme.innfelt ? {} : { "data-hel": "" }),
          },
          ...["fast", "bolge", "bolge symbol-focus-sen"].map((lag) =>
            createElement("g", {
              key: lag,
              className: `symbol-focus-${lag}`,
              dangerouslySetInnerHTML: { __html: pulsramme.shapeSvgMarkup },
            }),
          ),
        )
      : null,
    ytterkant ? createElement("span", { className: "gh-sym-kant" }) : null,
    form === "ingen" ? null : createElement("span", { className: "gh-sym-bak" }),
    bildesti ? createElement("img", { src: bildesti, alt: "", draggable: false }) : null,
    symbolfil ? null : createElement(symbol.ikon, { className: "gh-sym-ikon", strokeWidth: 2.4, "aria-hidden": true }),
  );
}
