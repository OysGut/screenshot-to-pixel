import type {
  Fellesegenskaper,
  Scenario,
  Status,
  Tiltakslokasjon,
} from "@/types/geografiskeHendelser";
import { frigittRessurs } from "@/utils/schemaValidation";

/**
 * Livssyklus slik applikasjonsskjemaet faktisk beskriver den: bare `Tiltakslokasjon` har en egen
 * `status`. Alle andre objekter avsluttes ved at `Fellesegenskaper.gyldigTil` settes, og hver
 * endring gir en ny `identifikasjon.versjonId`.
 */

const AVSLUTTET: Status = "gjennomførtEllerAvsluttet";

/** Klassene som kan avsluttes og gjenåpnes fra detaljpanelet. */
const LIVSSYKLUSKLASSER = new Set([
  "Tiltakslokasjon",
  "Naturhendelse",
  "Ulykke",
  "Sikkerhetshendelse",
  "PlanlagtHendelse",
  "Helsesamvirke",
  "AnnenHendelse",
  "Kontekst",
  "Skadested",
  "LokaltReferansesystem",
  "Objekt",
]);

export const harLivssyklus = (klasse: string) => LIVSSYKLUSKLASSER.has(klasse);

/**
 * Et objekt er arkivert når `gyldigTil` er passert. En `Tiltakslokasjon` er det også når
 * `status` er `gjennomførtEllerAvsluttet`.
 */
export function isArchived(
  obj: { gyldigTil?: string | undefined; status?: unknown },
  nå: Date = new Date(),
): boolean {
  if (obj.status === AVSLUTTET) return true;
  return obj.gyldigTil !== undefined && Date.parse(obj.gyldigTil) <= nå.getTime();
}

/** Neste versjon: uten versjon → «1.1», «1» → «1.1», «1.0» → «1.1», «1.1» → «1.2». */
export function bumpVersionId(versjonId?: string): string {
  const versjon = versjonId?.trim();
  if (!versjon) return "1.1";
  const deler = /^(\d+)\.(\d+)$/.exec(versjon);
  if (deler) return `${deler[1]}.${Number(deler[2]) + 1}`;
  return `${versjon}.1`;
}

/** Ny versjon og nytt oppdateringstidspunkt, slik enhver livssyklusendring krever. */
const stemplet = <T extends Fellesegenskaper>(objekt: T, nå: string): T => ({
  ...objekt,
  oppdateringstidspunkt: nå,
  identifikasjon: {
    ...objekt.identifikasjon,
    versjonId: bumpVersionId(objekt.identifikasjon.versjonId),
  },
});

/** Avslutter et objekt ved å sette `gyldigTil`. */
export const arkivert = <T extends Fellesegenskaper>(objekt: T, nå: string): T => ({
  ...stemplet(objekt, nå),
  gyldigTil: nå,
});

/** Kvitterer ut et tiltak: `status = gjennomførtEllerAvsluttet` og `gyldigTil` settes. */
export const kvittertUt = (tiltak: Tiltakslokasjon, nå: string): Tiltakslokasjon => ({
  ...arkivert(tiltak, nå),
  status: AVSLUTTET,
});

/** Fjerner `gyldigTil`. En `Tiltakslokasjon` får i tillegg `status = pågåendeEllerAktivt`. */
export function gjenåpnet<T extends Fellesegenskaper>(objekt: T, nå: string): T {
  const { gyldigTil: _fjernet, ...resten } = stemplet(objekt, nå);
  return ("status" in resten ? { ...resten, status: "pågåendeEllerAktivt" } : resten) as T;
}

/** Setter status på et tiltak. Avsluttet status kvitterer ut; en annen status gjenåpner et arkivert tiltak. */
export function medStatus(tiltak: Tiltakslokasjon, status: Status, nå: string): Tiltakslokasjon {
  if (status === AVSLUTTET) return kvittertUt(tiltak, nå);
  if (tiltak.status === status && !isArchived(tiltak, new Date(nå))) return tiltak;
  return { ...gjenåpnet(tiltak, nå), status };
}

/* ───────────── Endringer i scenarioet ───────────── */

const harId = (id: string) => (objekt: Fellesegenskaper) => objekt.identifikasjon.lokalId === id;

export const medTiltaksstatus = (s: Scenario, id: string, status: Status, nå: string): Scenario => ({
  ...s,
  tiltakslokasjoner: s.tiltakslokasjoner.map((t) => (harId(id)(t) ? medStatus(t, status, nå) : t)),
});

/** Bruker endringen på objektet med denne id-en, uansett hvilken av livssyklusklassene det er. */
function medEndring(
  s: Scenario,
  id: string,
  endre: <T extends Fellesegenskaper>(objekt: T) => T,
): Scenario {
  const bytt = <T extends Fellesegenskaper>(liste: T[]): T[] =>
    liste.some(harId(id)) ? liste.map((o) => (harId(id)(o) ? endre(o) : o)) : liste;
  return {
    ...s,
    hendelser: bytt(s.hendelser),
    tiltakslokasjoner: bytt(s.tiltakslokasjoner),
    kontekster: bytt(s.kontekster),
    skadesteder: bytt(s.skadesteder),
    lokaleReferansesystemer: bytt(s.lokaleReferansesystemer),
    objekter: bytt(s.objekter),
  };
}

/** Avslutter ett objekt. Et tiltak kvitteres ut, alle andre får bare `gyldigTil`. */
export const medArkivert = (s: Scenario, id: string, nå: string): Scenario =>
  s.tiltakslokasjoner.some(harId(id))
    ? medTiltaksstatus(s, id, AVSLUTTET, nå)
    : medEndring(s, id, (o) => arkivert(o, nå));

export const medGjenåpnet = (s: Scenario, id: string, nå: string): Scenario =>
  medEndring(s, id, (o) => gjenåpnet(o, nå));

export interface Hendelsesavslutning {
  /** Kvitter ut alle aktive tiltakslokasjoner på hendelsen. */
  kvitterTiltak: boolean;
  /** Frigi alle tilordnede ressurser tilbake til fri ressurs-pool. */
  frigiRessurser: boolean;
}

/** Hva en avslutning av hendelsen vil berøre, til bekreftelsen. */
export function berørtAvAvslutning(s: Scenario, hendelseId: string, nå: Date = new Date()) {
  return {
    aktiveTiltak: s.tiltakslokasjoner.filter(
      (t) => t.hendelseId === hendelseId && !isArchived(t, nå),
    ).length,
    tilordnedeRessurser: s.ressurser.filter((r) => r.hendelseId === hendelseId).length,
  };
}

/** Avslutter en hendelse med `gyldigTil` og, etter valg, tiltakene og ressursene dens i samme endring. */
export function medAvsluttetHendelse(
  s: Scenario,
  hendelseId: string,
  nå: string,
  valg: Hendelsesavslutning,
): Scenario {
  const tidspunkt = new Date(nå);
  return {
    ...s,
    hendelser: s.hendelser.map((h) => (harId(hendelseId)(h) ? arkivert(h, nå) : h)),
    tiltakslokasjoner: valg.kvitterTiltak
      ? s.tiltakslokasjoner.map((t) =>
          t.hendelseId === hendelseId && !isArchived(t, tidspunkt) ? kvittertUt(t, nå) : t,
        )
      : s.tiltakslokasjoner,
    ressurser: valg.frigiRessurser
      ? s.ressurser.map((r) => (r.hendelseId === hendelseId ? frigittRessurs(r) : r))
      : s.ressurser,
  };
}

/* ───────────── Aktivt bilde og arkiv ───────────── */

export interface Arkiv {
  /** Objekter som selv er avsluttet. Det er disse arkivlisten og tellingen viser. */
  egne: ReadonlySet<string>;
  /** Egne pluss alt som følger en arkivert hendelse ut av det aktive bildet, med framskrivninger. */
  alle: ReadonlySet<string>;
}

/** Hvilke objekter som er ute av det aktive situasjonsbildet. */
export function arkivFor(s: Scenario, nå: Date = new Date()): Arkiv {
  const egne = new Set<string>();
  const alle = new Set<string>();
  const arkiverteHendelser = new Set<string>();
  for (const hendelse of s.hendelser)
    if (isArchived(hendelse, nå)) arkiverteHendelser.add(hendelse.identifikasjon.lokalId);

  const vurder = (objekt: Fellesegenskaper, hendelseId: string | null, kanArkiveres = true) => {
    const id = objekt.identifikasjon.lokalId;
    const egen = kanArkiveres && isArchived(objekt, nå);
    if (egen) egne.add(id);
    const ute = egen || (hendelseId !== null && arkiverteHendelser.has(hendelseId));
    if (ute) alle.add(id);
    return ute;
  };

  for (const hendelse of s.hendelser) vurder(hendelse, null);
  for (const sammensatt of s.sammensatteHendelser) vurder(sammensatt, null);
  for (const område of [...s.hendelsesområder, ...s.innsatsområder])
    if (vurder(område, område.hendelseId, false))
      for (const framskrevet of område.scenario) alle.add(framskrevet.identifikasjon.lokalId);
  for (const skadested of s.skadesteder)
    if (vurder(skadested, skadested.hendelseId))
      for (const framskrevet of skadested.framskriving)
        alle.add(framskrevet.identifikasjon.lokalId);
  for (const tiltak of s.tiltakslokasjoner) vurder(tiltak, tiltak.hendelseId);
  for (const kontekst of s.kontekster) vurder(kontekst, kontekst.hendelseId);
  for (const system of s.lokaleReferansesystemer) vurder(system, system.hendelseId);
  for (const objekt of s.objekter) vurder(objekt, objekt.hendelseId);
  for (const gruppe of s.objektgrupper)
    if (arkiverteHendelser.has(gruppe.hendelseId)) alle.add(gruppe.id);
  /* Ressurser som ikke ble frigitt da hendelsen ble avsluttet, følger hendelsen. */
  for (const ressurs of s.ressurser) vurder(ressurs, ressurs.hendelseId, false);
  /* En observasjon følger objektene sine: er alle ute, er observasjonen det også. */
  for (const observasjon of s.observasjoner)
    if (observasjon.objektIds.length > 0 && observasjon.objektIds.every((id) => alle.has(id)))
      alle.add(observasjon.identifikasjon.lokalId);
  return { egne, alle };
}

/** Scenarioet uten arkiverte objekter: det operatøren ser i kart og lister som standard. */
export function aktivtScenario(s: Scenario, arkiv: Arkiv): Scenario {
  if (arkiv.alle.size === 0) return s;
  const inne = (objekt: Fellesegenskaper) => !arkiv.alle.has(objekt.identifikasjon.lokalId);
  return {
    ...s,
    hendelser: s.hendelser.filter(inne),
    sammensatteHendelser: s.sammensatteHendelser
      .filter(inne)
      .map((sammensatt) => ({
        ...sammensatt,
        hendelseIds: sammensatt.hendelseIds.filter((id) => !arkiv.alle.has(id)),
      }))
      .filter((sammensatt) => sammensatt.hendelseIds.length > 0),
    hendelsesområder: s.hendelsesområder.filter(inne),
    innsatsområder: s.innsatsområder.filter(inne),
    skadesteder: s.skadesteder.filter(inne),
    tiltakslokasjoner: s.tiltakslokasjoner.filter(inne),
    kontekster: s.kontekster.filter(inne),
    lokaleReferansesystemer: s.lokaleReferansesystemer.filter(inne),
    objekter: s.objekter.filter(inne),
    objektgrupper: s.objektgrupper
      .filter((gruppe) => !arkiv.alle.has(gruppe.id))
      .map((gruppe) => ({
        ...gruppe,
        objektIds: gruppe.objektIds.filter((id) => !arkiv.alle.has(id)),
      })),
    ressurser: s.ressurser.filter(inne),
    observasjoner: s.observasjoner.filter(inne),
  };
}
