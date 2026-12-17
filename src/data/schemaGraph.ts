import { KODELISTER, type Kodelistenavn, type Kodeverdi } from "@/data/codelists";

/* ───────────── Pakker og diagramfaner ───────────── */

export type Pakke =
  "Fellesegenskaper" | "Hendelser" | "Hendelsesrelatert" | "Ressurser" | "Tiltak" | "Kontekst";

export type Diagramnavn =
  "Oversikt" | "Hendelser" | "Hendelsesrelatert" | "Ressurser" | "Tiltak" | "Kontekst";

export const DIAGRAMNAVN: readonly Diagramnavn[] = [
  "Oversikt",
  "Hendelser",
  "Hendelsesrelatert",
  "Ressurser",
  "Tiltak",
  "Kontekst",
];

/** Navn på CSS-variabelen i src/styles.css som holder pakkefargen. */
export const PAKKEFARGE: Record<Pakke, string> = {
  Fellesegenskaper: "--pakke-fellesegenskaper",
  Hendelser: "--pakke-hendelser",
  Hendelsesrelatert: "--pakke-hendelsesrelatert",
  Ressurser: "--pakke-ressurser",
  Tiltak: "--pakke-tiltak",
  Kontekst: "--pakke-kontekst",
};

export const DIAGRAMFARGE: Record<Diagramnavn, string> = {
  Oversikt: PAKKEFARGE.Fellesegenskaper,
  Hendelser: PAKKEFARGE.Hendelser,
  Hendelsesrelatert: PAKKEFARGE.Hendelsesrelatert,
  Ressurser: PAKKEFARGE.Ressurser,
  Tiltak: PAKKEFARGE.Tiltak,
  Kontekst: PAKKEFARGE.Kontekst,
};

/* ───────────── Elementer ───────────── */

export type Stereotype = "FeatureType" | "dataType" | "CodeList";
export type Multiplisitet = "1" | "0..1" | "0..*" | "1..*";
export type Registreringsmål = "tiltak" | "observasjon" | "hendelse";

export interface SchemaAttribute {
  /** Navnet slik det står i UML, med skråstrek foran utledede egenskaper. */
  umlName: string;
  /** Nøkkelen egenskapen har i de lagrede objektene. */
  nøkkel: string;
  fagNavn: string;
  type: string;
  multiplisitet: Multiplisitet;
  definisjon: string;
  utledet: boolean;
  standardverdi?: string;
  /** Feltet i grensesnittet der egenskapen brukes. Flere anker skilles med mellomrom. */
  uiAnchor: string;
  schemaNoteId?: number;
  registrer?: Registreringsmål;
}

export interface SchemaConstraint {
  umlName: string;
  fagNavn: string;
  definisjon: string;
  uiAnchor: string;
  schemaNoteId?: number;
  registrer?: Registreringsmål;
}

export interface SchemaEntity {
  id: string;
  umlName: string;
  fagNavn: string;
  type: Stereotype;
  pakke: Pakke;
  abstrakt: boolean;
  /** Superklassen i samme skjema. */
  arver?: string;
  /** false for objekttyper som ikke arver Fellesegenskaper. */
  arverFelles: boolean;
  definisjon: string;
  attributter: readonly SchemaAttribute[];
  restriksjoner: readonly SchemaConstraint[];
  /** Kodeverdiene, hentet fra src/data/codelists.ts. */
  verdier: readonly Kodeverdi[];
  uiAnchor: string;
  schemaNoteId?: number;
}

const STANDARDANKER = "inspeksjon-hode";

interface Attributtvalg {
  standard?: string;
  anker?: string;
  merknad?: number;
  registrer?: Registreringsmål;
}

function a(
  umlName: string,
  fagNavn: string,
  type: string,
  multiplisitet: Multiplisitet,
  definisjon: string,
  valg: Attributtvalg = {},
): SchemaAttribute {
  const nøkkel = umlName.replace(/^\//, "");
  return {
    umlName,
    nøkkel,
    fagNavn,
    type,
    multiplisitet,
    definisjon,
    utledet: umlName.startsWith("/"),
    uiAnchor: valg.anker ?? `felt-${nøkkel}`,
    ...(valg.standard ? { standardverdi: valg.standard } : {}),
    ...(valg.merknad ? { schemaNoteId: valg.merknad } : {}),
    ...(valg.registrer ? { registrer: valg.registrer } : {}),
  };
}

function r(
  umlName: string,
  fagNavn: string,
  definisjon: string,
  uiAnchor: string,
  valg: { merknad?: number; registrer?: Registreringsmål } = {},
): SchemaConstraint {
  return {
    umlName,
    fagNavn,
    definisjon,
    uiAnchor,
    ...(valg.merknad ? { schemaNoteId: valg.merknad } : {}),
    ...(valg.registrer ? { registrer: valg.registrer } : {}),
  };
}

interface Klassevalg {
  type?: Stereotype;
  abstrakt?: boolean;
  arver?: string;
  arverFelles?: boolean;
  restriksjoner?: SchemaConstraint[];
  anker?: string;
  merknad?: number;
}

function klasse(
  umlName: string,
  fagNavn: string,
  pakke: Pakke,
  definisjon: string,
  attributter: SchemaAttribute[],
  valg: Klassevalg = {},
): SchemaEntity {
  const type = valg.type ?? "FeatureType";
  return {
    id: umlName,
    umlName,
    fagNavn,
    type,
    pakke,
    abstrakt: valg.abstrakt ?? false,
    arverFelles: type === "FeatureType" && (valg.arverFelles ?? true),
    definisjon,
    attributter,
    restriksjoner: valg.restriksjoner ?? [],
    verdier: [],
    uiAnchor: valg.anker ?? STANDARDANKER,
    ...(valg.arver ? { arver: valg.arver } : {}),
    ...(valg.merknad ? { schemaNoteId: valg.merknad } : {}),
  };
}

function kodeliste(
  navn: Kodelistenavn,
  fagNavn: string,
  pakke: Pakke,
  definisjon: string,
  valg: { anker?: string; merknad?: number } = {},
): SchemaEntity {
  return {
    id: navn,
    umlName: navn,
    fagNavn,
    type: "CodeList",
    pakke,
    abstrakt: false,
    arverFelles: false,
    definisjon,
    attributter: [],
    restriksjoner: [],
    verdier: KODELISTER[navn].verdier,
    /* Tomt anker betyr at ankeret hentes fra egenskapen som bruker kodelisten. */
    uiAnchor: valg.anker ?? "",
    ...(valg.merknad ? { schemaNoteId: valg.merknad } : {}),
  };
}

const TIDSLINJE = "tidslinje";
const XOR_KILDE = "xor-kilde";
const MATRISE = "aktørperspektiv-matrise perspektivvelger";
const IDENTIFIKASJON = "rontgen-identifikasjon";
const FELLES = "fellesegenskaper";
const LIVSSYKLUS = "livssyklus";
const REFERANSESYSTEM = "referansesystem referansesystem-liste";
const FARGEKODE = "fargekode-tegnforklaring";

const områdeattributter = (hva: string): SchemaAttribute[] => [
  a("flate", "Utstrekning", "GM_Surface", "1", `Flaten som avgrenser ${hva}.`),
  a("beskrivelse", "Beskrivelse", "CharacterString", "0..1", `Fritekst som utdyper ${hva}.`),
];

const framskrevetOmråde = (hva: string): SchemaAttribute[] => [
  ...områdeattributter(hva),
  a(
    "estimertTidspunkt",
    "Gjelder for tidspunkt",
    "DateTime",
    "0..1",
    "Tidspunktet framskrivningen er beregnet for.",
    { anker: TIDSLINJE },
  ),
];

export const SCHEMA_ENTITIES: readonly SchemaEntity[] = [
  /* ── Rotnivå ── */
  klasse(
    "Fellesegenskaper",
    "Felles egenskaper",
    "Fellesegenskaper",
    "Abstrakt superklasse med identifikasjon og tidsstempler som alle objekttyper i skjemaet arver.",
    [
      a(
        "identifikasjon",
        "Identifikasjon",
        "Identifikasjon",
        "1",
        "Unik og varig identifikasjon av objektet.",
        { anker: IDENTIFIKASJON },
      ),
      a(
        "oppdateringstidspunkt",
        "Sist oppdatert",
        "DateTime",
        "0..1",
        "Tidspunktet objektet sist ble endret.",
        { anker: FELLES },
      ),
      a(
        "registreringstidspunkt",
        "Registrert",
        "DateTime",
        "1",
        "Tidspunktet objektet ble registrert første gang.",
        { anker: FELLES },
      ),
      a("gyldigFra", "Gyldig fra", "DateTime", "0..1", "Tidspunktet opplysningene gjelder fra.", {
        anker: FELLES,
      }),
      a(
        "gyldigTil",
        "Gyldig til",
        "DateTime",
        "0..1",
        "Tidspunktet opplysningene slutter å gjelde.",
        { anker: `${LIVSSYKLUS} ${FELLES}` },
      ),
      a("kommentar", "Kommentar", "CharacterString", "0..1", "Fritekst knyttet til objektet.", {
        anker: FELLES,
      }),
      a(
        "geometriobjekt",
        "Geometriobjekt",
        "CharacterString",
        "0..1",
        "Henvisning til et eksternt geometriobjekt som objektet er hentet fra.",
        { anker: FELLES },
      ),
    ],
    { abstrakt: true, arverFelles: false, anker: FELLES },
  ),
  klasse(
    "Identifikasjon",
    "Identifikasjon",
    "Fellesegenskaper",
    "Datatype som identifiserer et objekt entydig på tvers av systemer.",
    [
      a(
        "lokalId",
        "Lokal id",
        "CharacterString",
        "1",
        "Identifikator som er unik innenfor navnerommet.",
        { anker: IDENTIFIKASJON, merknad: 6 },
      ),
      a(
        "navnerom",
        "Navnerom",
        "CharacterString",
        "1",
        "Navnerommet som identifiserer datakilden.",
        { anker: IDENTIFIKASJON },
      ),
      a(
        "versjonId",
        "Versjon",
        "CharacterString",
        "0..1",
        "Identifikasjon av en bestemt versjon av objektet.",
        { anker: IDENTIFIKASJON },
      ),
    ],
    { type: "dataType", anker: IDENTIFIKASJON },
  ),

  /* ── Hendelser ── */
  klasse(
    "SammensattHendelse",
    "Sammensatt hendelse",
    "Hendelser",
    "Samling av hendelser som håndteres under ett fordi de henger sammen.",
    [],
    { merknad: 8 },
  ),
  klasse(
    "Hendelse",
    "Hendelse",
    "Hendelser",
    "Abstrakt superklasse for en situasjon som nødetatene håndterer, stedfestet med et punkt.",
    [
      a("punkt", "Stedfesting", "GM_Point", "1", "Punktet som representerer hendelsen i kartet."),
      a("betegnelse", "Navn", "CharacterString", "0..1", "Kort navn på hendelsen."),
      a("opphavsaktør", "Opphavsaktør", "Hovedaktør", "1", "Hovedaktøren som opprettet hendelsen."),
      a("beskrivelse", "Beskrivelse", "CharacterString", "0..1", "Fritekst som utdyper hendelsen."),
      a(
        "/prioritet",
        "Samlet prioritet",
        "PrioritetHendelse",
        "1",
        "Utledet: den høyeste prioriteten en hovedaktør har satt i aktørPerspektiv.",
        { anker: "utledet-status" },
      ),
      a(
        "/kompleksitet",
        "Samlet kompleksitet",
        "Kompleksitet",
        "1",
        "Utledet: den høyeste kompleksiteten en hovedaktør har satt i aktørPerspektiv.",
        { anker: "utledet-status" },
      ),
      a(
        "aktørPerspektiv",
        "Etatenes vurderinger",
        "AktørPerspektiv",
        "0..*",
        "Hver hovedaktørs egen vurdering av prioritet og kompleksitet.",
        { anker: MATRISE },
      ),
      a(
        "lokalitetstype",
        "Type lokalitet",
        "CharacterString",
        "1",
        "Hva slags sted hendelsen skjer på.",
      ),
      a(
        "øvelse",
        "Øvelse",
        "Boolean",
        "1",
        "Angir at hendelsen er en øvelse og ikke en reell hendelse.",
        { standard: "False", anker: "øvelsesbanner felt-øvelse" },
      ),
    ],
    { abstrakt: true, merknad: 10 },
  ),
  klasse(
    "Naturhendelse",
    "Naturhendelse",
    "Hendelser",
    "Hendelse utløst av naturkrefter.",
    [
      a(
        "naturhendelseType",
        "Type naturhendelse",
        "TypeNaturhendelse",
        "1",
        "Hva slags naturhendelse det gjelder.",
      ),
    ],
    { arver: "Hendelse" },
  ),
  klasse(
    "Ulykke",
    "Ulykke",
    "Hendelser",
    "Uønsket hendelse med skade eller fare for skade på liv, helse, miljø eller verdier.",
    [a("ulykkeType", "Type ulykke", "TypeUlykke", "1", "Hva slags ulykke det gjelder.")],
    { arver: "Hendelse" },
  ),
  klasse(
    "Sikkerhetshendelse",
    "Sikkerhetshendelse",
    "Hendelser",
    "Tilsiktet hendelse som truer liv, helse eller samfunnssikkerhet.",
    [
      a(
        "sikkerhetshendelseType",
        "Type sikkerhetshendelse",
        "TypeSikkerhetshendelse",
        "1",
        "Hva slags sikkerhetshendelse det gjelder.",
      ),
    ],
    { arver: "Hendelse" },
  ),
  klasse(
    "PlanlagtHendelse",
    "Planlagt hendelse",
    "Hendelser",
    "Hendelse som er kjent på forhånd og krever beredskap.",
    [
      a(
        "planlagtHendelsesType",
        "Type planlagt hendelse",
        "TypePlanlagtHendelse",
        "1",
        "Hva slags planlagt hendelse det gjelder.",
      ),
    ],
    { arver: "Hendelse" },
  ),
  klasse(
    "Helsesamvirke",
    "Helsesamvirke",
    "Hendelser",
    "Hendelse der andre etater bistår helsetjenesten.",
    [
      a(
        "samvirkeType",
        "Type samvirke",
        "TypeHelsesamvirke",
        "1",
        "Hva slags bistand til helsetjenesten det gjelder.",
      ),
    ],
    { arver: "Hendelse" },
  ),
  klasse(
    "AnnenHendelse",
    "Annen hendelse",
    "Hendelser",
    "Hendelse som ikke dekkes av de øvrige hendelsestypene.",
    [],
    {
      arver: "Hendelse",
      restriksjoner: [
        r(
          "Beskrivelse er påkrevd",
          "Må ha beskrivelse",
          "For en annen hendelse må egenskapen beskrivelse være fylt ut.",
          "felt-beskrivelse",
          { registrer: "hendelse" },
        ),
      ],
    },
  ),
  klasse(
    "AktørPerspektiv",
    "Aktørens vurdering",
    "Hendelser",
    "Datatype som holder én hovedaktørs vurdering av en hendelse.",
    [
      a("aktør", "Etat", "Hovedaktør", "1", "Hovedaktøren vurderingen tilhører.", {
        anker: MATRISE,
      }),
      a(
        "prioritet",
        "Prioritet",
        "PrioritetHendelse",
        "1",
        "Prioriteten aktøren har gitt hendelsen.",
        { anker: MATRISE },
      ),
      a(
        "kompleksitet",
        "Kompleksitet",
        "Kompleksitet",
        "0..1",
        "Kompleksiteten aktøren har gitt hendelsen.",
        { anker: MATRISE },
      ),
    ],
    { type: "dataType", anker: MATRISE, merknad: 10 },
  ),
  klasse(
    "Hendelsesområde",
    "Hendelsesområde",
    "Hendelser",
    "Området der hendelsen har eller kan få konsekvenser.",
    områdeattributter("hendelsesområdet"),
    { merknad: 7 },
  ),
  klasse(
    "FramskrevetHendelsesområde",
    "Framskrevet hendelsesområde",
    "Hendelser",
    "Hendelsesområdet slik det forventes å være på et senere tidspunkt.",
    framskrevetOmråde("det framskrevne hendelsesområdet"),
    { anker: TIDSLINJE },
  ),
  klasse(
    "Innsatsområde",
    "Innsatsområde",
    "Hendelser",
    "Området der innsatsen foregår og ledes.",
    områdeattributter("innsatsområdet"),
    { merknad: 7 },
  ),
  klasse(
    "FramskrevetInnsatsområde",
    "Framskrevet innsatsområde",
    "Hendelser",
    "Innsatsområdet slik det forventes å være på et senere tidspunkt.",
    framskrevetOmråde("det framskrevne innsatsområdet"),
    { anker: TIDSLINJE },
  ),
  klasse(
    "Skadested",
    "Skadested",
    "Hendelser",
    "Stedet der skaden har skjedd eller pågår, som punkt, linje eller flate.",
    [
      a("sted", "Stedfesting", "GM_Object", "1", "Geometrien som viser skadestedet."),
      a(
        "typeSkadested",
        "Type skadested",
        "TypeSkadested",
        "0..1",
        "Hva slags skadested det gjelder.",
      ),
      a(
        "beskrivelse",
        "Beskrivelse",
        "CharacterString",
        "0..1",
        "Fritekst som utdyper skadestedet.",
      ),
    ],
    { anker: TIDSLINJE },
  ),
  klasse(
    "FramskrevetSkadested",
    "Framskrevet skadested",
    "Hendelser",
    "Skadestedet slik det forventes å være på et senere tidspunkt.",
    [
      a(
        "sted",
        "Stedfesting",
        "GM_Object",
        "1",
        "Geometrien som viser det framskrevne skadestedet.",
      ),
      a(
        "typeSkadested",
        "Type skadested",
        "TypeSkadested",
        "0..1",
        "Hva slags skadested framskrivningen gjelder.",
      ),
      a(
        "beskrivelse",
        "Beskrivelse",
        "CharacterString",
        "0..1",
        "Fritekst som utdyper framskrivningen.",
      ),
      a(
        "estimertTidspunkt",
        "Gjelder for tidspunkt",
        "DateTime",
        "0..1",
        "Tidspunktet framskrivningen er beregnet for.",
        { anker: TIDSLINJE },
      ),
    ],
    {
      anker: TIDSLINJE,
      restriksjoner: [
        r(
          "FramskrevetSkadested",
          "Bare tre typer kan framskrives",
          "Et framskrevet skadested kan bare ha typen brannfront, skredområde eller flomområde.",
          TIDSLINJE,
        ),
      ],
    },
  ),
  kodeliste(
    "Hovedaktør",
    "Hovedaktør",
    "Hendelser",
    "De fire hovedaktørene som kan opprette og vurdere hendelser.",
  ),
  kodeliste("PrioritetHendelse", "Prioritet", "Hendelser", "Hvor høyt en hendelse er prioritert.", {
    merknad: 7,
  }),
  kodeliste(
    "Kompleksitet",
    "Kompleksitet",
    "Hendelser",
    "Hvor krevende en hendelse er å håndtere.",
  ),
  kodeliste("TypeSkadested", "Type skadested", "Hendelser", "Hva slags skadested det gjelder."),
  kodeliste("TypeNaturhendelse", "Type naturhendelse", "Hendelser", "Inndeling av naturhendelser."),
  kodeliste("TypeUlykke", "Type ulykke", "Hendelser", "Inndeling av ulykker."),
  kodeliste(
    "TypeSikkerhetshendelse",
    "Type sikkerhetshendelse",
    "Hendelser",
    "Inndeling av sikkerhetshendelser.",
  ),
  kodeliste(
    "TypePlanlagtHendelse",
    "Type planlagt hendelse",
    "Hendelser",
    "Inndeling av planlagte hendelser.",
  ),
  kodeliste(
    "TypeHelsesamvirke",
    "Type helsesamvirke",
    "Hendelser",
    "Inndeling av bistand til helsetjenesten.",
  ),

  /* ── Hendelsesrelatert ── */
  klasse(
    "Objektgruppe",
    "Objektgruppe",
    "Hendelsesrelatert",
    "Gruppering av objekter som hører sammen i en hendelse.",
    [a("navn", "Navn", "CharacterString", "1", "Navnet på gruppen.")],
    { arverFelles: false, anker: "objektgruppe-kort", merknad: 3 },
  ),
  klasse(
    "Objekt",
    "Objekt",
    "Hendelsesrelatert",
    "Noe som er observert i tilknytning til en hendelse, for eksempel en person, et funn eller et spor.",
    [
      a("typeObjekt", "Type objekt", "TypeObject", "1", "Hva slags objekt det gjelder."),
      a(
        "/posisjon",
        "Beregnet posisjon",
        "GM_Object",
        "1",
        "Utledet: posisjonen fra observasjonen med best posisjonskvalitet.",
        { anker: "utledet-posisjon" },
      ),
      a(
        "/posisjonskvalitet",
        "Beregnet posisjonskvalitet",
        "Posisjonskvalitet",
        "1",
        "Utledet: den beste posisjonskvaliteten blant observasjonene.",
        { anker: "utledet-posisjon" },
      ),
    ],
  ),
  klasse(
    "Observasjon",
    "Observasjon",
    "Hendelsesrelatert",
    "En iakttakelse av ett eller flere objekter, gjort av en observatør eller en ressurs.",
    [
      a(
        "observasjonsmåte",
        "Observasjonsmåte",
        "Observasjonsmåte",
        "1",
        "Hvordan observasjonen er gjort.",
      ),
      a(
        "observasjonskvalitet",
        "Observasjonskvalitet",
        "Observasjonskvalitet",
        "0..1",
        "Hvor pålitelig observasjonen vurderes å være.",
      ),
      a(
        "observasjonFraTid",
        "Observert fra",
        "DateTime",
        "1",
        "Tidspunktet observasjonen startet.",
      ),
      a(
        "observasjonTilTid",
        "Observert til",
        "DateTime",
        "1",
        "Tidspunktet observasjonen ble avsluttet.",
      ),
      a(
        "objektPosisjon",
        "Objektets posisjon",
        "GM_Object",
        "0..1",
        "Hvor objektet ble observert.",
      ),
      a(
        "observertFraPosisjon",
        "Observert fra posisjon",
        "GM_Object",
        "1",
        "Hvor observatøren eller ressursen sto.",
      ),
      a(
        "posisjonskvalitet",
        "Posisjonskvalitet",
        "Posisjonskvalitet",
        "0..1",
        "Hvor nøyaktig objektets posisjon er angitt.",
      ),
    ],
    {
      anker: XOR_KILDE,
      merknad: 4,
      restriksjoner: [
        r(
          "Enten Ressurs eller Observatør",
          "Én kilde: ressurs eller observatør",
          "En observasjon er gjort av enten en ressurs eller en observatør, aldri begge.",
          XOR_KILDE,
          { registrer: "observasjon" },
        ),
      ],
    },
  ),
  klasse(
    "Observatør",
    "Observatør",
    "Hendelsesrelatert",
    "Person, operatør eller sensor som har gjort en observasjon uten å være en ressurs i hendelsen.",
    [
      a(
        "kontaktinformasjon",
        "Kontaktinformasjon",
        "CharacterString",
        "1",
        "Hvordan observatøren kan nås.",
        { anker: XOR_KILDE, merknad: 6 },
      ),
      a(
        "OPSoperatør",
        "Operatør i operasjonssentral",
        "Boolean",
        "1",
        "Angir at observatøren er operatør i en operasjonssentral.",
        { anker: XOR_KILDE },
      ),
      a("sensor", "Sensor", "Boolean", "1", "Angir at observasjonen kommer fra en sensor.", {
        anker: XOR_KILDE,
      }),
      a(
        "virksomhet",
        "Virksomhet",
        "CharacterString",
        "0..1",
        "Virksomheten observatøren tilhører.",
        { anker: XOR_KILDE },
      ),
    ],
    { anker: XOR_KILDE },
  ),
  kodeliste(
    "TypeObject",
    "Type objekt",
    "Hendelsesrelatert",
    "Hva slags objekt som er observert.",
    { merknad: 5 },
  ),
  kodeliste(
    "Observasjonsmåte",
    "Observasjonsmåte",
    "Hendelsesrelatert",
    "Hvordan en observasjon er gjort.",
  ),
  kodeliste(
    "Observasjonskvalitet",
    "Observasjonskvalitet",
    "Hendelsesrelatert",
    "Hvor pålitelig en observasjon er.",
  ),
  kodeliste(
    "Posisjonskvalitet",
    "Posisjonskvalitet",
    "Hendelsesrelatert",
    "Hvor nøyaktig en posisjon er angitt.",
  ),

  /* ── Ressurser ── */
  klasse(
    "Ressurs",
    "Ressurs",
    "Ressurser",
    "Abstrakt superklasse for mannskap, kjøretøy og utstyr som kan settes inn i en hendelse.",
    [
      a("posisjon", "Posisjon", "GM_Point", "1", "Hvor ressursen befinner seg."),
      a("aktør", "Etat", "Aktør", "1", "Aktøren ressursen tilhører."),
      a(
        "ressursID",
        "Kallesignal",
        "CharacterString",
        "1",
        "Betegnelsen ressursen er kjent under.",
      ),
      a(
        "estimertAnkomsttid",
        "Forventet ankomst",
        "DateTime",
        "0..1",
        "Når ressursen forventes å være framme.",
      ),
      a(
        "tilgjengelighetOps",
        "Tilgjengelighet for operasjonssentralen",
        "TilgjengelighetOps",
        "1",
        "Om operasjonssentralen kan disponere ressursen til nye oppdrag.",
        { anker: "tilgjengelighet-ops" },
      ),
      a(
        "tilgjengelighetHendelse",
        "Tilgjengelighet for innsatsleder",
        "TilgjengelighetHendelse",
        "1",
        "Om innsatsleder kan gi ressursen nye oppgaver i hendelsen.",
        { anker: "tilgjengelighet-hendelse" },
      ),
      a("utstyr", "Utstyr", "CharacterString", "0..*", "Utstyr ressursen har med seg."),
    ],
    { abstrakt: true },
  ),
  klasse(
    "Transportmiddel",
    "Transportmiddel",
    "Ressurser",
    "Kjøretøy, fartøy eller luftfartøy.",
    [
      a(
        "type",
        "Type transportmiddel",
        "TypeTransportmiddel",
        "1",
        "Hva slags transportmiddel det gjelder.",
      ),
    ],
    { arver: "Ressurs" },
  ),
  klasse(
    "Personell",
    "Personell",
    "Ressurser",
    "Mannskap, ledere og eksperter.",
    [
      a("rolle", "Rolle", "TypeRolle", "0..1", "Rollen personen har i innsatsen."),
      a("typeEkspert", "Ekspertise", "TypeEkspert", "0..1", "Fagområdet personen er ekspert på."),
    ],
    { arver: "Ressurs" },
  ),
  klasse(
    "Drone",
    "Drone",
    "Ressurser",
    "Ubemannet fartøy i luft, på vann eller på land.",
    [
      a("synsfelt", "Synsfelt", "GM_Surface", "0..1", "Området dronen ser akkurat nå.", {
        anker: "drone-synsfelt",
        merknad: 6,
      }),
      a("dronetype", "Type drone", "TypeDrone", "1", "Hva slags drone det gjelder."),
    ],
    { arver: "Ressurs" },
  ),
  klasse("Depot", "Depot", "Ressurser", "Lager med utstyr og forsyninger.", [], {
    arver: "Ressurs",
  }),
  klasse(
    "AnnenRessurs",
    "Annen ressurs",
    "Ressurser",
    "Ressurs som ikke er personell, transportmiddel, drone eller depot.",
    [a("type", "Type ressurs", "TypeAnnenRessurs", "1", "Hva slags ressurs det gjelder.")],
    { arver: "Ressurs" },
  ),
  kodeliste(
    "TilgjengelighetOps",
    "Tilgjengelighet (operasjonssentral)",
    "Ressurser",
    "Tilgjengelighet sett fra operasjonssentralen.",
  ),
  kodeliste(
    "TilgjengelighetHendelse",
    "Tilgjengelighet (innsatsleder)",
    "Ressurser",
    "Tilgjengelighet sett fra innsatsleder på stedet.",
  ),
  kodeliste(
    "TypeTransportmiddel",
    "Type transportmiddel",
    "Ressurser",
    "Inndeling av transportmidler.",
  ),
  kodeliste("TypeRolle", "Rolle", "Ressurser", "Roller personell kan ha i innsatsen."),
  kodeliste("TypeEkspert", "Ekspertise", "Ressurser", "Fagområder en ekspert kan dekke.", {
    merknad: 5,
  }),
  kodeliste("TypeDrone", "Type drone", "Ressurser", "Inndeling av droner."),
  kodeliste("TypeAnnenRessurs", "Type annen ressurs", "Ressurser", "Inndeling av andre ressurser."),

  /* ── Tiltak ── */
  klasse(
    "Tiltakslokasjon",
    "Tiltakslokasjon",
    "Tiltak",
    "Sted, linje eller område der et tiltak er planlagt, pågår eller er gjennomført.",
    [
      a(
        "posisjon",
        "Stedfesting",
        "GM_Object",
        "1",
        "Punktet, linjen eller flaten tiltaket gjelder.",
      ),
      a("type", "Type tiltak", "TypeTiltakslokasjon", "1", "Hva slags tiltak det gjelder.", {
        registrer: "tiltak",
      }),
      a("aktør", "Etat", "Aktør", "1", "Aktøren som har ansvaret for tiltaket."),
      a("status", "Status", "Status", "1", "Om tiltaket er planlagt, pågår eller er gjennomført.", {
        anker: `${LIVSSYKLUS} felt-status`,
      }),
      a("prioritetTiltak", "Prioritet", "Integer", "1", "Tiltakets prioritet, der 1 er høyest.", {
        merknad: 5,
      }),
      a(
        "typeFaresone",
        "Type faresone",
        "TypeFaresone",
        "0..1",
        "Hvilken faresone det gjelder. Brukes bare for faresoner.",
        { registrer: "tiltak" },
      ),
      a(
        "typeRute",
        "Kjøreretning",
        "TypeRute",
        "0..1",
        "Om ruten er enveis eller toveis. Brukes bare for ruter.",
        { registrer: "tiltak" },
      ),
      a(
        "bevarÅsted",
        "Bevar åsted",
        "Boolean",
        "0..1",
        "Angir at åstedet skal bevares av hensyn til etterforskning.",
        { registrer: "tiltak" },
      ),
    ],
    {
      restriksjoner: [
        r(
          "Bevar åsted",
          "Åstedsbevaring bare for enkelte tiltak",
          "bevarÅsted kan bare angis for avsperring, arbeidsområde, sikring, faresone og søketeigsone.",
          "felt-bevarÅsted",
          { registrer: "tiltak" },
        ),
        r(
          "Type faresone",
          "Faresonetype bare for faresoner",
          "typeFaresone skal angis når, og bare når, tiltaket er en faresone.",
          "felt-typeFaresone",
          { registrer: "tiltak" },
        ),
        r(
          "Type rute",
          "Kjøreretning bare for ruter",
          "typeRute skal angis når, og bare når, tiltaket er en kjørerute eller sikker rute.",
          "felt-typeRute",
          { registrer: "tiltak" },
        ),
      ],
    },
  ),
  klasse(
    "LokaltReferansesystem",
    "Lokalt referansesystem",
    "Tiltak",
    "Felles måte å peke ut steder på i en hendelse: et rutenett over området eller fargekoding av sidene på et bygg.",
    [
      a("navn", "Navn", "CharacterString", "1", "Navnet på referansesystemet.", { merknad: 6 }),
      a(
        "typeReferansesystem",
        "Type referansesystem",
        "TypeReferansesystem",
        "1",
        "Om systemet er et rutenett eller fargekoding av bygg.",
      ),
      a("referanseruter", "Ruter", "Referanserute", "0..*", "Rutene i et rutenett.", {
        anker: "felt-referanseruter referansesystem",
      }),
      a(
        "fargekodeBygg",
        "Fargekodede bygningssider",
        "FargekodeByggSide",
        "0..*",
        "Sidene på bygget med hver sin fargekode.",
        { anker: `${FARGEKODE} felt-fargekodeBygg`, merknad: 1 },
      ),
    ],
    {
      anker: REFERANSESYSTEM,
      restriksjoner: [
        r(
          "Akkurat én av (rutenett, fargekodebygg)",
          "Enten rutenett eller fargekoding",
          "Et lokalt referansesystem inneholder enten ruter eller fargekodede bygningssider, aldri begge.",
          REFERANSESYSTEM,
          { merknad: 7 },
        ),
      ],
    },
  ),
  klasse(
    "Referanserute",
    "Rute i rutenett",
    "Tiltak",
    "Datatype for én rute i et lokalt rutenett.",
    [
      a("referanse", "Rutenavn", "CharacterString", "1", "Betegnelsen på ruten, for eksempel B2.", {
        anker: "felt-referanseruter referansesystem",
      }),
      a("posisjon", "Utstrekning", "GM_Surface", "1", "Flaten ruten dekker.", {
        anker: "felt-referanseruter referansesystem",
        merknad: 6,
      }),
    ],
    { type: "dataType", anker: "felt-referanseruter referansesystem" },
  ),
  klasse(
    "FargekodeByggSide",
    "Fargekodet bygningsside",
    "Tiltak",
    "Datatype for én side av et bygg med fargekode. Heter FargekodeBygg i utkastet.",
    [
      a("bygningsSide", "Fargekode", "FargekodeBygg", "1", "Fargen som betegner siden.", {
        anker: FARGEKODE,
      }),
      a("posisjon", "Vegglinje", "GM_Curve", "1", "Linjen som viser bygningssiden.", {
        anker: FARGEKODE,
        merknad: 6,
      }),
    ],
    { type: "dataType", anker: FARGEKODE, merknad: 1 },
  ),
  kodeliste("TypeTiltakslokasjon", "Type tiltak", "Tiltak", "Inndeling av tiltakslokasjoner."),
  kodeliste("Status", "Status", "Tiltak", "Hvor langt et tiltak er kommet."),
  kodeliste("TypeFaresone", "Type faresone", "Tiltak", "Inndeling av faresoner etter risiko."),
  kodeliste("TypeRute", "Kjøreretning", "Tiltak", "Om en rute er enveis eller toveis."),
  kodeliste(
    "TypeReferansesystem",
    "Type referansesystem",
    "Tiltak",
    "Hva slags lokalt referansesystem det gjelder.",
    { merknad: 2 },
  ),
  kodeliste(
    "FargekodeBygg",
    "Fargekode for bygningsside",
    "Tiltak",
    "Fargene som betegner sidene på et bygg.",
    { anker: FARGEKODE, merknad: 1 },
  ),

  /* ── Kontekst ── */
  klasse(
    "Kontekst",
    "Kontekst",
    "Kontekst",
    "Forhold i omgivelsene som påvirker håndteringen av hendelsen.",
    [
      a("type", "Type kontekst", "TypeKontekst", "1", "Hva slags forhold det gjelder."),
      a("aktør", "Etat", "Aktør", "1", "Aktøren som har registrert forholdet."),
      a(
        "posisjon",
        "Stedfesting",
        "GM_Object",
        "1",
        "Punktet, linjen eller flaten forholdet gjelder.",
      ),
    ],
  ),
  kodeliste("TypeKontekst", "Type kontekst", "Kontekst", "Inndeling av kontekstopplysninger."),
  kodeliste(
    "Aktør",
    "Aktør",
    "Kontekst",
    "Alle aktører som kan eie ressurser, tiltak og kontekst.",
  ),
];

const ENTITETER = new Map(SCHEMA_ENTITIES.map((e) => [e.id, e]));

export function finnEntitet(id: string): SchemaEntity | undefined {
  return ENTITETER.get(id);
}

export interface Bruk {
  entitet: SchemaEntity;
  attributt: SchemaAttribute;
}

/** Egenskapene som har gitt kodeliste eller datatype som type. */
export function brukAv(typenavn: string): Bruk[] {
  return SCHEMA_ENTITIES.flatMap((entitet) =>
    entitet.attributter
      .filter((x) => x.type === typenavn)
      .map((attributt) => ({ entitet, attributt })),
  );
}

/* ───────────── Fokus ───────────── */

/** En relasjon mellom to klasser, slik den er tegnet i diagrammene (fra og til som i SchemaRelation). */
export interface Relasjonsmål {
  fra: string;
  til: string;
}

export interface Skjemamål {
  entityId: string;
  attributeName?: string;
  constraintName?: string;
  codeValue?: string;
  /** Kodelisten codeValue hører til når entityId er klassen som bruker den. */
  codeListId?: string;
  relasjon?: Relasjonsmål;
}

const RELASJONSTYPE_FAG: Record<string, string> = {
  komposisjon: "Komposisjon",
  aggregering: "Aggregering",
  assosiasjon: "Assosiasjon",
  arv: "Arv",
};

/** Relasjonen slik den er definert i et av diagrammene. */
export function finnRelasjon(mål: Relasjonsmål | undefined): SchemaRelation | undefined {
  if (!mål) return undefined;
  for (const diagram of SCHEMA_DIAGRAMS)
    for (const relasjon of diagram.relasjoner)
      if (relasjon.fra === mål.fra && relasjon.til === mål.til) return relasjon;
  return undefined;
}

export const finnAttributt = (entitet: SchemaEntity, umlName: string | undefined) =>
  umlName ? entitet.attributter.find((x) => x.umlName === umlName) : undefined;

export const finnRestriksjon = (entitet: SchemaEntity, umlName: string | undefined) =>
  umlName ? entitet.restriksjoner.find((x) => x.umlName === umlName) : undefined;

/** Stien slik den vises i fokusbanneret, f.eks. `Drone.synsfelt` eller `TypeKontekst = spenningsløsKraftledning`. */
export function fokussti(mål: Skjemamål): string {
  if (mål.relasjon) {
    const rolle = finnRelasjon(mål.relasjon)?.rolle;
    return `${mål.relasjon.fra} → ${mål.relasjon.til}${rolle ? ` (${rolle})` : ""}`;
  }
  if (mål.attributeName)
    return `${mål.entityId}.${mål.attributeName}${mål.codeValue ? ` = ${mål.codeValue}` : ""}`;
  if (mål.constraintName) return `{${mål.constraintName}}`;
  if (mål.codeValue) return `${mål.entityId} = ${mål.codeValue}`;
  return mål.entityId;
}

export function ankerFor(mål: Skjemamål): string {
  const entitet = finnEntitet(mål.entityId);
  if (!entitet) return STANDARDANKER;
  const eget =
    finnAttributt(entitet, mål.attributeName)?.uiAnchor ??
    finnRestriksjon(entitet, mål.constraintName)?.uiAnchor ??
    entitet.uiAnchor;
  if (eget) return eget;
  return brukAv(entitet.id)[0]?.attributt.uiAnchor ?? STANDARDANKER;
}

export function registreringFor(mål: Skjemamål): Registreringsmål | undefined {
  const entitet = finnEntitet(mål.entityId);
  if (!entitet) return undefined;
  return (
    finnAttributt(entitet, mål.attributeName)?.registrer ??
    finnRestriksjon(entitet, mål.constraintName)?.registrer
  );
}

export interface Elementinfo {
  definisjon: string;
  fagNavn: string;
  schemaNoteId?: number;
}

export function elementinfo(mål: Skjemamål): Elementinfo | null {
  const entitet = finnEntitet(mål.entityId);
  if (!entitet) return null;
  const relasjon = finnRelasjon(mål.relasjon);
  if (relasjon) {
    const mult = (m: Multiplisitet | undefined) => (m ? ` [${m}]` : "");
    return {
      definisjon: `${RELASJONSTYPE_FAG[relasjon.type] ?? "Relasjon"} fra ${relasjon.fra}${mult(relasjon.fraMult)} til ${relasjon.til}${mult(relasjon.tilMult)}${relasjon.rolle ? ` med rollen ${relasjon.rolle}` : ""}.`,
      fagNavn: relasjon.fagRolle ?? "relasjon",
    };
  }
  const del =
    finnAttributt(entitet, mål.attributeName) ?? finnRestriksjon(entitet, mål.constraintName);
  if (del) {
    return {
      definisjon: del.definisjon,
      fagNavn: del.fagNavn,
      ...(del.schemaNoteId ? { schemaNoteId: del.schemaNoteId } : {}),
    };
  }
  const kode = mål.codeValue ? entitet.verdier.find((v) => v.kode === mål.codeValue) : undefined;
  if (kode) return { definisjon: kode.definisjon, fagNavn: kode.etikett };
  return {
    definisjon: entitet.definisjon,
    fagNavn: entitet.fagNavn,
    ...(entitet.schemaNoteId ? { schemaNoteId: entitet.schemaNoteId } : {}),
  };
}

/* ───────────── Kortstørrelser ───────────── */

export const KORTBREDDE = 248;
export const HODEHØYDE = 54;
export const RADHØYDE = 24;
export const SEKSJONSHØYDE = 22;
export const FOTHØYDE = 30;
export const KORTBUNN = 8;
/** Lengre kodelister ruller inni kortet, slik at diagrammet forblir ryddig. */
export const MAKS_KODERADER = 10;

export function korthøyde(entitet: SchemaEntity, kompakt: boolean): number {
  if (kompakt) return HODEHØYDE + FOTHØYDE + KORTBUNN;
  if (entitet.type === "CodeList") {
    const rader = Math.min(entitet.verdier.length, MAKS_KODERADER);
    const fot = entitet.verdier.length > MAKS_KODERADER ? RADHØYDE : 0;
    return HODEHØYDE + rader * RADHØYDE + fot + KORTBUNN;
  }
  const restriksjoner =
    entitet.restriksjoner.length > 0 ? SEKSJONSHØYDE + entitet.restriksjoner.length * RADHØYDE : 0;
  if (entitet.attributter.length === 0 && restriksjoner === 0)
    return HODEHØYDE + FOTHØYDE + KORTBUNN;
  return HODEHØYDE + entitet.attributter.length * RADHØYDE + restriksjoner + KORTBUNN;
}

/* ───────────── Diagrammer ───────────── */

export type Relasjonstype = "arv" | "komposisjon" | "aggregering" | "assosiasjon";

/**
 * arv: fra = subklasse, til = superklasse. komposisjon og aggregering: fra = helheten (romben),
 * til = delen. assosiasjon: pilen peker på til.
 */
export interface SchemaRelation {
  fra: string;
  til: string;
  type: Relasjonstype;
  rolle?: string;
  fagRolle?: string;
  fraMult?: Multiplisitet;
  tilMult?: Multiplisitet;
  stiplet?: boolean;
  toveis?: boolean;
}

export interface Diagramnode {
  id: string;
  x: number;
  y: number;
  kompakt?: boolean;
  /** Vises bare når bryteren «Fellesegenskaper» er på. */
  felles?: boolean;
}

export interface Diagrammerknad {
  x: number;
  y: number;
  bredde: number;
  tekst: string;
}

export interface SchemaDiagram {
  navn: Diagramnavn;
  /** Klassen utsnittet sentreres på når hele diagrammet ikke får plass. */
  hovednode: string;
  noder: readonly Diagramnode[];
  relasjoner: readonly SchemaRelation[];
  merknader: readonly Diagrammerknad[];
}

const n = (id: string, x: number, y: number, kompakt = false): Diagramnode =>
  kompakt ? { id, x, y, kompakt } : { id, x, y };

const fellesnoder = (x: number): Diagramnode[] => [
  { id: "Fellesegenskaper", x, y: -330, felles: true },
  { id: "Identifikasjon", x: x + 420, y: -330, felles: true },
];

const HENDELSE_RESSURS: SchemaRelation = {
  fra: "Hendelse",
  til: "Ressurs",
  type: "aggregering",
  rolle: "+tilordnetRessurs",
  fagRolle: "ressurser",
  fraMult: "0..1",
  tilMult: "0..*",
};

const del = (
  type: Relasjonstype,
  fra: string,
  til: string,
  rolle: string,
  fagRolle: string,
  tilMult: Multiplisitet,
): SchemaRelation => ({ fra, til, type, rolle, fagRolle, tilMult });

export const SCHEMA_DIAGRAMS: readonly SchemaDiagram[] = [
  {
    navn: "Oversikt",
    hovednode: "Hendelse",
    noder: [
      ...fellesnoder(384),
      n("SammensattHendelse", 384, 0, true),
      n("Hendelse", 384, 190, true),
      n("Kontekst", -80, 190, true),
      n("Ressurs", 848, 190, true),
      n("LokaltReferansesystem", -80, 430, true),
      n("Objektgruppe", 229, 430, true),
      n("Objekt", 539, 430, true),
      n("Tiltakslokasjon", 848, 430, true),
    ],
    relasjoner: [
      del("aggregering", "SammensattHendelse", "Hendelse", "+hendelse", "delhendelser", "0..*"),
      del("komposisjon", "Hendelse", "Tiltakslokasjon", "+tiltakslokasjon", "tiltak", "0..*"),
      del("komposisjon", "Hendelse", "Kontekst", "+kontekst", "kontekst", "0..*"),
      HENDELSE_RESSURS,
      del("aggregering", "Ressurs", "Tiltakslokasjon", "+tiltakslokasjon", "arbeider ved", "0..*"),
      del("aggregering", "Hendelse", "Objekt", "+objekt", "objekter", "0..*"),
      del("aggregering", "Hendelse", "Objektgruppe", "+objektgruppe", "objektgrupper", "0..*"),
      del(
        "komposisjon",
        "Hendelse",
        "LokaltReferansesystem",
        "+lokaltReferansesystem",
        "referansesystemer",
        "0..*",
      ),
    ],
    merknader: [],
  },
  {
    navn: "Hendelser",
    hovednode: "Hendelse",
    noder: [
      ...fellesnoder(700),
      n("FramskrevetHendelsesområde", 360, 0),
      n("FramskrevetInnsatsområde", 700, 0),
      n("FramskrevetSkadested", 1040, 0),
      n("TypeSkadested", 1370, 0),
      n("Hendelsesområde", 360, 280),
      n("Innsatsområde", 700, 280),
      n("Skadested", 1040, 280),
      n("Kompleksitet", 110, 500),
      n("PrioritetHendelse", 390, 500),
      n("Hendelse", 700, 500),
      n("AktørPerspektiv", 1130, 500),
      n("Hovedaktør", 1410, 500),
      n("Naturhendelse", 0, 880),
      n("Ulykke", 284, 880),
      n("Sikkerhetshendelse", 568, 880),
      n("PlanlagtHendelse", 852, 880),
      n("Helsesamvirke", 1136, 880),
      n("AnnenHendelse", 1420, 880),
      n("TypeNaturhendelse", 0, 1010),
      n("TypeUlykke", 284, 1010),
      n("TypeSikkerhetshendelse", 568, 1010),
      n("TypePlanlagtHendelse", 852, 1010),
      n("TypeHelsesamvirke", 1136, 1010),
    ],
    relasjoner: [
      del(
        "komposisjon",
        "Hendelse",
        "Hendelsesområde",
        "+hendelsesområde",
        "hendelsesområde",
        "0..*",
      ),
      del("komposisjon", "Hendelse", "Innsatsområde", "+innsatsområde", "innsatsområde", "0..*"),
      del("komposisjon", "Hendelse", "Skadested", "+skadested", "skadesteder", "0..*"),
      del(
        "komposisjon",
        "Hendelsesområde",
        "FramskrevetHendelsesområde",
        "+scenario",
        "prognoser",
        "0..*",
      ),
      del(
        "komposisjon",
        "Innsatsområde",
        "FramskrevetInnsatsområde",
        "+scenario",
        "prognoser",
        "0..*",
      ),
      del("komposisjon", "Skadested", "FramskrevetSkadested", "+framskriving", "prognoser", "0..*"),
      del("komposisjon", "Hendelse", "AktørPerspektiv", "+aktørPerspektiv", "vurderinger", "0..*"),
    ],
    merknader: [],
  },
  {
    navn: "Hendelsesrelatert",
    hovednode: "Observasjon",
    noder: [
      ...fellesnoder(420),
      n("Hendelse", 0, 0, true),
      n("Objektgruppe", 0, 220),
      n("Objekt", 400, 220),
      n("Observasjon", 900, 130),
      n("Observatør", 1300, 40),
      n("Ressurs", 1300, 330, true),
      n("TypeObject", 0, 500),
      n("Observasjonsmåte", 290, 500),
      n("Observasjonskvalitet", 580, 500),
      n("Posisjonskvalitet", 870, 500),
    ],
    relasjoner: [
      del("aggregering", "Hendelse", "Objektgruppe", "+objektgruppe", "objektgrupper", "0..*"),
      del("aggregering", "Hendelse", "Objekt", "+objekt", "objekter", "0..*"),
      del("aggregering", "Objektgruppe", "Objekt", "+objekt", "medlemmer", "1..*"),
      {
        fra: "Objekt",
        til: "Observasjon",
        type: "assosiasjon",
        rolle: "+observasjon",
        fagRolle: "observasjoner",
        fraMult: "1..*",
        tilMult: "1..*",
        toveis: true,
      },
      del("assosiasjon", "Observasjon", "Observatør", "+observatør", "observert av", "0..1"),
      del("assosiasjon", "Observasjon", "Ressurs", "+observertAv", "observert av", "0..1"),
    ],
    merknader: [],
  },
  {
    navn: "Ressurser",
    hovednode: "Ressurs",
    noder: [
      ...fellesnoder(556),
      n("Hendelse", 40, 60, true),
      n("Ressurs", 556, 0),
      n("TilgjengelighetOps", 900, 0),
      n("TilgjengelighetHendelse", 1172, 0),
      n("Transportmiddel", 0, 350),
      n("Personell", 420, 350),
      n("Drone", 840, 350),
      n("Depot", 1160, 350),
      n("AnnenRessurs", 1440, 350),
      n("TypeTransportmiddel", 0, 520),
      n("TypeRolle", 420, 520),
      n("TypeEkspert", 420, 690),
      n("TypeDrone", 840, 520),
      n("TypeAnnenRessurs", 1440, 520),
    ],
    relasjoner: [
      HENDELSE_RESSURS,
      del("assosiasjon", "Personell", "Transportmiddel", "+transportmiddel", "sitter i", "0..1"),
      del("assosiasjon", "Drone", "Personell", "+droneoperatør", "styres av", "0..1"),
    ],
    merknader: [{ x: 900, y: 170, bredde: 520, tekst: "Like koder, ulike definisjoner" }],
  },
  {
    navn: "Tiltak",
    hovednode: "Tiltakslokasjon",
    noder: [
      ...fellesnoder(400),
      n("Hendelse", 400, 0, true),
      n("Tiltakslokasjon", 0, 190),
      n("LokaltReferansesystem", 700, 190),
      n("Referanserute", 1150, 110),
      n("FargekodeByggSide", 1150, 300),
      n("FargekodeBygg", 1450, 300),
      n("TypeReferansesystem", 700, 440),
      n("TypeTiltakslokasjon", 0, 590),
      n("Status", 290, 590),
      n("TypeFaresone", 290, 770),
      n("TypeRute", 580, 600),
    ],
    relasjoner: [
      del("komposisjon", "Hendelse", "Tiltakslokasjon", "+tiltakslokasjon", "tiltak", "0..*"),
      del(
        "komposisjon",
        "Hendelse",
        "LokaltReferansesystem",
        "+lokaltReferansesystem",
        "referansesystemer",
        "0..*",
      ),
      del(
        "komposisjon",
        "LokaltReferansesystem",
        "Referanserute",
        "+referanseruter",
        "ruter",
        "0..*",
      ),
      del(
        "komposisjon",
        "LokaltReferansesystem",
        "FargekodeByggSide",
        "+fargekodeBygg",
        "bygningssider",
        "0..*",
      ),
    ],
    merknader: [],
  },
  {
    navn: "Kontekst",
    hovednode: "Kontekst",
    noder: [
      ...fellesnoder(150),
      n("Hendelse", 0, 0, true),
      n("Kontekst", 300, 200),
      n("TypeKontekst", 640, 0),
      n("Aktør", 930, 0),
    ],
    relasjoner: [del("komposisjon", "Hendelse", "Kontekst", "+kontekst", "kontekst", "0..*")],
    merknader: [],
  },
];

export const finnDiagram = (navn: Diagramnavn): SchemaDiagram =>
  SCHEMA_DIAGRAMS.find((d) => d.navn === navn) ?? (SCHEMA_DIAGRAMS[0] as SchemaDiagram);

export const synligeNoder = (diagram: SchemaDiagram, visFelles: boolean) =>
  diagram.noder.filter((node) => visFelles || !node.felles);

/** Relasjonene som tegnes: de kuraterte, arv mellom klasser i diagrammet, og arv fra Fellesegenskaper. */
export function diagramrelasjoner(diagram: SchemaDiagram, visFelles: boolean): SchemaRelation[] {
  const noder = synligeNoder(diagram, visFelles);
  const iDiagram = new Set(noder.map((node) => node.id));
  const arv: SchemaRelation[] = [];
  for (const node of noder) {
    const entitet = finnEntitet(node.id);
    if (!entitet) continue;
    if (entitet.arver && iDiagram.has(entitet.arver)) {
      arv.push({ fra: entitet.id, til: entitet.arver, type: "arv" });
    } else if (visFelles && entitet.arverFelles && !entitet.arver) {
      arv.push({ fra: entitet.id, til: "Fellesegenskaper", type: "arv", stiplet: true });
    }
  }
  const felles: SchemaRelation[] = visFelles
    ? [
        del(
          "komposisjon",
          "Fellesegenskaper",
          "Identifikasjon",
          "+identifikasjon",
          "identifikasjon",
          "1",
        ),
      ]
    : [];
  return [...diagram.relasjoner, ...arv, ...felles];
}

/** Diagramfanen der klassen vises med alle egenskapene sine. */
export function hjemmediagram(entitet: SchemaEntity): Diagramnavn {
  return entitet.pakke === "Fellesegenskaper" ? "Oversikt" : entitet.pakke;
}
