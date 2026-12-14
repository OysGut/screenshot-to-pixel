import type * as GeoJSON from "geojson";

/* ───────────── Kodelister (kodenavn eksakt som i applikasjonsskjemaet) ───────────── */

export type Hovedaktør = "politi" | "helse" | "brann" | "HRS";

export type Aktør =
  | "politi"
  | "helse"
  | "brann"
  | "HRS"
  | "forsvar"
  | "sivilforsvar"
  | "industrivern"
  | "frivilligeOrganisasjoner"
  | "offentligeAktører"
  | "andreAktører";

export type PrioritetHendelse = "høy" | "middels" | "lav" | "ingen" | "ikkeSatt";

export type Kompleksitet = "komplisert" | "rutine" | "ikkeSatt";

export type TypeSkadested =
  | "brannfront"
  | "aktivtBrannområde"
  | "brentOmråde"
  | "skredområde"
  | "flomområde";

export type TypeNaturhendelse =
  | "skred"
  | "snøskred"
  | "flom"
  | "skogGressMarkbrann"
  | "ekstremvær"
  | "annenNaturhendelse";

export type TypeUlykke =
  | "trafikkulykke"
  | "jernbaneulykke"
  | "tunnelulykkeVei"
  | "tunnelulykkeJernbane"
  | "tunnelbrannVei"
  | "tunnelbrannJernbane"
  | "bygningsulykke"
  | "brann"
  | "brannABA"
  | "CBRNE"
  | "personskade"
  | "savnetPerson"
  | "personIFare"
  | "sjøhendelse"
  | "personIVann"
  | "dykkerulykke"
  | "lufthendelse"
  | "annenUlykke";

export type TypeSikkerhetshendelse =
  | "vold"
  | "orden"
  | "PLIVO"
  | "terror"
  | "sabotasje"
  | "bombetrussel"
  | "helserelatertSikkerhetssituasjon"
  | "annenSikkerhetshendelse";

export type TypePlanlagtHendelse = "arrangement" | "demonstrasjon" | "VIP" | "annenPlanlagtHendelse";

export type TypeHelsesamvirke = "firstResponder" | "tvang";

export type TypeObject =
  | "nødsignal"
  | "spor"
  | "funn"
  | "person"
  | "last"
  | "transportmiddel"
  | "bygg"
  | "dyr"
  | "annet"
  | "ikkeSatt";

export type Observasjonskvalitet = "høy" | "middels" | "lav" | "ikkeSatt";

export type Posisjonskvalitet =
  | "eksakt"
  | "eiendomAdresseKjentPunkt"
  | "nabolagKvartal"
  | "byTettsted"
  | "kommune"
  | "ikkeSatt";

export type Observasjonsmåte = "sett" | "berørt" | "hørt" | "luktet" | "annet" | "ikkeSatt";

export type TilgjengelighetOps = "opptatt" | "delvisTilgjengelig" | "ledig" | "ikkeSatt";

export type TilgjengelighetHendelse = "opptatt" | "delvisTilgjengelig" | "ledig" | "ikkeSatt";

export type TypeTransportmiddel =
  | "litenBil"
  | "storBil"
  | "båt"
  | "helikopterUtenLift"
  | "helikopterMedLift"
  | "fly"
  | "tog"
  | "snøscooter"
  | "vannscooter"
  | "hest"
  | "motorsykkel"
  | "sykkel"
  | "buss"
  | "annetTransportmiddel";

export type TypeRolle = "innsatsleder" | "delleder" | "lege";

export type TypeEkspert =
  | "CBRNE"
  | "geotekniskRiskoOgNaturfare"
  | "flom"
  | "brannSkogbrann"
  | "værKlimarisiko"
  | "sjøKystfare"
  | "epidemiologiSmittevern"
  | "transportInfrastruktursikkerhet"
  | "søkRedning"
  | "annenEkspertise";

export type TypeDrone = "droneLuft" | "droneVann" | "droneLand" | "droneAnnen";

export type TypeAnnenRessurs = "hund" | "aggregat" | "annenRessurs";

export type Status = "planlagt" | "pågåendeEllerAktivt" | "gjennomførtEllerAvsluttet";

export type TypeFaresone = "rødSone" | "gulSone" | "grønnSone";

export type TypeRute = "enveis" | "toveis" | "ikkeSatt";

export type TypeReferansesystem = "rutenett" | "fargekodeBygg";

export type FargekodeBygg = "hvit" | "sort" | "grønn" | "rød";

export type TypeTiltakslokasjon =
  | "oppmøtested"
  | "bevarÅsted"
  | "møtepunkt"
  | "leveringssted"
  | "kontrollpunkt"
  | "kommandoplass"
  | "innsatsledersKO"
  | "helsehjelp"
  | "triage"
  | "dekontaminering"
  | "samleplass"
  | "mottakssenter"
  | "evakuerteOgPårørendesenter"
  | "presseOgMedia"
  | "observasjonspost"
  | "helikopterlandingsplass"
  | "sambandsinstallasjon"
  | "depot"
  | "parkeringsplass"
  | "kjørerute"
  | "sikkerRute"
  | "avsperring"
  | "evakueringssone"
  | "evakueringspunkt"
  | "søketeigsone"
  | "faresone"
  | "sikring"
  | "arbeidsområde"
  | "slukking"
  | "vannbombing"
  | "begrensningslinjeVåt"
  | "begrensningslinjeTørr"
  | "vannslange"
  | "vannpumpe"
  | "sektorgrense"
  | "annetTiltak";

export type TypeKontekst =
  | "farekilder"
  | "beskyttelsesverdigInfrastruktur"
  | "sårbartObjekt"
  | "ødelagtInfrastruktur"
  | "folkeansamling"
  | "hinderSperring"
  | "spenningsløsKraftledning"
  | "annenKontekst";

/* ───────────── Rotnivå: datatyper og abstrakt superklasse ───────────── */

export interface Identifikasjon {
  lokalId: string;
  navnerom: string;
  versjonId?: string;
}

export interface Fellesegenskaper {
  identifikasjon: Identifikasjon;
  oppdateringstidspunkt?: string;
  registreringstidspunkt: string;
  gyldigFra?: string;
  gyldigTil?: string;
  kommentar?: string;
  geometriobjekt?: string;
}

/* ───────────── Pakke 1: Hendelser ───────────── */

export interface SammensattHendelse extends Fellesegenskaper {
  hendelseIds: string[];
}

export interface AktørPerspektiv {
  aktør: Hovedaktør;
  prioritet: PrioritetHendelse;
  kompleksitet?: Kompleksitet;
}

export interface HendelseBase extends Fellesegenskaper {
  punkt: GeoJSON.Point;
  betegnelse?: string;
  opphavsaktør: Hovedaktør;
  beskrivelse?: string;
  /** Utledet (/prioritet) fra aktørPerspektiv. */
  prioritet: PrioritetHendelse;
  /** Utledet (/kompleksitet) fra aktørPerspektiv. */
  kompleksitet: Kompleksitet;
  aktørPerspektiv: AktørPerspektiv[];
  lokalitetstype: string;
  øvelse: boolean;
  sammensattHendelseIds: string[];
  innmelderIds: string[];
}

export interface Naturhendelse extends HendelseBase {
  hendelsesType: "Naturhendelse";
  naturhendelseType: TypeNaturhendelse;
}

export interface Ulykke extends HendelseBase {
  hendelsesType: "Ulykke";
  ulykkeType: TypeUlykke;
}

export interface Sikkerhetshendelse extends HendelseBase {
  hendelsesType: "Sikkerhetshendelse";
  sikkerhetshendelseType: TypeSikkerhetshendelse;
}

export interface PlanlagtHendelse extends HendelseBase {
  hendelsesType: "PlanlagtHendelse";
  planlagtHendelsesType: TypePlanlagtHendelse;
}

export interface Helsesamvirke extends HendelseBase {
  hendelsesType: "Helsesamvirke";
  samvirkeType: TypeHelsesamvirke;
}

export interface AnnenHendelse extends HendelseBase {
  hendelsesType: "AnnenHendelse";
  beskrivelse: string;
}

export type Hendelse =
  | Naturhendelse
  | Ulykke
  | Sikkerhetshendelse
  | PlanlagtHendelse
  | Helsesamvirke
  | AnnenHendelse;

export interface FramskrevetHendelsesområde extends Fellesegenskaper {
  flate: GeoJSON.Polygon;
  beskrivelse?: string;
  estimertTidspunkt?: string;
}

export interface Hendelsesområde extends Fellesegenskaper {
  hendelseId: string;
  flate: GeoJSON.Polygon;
  beskrivelse?: string;
  scenario: FramskrevetHendelsesområde[];
}

export interface FramskrevetInnsatsområde extends Fellesegenskaper {
  flate: GeoJSON.Polygon;
  beskrivelse?: string;
  estimertTidspunkt?: string;
}

export interface Innsatsområde extends Fellesegenskaper {
  hendelseId: string;
  flate: GeoJSON.Polygon;
  beskrivelse?: string;
  scenario: FramskrevetInnsatsområde[];
}

export interface FramskrevetSkadested extends Fellesegenskaper {
  sted: GeoJSON.Geometry;
  typeSkadested?: Exclude<TypeSkadested, "aktivtBrannområde" | "brentOmråde">;
  beskrivelse?: string;
  estimertTidspunkt?: string;
}

export interface Skadested extends Fellesegenskaper {
  hendelseId: string;
  sted: GeoJSON.Geometry;
  typeSkadested?: TypeSkadested;
  beskrivelse?: string;
  framskriving: FramskrevetSkadested[];
}

/* ───────────── Pakke 2: Hendelsesrelatert ───────────── */

export interface Observatør extends Fellesegenskaper {
  kontaktinformasjon: string;
  OPSoperatør: boolean;
  sensor: boolean;
  virksomhet?: string;
}

interface ObservasjonBase extends Fellesegenskaper {
  observasjonsmåte: Observasjonsmåte;
  observasjonskvalitet?: Observasjonskvalitet;
  observasjonFraTid: string;
  observasjonTilTid: string;
  objektPosisjon?: GeoJSON.Geometry;
  observertFraPosisjon: GeoJSON.Geometry;
  posisjonskvalitet?: Posisjonskvalitet;
  objektIds: string[];
}

/** Restriksjon XOR: en observasjon er gjort av enten en Observatør eller en Ressurs. */
export type Observasjon = ObservasjonBase &
  (
    | { observatørId: string; observertAvRessursId?: undefined }
    | { observertAvRessursId: string; observatørId?: undefined }
  );

export interface Objekt extends Fellesegenskaper {
  hendelseId: string;
  typeObjekt: TypeObject;
  /** Utledet (/posisjon) fra observasjonene. */
  posisjon: GeoJSON.Geometry;
  /** Utledet (/posisjonskvalitet) fra observasjonene. */
  posisjonskvalitet: Posisjonskvalitet;
  observasjonIds: string[];
}

export interface Objektgruppe {
  id: string;
  hendelseId: string;
  navn: string;
  objektIds: string[];
}

/* ───────────── Pakke 3: Ressurser ───────────── */

export interface RessursBase extends Fellesegenskaper {
  posisjon: GeoJSON.Point;
  aktør: Aktør;
  ressursID: string;
  estimertAnkomsttid?: string;
  tilgjengelighetOps: TilgjengelighetOps;
  tilgjengelighetHendelse: TilgjengelighetHendelse;
  utstyr: string[];
  hendelseId: string | null;
  tiltakslokasjonIds: string[];
}

export interface Transportmiddel extends RessursBase {
  ressursType: "Transportmiddel";
  type: TypeTransportmiddel;
}

export interface Personell extends RessursBase {
  ressursType: "Personell";
  rolle?: TypeRolle;
  typeEkspert?: TypeEkspert;
  transportmiddelId?: string;
}

export interface Drone extends RessursBase {
  ressursType: "Drone";
  synsfelt?: GeoJSON.Polygon;
  dronetype: TypeDrone;
  droneoperatørId?: string;
}

export interface Depot extends RessursBase {
  ressursType: "Depot";
}

export interface AnnenRessurs extends RessursBase {
  ressursType: "AnnenRessurs";
  type: TypeAnnenRessurs;
}

export type Ressurs = Transportmiddel | Personell | Drone | Depot | AnnenRessurs;

/* ───────────── Pakke 4: Tiltak ───────────── */

export interface Tiltakslokasjon extends Fellesegenskaper {
  hendelseId: string;
  posisjon: GeoJSON.Geometry;
  type: TypeTiltakslokasjon;
  aktør: Aktør;
  status: Status;
  prioritetTiltak: number;
  typeFaresone?: TypeFaresone;
  typeRute?: TypeRute;
  bevarÅsted?: boolean;
}

export interface Referanserute {
  referanse: string;
  posisjon: GeoJSON.Polygon;
}

export interface FargekodeByggSide {
  bygningsSide: FargekodeBygg;
  posisjon: GeoJSON.LineString;
}

interface LokaltReferansesystemBase extends Fellesegenskaper {
  hendelseId: string;
  navn: string;
}

/** Restriksjon XOR: et lokalt referansesystem er enten et rutenett eller en fargekoding av bygg. */
export type LokaltReferansesystem = LokaltReferansesystemBase &
  (
    | { typeReferansesystem: "rutenett"; referanseruter: Referanserute[] }
    | { typeReferansesystem: "fargekodeBygg"; fargekodeBygg: FargekodeByggSide[] }
  );

/* ───────────── Pakke 5: Kontekst ───────────── */

export interface Kontekst extends Fellesegenskaper {
  hendelseId: string;
  type: TypeKontekst;
  aktør: Aktør;
  posisjon: GeoJSON.Geometry;
}

/* ───────────── Samlet datasett ───────────── */

export interface Scenario {
  sammensatteHendelser: SammensattHendelse[];
  hendelser: Hendelse[];
  hendelsesområder: Hendelsesområde[];
  innsatsområder: Innsatsområde[];
  skadesteder: Skadested[];
  observatører: Observatør[];
  observasjoner: Observasjon[];
  objekter: Objekt[];
  objektgrupper: Objektgruppe[];
  ressurser: Ressurs[];
  tiltakslokasjoner: Tiltakslokasjon[];
  lokaleReferansesystemer: LokaltReferansesystem[];
  kontekster: Kontekst[];
}
