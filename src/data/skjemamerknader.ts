export type Alvorlighet = "Kritisk" | "Høy" | "Middels" | "Rådgivende";

export const ALVORLIGHETER: readonly Alvorlighet[] = ["Kritisk", "Høy", "Middels", "Rådgivende"];

/** Et dokumentert funn i utkastet til applikasjonsskjemaet. Tekst i `backticks` er navn fra UML-modellen. */
export interface Skjemamerknad {
  nummer: number;
  alvorlighet: Alvorlighet;
  tittel: string;
  pakke: string;
  avvik: string;
  håndtering: string;
  anbefaling: string;
}

export const SKJEMAMERKNADER: readonly Skjemamerknad[] = [
  {
    nummer: 1,
    alvorlighet: "Kritisk",
    tittel: "Navnekollisjon: `FargekodeBygg` brukt på både DataType og CodeList",
    pakke: "Pakke: Tiltak",
    avvik:
      "Både `«dataType» FargekodeBygg` og `«CodeList» FargekodeBygg` har identisk navn i samme pakke (og kolliderer også på HTML-anker `#fargekodebygg`).",
    håndtering:
      "Datatypen er normalisert til `FargekodeByggSide`, mens kodelisten heter `FargekodeBygg`.",
    anbefaling:
      "Gi kodelisten navnet `TypeFargekodeBygg` (samsvarer med `TypeFaresone`, `TypeRute` og `TypeReferansesystem`) eller gi datatypen navnet `FargekodetBygningsside`.",
  },
  {
    nummer: 2,
    alvorlighet: "Høy",
    tittel: "Feilkopierte definisjoner i `TypeReferansesystem`",
    pakke: "Pakke: Tiltak",
    avvik:
      "Kodene `rutenett` og `fargekodeBygg` har fått definisjonene fra `TypeFaresone` («Område med høy risiko for liv/helse» / «Område med risiko for liv/helse»).",
    håndtering:
      "Korrekte fagdefinisjoner for lokalt rutenett og fargekodede bygningssider brukes i grensesnittet.",
    anbefaling: "Oppdater definisjonene i kodelisten `TypeReferansesystem`.",
  },
  {
    nummer: 3,
    alvorlighet: "Høy",
    tittel: "`Objektgruppe` mangler arv fra `Fellesegenskaper`",
    pakke: "Pakke: Hendelsesrelatert",
    avvik:
      "Alle andre FeatureTypes i skjemaet arver fra `Fellesegenskaper`, men `Objektgruppe` mangler denne arven (ingen `identifikasjon`, tidsstempler eller `kommentar`).",
    håndtering: "`Objektgruppe` har fått en intern `id` for referanseintegritet.",
    anbefaling:
      "La `Objektgruppe` arve fra `Fellesegenskaper` på lik linje med øvrige objekttyper.",
  },
  {
    nummer: 4,
    alvorlighet: "Høy",
    tittel: "Duplikat-rolle og motstridende multiplisitet på `Observasjon → observatør`",
    pakke: "Pakke: Hendelsesrelatert",
    avvik:
      "I modellrapporten står rollen `observatør` oppført to ganger på `Observasjon` – både som `[0..1]` og som `[1]`. Multiplisitet `[1]` strider mot XOR-restriksjonen `{Enten Ressurs eller Observatør}`.",
    håndtering:
      "Streng XOR håndheves (`observatørId` `[0..1]` XOR `observertAvRessursId` `[0..1]`).",
    anbefaling: "Fjern den overflødige `[1]`-assosiasjonen til `Observatør`.",
  },
  {
    nummer: 5,
    alvorlighet: "Middels",
    tittel: "Skrivefeil i pakke-, attributt-, rolle- og kodelistenavn",
    pakke: "Flere pakker",
    avvik:
      "Pakkenavn `Heldelsesrelatert`, attributt `prioritetTilak` (`Tiltakslokasjon`), rollenavn `objektguppe` (`Hendelse`), engelsk skrivemåte i kodelistenavn `TypeObject` (mot attributt `typeObjekt`), samt kodeverdi `geotekniskRiskoOgNaturfare` i `TypeEkspert`.",
    håndtering:
      "Pakke, attributt og rolle er normalisert til `Hendelsesrelatert`, `prioritetTiltak` og `objektgruppe`. Kodenavnet `geotekniskRiskoOgNaturfare` er beholdt eksakt for kodelistelojalitet.",
    anbefaling: "Rettes i UML før endelig publisering/GML-generering.",
  },
  {
    nummer: 6,
    alvorlighet: "Middels",
    tittel: "Ikke-standard og manglende datatyper",
    pakke: "Flere pakker",
    avvik:
      "`CharacterStreng` (`Observatør`), `GM_Objekt` (`Observasjon`), `GM_Linje` (`FargekodeBygg`), `GM_Flate` (`Referanserute`), `Flate` (`Drone.synsfelt`), ukjent type `uuid` (`Identifikasjon.lokalId`), samt manglende datatype på `LokaltReferansesystem.navn`.",
    håndtering:
      "Normalisert til standardiserte typer (`string`/GeoJSON `Geometry`/`LineString`/`Polygon`).",
    anbefaling:
      "Standardiser til ISO/SOSI-basistypene `CharacterString`, `GM_Object`, `GM_Curve` og `GM_Surface`.",
  },
  {
    nummer: 7,
    alvorlighet: "Middels",
    tittel: "Utdaterte OCL-uttrykk og selvmotsigende restriksjonstekster",
    pakke: "Pakke: Hendelser & Tiltak",
    avvik:
      "`Hendelsesområde`, `Innsatsområde`, `FramskrevetHendelsesområde` og `FramskrevetInnsatsområde` har kun attributtet `flate`, men OCL-koden sjekker `kurve.notEmpty() or flate.notEmpty()`. På `LokaltReferansesystem` sier tittelen «Akkurat én av (rutenett, fargekodebygg)», mens teksten sier «og/eller». I tillegg har `PrioritetHendelse` fått definisjonen til `høy` som kodeliste-definisjon, og `TypeRute.toveis` sier «Man kan bare kjøre i begge retninger».",
    håndtering:
      "Streng XOR håndheves på `LokaltReferansesystem`, og flate-geometri brukes på områdene.",
    anbefaling:
      "Synkroniser OCL-kode og beskrivelsestekster med gjeldende attributter og restriksjoner.",
  },
  {
    nummer: 8,
    alvorlighet: "Rådgivende",
    tittel: "`SammensattHendelse` mangler egen geometri og tittel-attributt",
    pakke: "Pakke: Hendelser",
    avvik:
      "`SammensattHendelse` har kun relasjonen `hendelse [0..*]` (pluss `Fellesegenskaper`), ingen `betegnelse` eller utledet `/område`/`/punkt` for oversiktskart.",
    håndtering:
      "Navn lagres i `kommentar`, og kartklienten utleder en omsluttende ramme fra delhendelsene på oversiktsnivå (`zoom <= 11`).",
    anbefaling:
      "Vurder å legge til `betegnelse: CharacterString [0..1]` (som på `Hendelse`) og avklar om overordnet utbredelse skal utledes i klient.",
  },
  {
    nummer: 9,
    alvorlighet: "Rådgivende",
    tittel: "Presentasjonsregler (ISO 19117) og opprydding av `___`-utkast",
    pakke: "Overordnet",
    avvik:
      "Flere arbeidsutkast-elementer med prefiks `__`/`___`/`____` (f.eks. `____innmeldtObservasjon`) ligger fortsatt i modellen. Informasjonsmodellen spesifiserer (korrekt etter ISO 19109) ikke målestokksstyrt generalisering/klustring eller rammeform-regler for symbolene (f.eks. femkantramme = `Hendelse`, jf. A- vs. B-varianter).",
    håndtering:
      "Alle `___`-elementer er utelatt. Prototypen demonstrerer 3-nivås semantisk zoom (ISO 19117-eksempel) og konsistent femkantramme (A-variant) for hendelser.",
    anbefaling:
      "Slett alle `___`-elementer før høring, og følg opp med egen tegneregel-/presentasjonsspesifikasjon for symbolbruk og målestokksoverganger.",
  },
  {
    nummer: 10,
    alvorlighet: "Høy",
    tittel:
      "Manglende livssyklusstatus på `Hendelse` og etatvis utkvittering i `AktørPerspektiv`",
    pakke: "Pakke: Hendelser",
    avvik:
      "Kun `Tiltakslokasjon` har et eget `status`-attributt (`planlagt`, `pågåendeEllerAktivt`, `gjennomførtEllerAvsluttet`). `Hendelse`, `Kontekst`, `Skadested` og `Objekt` mangler eksplisitt livssyklusstatus og må arkiveres utelukkende via `Fellesegenskaper.gyldigTil`. I tillegg skiller ikke `AktørPerspektiv.prioritet = ingen` mellom «etaten er ikke involvert» og «etaten har avsluttet/kvittert ut sin innsats» (f.eks. når Helse blir ferdig før Brann og Politi). `Objektgruppe` mangler dessuten arv fra `Fellesegenskaper` og har derfor ikke engang `gyldigTil`.",
    håndtering:
      "Prototypen kvitterer ut `Tiltakslokasjon` med `status = gjennomførtEllerAvsluttet` + `gyldigTil`, og avslutter/arkiverer `Hendelse` og øvrige objekter rent via `Fellesegenskaper.gyldigTil` + økt `versjonId`.",
    anbefaling:
      "Vurder en `StatusHendelse`-kodeliste på `Hendelse` (f.eks. `aktiv`, `underKontroll`, `avsluttet`) og etatvis innsatsstatus i `AktørPerspektiv`, samt å la `Objektgruppe` arve `Fellesegenskaper`.",
  },
];

export const merknaderMed = (alvorlighet: Alvorlighet | "Alle") =>
  alvorlighet === "Alle"
    ? SKJEMAMERKNADER
    : SKJEMAMERKNADER.filter((m) => m.alvorlighet === alvorlighet);

/** Merknadene som Markdown, klare til å limes inn i en høringsuttalelse eller et saksdokument. */
export function merknaderSomMarkdown(merknader: readonly Skjemamerknad[]): string {
  const deler = merknader.map((m) =>
    [
      `## ${m.nummer}. [${m.alvorlighet}] ${m.tittel}`,
      `*${m.pakke}*`,
      "",
      `- **Avvik i utkastet:** ${m.avvik}`,
      `- **Håndtering i prototypen:** ${m.håndtering}`,
      `- **Anbefaling til UML:** ${m.anbefaling}`,
    ].join("\n"),
  );
  return [
    "# Skjema-merknader – applikasjonsskjemaet «Geografiske hendelser»",
    "",
    ...deler.flatMap((del) => [del, ""]),
  ]
    .join("\n")
    .trimEnd()
    .concat("\n");
}
