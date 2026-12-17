import type * as GeoJSON from "geojson";
import {
  FARGEKODE_BYGG,
  KODELISTER,
  OBSERVASJONSMÅTE,
  TYPE_FARESONE,
  TYPE_KONTEKST,
  TYPE_NATURHENDELSE,
  TYPE_OBJECT,
  TYPE_PLANLAGT_HENDELSE,
  TYPE_HELSESAMVIRKE,
  TYPE_SIKKERHETSHENDELSE,
  TYPE_SKADESTED,
  TYPE_TILTAKSLOKASJON,
  TYPE_TRANSPORTMIDDEL,
  TYPE_ULYKKE,
  TYPE_ANNEN_RESSURS,
  TYPE_DRONE,
  TYPE_ROLLE,
  etikett,
  type Kodeliste,
} from "@/data/codelists";
import { SCENARIOTID } from "@/data/scenarios/hjelpere";
import { tidsetikett, timerFram } from "@/lib/tidslinje";
import type {
  Aktør,
  FargekodeBygg,
  Hendelse,
  Hovedaktør,
  Kompleksitet,
  PrioritetHendelse,
  Ressurs,
  Scenario,
  TilgjengelighetOps,
} from "@/types/geografiskeHendelser";

export type Perspektiv = "felles" | Hovedaktør;

export const PERSPEKTIVER: readonly { id: Perspektiv; navn: string }[] = [
  { id: "felles", navn: "Felles bilde" },
  { id: "politi", navn: "Politi" },
  { id: "brann", navn: "Brann" },
  { id: "helse", navn: "Helse" },
  { id: "HRS", navn: "HRS" },
];

export const KARTLAG = [
  { id: "hendelsesområde", navn: "Hendelsesområde" },
  { id: "innsatsområde", navn: "Innsatsområde" },
  { id: "skadested", navn: "Skadested" },
  { id: "framskrivning", navn: "Framskrivning" },
  { id: "tiltak", navn: "Tiltakslokasjoner" },
  { id: "ressurser", navn: "Ressurser (inkl. frie)" },
  { id: "synsfelt", navn: "Drone-synsfelt" },
  { id: "objekter", navn: "Objekter & Observasjoner" },
  { id: "kontekst", navn: "Kontekst" },
  { id: "referansesystem", navn: "Lokalt referansesystem (Rutenett & FargekodeBygg)" },
] as const;

export type BakgrunnId = "graatone" | "topo" | "mork";

export const BAKGRUNNSKART: readonly { id: BakgrunnId; navn: string }[] = [
  { id: "graatone", navn: "Gråtone" },
  { id: "topo", navn: "Topo farge" },
  { id: "mork", navn: "Mørkt operativt" },
];

export type LagId = (typeof KARTLAG)[number]["id"];
export type Lagvalg = Record<LagId, boolean>;

export const ALLE_LAG_PÅ: Lagvalg = {
  hendelsesområde: true,
  innsatsområde: true,
  skadested: true,
  framskrivning: true,
  tiltak: true,
  ressurser: true,
  synsfelt: true,
  objekter: true,
  kontekst: true,
  referansesystem: true,
};

/* ───────────── Farger (navn på CSS-variabler i src/styles.css) ───────────── */

export const AKTØRFARGE: Record<Aktør, string> = {
  politi: "--etat-politi",
  brann: "--etat-brann",
  helse: "--etat-helse",
  HRS: "--etat-hrs",
  forsvar: "--etat-forsvar",
  sivilforsvar: "--etat-sivilforsvar",
  industrivern: "--etat-industrivern",
  frivilligeOrganisasjoner: "--etat-frivillige",
  offentligeAktører: "--etat-offentlige",
  andreAktører: "--etat-andre",
};

export const PRIORITETSFARGE: Record<PrioritetHendelse, string> = {
  høy: "--prio-hoy",
  middels: "--prio-middels",
  lav: "--prio-lav",
  ingen: "--prio-ingen",
  ikkeSatt: "--prio-ingen",
};

export const TILGJENGELIGHETSFARGE: Record<TilgjengelighetOps, string> = {
  opptatt: "--tilgj-opptatt",
  delvisTilgjengelig: "--tilgj-delvis",
  ledig: "--tilgj-ledig",
  ikkeSatt: "--tilgj-ikke-satt",
};

export const BYGGFARGE: Record<FargekodeBygg, { farge: string; kant: string }> = {
  hvit: { farge: "--bygg-hvit", kant: "--bygg-sort" },
  sort: { farge: "--bygg-sort", kant: "--bygg-hvit" },
  grønn: { farge: "--sone-gronn", kant: "--bygg-sort" },
  rød: { farge: "--sone-rod", kant: "--bygg-sort" },
};

/** Hvem vurderingen som vises tilhører: de utledede verdiene i felles bilde, ellers valgt etats egne. */
export const VURDERINGSNAVN: Record<Perspektiv, string> = {
  felles: "Utledet",
  politi: "Politiets vurdering",
  brann: "Branns vurdering",
  helse: "Helses vurdering",
  HRS: "HRS' vurdering",
};

/* ───────────── Hendelser sett fra et aktørperspektiv ───────────── */

export interface Vurdering {
  prioritet: PrioritetHendelse;
  kompleksitet: Kompleksitet;
}

/** Prioritet og kompleksitet slik valgt aktør ser hendelsen. null = aktøren har ikke vurdert den. */
export function vurderingFor(hendelse: Hendelse, perspektiv: Perspektiv): Vurdering | null {
  if (perspektiv === "felles") {
    return { prioritet: hendelse.prioritet, kompleksitet: hendelse.kompleksitet };
  }
  const egen = hendelse.aktørPerspektiv.find((p) => p.aktør === perspektiv);
  if (!egen) return null;
  return { prioritet: egen.prioritet, kompleksitet: egen.kompleksitet ?? "ikkeSatt" };
}

export function hendelsestype(hendelse: Hendelse): {
  klasse: string;
  undertype: string;
  bokstav: string;
} {
  switch (hendelse.hendelsesType) {
    case "Naturhendelse":
      return {
        klasse: "Naturhendelse",
        undertype: etikett(TYPE_NATURHENDELSE, hendelse.naturhendelseType),
        bokstav: "N",
      };
    case "Ulykke":
      return {
        klasse: "Ulykke",
        undertype: etikett(TYPE_ULYKKE, hendelse.ulykkeType),
        bokstav: "U",
      };
    case "Sikkerhetshendelse":
      return {
        klasse: "Sikkerhetshendelse",
        undertype: etikett(TYPE_SIKKERHETSHENDELSE, hendelse.sikkerhetshendelseType),
        bokstav: "S",
      };
    case "PlanlagtHendelse":
      return {
        klasse: "Planlagt hendelse",
        undertype: etikett(TYPE_PLANLAGT_HENDELSE, hendelse.planlagtHendelsesType),
        bokstav: "P",
      };
    case "Helsesamvirke":
      return {
        klasse: "Helsesamvirke",
        undertype: etikett(TYPE_HELSESAMVIRKE, hendelse.samvirkeType),
        bokstav: "H",
      };
    case "AnnenHendelse":
      return { klasse: "Annen hendelse", undertype: hendelse.beskrivelse, bokstav: "A" };
  }
}

export function ressurstype(ressurs: Ressurs): string {
  switch (ressurs.ressursType) {
    case "Transportmiddel":
      return etikett(TYPE_TRANSPORTMIDDEL, ressurs.type);
    case "Personell":
      return ressurs.rolle ? etikett(TYPE_ROLLE, ressurs.rolle) : "Personell";
    case "Drone":
      return etikett(TYPE_DRONE, ressurs.dronetype);
    case "Depot":
      return "Depot";
    case "AnnenRessurs":
      return etikett(TYPE_ANNEN_RESSURS, ressurs.type);
  }
}

/* ───────────── Register over alle objekter i situasjonsbildet ───────────── */

export interface Oppføring {
  id: string;
  /** Klassenavn fra applikasjonsskjemaet. */
  klasse: string;
  tittel: string;
  undertittel?: string;
  data: object;
  hendelseId: string | null;
  geometrier: GeoJSON.Geometry[];
  lag: LagId | null;
}

export type Register = ReadonlyMap<string, Oppføring>;

export function byggRegister(s: Scenario): Register {
  const register = new Map<string, Oppføring>();
  const leggTil = (oppføring: Oppføring) => register.set(oppføring.id, oppføring);
  const medUndertittel = (tekst: string | undefined) => (tekst ? { undertittel: tekst } : {});
  const tid = (estimertTidspunkt: string | undefined) =>
    tidsetikett(timerFram(estimertTidspunkt, SCENARIOTID));

  for (const h of s.hendelser) {
    const type = hendelsestype(h);
    leggTil({
      id: h.identifikasjon.lokalId,
      klasse: h.hendelsesType,
      tittel: h.betegnelse ?? type.undertype,
      undertittel: `${type.klasse} · ${type.undertype}`,
      data: h,
      hendelseId: null,
      geometrier: [h.punkt],
      lag: null,
    });
  }

  for (const sh of s.sammensatteHendelser) {
    leggTil({
      id: sh.identifikasjon.lokalId,
      klasse: "SammensattHendelse",
      tittel: sh.kommentar ?? "Sammensatt hendelse",
      undertittel: `${sh.hendelseIds.length} hendelser`,
      data: sh,
      hendelseId: null,
      geometrier: s.hendelser
        .filter((h) => sh.hendelseIds.includes(h.identifikasjon.lokalId))
        .map((h) => h.punkt),
      lag: null,
    });
  }

  for (const o of s.hendelsesområder) {
    leggTil({
      id: o.identifikasjon.lokalId,
      klasse: "Hendelsesområde",
      tittel: "Hendelsesområde",
      ...medUndertittel(o.beskrivelse),
      data: o,
      hendelseId: o.hendelseId,
      geometrier: [o.flate],
      lag: "hendelsesområde",
    });
    for (const f of o.scenario) {
      leggTil({
        id: f.identifikasjon.lokalId,
        klasse: "FramskrevetHendelsesområde",
        tittel: `Framskrevet hendelsesområde ${tid(f.estimertTidspunkt)}`,
        ...medUndertittel(f.beskrivelse),
        data: f,
        hendelseId: o.hendelseId,
        geometrier: [f.flate],
        lag: "framskrivning",
      });
    }
  }

  for (const o of s.innsatsområder) {
    leggTil({
      id: o.identifikasjon.lokalId,
      klasse: "Innsatsområde",
      tittel: "Innsatsområde",
      ...medUndertittel(o.beskrivelse),
      data: o,
      hendelseId: o.hendelseId,
      geometrier: [o.flate],
      lag: "innsatsområde",
    });
    for (const f of o.scenario) {
      leggTil({
        id: f.identifikasjon.lokalId,
        klasse: "FramskrevetInnsatsområde",
        tittel: `Framskrevet innsatsområde ${tid(f.estimertTidspunkt)}`,
        ...medUndertittel(f.beskrivelse),
        data: f,
        hendelseId: o.hendelseId,
        geometrier: [f.flate],
        lag: "framskrivning",
      });
    }
  }

  for (const sk of s.skadesteder) {
    const type = sk.typeSkadested ? etikett(TYPE_SKADESTED, sk.typeSkadested) : "Skadested";
    leggTil({
      id: sk.identifikasjon.lokalId,
      klasse: "Skadested",
      tittel: type,
      ...medUndertittel(sk.beskrivelse),
      data: sk,
      hendelseId: sk.hendelseId,
      geometrier: [sk.sted],
      lag: "skadested",
    });
    for (const f of sk.framskriving) {
      const framskrevetType = f.typeSkadested
        ? etikett(TYPE_SKADESTED, f.typeSkadested)
        : "skadested";
      leggTil({
        id: f.identifikasjon.lokalId,
        klasse: "FramskrevetSkadested",
        tittel: `Framskrevet ${framskrevetType.toLowerCase()} ${tid(f.estimertTidspunkt)}`,
        ...medUndertittel(f.beskrivelse),
        data: f,
        hendelseId: sk.hendelseId,
        geometrier: [f.sted],
        lag: "framskrivning",
      });
    }
  }

  for (const t of s.tiltakslokasjoner) {
    const sone = t.typeFaresone ? ` · ${etikett(TYPE_FARESONE, t.typeFaresone)}` : "";
    leggTil({
      id: t.identifikasjon.lokalId,
      klasse: "Tiltakslokasjon",
      tittel: `${etikett(TYPE_TILTAKSLOKASJON, t.type)}${sone}`,
      ...medUndertittel(t.kommentar),
      data: t,
      hendelseId: t.hendelseId,
      geometrier: [t.posisjon],
      lag: "tiltak",
    });
  }

  for (const k of s.kontekster) {
    leggTil({
      id: k.identifikasjon.lokalId,
      klasse: "Kontekst",
      tittel: etikett(TYPE_KONTEKST, k.type),
      ...medUndertittel(k.kommentar),
      data: k,
      hendelseId: k.hendelseId,
      geometrier: [k.posisjon],
      lag: "kontekst",
    });
  }

  for (const r of s.ressurser) {
    leggTil({
      id: r.identifikasjon.lokalId,
      klasse: r.ressursType,
      tittel: r.ressursID,
      undertittel: ressurstype(r),
      data: r,
      hendelseId: r.hendelseId,
      geometrier: r.ressursType === "Drone" && r.synsfelt ? [r.posisjon, r.synsfelt] : [r.posisjon],
      lag: "ressurser",
    });
  }

  for (const o of s.observatører) {
    leggTil({
      id: o.identifikasjon.lokalId,
      klasse: "Observatør",
      tittel: o.sensor
        ? "Observatør (sensor)"
        : o.OPSoperatør
          ? "Observatør (OPS-operatør)"
          : "Observatør",
      undertittel: o.virksomhet ?? "Publikum",
      data: o,
      hendelseId: null,
      geometrier: [],
      lag: null,
    });
  }

  for (const o of s.observasjoner) {
    const objekt = s.objekter.find((obj) => o.objektIds.includes(obj.identifikasjon.lokalId));
    leggTil({
      id: o.identifikasjon.lokalId,
      klasse: "Observasjon",
      tittel: `Observasjon (${etikett(OBSERVASJONSMÅTE, o.observasjonsmåte).toLowerCase()})`,
      ...medUndertittel(o.kommentar),
      data: o,
      hendelseId: objekt?.hendelseId ?? null,
      geometrier: o.objektPosisjon
        ? [o.observertFraPosisjon, o.objektPosisjon]
        : [o.observertFraPosisjon],
      lag: "objekter",
    });
  }

  for (const o of s.objekter) {
    leggTil({
      id: o.identifikasjon.lokalId,
      klasse: "Objekt",
      tittel: `Objekt · ${etikett(TYPE_OBJECT, o.typeObjekt)}`,
      ...medUndertittel(o.kommentar),
      data: o,
      hendelseId: o.hendelseId,
      geometrier: [o.posisjon],
      lag: "objekter",
    });
  }

  for (const g of s.objektgrupper) {
    leggTil({
      id: g.id,
      klasse: "Objektgruppe",
      tittel: g.navn,
      undertittel: `${g.objektIds.length} objekter`,
      data: g,
      hendelseId: g.hendelseId,
      geometrier: s.objekter
        .filter((o) => g.objektIds.includes(o.identifikasjon.lokalId))
        .map((o) => o.posisjon),
      lag: "objekter",
    });
  }

  for (const l of s.lokaleReferansesystemer) {
    leggTil({
      id: l.identifikasjon.lokalId,
      klasse: "LokaltReferansesystem",
      tittel: l.navn,
      undertittel:
        l.typeReferansesystem === "rutenett"
          ? `Rutenett · ${l.referanseruter.length} ruter`
          : `Fargekode bygg · ${l.fargekodeBygg.map((side) => etikett(FARGEKODE_BYGG, side.bygningsSide)).join(", ")}`,
      data: l,
      hendelseId: l.hendelseId,
      geometrier:
        l.typeReferansesystem === "rutenett"
          ? l.referanseruter.map((r) => r.posisjon)
          : l.fargekodeBygg.map((side) => side.posisjon),
      lag: "referansesystem",
    });
  }

  return register;
}

/* ───────────── Relasjoner ───────────── */

const erRelasjonsnøkkel = (nøkkel: string) => /Ids?$/.test(nøkkel);

/** Alle id-er et objekt peker til gjennom egenskaper som slutter på Id eller Ids. */
export function referanserFra(data: object): string[] {
  const funnet: string[] = [];
  for (const [nøkkel, verdi] of Object.entries(data)) {
    if (!erRelasjonsnøkkel(nøkkel)) continue;
    if (typeof verdi === "string") funnet.push(verdi);
    else if (Array.isArray(verdi))
      funnet.push(...verdi.filter((v): v is string => typeof v === "string"));
  }
  return funnet;
}

/** Alle objekter som peker til gitt id. */
export function referertAv(register: Register, id: string): Oppføring[] {
  return [...register.values()].filter((o) => o.id !== id && referanserFra(o.data).includes(id));
}

const OMRÅDELAG: readonly (LagId | null)[] = ["hendelsesområde", "innsatsområde", "skadested"];
const RESSURSKLASSER = ["Transportmiddel", "Personell", "Drone", "Depot", "AnnenRessurs"];

/**
 * Geometriene kartet skal zoome til. En hendelse vises med sine områder og skadesteder,
 * slik at lange kjøreruter og fjerne leveringssteder ikke trekker utsnittet ut. Et objekt vises
 * med observasjonene sine, og en ressurs med ressursene og tiltakslokasjonene den er knyttet til.
 */
export function fokusgeometrier(register: Register, id: string): GeoJSON.Geometry[] {
  const oppføring = register.get(id);
  if (!oppføring) return [];
  if (oppføring.klasse === "Objekt") {
    const observasjoner = referertAv(register, id).filter((o) => o.klasse === "Observasjon");
    return [...oppføring.geometrier, ...observasjoner.flatMap((o) => o.geometrier)];
  }
  if (RESSURSKLASSER.includes(oppføring.klasse)) {
    const { hendelseId: _hendelse, ...utenHendelse } = oppføring.data as { hendelseId?: unknown };
    const tilknyttet = [
      ...referanserFra(utenHendelse).flatMap((målId) => register.get(målId) ?? []),
      ...referertAv(register, id).filter((o) => RESSURSKLASSER.includes(o.klasse)),
    ];
    return [...oppføring.geometrier, ...tilknyttet.flatMap((o) => o.geometrier)];
  }
  const hendelseIder =
    oppføring.klasse === "SammensattHendelse" ? referanserFra(oppføring.data) : [id];
  const tilhørende = [...register.values()].filter(
    (o) => o.hendelseId !== null && hendelseIder.includes(o.hendelseId),
  );
  const områder = tilhørende.filter((o) => OMRÅDELAG.includes(o.lag));
  const utvalg = områder.length > 0 ? områder : tilhørende;
  return [...oppføring.geometrier, ...utvalg.flatMap((o) => o.geometrier)];
}

/* ───────────── Kodelisteoppslag for detaljvisningen ───────────── */

const KODEFELT: Record<string, Kodeliste> = {
  opphavsaktør: KODELISTER.Hovedaktør,
  aktør: KODELISTER.Aktør,
  prioritet: KODELISTER.PrioritetHendelse,
  kompleksitet: KODELISTER.Kompleksitet,
  naturhendelseType: KODELISTER.TypeNaturhendelse,
  ulykkeType: KODELISTER.TypeUlykke,
  sikkerhetshendelseType: KODELISTER.TypeSikkerhetshendelse,
  planlagtHendelsesType: KODELISTER.TypePlanlagtHendelse,
  samvirkeType: KODELISTER.TypeHelsesamvirke,
  typeSkadested: KODELISTER.TypeSkadested,
  observasjonsmåte: KODELISTER.Observasjonsmåte,
  observasjonskvalitet: KODELISTER.Observasjonskvalitet,
  posisjonskvalitet: KODELISTER.Posisjonskvalitet,
  typeObjekt: KODELISTER.TypeObject,
  tilgjengelighetOps: KODELISTER.TilgjengelighetOps,
  tilgjengelighetHendelse: KODELISTER.TilgjengelighetHendelse,
  rolle: KODELISTER.TypeRolle,
  typeEkspert: KODELISTER.TypeEkspert,
  dronetype: KODELISTER.TypeDrone,
  status: KODELISTER.Status,
  typeFaresone: KODELISTER.TypeFaresone,
  typeRute: KODELISTER.TypeRute,
  typeReferansesystem: KODELISTER.TypeReferansesystem,
  bygningsSide: KODELISTER.FargekodeBygg,
};

const TYPEFELT: Record<string, Kodeliste> = {
  Transportmiddel: KODELISTER.TypeTransportmiddel,
  AnnenRessurs: KODELISTER.TypeAnnenRessurs,
  Tiltakslokasjon: KODELISTER.TypeTiltakslokasjon,
  Kontekst: KODELISTER.TypeKontekst,
};

export function kodelisteFor(klasse: string, nøkkel: string): Kodeliste | undefined {
  return nøkkel === "type" ? TYPEFELT[klasse] : KODEFELT[nøkkel];
}

/* ───────────── Formatering ───────────── */

const tidsformat = new Intl.DateTimeFormat("nb-NO", {
  timeZone: "Europe/Oslo",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const klokkeformat = new Intl.DateTimeFormat("nb-NO", {
  timeZone: "Europe/Oslo",
  hour: "2-digit",
  minute: "2-digit",
});

export const formaterTid = (iso: string) => tidsformat.format(new Date(iso));
export const formaterKlokke = (iso: string) => klokkeformat.format(new Date(iso));

export function alleKoordinater(geometri: GeoJSON.Geometry): GeoJSON.Position[] {
  switch (geometri.type) {
    case "Point":
      return [geometri.coordinates];
    case "MultiPoint":
    case "LineString":
      return geometri.coordinates;
    case "MultiLineString":
    case "Polygon":
      return geometri.coordinates.flat();
    case "MultiPolygon":
      return geometri.coordinates.flat(2);
    case "GeometryCollection":
      return geometri.geometries.flatMap(alleKoordinater);
  }
}

/** Utsnittet kartet åpner med og vender tilbake til når scenariet nullstilles: [bredde, lengde]. */
export const RINGERIKE_OVERSIKT = { senter: [60.189, 10.295] as [number, number], zoom: 12 };
