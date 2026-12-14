import type * as GeoJSON from "geojson";
import type {
  AktørPerspektiv,
  Hovedaktør,
  FramskrevetSkadested,
  Hendelse,
  Kompleksitet,
  LokaltReferansesystem,
  Objekt,
  Observasjon,
  Posisjonskvalitet,
  PrioritetHendelse,
  Ressurs,
  Scenario,
  TilgjengelighetHendelse,
  TilgjengelighetOps,
  Tiltakslokasjon,
  TypeTiltakslokasjon,
} from "@/types/geografiskeHendelser";

export interface Valideringsfeil {
  klasse: string;
  id: string;
  regel: string;
  melding: string;
}

/* ───────────── Rangering for utledede egenskaper ───────────── */

const PRIORITET_RANG: Record<PrioritetHendelse, number> = {
  høy: 4,
  middels: 3,
  lav: 2,
  ingen: 1,
  ikkeSatt: 0,
};

const KOMPLEKSITET_RANG: Record<Kompleksitet, number> = {
  komplisert: 2,
  rutine: 1,
  ikkeSatt: 0,
};

const POSISJONSKVALITET_RANG: Record<Posisjonskvalitet, number> = {
  eksakt: 5,
  eiendomAdresseKjentPunkt: 4,
  nabolagKvartal: 3,
  byTettsted: 2,
  kommune: 1,
  ikkeSatt: 0,
};

/** /prioritet: høyeste prioritet på tvers av aktørperspektivene. */
export function utledPrioritet(perspektiver: readonly AktørPerspektiv[]): PrioritetHendelse {
  let høyest: PrioritetHendelse = "ikkeSatt";
  for (const perspektiv of perspektiver) {
    if (PRIORITET_RANG[perspektiv.prioritet] > PRIORITET_RANG[høyest])
      høyest = perspektiv.prioritet;
  }
  return høyest;
}

/** /kompleksitet: høyeste kompleksitet på tvers av aktørperspektivene. */
export function utledKompleksitet(perspektiver: readonly AktørPerspektiv[]): Kompleksitet {
  let høyest: Kompleksitet = "ikkeSatt";
  for (const perspektiv of perspektiver) {
    const verdi = perspektiv.kompleksitet ?? "ikkeSatt";
    if (KOMPLEKSITET_RANG[verdi] > KOMPLEKSITET_RANG[høyest]) høyest = verdi;
  }
  return høyest;
}

/** Aktørene som har satt den høyeste prioriteten, altså de som styrer /prioritet. */
export function aktørerSomStyrerPrioritet(perspektiver: readonly AktørPerspektiv[]): Hovedaktør[] {
  const utledet = utledPrioritet(perspektiver);
  if (utledet === "ikkeSatt") return [];
  return perspektiver.filter((p) => p.prioritet === utledet).map((p) => p.aktør);
}

/** Aktørene som har satt den høyeste kompleksiteten, altså de som styrer /kompleksitet. */
export function aktørerSomStyrerKompleksitet(
  perspektiver: readonly AktørPerspektiv[],
): Hovedaktør[] {
  const utledet = utledKompleksitet(perspektiver);
  if (utledet === "ikkeSatt") return [];
  return perspektiver.filter((p) => p.kompleksitet === utledet).map((p) => p.aktør);
}

export type Perspektivendring = { prioritet: PrioritetHendelse } | { kompleksitet: Kompleksitet };

/**
 * Setter én aktørs vurdering av en hendelse og utleder /prioritet og /kompleksitet på nytt.
 * En aktør uten vurdering fra før får et nytt aktørperspektiv.
 */
export function medAktørPerspektiv<H extends Hendelse>(
  hendelse: H,
  aktør: Hovedaktør,
  endring: Perspektivendring,
): H {
  const finnes = hendelse.aktørPerspektiv.some((p) => p.aktør === aktør);
  const aktørPerspektiv: AktørPerspektiv[] = finnes
    ? hendelse.aktørPerspektiv.map((p) => (p.aktør === aktør ? { ...p, ...endring } : p))
    : [...hendelse.aktørPerspektiv, { aktør, prioritet: "ikkeSatt", ...endring }];
  return {
    ...hendelse,
    aktørPerspektiv,
    prioritet: utledPrioritet(aktørPerspektiv),
    kompleksitet: utledKompleksitet(aktørPerspektiv),
  };
}

export interface UtledetObjektposisjon {
  posisjon: GeoJSON.Geometry;
  posisjonskvalitet: Posisjonskvalitet;
}

/**
 * Observasjonen som styrer /posisjon og /posisjonskvalitet for et Objekt: den med best
 * posisjonskvalitet. Ved lik kvalitet vinner den nyeste observasjonen.
 */
export function styrendeObservasjon(observasjoner: readonly Observasjon[]): Observasjon | null {
  let beste: Observasjon | null = null;
  for (const observasjon of observasjoner) {
    if (!observasjon.objektPosisjon) continue;
    if (!beste) {
      beste = observasjon;
      continue;
    }
    const rang = POSISJONSKVALITET_RANG[observasjon.posisjonskvalitet ?? "ikkeSatt"];
    const besteRang = POSISJONSKVALITET_RANG[beste.posisjonskvalitet ?? "ikkeSatt"];
    if (
      rang > besteRang ||
      (rang === besteRang && observasjon.observasjonTilTid > beste.observasjonTilTid)
    ) {
      beste = observasjon;
    }
  }
  return beste;
}

/** /posisjon og /posisjonskvalitet for Objekt, hentet fra den styrende observasjonen. */
export function utledObjektposisjon(
  observasjoner: readonly Observasjon[],
): UtledetObjektposisjon | null {
  const beste = styrendeObservasjon(observasjoner);
  if (!beste?.objektPosisjon) return null;
  return {
    posisjon: beste.objektPosisjon,
    posisjonskvalitet: beste.posisjonskvalitet ?? "ikkeSatt",
  };
}

/* ───────────── Ressurser: dobbel tilgjengelighet og hendelsestilordning (0..1) ───────────── */

export type Tilgjengelighetsendring =
  { tilgjengelighetOps: TilgjengelighetOps } | { tilgjengelighetHendelse: TilgjengelighetHendelse };

export const medTilgjengelighet = <R extends Ressurs>(
  ressurs: R,
  endring: Tilgjengelighetsendring,
): R => ({
  ...ressurs,
  ...endring,
});

/**
 * Tilordner ressursen til en hendelse: operasjonssentralen ser den som opptatt, innsatsleder som ledig.
 * Tiltakslokasjoner tilhører alltid én hendelse, så koblinger til en annen hendelse faller bort.
 */
export const tilordnetHendelse = <R extends Ressurs>(ressurs: R, hendelseId: string): R => ({
  ...ressurs,
  hendelseId,
  tilgjengelighetOps: "opptatt",
  tilgjengelighetHendelse: "ledig",
  tiltakslokasjonIds: ressurs.hendelseId === hendelseId ? ressurs.tiltakslokasjonIds : [],
});

/** Frigir ressursen til fri pool: ledig for operasjonssentralen, og uten innsatsleder som kan vurdere den. */
export const frigittRessurs = <R extends Ressurs>(ressurs: R): R => ({
  ...ressurs,
  hendelseId: null,
  tilgjengelighetOps: "ledig",
  tilgjengelighetHendelse: "ikkeSatt",
  tiltakslokasjonIds: [],
});

/** Operasjonssentralen og innsatsleder har begge vurdert ressursen, og de er uenige. */
export const harUlikTilgjengelighet = (
  ressurs: Pick<Ressurs, "tilgjengelighetOps" | "tilgjengelighetHendelse">,
) =>
  ressurs.tilgjengelighetOps !== "ikkeSatt" &&
  ressurs.tilgjengelighetHendelse !== "ikkeSatt" &&
  ressurs.tilgjengelighetOps !== ressurs.tilgjengelighetHendelse;

/* ───────────── Restriksjoner ───────────── */

export const TYPER_MED_RUTE: readonly TypeTiltakslokasjon[] = ["kjørerute", "sikkerRute"];

export const TYPER_MED_BEVAR_ÅSTED: readonly TypeTiltakslokasjon[] = [
  "avsperring",
  "arbeidsområde",
  "sikring",
  "faresone",
  "søketeigsone",
];

/** Hvilke av de tre betingede egenskapene på Tiltakslokasjon som typen tillater. */
export interface Tiltaksrestriksjoner {
  typeFaresone: boolean;
  typeRute: boolean;
  bevarÅsted: boolean;
}

export const tiltaksrestriksjoner = (type: TypeTiltakslokasjon | ""): Tiltaksrestriksjoner => ({
  typeFaresone: type === "faresone",
  typeRute: type !== "" && TYPER_MED_RUTE.includes(type),
  bevarÅsted: type !== "" && TYPER_MED_BEVAR_ÅSTED.includes(type),
});

export type BetingedeTiltaksegenskaper = Pick<
  Tiltakslokasjon,
  "typeFaresone" | "typeRute" | "bevarÅsted"
>;

/**
 * De betingede egenskapene slik de skal være for en tiltakstype: egenskaper typen ikke tillater,
 * tømmes, og bevarÅsted får verdien false når typen tillater den og ingen verdi er satt.
 */
export function betingedeEgenskaper(
  type: TypeTiltakslokasjon | "",
  nå: BetingedeTiltaksegenskaper,
): BetingedeTiltaksegenskaper {
  const tillatt = tiltaksrestriksjoner(type);
  return {
    ...(tillatt.typeFaresone && nå.typeFaresone !== undefined
      ? { typeFaresone: nå.typeFaresone }
      : {}),
    ...(tillatt.typeRute && nå.typeRute !== undefined ? { typeRute: nå.typeRute } : {}),
    ...(tillatt.bevarÅsted ? { bevarÅsted: nå.bevarÅsted ?? false } : {}),
  };
}

const erTomTekst = (verdi: unknown) => typeof verdi !== "string" || verdi.trim() === "";

export function validerHendelse(hendelse: Hendelse): Valideringsfeil[] {
  const feil: Valideringsfeil[] = [];
  const id = hendelse.identifikasjon.lokalId;
  const meld = (regel: string, melding: string) =>
    feil.push({ klasse: hendelse.hendelsesType, id, regel, melding });

  if (hendelse.hendelsesType === "AnnenHendelse" && erTomTekst(hendelse.beskrivelse)) {
    meld("AnnenHendelse.beskrivelse", "AnnenHendelse skal ha beskrivelse.");
  }
  if (hendelse.aktørPerspektiv.length < 1) {
    meld("Hendelse.aktørPerspektiv", "En hendelse skal ha minst ett aktørperspektiv.");
  }
  if (hendelse.prioritet !== utledPrioritet(hendelse.aktørPerspektiv)) {
    meld(
      "Hendelse./prioritet",
      "Prioritet skal være utledet som høyeste prioritet i aktørperspektivene.",
    );
  }
  if (hendelse.kompleksitet !== utledKompleksitet(hendelse.aktørPerspektiv)) {
    meld(
      "Hendelse./kompleksitet",
      "Kompleksitet skal være utledet som høyeste kompleksitet i aktørperspektivene.",
    );
  }
  return feil;
}

export function validerObservasjon(observasjon: Observasjon): Valideringsfeil[] {
  const feil: Valideringsfeil[] = [];
  const id = observasjon.identifikasjon.lokalId;
  const harObservatør = !erTomTekst(observasjon.observatørId);
  const harRessurs = !erTomTekst(observasjon.observertAvRessursId);

  if (harObservatør === harRessurs) {
    feil.push({
      klasse: "Observasjon",
      id,
      regel: "Observasjon.XOR",
      melding:
        "En observasjon skal være gjort av enten en observatør eller en ressurs, ikke begge og ikke ingen.",
    });
  }
  if (observasjon.objektIds.length < 1) {
    feil.push({
      klasse: "Observasjon",
      id,
      regel: "Observasjon.objekt",
      melding: "En observasjon skal gjelde minst ett objekt.",
    });
  }
  return feil;
}

export function validerObjekt(
  objekt: Objekt,
  observasjoner: readonly Observasjon[],
): Valideringsfeil[] {
  const feil: Valideringsfeil[] = [];
  const id = objekt.identifikasjon.lokalId;
  if (objekt.observasjonIds.length < 1) {
    feil.push({
      klasse: "Objekt",
      id,
      regel: "Objekt.observasjon",
      melding: "Et objekt skal ha minst én observasjon.",
    });
    return feil;
  }
  const egne = observasjoner.filter((o) =>
    objekt.observasjonIds.includes(o.identifikasjon.lokalId),
  );
  const utledet = utledObjektposisjon(egne);
  if (utledet && utledet.posisjonskvalitet !== objekt.posisjonskvalitet) {
    feil.push({
      klasse: "Objekt",
      id,
      regel: "Objekt./posisjonskvalitet",
      melding: "Posisjonskvalitet skal være utledet fra observasjonen med best posisjonskvalitet.",
    });
  }
  return feil;
}

export function validerTiltakslokasjon(tiltak: Tiltakslokasjon): Valideringsfeil[] {
  const feil: Valideringsfeil[] = [];
  const id = tiltak.identifikasjon.lokalId;
  const meld = (regel: string, melding: string) =>
    feil.push({ klasse: "Tiltakslokasjon", id, regel, melding });

  if (erTomTekst(tiltak.hendelseId)) {
    meld("Tiltakslokasjon.hendelse", "En tiltakslokasjon skal alltid tilhøre en hendelse.");
  }
  if (!Number.isInteger(tiltak.prioritetTiltak) || tiltak.prioritetTiltak < 1) {
    meld(
      "Tiltakslokasjon.prioritetTiltak",
      "prioritetTiltak skal være et heltall der 1 er høyest.",
    );
  }
  if (tiltak.type === "faresone" && tiltak.typeFaresone === undefined) {
    meld("Tiltakslokasjon.typeFaresone", "typeFaresone skal angis når type er faresone.");
  }
  if (TYPER_MED_RUTE.includes(tiltak.type) && tiltak.typeRute === undefined) {
    meld("Tiltakslokasjon.typeRute", "typeRute skal angis når type er kjørerute eller sikkerRute.");
  }
  if (tiltak.typeFaresone !== undefined && tiltak.type !== "faresone") {
    meld("Tiltakslokasjon.typeFaresone", "typeFaresone kan bare angis når type er faresone.");
  }
  if (tiltak.typeRute !== undefined && !TYPER_MED_RUTE.includes(tiltak.type)) {
    meld(
      "Tiltakslokasjon.typeRute",
      "typeRute kan bare angis når type er kjørerute eller sikkerRute.",
    );
  }
  if (tiltak.bevarÅsted !== undefined && !TYPER_MED_BEVAR_ÅSTED.includes(tiltak.type)) {
    meld(
      "Tiltakslokasjon.bevarÅsted",
      "bevarÅsted kan bare angis når type er avsperring, arbeidsområde, sikring, faresone eller søketeigsone.",
    );
  }
  return feil;
}

export function validerLokaltReferansesystem(system: LokaltReferansesystem): Valideringsfeil[] {
  const feil: Valideringsfeil[] = [];
  const id = system.identifikasjon.lokalId;
  const løs = system as {
    referanseruter?: unknown;
    fargekodeBygg?: unknown;
    typeReferansesystem: string;
  };
  const harRuter = Array.isArray(løs.referanseruter);
  const harFargekode = Array.isArray(løs.fargekodeBygg);
  const meld = (melding: string) =>
    feil.push({ klasse: "LokaltReferansesystem", id, regel: "LokaltReferansesystem.XOR", melding });

  if (harRuter && harFargekode) {
    meld("Et lokalt referansesystem kan ikke ha både referanseruter og fargekodeBygg.");
  } else if (løs.typeReferansesystem === "rutenett" && !harRuter) {
    meld("Et rutenett skal ha referanseruter.");
  } else if (løs.typeReferansesystem === "fargekodeBygg" && !harFargekode) {
    meld("Et referansesystem av typen fargekodeBygg skal ha fargekodeBygg.");
  } else if (
    løs.typeReferansesystem !== "rutenett" &&
    løs.typeReferansesystem !== "fargekodeBygg"
  ) {
    meld("typeReferansesystem skal være rutenett eller fargekodeBygg.");
  }
  return feil;
}

export function validerFramskrevetSkadested(framskrevet: FramskrevetSkadested): Valideringsfeil[] {
  const type: string | undefined = framskrevet.typeSkadested;
  if (type === "aktivtBrannområde" || type === "brentOmråde") {
    return [
      {
        klasse: "FramskrevetSkadested",
        id: framskrevet.identifikasjon.lokalId,
        regel: "FramskrevetSkadested.typeSkadested",
        melding: "Et framskrevet skadested kan ikke være aktivtBrannområde eller brentOmråde.",
      },
    ];
  }
  return [];
}

/* ───────────── Registrering: nye objekter i scenarioet ───────────── */

export const medTiltakslokasjon = (s: Scenario, tiltak: Tiltakslokasjon): Scenario => ({
  ...s,
  tiltakslokasjoner: [...s.tiltakslokasjoner, tiltak],
});

export const medHendelse = (s: Scenario, hendelse: Hendelse): Scenario => ({
  ...s,
  hendelser: [...s.hendelser, hendelse],
});

/** Et nytt Objekt før observasjonen har gitt det /posisjon og /posisjonskvalitet. */
export type ObjektUtenUtledning = Omit<Objekt, "posisjon" | "posisjonskvalitet" | "observasjonIds">;

/**
 * Legger til en observasjon, og eventuelt objektet og observatøren som følger med den. Hvert objekt
 * observasjonen gjelder, får observasjonen i listen sin og /posisjon og /posisjonskvalitet utledet på nytt.
 */
export function medObservasjon(
  s: Scenario,
  observasjon: Observasjon,
  nye: { objekt?: ObjektUtenUtledning; observatør?: Scenario["observatører"][number] } = {},
): Scenario {
  const id = observasjon.identifikasjon.lokalId;
  const observasjoner = [...s.observasjoner, observasjon];
  const nyttObjekt: Objekt[] = nye.objekt
    ? [
        {
          ...nye.objekt,
          posisjon: observasjon.objektPosisjon ?? observasjon.observertFraPosisjon,
          posisjonskvalitet: "ikkeSatt",
          observasjonIds: [],
        },
      ]
    : [];
  return {
    ...s,
    observatører: nye.observatør ? [...s.observatører, nye.observatør] : s.observatører,
    observasjoner,
    objekter: [...s.objekter, ...nyttObjekt].map((objekt) => {
      if (!observasjon.objektIds.includes(objekt.identifikasjon.lokalId)) return objekt;
      const observasjonIds = [...objekt.observasjonIds, id];
      const utledet = utledObjektposisjon(
        observasjoner.filter((o) => observasjonIds.includes(o.identifikasjon.lokalId)),
      );
      return { ...objekt, observasjonIds, ...(utledet ?? {}) };
    }),
  };
}

export function validerScenario(scenario: Scenario): Valideringsfeil[] {
  return [
    ...scenario.hendelser.flatMap(validerHendelse),
    ...scenario.observasjoner.flatMap(validerObservasjon),
    ...scenario.objekter.flatMap((objekt) => validerObjekt(objekt, scenario.observasjoner)),
    ...scenario.tiltakslokasjoner.flatMap(validerTiltakslokasjon),
    ...scenario.lokaleReferansesystemer.flatMap(validerLokaltReferansesystem),
    ...scenario.skadesteder.flatMap((skadested) =>
      skadested.framskriving.flatMap(validerFramskrevetSkadested),
    ),
  ];
}
