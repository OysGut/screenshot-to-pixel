import type {
  Aktør,
  FargekodeBygg,
  Hovedaktør,
  Kompleksitet,
  Observasjonskvalitet,
  Observasjonsmåte,
  Posisjonskvalitet,
  PrioritetHendelse,
  Status,
  TilgjengelighetHendelse,
  TilgjengelighetOps,
  TypeAnnenRessurs,
  TypeDrone,
  TypeEkspert,
  TypeFaresone,
  TypeHelsesamvirke,
  TypeKontekst,
  TypeNaturhendelse,
  TypeObject,
  TypePlanlagtHendelse,
  TypeReferansesystem,
  TypeRolle,
  TypeRute,
  TypeSikkerhetshendelse,
  TypeSkadested,
  TypeTiltakslokasjon,
  TypeTransportmiddel,
  TypeUlykke,
} from "@/types/geografiskeHendelser";

export interface Kodeverdi<K extends string = string> {
  kode: K;
  etikett: string;
  definisjon: string;
}

export interface Kodeliste<K extends string = string> {
  navn: string;
  verdier: readonly Kodeverdi<K>[];
}

function kodeliste<K extends string>(
  navn: string,
  verdier: Record<K, readonly [etikett: string, definisjon: string]>,
): Kodeliste<K> {
  const oppføringer = Object.entries(verdier) as [K, readonly [string, string]][];
  return {
    navn,
    verdier: oppføringer.map(([kode, [etikett, definisjon]]) => ({ kode, etikett, definisjon })),
  };
}

export const HOVEDAKTØR = kodeliste<Hovedaktør>("Hovedaktør", {
  politi: ["Politi", "Politiet, med ansvar for orden, sikkerhet og ledelse av innsatsen på skadested."],
  helse: ["Helse", "Helsetjenesten, herunder AMK, ambulansetjeneste og akuttmedisinsk personell."],
  brann: ["Brann", "Brann- og redningsvesenet."],
  HRS: ["HRS", "Hovedredningssentralen, som leder og koordinerer redningsaksjoner."],
});

export const AKTØR = kodeliste<Aktør>("Aktør", {
  politi: ["Politi", "Politiet, med ansvar for orden, sikkerhet og ledelse av innsatsen på skadested."],
  helse: ["Helse", "Helsetjenesten, herunder AMK, ambulansetjeneste og akuttmedisinsk personell."],
  brann: ["Brann", "Brann- og redningsvesenet."],
  HRS: ["HRS", "Hovedredningssentralen, som leder og koordinerer redningsaksjoner."],
  forsvar: ["Forsvar", "Forsvaret, som yter bistand til sivile myndigheter."],
  sivilforsvar: ["Sivilforsvar", "Sivilforsvaret, statlig forsterkningsressurs for nød- og beredskapsetatene."],
  industrivern: ["Industrivern", "Virksomhetens egen beredskapsorganisasjon."],
  frivilligeOrganisasjoner: [
    "Frivillige organisasjoner",
    "Frivillige rednings- og beredskapsorganisasjoner, for eksempel Røde Kors, Norsk Folkehjelp og Norske Redningshunder.",
  ],
  offentligeAktører: [
    "Offentlige aktører",
    "Andre offentlige virksomheter, for eksempel kommune, statsforvalter, Bane NOR og Statens vegvesen.",
  ],
  andreAktører: ["Andre aktører", "Aktører som ikke dekkes av de øvrige kodene, for eksempel private virksomheter."],
});

export const PRIORITET_HENDELSE = kodeliste<PrioritetHendelse>("PrioritetHendelse", {
  høy: ["Høy", "Hendelsen krever umiddelbar innsats."],
  middels: ["Middels", "Hendelsen krever innsats, men er ikke tidskritisk."],
  lav: ["Lav", "Hendelsen kan håndteres når ressurser er tilgjengelige."],
  ingen: ["Ingen", "Aktøren har vurdert hendelsen og har ikke behov for innsats."],
  ikkeSatt: ["Ikke satt", "Prioritet er ikke angitt."],
});

export const KOMPLEKSITET = kodeliste<Kompleksitet>("Kompleksitet", {
  komplisert: ["Komplisert", "Hendelsen krever utvidet ledelse, samvirke eller spesialkompetanse."],
  rutine: ["Rutine", "Hendelsen håndteres med ordinære prosedyrer og ressurser."],
  ikkeSatt: ["Ikke satt", "Kompleksitet er ikke angitt."],
});

export const TYPE_SKADESTED = kodeliste<TypeSkadested>("TypeSkadested", {
  brannfront: ["Brannfront", "Linjen der brannen aktivt sprer seg."],
  aktivtBrannområde: ["Aktivt brannområde", "Område der det brenner."],
  brentOmråde: ["Brent område", "Område som er avbrent og der brannen ikke lenger er aktiv."],
  skredområde: ["Skredområde", "Område som er berørt av skred."],
  flomområde: ["Flomområde", "Område som er oversvømt."],
});

export const TYPE_NATURHENDELSE = kodeliste<TypeNaturhendelse>("TypeNaturhendelse", {
  skred: ["Skred", "Jord-, stein-, flom- eller kvikkleireskred."],
  snøskred: ["Snøskred", "Skred av snø."],
  flom: ["Flom", "Oversvømmelse fra vassdrag, overvann eller stormflo."],
  skogGressMarkbrann: ["Skog-, gress- og markbrann", "Brann i skog, gress eller annen utmark."],
  ekstremvær: ["Ekstremvær", "Vær som medfører fare for liv, helse eller store verdier."],
  annenNaturhendelse: ["Annen naturhendelse", "Naturhendelse som ikke dekkes av de øvrige kodene."],
});

export const TYPE_ULYKKE = kodeliste<TypeUlykke>("TypeUlykke", {
  trafikkulykke: ["Trafikkulykke", "Ulykke med kjøretøy på vei."],
  jernbaneulykke: ["Jernbaneulykke", "Ulykke med skinnegående materiell."],
  tunnelulykkeVei: ["Tunnelulykke vei", "Ulykke i veitunnel."],
  tunnelulykkeJernbane: ["Tunnelulykke jernbane", "Ulykke i jernbanetunnel."],
  tunnelbrannVei: ["Tunnelbrann vei", "Brann i veitunnel."],
  tunnelbrannJernbane: ["Tunnelbrann jernbane", "Brann i jernbanetunnel."],
  bygningsulykke: ["Bygningsulykke", "Sammenrasing eller annen ulykke i eller ved bygning."],
  brann: ["Brann", "Brann i bygning, kjøretøy eller annet objekt."],
  brannABA: ["Brann ABA", "Utløst automatisk brannalarmanlegg."],
  CBRNE: ["CBRNE", "Hendelse med kjemiske, biologiske, radiologiske, nukleære eller eksplosive stoffer."],
  personskade: ["Personskade", "Ulykke med skade på person."],
  savnetPerson: ["Savnet person", "Person er meldt savnet."],
  personIFare: ["Person i fare", "Person befinner seg i en livstruende situasjon."],
  sjøhendelse: ["Sjøhendelse", "Ulykke eller nødsituasjon med fartøy."],
  personIVann: ["Person i vann", "Person har falt i eller er observert i vann."],
  dykkerulykke: ["Dykkerulykke", "Ulykke i forbindelse med dykking."],
  lufthendelse: ["Lufthendelse", "Ulykke eller nødsituasjon med luftfartøy."],
  annenUlykke: ["Annen ulykke", "Ulykke som ikke dekkes av de øvrige kodene."],
});

export const TYPE_SIKKERHETSHENDELSE = kodeliste<TypeSikkerhetshendelse>("TypeSikkerhetshendelse", {
  vold: ["Vold", "Voldshendelse mot person."],
  orden: ["Orden", "Ordensforstyrrelse."],
  PLIVO: ["PLIVO", "Pågående livstruende vold."],
  terror: ["Terror", "Terrorhandling eller mistanke om terrorhandling."],
  sabotasje: ["Sabotasje", "Forsettlig ødeleggelse av infrastruktur eller virksomhet."],
  bombetrussel: ["Bombetrussel", "Trussel om bruk av eksplosiver."],
  helserelatertSikkerhetssituasjon: [
    "Helserelatert sikkerhetssituasjon",
    "Helseoppdrag der det er fare for sikkerheten til pasient, innsatspersonell eller andre.",
  ],
  annenSikkerhetshendelse: ["Annen sikkerhetshendelse", "Sikkerhetshendelse som ikke dekkes av de øvrige kodene."],
});

export const TYPE_PLANLAGT_HENDELSE = kodeliste<TypePlanlagtHendelse>("TypePlanlagtHendelse", {
  arrangement: ["Arrangement", "Planlagt arrangement med mange deltakere."],
  demonstrasjon: ["Demonstrasjon", "Planlagt demonstrasjon eller markering."],
  VIP: ["VIP", "Besøk eller forflytning av person med særskilt beskyttelsesbehov."],
  annenPlanlagtHendelse: ["Annen planlagt hendelse", "Planlagt hendelse som ikke dekkes av de øvrige kodene."],
});

export const TYPE_HELSESAMVIRKE = kodeliste<TypeHelsesamvirke>("TypeHelsesamvirke", {
  firstResponder: ["First responder", "Annen etat rykker ut som akutthjelper i påvente av helsetjenesten."],
  tvang: ["Tvang", "Bistand til helsetjenesten ved bruk av tvang."],
});

export const TYPE_OBJECT = kodeliste<TypeObject>("TypeObject", {
  nødsignal: ["Nødsignal", "Observert nødsignal, for eksempel nødbluss eller nødpeilesender."],
  spor: ["Spor", "Spor etter person, dyr eller kjøretøy."],
  funn: ["Funn", "Gjenstand som er funnet."],
  person: ["Person", "Observert person."],
  last: ["Last", "Last eller gods."],
  transportmiddel: ["Transportmiddel", "Kjøretøy, fartøy, luftfartøy eller skinnegående materiell."],
  bygg: ["Bygg", "Bygning eller annet byggverk."],
  dyr: ["Dyr", "Observert dyr."],
  annet: ["Annet", "Objekt som ikke dekkes av de øvrige kodene."],
  ikkeSatt: ["Ikke satt", "Objekttype er ikke angitt."],
});

export const OBSERVASJONSKVALITET = kodeliste<Observasjonskvalitet>("Observasjonskvalitet", {
  høy: ["Høy", "Observasjonen vurderes som sikker."],
  middels: ["Middels", "Observasjonen vurderes som sannsynlig."],
  lav: ["Lav", "Observasjonen vurderes som usikker."],
  ikkeSatt: ["Ikke satt", "Observasjonskvalitet er ikke angitt."],
});

export const POSISJONSKVALITET = kodeliste<Posisjonskvalitet>("Posisjonskvalitet", {
  eksakt: ["Eksakt", "Posisjonen er målt eller observert nøyaktig."],
  eiendomAdresseKjentPunkt: [
    "Eiendom, adresse eller kjent punkt",
    "Posisjonen er knyttet til en eiendom, en adresse eller et kjent punkt.",
  ],
  nabolagKvartal: ["Nabolag eller kvartal", "Posisjonen er kjent innenfor et nabolag eller kvartal."],
  byTettsted: ["By eller tettsted", "Posisjonen er kjent innenfor en by eller et tettsted."],
  kommune: ["Kommune", "Posisjonen er kjent innenfor en kommune."],
  ikkeSatt: ["Ikke satt", "Posisjonskvalitet er ikke angitt."],
});

export const OBSERVASJONSMÅTE = kodeliste<Observasjonsmåte>("Observasjonsmåte", {
  sett: ["Sett", "Objektet er observert visuelt."],
  berørt: ["Berørt", "Observatøren har vært i fysisk kontakt med objektet."],
  hørt: ["Hørt", "Objektet er observert ved lyd."],
  luktet: ["Luktet", "Objektet er observert ved lukt."],
  annet: ["Annet", "Annen observasjonsmåte."],
  ikkeSatt: ["Ikke satt", "Observasjonsmåte er ikke angitt."],
});

export const TILGJENGELIGHET_OPS = kodeliste<TilgjengelighetOps>("TilgjengelighetOps", {
  opptatt: ["Opptatt", "Ressurs er tildelt hendelse."],
  delvisTilgjengelig: ["Delvis tilgjengelig", "Ressurs kan tildeles hendelse på kort varsel."],
  ledig: ["Ledig", "Ressurs kan tildeles hendelse umiddelbart."],
  ikkeSatt: ["Ikke satt", "Tilgjengelighet ikke angitt."],
});

export const TILGJENGELIGHET_HENDELSE = kodeliste<TilgjengelighetHendelse>("TilgjengelighetHendelse", {
  opptatt: ["Opptatt", "Ressurs er i aktiv innsats i hendelsen (inkl. hvile)."],
  delvisTilgjengelig: [
    "Delvis tilgjengelig",
    "Ressurs er i aktiv innsats, men kan tildeles andre oppgaver på kort varsel.",
  ],
  ledig: ["Ledig", "Ressurs er tilgjengelig for nye tiltak i hendelsen."],
  ikkeSatt: ["Ikke satt", "Tilgjengelighet ikke angitt."],
});

export const TYPE_TRANSPORTMIDDEL = kodeliste<TypeTransportmiddel>("TypeTransportmiddel", {
  litenBil: ["Liten bil", "Personbil eller annet lett kjøretøy."],
  storBil: ["Stor bil", "Tungt kjøretøy, for eksempel mannskapsbil, tankbil eller ambulanse."],
  båt: ["Båt", "Fartøy på sjø eller vassdrag."],
  helikopterUtenLift: ["Helikopter uten lift", "Helikopter uten heis."],
  helikopterMedLift: ["Helikopter med lift", "Helikopter med heis."],
  fly: ["Fly", "Luftfartøy med faste vinger."],
  tog: ["Tog", "Skinnegående materiell."],
  snøscooter: ["Snøscooter", "Beltemotorsykkel."],
  vannscooter: ["Vannscooter", "Vannscooter."],
  hest: ["Hest", "Hest, for eksempel rytterpatrulje."],
  motorsykkel: ["Motorsykkel", "Motorsykkel."],
  sykkel: ["Sykkel", "Sykkel."],
  buss: ["Buss", "Buss."],
  annetTransportmiddel: ["Annet transportmiddel", "Transportmiddel som ikke dekkes av de øvrige kodene."],
});

export const TYPE_ROLLE = kodeliste<TypeRolle>("TypeRolle", {
  innsatsleder: ["Innsatsleder", "Leder innsatsen på skadestedet."],
  delleder: ["Delleder", "Leder en avgrenset del av innsatsen, for eksempel en sektor eller et fagområde."],
  lege: ["Lege", "Lege i innsats."],
});

export const TYPE_EKSPERT = kodeliste<TypeEkspert>("TypeEkspert", {
  CBRNE: ["CBRNE", "Ekspertise på kjemiske, biologiske, radiologiske, nukleære og eksplosive stoffer."],
  geotekniskRiskoOgNaturfare: ["Geoteknisk risiko og naturfare", "Ekspertise på grunnforhold, skred og naturfare."],
  flom: ["Flom", "Ekspertise på flom og vassdrag."],
  brannSkogbrann: ["Brann og skogbrann", "Ekspertise på brann og skogbrann."],
  værKlimarisiko: ["Vær og klimarisiko", "Ekspertise på vær og klimarisiko."],
  sjøKystfare: ["Sjø og kystfare", "Ekspertise på sjø og kystfare."],
  epidemiologiSmittevern: ["Epidemiologi og smittevern", "Ekspertise på epidemiologi og smittevern."],
  transportInfrastruktursikkerhet: [
    "Transport og infrastruktursikkerhet",
    "Ekspertise på sikkerhet i transport og infrastruktur.",
  ],
  søkRedning: ["Søk og redning", "Ekspertise på søk og redning."],
  annenEkspertise: ["Annen ekspertise", "Ekspertise som ikke dekkes av de øvrige kodene."],
});

export const TYPE_DRONE = kodeliste<TypeDrone>("TypeDrone", {
  droneLuft: ["Drone luft", "Ubemannet luftfartøy."],
  droneVann: ["Drone vann", "Ubemannet fartøy på eller under vann."],
  droneLand: ["Drone land", "Ubemannet kjøretøy på land."],
  droneAnnen: ["Annen drone", "Drone som ikke dekkes av de øvrige kodene."],
});

export const TYPE_ANNEN_RESSURS = kodeliste<TypeAnnenRessurs>("TypeAnnenRessurs", {
  hund: ["Hund", "Hundeekvipasje."],
  aggregat: ["Aggregat", "Strømaggregat."],
  annenRessurs: ["Annen ressurs", "Ressurs som ikke dekkes av de øvrige kodene."],
});

export const STATUS = kodeliste<Status>("Status", {
  planlagt: ["Planlagt", "Tiltaket er planlagt, men ikke iverksatt."],
  pågåendeEllerAktivt: ["Pågående eller aktivt", "Tiltaket er iverksatt."],
  gjennomførtEllerAvsluttet: ["Gjennomført eller avsluttet", "Tiltaket er gjennomført eller avsluttet."],
});

export const TYPE_FARESONE = kodeliste<TypeFaresone>("TypeFaresone", {
  rødSone: ["Rød sone", "Område med direkte fare. Kun innsatspersonell med nødvendig vern."],
  gulSone: ["Gul sone", "Område med mulig fare. Kun innsatspersonell."],
  grønnSone: ["Grønn sone", "Område som er vurdert som trygt."],
});

export const TYPE_RUTE = kodeliste<TypeRute>("TypeRute", {
  enveis: ["Enveis", "Ruten kjøres i én retning."],
  toveis: ["Toveis", "Ruten kjøres i begge retninger."],
  ikkeSatt: ["Ikke satt", "Kjøreretning er ikke angitt."],
});

export const TYPE_REFERANSESYSTEM = kodeliste<TypeReferansesystem>("TypeReferansesystem", {
  rutenett: ["Rutenett", "Lokalt rutenett med navngitte ruter."],
  fargekodeBygg: ["Fargekode bygg", "Fargekoding av sidene på et bygg."],
});

export const FARGEKODE_BYGG = kodeliste<FargekodeBygg>("FargekodeBygg", {
  hvit: ["Hvit", "Framside."],
  sort: ["Sort", "Bakside."],
  grønn: ["Grønn", "Venstre side av framside."],
  rød: ["Rød", "Høyre side av framside."],
});

export const TYPE_TILTAKSLOKASJON = kodeliste<TypeTiltakslokasjon>("TypeTiltakslokasjon", {
  oppmøtested: ["Oppmøtested", "Sted der innsatspersonell møter før de går inn i innsats."],
  bevarÅsted: ["Bevar åsted", "Område der spor skal bevares."],
  møtepunkt: ["Møtepunkt", "Avtalt sted for møte mellom aktører."],
  leveringssted: ["Leveringssted", "Sted der pasienter, evakuerte eller materiell leveres."],
  kontrollpunkt: ["Kontrollpunkt", "Sted der ferdsel inn og ut kontrolleres."],
  kommandoplass: ["Kommandoplass", "Sted der en leder utøver ledelse."],
  innsatsledersKO: ["Innsatsleders KO", "Innsatsleders kommandoplass."],
  helsehjelp: ["Helsehjelp", "Sted der det gis helsehjelp."],
  triage: ["Triage", "Sted der pasienter sorteres og prioriteres."],
  dekontaminering: ["Dekontaminering", "Sted der personer eller materiell renses."],
  samleplass: ["Samleplass", "Sted der skadde, uskadde eller evakuerte samles."],
  mottakssenter: ["Mottakssenter", "Senter som tar imot berørte."],
  evakuerteOgPårørendesenter: [
    "Evakuerte- og pårørendesenter",
    "Senter for evakuerte og pårørende (EPS).",
  ],
  presseOgMedia: ["Presse og media", "Sted avsatt til presse og media."],
  observasjonspost: ["Observasjonspost", "Sted det observeres fra."],
  helikopterlandingsplass: ["Helikopterlandingsplass", "Sted avsatt til landing med helikopter."],
  sambandsinstallasjon: ["Sambandsinstallasjon", "Midlertidig eller fast installasjon for samband."],
  depot: ["Depot", "Lager for materiell og utstyr."],
  parkeringsplass: ["Parkeringsplass", "Sted avsatt til parkering av innsatskjøretøy."],
  kjørerute: ["Kjørerute", "Rute innsatskjøretøy skal bruke."],
  sikkerRute: ["Sikker rute", "Rute som er vurdert som trygg for ferdsel."],
  avsperring: ["Avsperring", "Sperring som hindrer ferdsel."],
  evakueringssone: ["Evakueringssone", "Område som evakueres."],
  evakueringspunkt: ["Evakueringspunkt", "Sted evakuerte ledes til eller hentes fra."],
  søketeigsone: ["Søketeigsone", "Avgrenset område som gjennomsøkes."],
  faresone: ["Faresone", "Område med fare for liv og helse."],
  sikring: ["Sikring", "Område eller objekt som sikres."],
  arbeidsområde: ["Arbeidsområde", "Område der innsatspersonell arbeider."],
  slukking: ["Slukking", "Område der det slukkes."],
  vannbombing: ["Vannbombing", "Område der det slippes vann fra luftfartøy."],
  begrensningslinjeVåt: ["Begrensningslinje våt", "Linje der brannen skal stanses ved hjelp av vann."],
  begrensningslinjeTørr: ["Begrensningslinje tørr", "Linje der brannen skal stanses uten bruk av vann, for eksempel en branngate."],
  vannslange: ["Vannslange", "Utlagt slange."],
  vannpumpe: ["Vannpumpe", "Utplassert pumpe."],
  sektorgrense: ["Sektorgrense", "Grense mellom sektorer i innsatsen."],
  annetTiltak: ["Annet tiltak", "Tiltak som ikke dekkes av de øvrige kodene."],
});

export const TYPE_KONTEKST = kodeliste<TypeKontekst>("TypeKontekst", {
  farekilder: ["Farekilder", "Objekt eller område som utgjør en fare, for eksempel farlig stoff."],
  beskyttelsesverdigInfrastruktur: [
    "Beskyttelsesverdig infrastruktur",
    "Infrastruktur som bør beskyttes mot hendelsen.",
  ],
  sårbartObjekt: ["Sårbart objekt", "Objekt med personer eller verdier som er særlig utsatt, for eksempel sykehjem, skole eller barnehage."],
  ødelagtInfrastruktur: ["Ødelagt infrastruktur", "Infrastruktur som er skadet eller ute av drift."],
  folkeansamling: ["Folkeansamling", "Sted der mange mennesker er samlet."],
  hinderSperring: ["Hinder eller sperring", "Hinder som begrenser framkommelighet."],
  spenningsløsKraftledning: ["Spenningsløs kraftledning", "Kraftledning som er koblet ut."],
  annenKontekst: ["Annen kontekst", "Kontekst som ikke dekkes av de øvrige kodene."],
});

export const KODELISTER = {
  Hovedaktør: HOVEDAKTØR,
  Aktør: AKTØR,
  PrioritetHendelse: PRIORITET_HENDELSE,
  Kompleksitet: KOMPLEKSITET,
  TypeSkadested: TYPE_SKADESTED,
  TypeNaturhendelse: TYPE_NATURHENDELSE,
  TypeUlykke: TYPE_ULYKKE,
  TypeSikkerhetshendelse: TYPE_SIKKERHETSHENDELSE,
  TypePlanlagtHendelse: TYPE_PLANLAGT_HENDELSE,
  TypeHelsesamvirke: TYPE_HELSESAMVIRKE,
  TypeObject: TYPE_OBJECT,
  Observasjonskvalitet: OBSERVASJONSKVALITET,
  Posisjonskvalitet: POSISJONSKVALITET,
  Observasjonsmåte: OBSERVASJONSMÅTE,
  TilgjengelighetOps: TILGJENGELIGHET_OPS,
  TilgjengelighetHendelse: TILGJENGELIGHET_HENDELSE,
  TypeTransportmiddel: TYPE_TRANSPORTMIDDEL,
  TypeRolle: TYPE_ROLLE,
  TypeEkspert: TYPE_EKSPERT,
  TypeDrone: TYPE_DRONE,
  TypeAnnenRessurs: TYPE_ANNEN_RESSURS,
  Status: STATUS,
  TypeFaresone: TYPE_FARESONE,
  TypeRute: TYPE_RUTE,
  TypeReferansesystem: TYPE_REFERANSESYSTEM,
  FargekodeBygg: FARGEKODE_BYGG,
  TypeTiltakslokasjon: TYPE_TILTAKSLOKASJON,
  TypeKontekst: TYPE_KONTEKST,
} as const;

export type Kodelistenavn = keyof typeof KODELISTER;

export function finnKodeverdi(liste: Kodeliste, kode: string): Kodeverdi | undefined {
  return liste.verdier.find((verdi) => verdi.kode === kode);
}

export function etikett(liste: Kodeliste, kode: string): string {
  return finnKodeverdi(liste, kode)?.etikett ?? kode;
}
