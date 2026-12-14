import type * as GeoJSON from "geojson";
import {
  TYPE_HELSESAMVIRKE,
  TYPE_NATURHENDELSE,
  TYPE_PLANLAGT_HENDELSE,
  TYPE_SIKKERHETSHENDELSE,
  TYPE_ULYKKE,
  type Kodeliste,
} from "@/data/codelists";
import type {
  Aktør,
  Fellesegenskaper,
  Hendelse,
  Hovedaktør,
  Kompleksitet,
  Observasjon,
  Observasjonskvalitet,
  Observasjonsmåte,
  Observatør,
  Posisjonskvalitet,
  PrioritetHendelse,
  Ressurs,
  Status,
  Tiltakslokasjon,
  TypeFaresone,
  TypeHelsesamvirke,
  TypeNaturhendelse,
  TypeObject,
  TypePlanlagtHendelse,
  TypeRute,
  TypeSikkerhetshendelse,
  TypeTiltakslokasjon,
  TypeUlykke,
} from "@/types/geografiskeHendelser";
import {
  betingedeEgenskaper,
  tiltaksrestriksjoner,
  utledKompleksitet,
  utledPrioritet,
  type ObjektUtenUtledning,
} from "@/utils/schemaValidation";

/* ───────────── Fellesegenskaper ───────────── */

export function nyeFellesegenskaper(
  lokalId: string,
  navnerom: string,
  tidspunkt: string,
  kommentar?: string,
): Fellesegenskaper {
  return {
    identifikasjon: { lokalId, navnerom, versjonId: "1" },
    registreringstidspunkt: tidspunkt,
    oppdateringstidspunkt: tidspunkt,
    gyldigFra: tidspunkt,
    ...(kommentar?.trim() ? { kommentar: kommentar.trim() } : {}),
  };
}

/* ───────────── Geometri fra kartklikk ───────────── */

export type Geometritype = "punkt" | "linje" | "flate";

const LINJETYPER: readonly TypeTiltakslokasjon[] = [
  "kjørerute",
  "sikkerRute",
  "avsperring",
  "begrensningslinjeVåt",
  "begrensningslinjeTørr",
  "vannslange",
  "sektorgrense",
];

const FLATETYPER: readonly TypeTiltakslokasjon[] = [
  "faresone",
  "evakueringssone",
  "søketeigsone",
  "arbeidsområde",
  "vannbombing",
  "slukking",
];

/** Geometrien en tiltakstype registreres med i kartet. */
export function geometritypeFor(type: TypeTiltakslokasjon | ""): Geometritype {
  if (type !== "" && LINJETYPER.includes(type)) return "linje";
  if (type !== "" && FLATETYPER.includes(type)) return "flate";
  return "punkt";
}

export const STANDARDRADIUS_M = 150;

/** Flaten ett kartklikk gir: en regulær mangekant med gitt radius rundt klikkpunktet. */
export function standardflate(
  senter: GeoJSON.Position,
  radius = STANDARDRADIUS_M,
  hjørner = 16,
): GeoJSON.Polygon {
  const [lengde = 0, bredde = 0] = senter;
  const breddegrad = radius / 111_320;
  const lengdegrad = radius / (111_320 * Math.cos((bredde * Math.PI) / 180));
  const ring = Array.from({ length: hjørner }, (_, i) => {
    const vinkel = (2 * Math.PI * i) / hjørner;
    return [
      Number((lengde + lengdegrad * Math.cos(vinkel)).toFixed(6)),
      Number((bredde + breddegrad * Math.sin(vinkel)).toFixed(6)),
    ];
  });
  return { type: "Polygon", coordinates: [[...ring, ring[0] ?? senter]] };
}

/** null = klikkene gir ennå ingen gyldig geometri (en linje trenger minst to punkter). */
export function geometriFraKlikk(
  type: Geometritype,
  punkter: readonly GeoJSON.Position[],
): GeoJSON.Geometry | null {
  const [første] = punkter;
  if (!første) return null;
  if (type === "punkt") return { type: "Point", coordinates: første };
  if (type === "flate") return standardflate(første);
  return punkter.length >= 2 ? { type: "LineString", coordinates: [...punkter] } : null;
}

const GEOMETRITYPE: Partial<Record<GeoJSON.Geometry["type"], Geometritype>> = {
  Point: "punkt",
  LineString: "linje",
  Polygon: "flate",
};

export function geometribeskrivelse(geometri: GeoJSON.Geometry | null): string {
  if (!geometri) return "Ikke valgt";
  if (geometri.type === "Point") {
    const [lengde = 0, bredde = 0] = geometri.coordinates;
    return `Punkt ${bredde.toFixed(5)}° N, ${lengde.toFixed(5)}° Ø`;
  }
  if (geometri.type === "LineString") return `Linje med ${geometri.coordinates.length} punkter`;
  if (geometri.type === "Polygon") return `Flate med ca. ${STANDARDRADIUS_M} m radius`;
  return geometri.type;
}

/* ───────────── Tiltakslokasjon ───────────── */

export interface Tiltaksutkast {
  hendelseId: string;
  type: TypeTiltakslokasjon | "";
  aktør: Aktør;
  status: Status;
  prioritetTiltak: number;
  kommentar: string;
  typeFaresone?: TypeFaresone;
  typeRute?: TypeRute;
  bevarÅsted?: boolean;
  posisjon: GeoJSON.Geometry | null;
}

export const tomtTiltaksutkast = (hendelseId: string, aktør: Aktør): Tiltaksutkast => ({
  hendelseId,
  type: "",
  aktør,
  status: "planlagt",
  prioritetTiltak: 1,
  kommentar: "",
  posisjon: null,
});

/**
 * Skifter type i utkastet. De betingede egenskapene tømmes etter restriksjonene, og en posisjon som
 * ikke passer den nye typens geometri, fjernes.
 */
export function utkastMedType(utkast: Tiltaksutkast, type: TypeTiltakslokasjon): Tiltaksutkast {
  const { typeFaresone: _sone, typeRute: _rute, bevarÅsted: _bevar, ...resten } = utkast;
  const passer =
    utkast.posisjon !== null && GEOMETRITYPE[utkast.posisjon.type] === geometritypeFor(type);
  return {
    ...resten,
    type,
    ...betingedeEgenskaper(type, utkast),
    posisjon: passer ? utkast.posisjon : null,
  };
}

export function tiltaksmangler(utkast: Tiltaksutkast): string[] {
  const tillatt = tiltaksrestriksjoner(utkast.type);
  return [
    ...(utkast.hendelseId ? [] : ["Velg hendelsen tiltaket tilhører."]),
    ...(utkast.type ? [] : ["Velg type tiltak."]),
    ...(tillatt.typeFaresone && !utkast.typeFaresone
      ? ["typeFaresone er påkrevd for faresone."]
      : []),
    ...(tillatt.typeRute && !utkast.typeRute
      ? ["typeRute er påkrevd for kjørerute og sikker rute."]
      : []),
    ...(Number.isInteger(utkast.prioritetTiltak) && utkast.prioritetTiltak >= 1
      ? []
      : ["prioritetTiltak skal være et heltall fra 1."]),
    ...(utkast.posisjon ? [] : ["Velg posisjon i kartet."]),
  ];
}

export function byggTiltakslokasjon(
  utkast: Tiltaksutkast,
  felles: Fellesegenskaper,
): Tiltakslokasjon | null {
  if (!utkast.type || !utkast.posisjon || tiltaksmangler(utkast).length > 0) return null;
  return {
    ...felles,
    hendelseId: utkast.hendelseId,
    posisjon: utkast.posisjon,
    type: utkast.type,
    aktør: utkast.aktør,
    status: utkast.status,
    prioritetTiltak: utkast.prioritetTiltak,
    ...betingedeEgenskaper(utkast.type, utkast),
  };
}

/* ───────────── Observasjon ───────────── */

export type Observasjonskilde = "ressurs" | "observatør";

export interface Observasjonsutkast {
  nyttObjekt: boolean;
  objektId: string;
  objektHendelseId: string;
  typeObjekt: TypeObject;
  objektkommentar: string;
  kilde: Observasjonskilde | null;
  ressursId: string;
  observatørId: string;
  nyObservatør: boolean;
  kontaktinformasjon: string;
  virksomhet: string;
  OPSoperatør: boolean;
  sensor: boolean;
  observasjonsmåte: Observasjonsmåte;
  observasjonskvalitet: Observasjonskvalitet;
  posisjonskvalitet: Posisjonskvalitet;
  observasjonFraTid: string;
  observasjonTilTid: string;
  kommentar: string;
  objektPosisjon: GeoJSON.Point | null;
  observertFraPosisjon: GeoJSON.Point | null;
}

export const tomtObservasjonsutkast = (
  objektId: string,
  hendelseId: string,
  tidspunkt: string,
): Observasjonsutkast => ({
  nyttObjekt: false,
  objektId,
  objektHendelseId: hendelseId,
  typeObjekt: "person",
  objektkommentar: "",
  kilde: null,
  ressursId: "",
  observatørId: "",
  nyObservatør: false,
  kontaktinformasjon: "",
  virksomhet: "",
  OPSoperatør: false,
  sensor: false,
  observasjonsmåte: "sett",
  observasjonskvalitet: "middels",
  posisjonskvalitet: "eiendomAdresseKjentPunkt",
  observasjonFraTid: tidspunkt,
  observasjonTilTid: tidspunkt,
  kommentar: "",
  objektPosisjon: null,
  observertFraPosisjon: null,
});

/** XOR: å velge den ene kilden tømmer alt som hører til den andre. */
export function utkastMedKilde(
  utkast: Observasjonsutkast,
  kilde: Observasjonskilde,
): Observasjonsutkast {
  if (utkast.kilde === kilde) return utkast;
  return {
    ...utkast,
    kilde,
    ressursId: "",
    observatørId: "",
    nyObservatør: false,
    kontaktinformasjon: "",
    virksomhet: "",
    OPSoperatør: false,
    sensor: false,
    observertFraPosisjon: null,
  };
}

/** Ressursens posisjon blir standard for observertFraPosisjon. */
export const utkastMedRessurs = (
  utkast: Observasjonsutkast,
  ressurs: Pick<Ressurs, "identifikasjon" | "posisjon"> | undefined,
): Observasjonsutkast => ({
  ...utkastMedKilde(utkast, "ressurs"),
  ressursId: ressurs?.identifikasjon.lokalId ?? "",
  observertFraPosisjon: ressurs?.posisjon ?? null,
});

/** Restriksjonen {Enten Ressurs eller Observatør}: nøyaktig én kilde er valgt. */
export function kildeOppfylt(utkast: Observasjonsutkast): boolean {
  if (utkast.kilde === "ressurs") return utkast.ressursId !== "";
  if (utkast.kilde === "observatør") return utkast.nyObservatør || utkast.observatørId !== "";
  return false;
}

export function observasjonsmangler(utkast: Observasjonsutkast): string[] {
  return [
    ...(utkast.nyttObjekt
      ? utkast.objektHendelseId
        ? []
        : ["Velg hendelsen det nye objektet tilhører."]
      : utkast.objektId
        ? []
        : ["Velg objektet som er observert."]),
    ...(kildeOppfylt(utkast) ? [] : ["Velg kilde: enten en ressurs eller en observatør."]),
    ...(utkast.kilde === "observatør" &&
    utkast.nyObservatør &&
    utkast.kontaktinformasjon.trim() === ""
      ? ["kontaktinformasjon er påkrevd for en ny observatør."]
      : []),
    ...(utkast.observasjonFraTid && utkast.observasjonTilTid
      ? utkast.observasjonTilTid < utkast.observasjonFraTid
        ? ["observasjonTilTid kan ikke være før observasjonFraTid."]
        : []
      : ["Angi observasjonFraTid og observasjonTilTid."]),
    ...(utkast.observertFraPosisjon ? [] : ["Velg observertFraPosisjon i kartet."]),
    ...(utkast.nyttObjekt && !utkast.objektPosisjon
      ? ["Velg objektPosisjon i kartet, slik at /posisjon kan utledes for det nye objektet."]
      : []),
  ];
}

export interface NyObservasjon {
  observasjon: Observasjon;
  objekt?: ObjektUtenUtledning;
  observatør?: Observatør;
  objektId: string;
}

export function byggObservasjon(
  utkast: Observasjonsutkast,
  ider: { observasjon: string; objekt: string; observatør: string },
  navnerom: string,
  tidspunkt: string,
): NyObservasjon | null {
  if (!utkast.observertFraPosisjon || observasjonsmangler(utkast).length > 0) return null;
  const objektId = utkast.nyttObjekt ? ider.objekt : utkast.objektId;
  const felles = {
    ...nyeFellesegenskaper(ider.observasjon, navnerom, tidspunkt, utkast.kommentar),
    observasjonsmåte: utkast.observasjonsmåte,
    observasjonskvalitet: utkast.observasjonskvalitet,
    observasjonFraTid: utkast.observasjonFraTid,
    observasjonTilTid: utkast.observasjonTilTid,
    ...(utkast.objektPosisjon ? { objektPosisjon: utkast.objektPosisjon } : {}),
    observertFraPosisjon: utkast.observertFraPosisjon,
    posisjonskvalitet: utkast.posisjonskvalitet,
    objektIds: [objektId],
  };
  const nyObservatør = utkast.kilde === "observatør" && utkast.nyObservatør;
  const observasjon: Observasjon =
    utkast.kilde === "ressurs"
      ? { ...felles, observertAvRessursId: utkast.ressursId }
      : { ...felles, observatørId: nyObservatør ? ider.observatør : utkast.observatørId };
  return {
    observasjon,
    objektId,
    ...(utkast.nyttObjekt
      ? {
          objekt: {
            ...nyeFellesegenskaper(ider.objekt, navnerom, tidspunkt, utkast.objektkommentar),
            hendelseId: utkast.objektHendelseId,
            typeObjekt: utkast.typeObjekt,
          },
        }
      : {}),
    ...(nyObservatør
      ? {
          observatør: {
            ...nyeFellesegenskaper(ider.observatør, navnerom, tidspunkt),
            kontaktinformasjon: utkast.kontaktinformasjon.trim(),
            OPSoperatør: utkast.OPSoperatør,
            sensor: utkast.sensor,
            ...(utkast.virksomhet.trim() ? { virksomhet: utkast.virksomhet.trim() } : {}),
          },
        }
      : {}),
  };
}

/* ───────────── Hendelse ───────────── */

export type Hendelsesklasse = Hendelse["hendelsesType"];

export const HENDELSESKLASSER: readonly Hendelsesklasse[] = [
  "Naturhendelse",
  "Ulykke",
  "Sikkerhetshendelse",
  "PlanlagtHendelse",
  "Helsesamvirke",
  "AnnenHendelse",
];

/** Underkategorien for hver hendelsesklasse: attributtnavn og kodeliste. AnnenHendelse har ingen. */
export const UNDERTYPE: Record<Hendelsesklasse, { attributt: string; liste: Kodeliste } | null> = {
  Naturhendelse: { attributt: "naturhendelseType", liste: TYPE_NATURHENDELSE },
  Ulykke: { attributt: "ulykkeType", liste: TYPE_ULYKKE },
  Sikkerhetshendelse: { attributt: "sikkerhetshendelseType", liste: TYPE_SIKKERHETSHENDELSE },
  PlanlagtHendelse: { attributt: "planlagtHendelsesType", liste: TYPE_PLANLAGT_HENDELSE },
  Helsesamvirke: { attributt: "samvirkeType", liste: TYPE_HELSESAMVIRKE },
  AnnenHendelse: null,
};

export interface Hendelsesutkast {
  klasse: Hendelsesklasse;
  undertype: string;
  betegnelse: string;
  opphavsaktør: Hovedaktør;
  lokalitetstype: string;
  prioritet: PrioritetHendelse;
  kompleksitet: Kompleksitet;
  øvelse: boolean;
  beskrivelse: string;
  punkt: GeoJSON.Point | null;
}

export const tomtHendelsesutkast = (opphavsaktør: Hovedaktør): Hendelsesutkast => ({
  klasse: "Ulykke",
  undertype: "",
  betegnelse: "",
  opphavsaktør,
  lokalitetstype: "",
  prioritet: "middels",
  kompleksitet: "rutine",
  øvelse: false,
  beskrivelse: "",
  punkt: null,
});

/** En underkategori gjelder bare klassen den er valgt for, så den tømmes når klassen skiftes. */
export const utkastMedKlasse = (
  utkast: Hendelsesutkast,
  klasse: Hendelsesklasse,
): Hendelsesutkast => (utkast.klasse === klasse ? utkast : { ...utkast, klasse, undertype: "" });

export const RESTRIKSJON_ANNEN_HENDELSE = "Restriksjon på AnnenHendelse: Beskrivelse er påkrevd";

export const beskrivelseMangler = (utkast: Hendelsesutkast) =>
  utkast.klasse === "AnnenHendelse" && utkast.beskrivelse.trim() === "";

export function hendelsesmangler(utkast: Hendelsesutkast): string[] {
  const undertype = UNDERTYPE[utkast.klasse];
  return [
    ...(undertype && !undertype.liste.verdier.some((v) => v.kode === utkast.undertype)
      ? [`Velg ${undertype.attributt}.`]
      : []),
    ...(beskrivelseMangler(utkast) ? [RESTRIKSJON_ANNEN_HENDELSE] : []),
    ...(utkast.lokalitetstype.trim() ? [] : ["Angi lokalitetstype."]),
    ...(utkast.punkt ? [] : ["Velg punkt i kartet."]),
  ];
}

export function byggHendelse(utkast: Hendelsesutkast, felles: Fellesegenskaper): Hendelse | null {
  if (!utkast.punkt || hendelsesmangler(utkast).length > 0) return null;
  const aktørPerspektiv = [
    { aktør: utkast.opphavsaktør, prioritet: utkast.prioritet, kompleksitet: utkast.kompleksitet },
  ];
  const beskrivelse = utkast.beskrivelse.trim();
  const base = {
    ...felles,
    punkt: utkast.punkt,
    ...(utkast.betegnelse.trim() ? { betegnelse: utkast.betegnelse.trim() } : {}),
    opphavsaktør: utkast.opphavsaktør,
    ...(beskrivelse ? { beskrivelse } : {}),
    prioritet: utledPrioritet(aktørPerspektiv),
    kompleksitet: utledKompleksitet(aktørPerspektiv),
    aktørPerspektiv,
    lokalitetstype: utkast.lokalitetstype.trim(),
    øvelse: utkast.øvelse,
    sammensattHendelseIds: [],
    innmelderIds: [],
  };
  switch (utkast.klasse) {
    case "Naturhendelse":
      return {
        ...base,
        hendelsesType: "Naturhendelse",
        naturhendelseType: utkast.undertype as TypeNaturhendelse,
      };
    case "Ulykke":
      return { ...base, hendelsesType: "Ulykke", ulykkeType: utkast.undertype as TypeUlykke };
    case "Sikkerhetshendelse":
      return {
        ...base,
        hendelsesType: "Sikkerhetshendelse",
        sikkerhetshendelseType: utkast.undertype as TypeSikkerhetshendelse,
      };
    case "PlanlagtHendelse":
      return {
        ...base,
        hendelsesType: "PlanlagtHendelse",
        planlagtHendelsesType: utkast.undertype as TypePlanlagtHendelse,
      };
    case "Helsesamvirke":
      return {
        ...base,
        hendelsesType: "Helsesamvirke",
        samvirkeType: utkast.undertype as TypeHelsesamvirke,
      };
    case "AnnenHendelse":
      return { ...base, hendelsesType: "AnnenHendelse", beskrivelse };
  }
}
