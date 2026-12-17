import { SCENARIOTID } from "@/data/scenarios/hjelpere";
import {
  brukAv,
  finnAttributt,
  finnEntitet,
  type SchemaEntity,
  type Skjemamål,
} from "@/data/schemaGraph";
import { formaterTid, type LagId, type Register } from "@/lib/situasjonsbilde";
import { timerFram, type Tidssteg } from "@/lib/tidslinje";
import type { Scenario } from "@/types/geografiskeHendelser";

type Post = Record<string, unknown>;

/** Et lagret objekt som er en forekomst av en klasse i skjemaet. id er objektet som velges i kartet. */
export interface Instans {
  id: string;
  data: Post;
}

const somPost = (verdi: object): Post => verdi as Post;
const medId = (objekt: { identifikasjon: { lokalId: string } }): Instans => ({
  id: objekt.identifikasjon.lokalId,
  data: somPost(objekt),
});

const senesteFørst = (a: { estimertTidspunkt?: string }, b: { estimertTidspunkt?: string }) =>
  (b.estimertTidspunkt ?? "").localeCompare(a.estimertTidspunkt ?? "");

const HENDELSESKLASSER = [
  "Naturhendelse",
  "Ulykke",
  "Sikkerhetshendelse",
  "PlanlagtHendelse",
  "Helsesamvirke",
  "AnnenHendelse",
];
const RESSURSKLASSER = ["Transportmiddel", "Personell", "Drone", "Depot", "AnnenRessurs"];

function medFellesegenskaper(s: Scenario): Instans[] {
  return [
    ...s.hendelser,
    ...s.sammensatteHendelser,
    ...s.hendelsesområder,
    ...s.hendelsesområder.flatMap((o) => o.scenario),
    ...s.innsatsområder,
    ...s.innsatsområder.flatMap((o) => o.scenario),
    ...s.skadesteder,
    ...s.skadesteder.flatMap((o) => o.framskriving),
    ...s.tiltakslokasjoner,
    ...s.ressurser,
    ...s.kontekster,
    ...s.objekter,
    ...s.observasjoner,
    ...s.lokaleReferansesystemer,
  ].map(medId);
}

/** Alle forekomster av en klasse eller datatype i scenarioet. */
export function instanserAv(s: Scenario, entityId: string): Instans[] {
  if (HENDELSESKLASSER.includes(entityId))
    return s.hendelser.filter((h) => h.hendelsesType === entityId).map(medId);
  if (RESSURSKLASSER.includes(entityId))
    return s.ressurser.filter((r) => r.ressursType === entityId).map(medId);
  switch (entityId) {
    case "Fellesegenskaper":
      return medFellesegenskaper(s);
    case "Identifikasjon":
      return medFellesegenskaper(s).map((i) => ({
        id: i.id,
        data: somPost(i.data["identifikasjon"] as object),
      }));
    case "Hendelse":
      return s.hendelser.map(medId);
    case "AktørPerspektiv":
      return s.hendelser.flatMap((h) =>
        h.aktørPerspektiv.map((p) => ({ id: h.identifikasjon.lokalId, data: somPost(p) })),
      );
    case "SammensattHendelse":
      return s.sammensatteHendelser.map(medId);
    case "Hendelsesområde":
      return s.hendelsesområder.map(medId);
    case "FramskrevetHendelsesområde":
      return s.hendelsesområder
        .flatMap((o) => o.scenario)
        .sort(senesteFørst)
        .map(medId);
    case "Innsatsområde":
      return s.innsatsområder.map(medId);
    case "FramskrevetInnsatsområde":
      return s.innsatsområder
        .flatMap((o) => o.scenario)
        .sort(senesteFørst)
        .map(medId);
    case "Skadested":
      return s.skadesteder.map(medId);
    case "FramskrevetSkadested":
      return s.skadesteder
        .flatMap((o) => o.framskriving)
        .sort(senesteFørst)
        .map(medId);
    case "Observatør":
      /* En observatør har ingen egen geometri og vises gjennom observasjonene sine. */
      return s.observasjoner.flatMap((o) => {
        const observatør = s.observatører.find((x) => x.identifikasjon.lokalId === o.observatørId);
        return observatør ? [{ id: o.identifikasjon.lokalId, data: somPost(observatør) }] : [];
      });
    case "Observasjon":
      return s.observasjoner.map(medId);
    case "Objekt":
      return s.objekter.map(medId);
    case "Objektgruppe":
      return s.objektgrupper.map((g) => ({ id: g.id, data: somPost(g) }));
    case "Ressurs":
      return s.ressurser.map(medId);
    case "Tiltakslokasjon":
      return s.tiltakslokasjoner.map(medId);
    case "LokaltReferansesystem":
      return s.lokaleReferansesystemer.map(medId);
    case "Referanserute":
      return s.lokaleReferansesystemer.flatMap((l) =>
        l.typeReferansesystem === "rutenett"
          ? l.referanseruter.map((rute) => ({ id: l.identifikasjon.lokalId, data: somPost(rute) }))
          : [],
      );
    case "FargekodeByggSide":
      return s.lokaleReferansesystemer.flatMap((l) =>
        l.typeReferansesystem === "fargekodeBygg"
          ? l.fargekodeBygg.map((side) => ({ id: l.identifikasjon.lokalId, data: somPost(side) }))
          : [],
      );
    case "Kontekst":
      return s.kontekster.map(medId);
    default:
      return [];
  }
}

/** Antallet som vises på klassekortet. Observatører telles som seg selv, ikke som observasjoner. */
export function antallInstanser(s: Scenario, entitet: SchemaEntity): number | null {
  if (entitet.type !== "FeatureType") return null;
  if (entitet.id === "Observatør") return s.observatører.length;
  return instanserAv(s, entitet.id).length;
}

const harVerdi = (verdi: unknown) =>
  verdi !== undefined && verdi !== null && !(Array.isArray(verdi) && verdi.length === 0);

const tiltakstype = (i: Instans) => String(i.data["type"]);

/** Hvilke forekomster en restriksjon gjelder for. Uten oppføring gjelder den alle forekomster av klassen. */
const RESTRIKSJONSTREFF: Record<string, (i: Instans) => boolean> = {
  "Tiltakslokasjon/Type faresone": (i) => tiltakstype(i) === "faresone",
  "Tiltakslokasjon/Type rute": (i) => ["kjørerute", "sikkerRute"].includes(tiltakstype(i)),
  "Tiltakslokasjon/Bevar åsted": (i) => i.data["bevarÅsted"] !== undefined,
};

function kodetreff(s: Scenario, entitet: SchemaEntity, kode: string | undefined): Instans[] {
  const passer = (verdi: unknown) => (kode ? verdi === kode : harVerdi(verdi));
  /* For datatyper gir instanserAv ett element per verdi, med id-en til objektet som eier verdien. */
  return brukAv(entitet.id).flatMap(({ entitet: bruker, attributt }) =>
    instanserAv(s, bruker.id).filter((i) => passer(i.data[attributt.nøkkel])),
  );
}

/** Forekomstene et element i datamodellen peker på, i rekkefølgen de blas gjennom. */
export function treffFor(s: Scenario, mål: Skjemamål): Instans[] {
  const entitet = finnEntitet(mål.entityId);
  if (!entitet) return [];
  let liste: Instans[];
  if (entitet.type === "CodeList") {
    liste = kodetreff(s, entitet, mål.codeValue);
  } else {
    liste = instanserAv(s, entitet.id);
    const attributt = finnAttributt(entitet, mål.attributeName);
    if (mål.constraintName) {
      const filter = RESTRIKSJONSTREFF[`${entitet.id}/${mål.constraintName}`];
      if (filter) liste = liste.filter(filter);
    } else if (attributt) {
      const medVerdi = liste.filter((i) => harVerdi(i.data[attributt.nøkkel]));
      const sanne = medVerdi.filter((i) => i.data[attributt.nøkkel] === true);
      liste = sanne.length > 0 ? sanne : medVerdi;
    }
  }
  const sett = new Set<string>();
  return liste.filter((i) => (sett.has(i.id) ? false : (sett.add(i.id), true)));
}

/* ───────────── Kartet ───────────── */

/** Objektene som skal lyse i kartet: treffene selv og objektene de er satt sammen av. */
export function kartmål(s: Scenario, ider: readonly string[]): string[] {
  const mål = new Set(ider);
  for (const sammensatt of s.sammensatteHendelser)
    if (mål.has(sammensatt.identifikasjon.lokalId))
      for (const id of sammensatt.hendelseIds) mål.add(id);
  for (const gruppe of s.objektgrupper)
    if (mål.has(gruppe.id)) for (const id of gruppe.objektIds) mål.add(id);
  return [...mål];
}

export function lagFor(register: Register, ider: readonly string[]): LagId[] {
  const lag = new Set<LagId>();
  for (const id of ider) {
    const oppføring = register.get(id);
    if (oppføring?.lag) lag.add(oppføring.lag);
    if (oppføring?.klasse === "Drone") lag.add("synsfelt");
  }
  return [...lag];
}

/** Tidssteget som viser en framskrivning tydelig. null for objekter som ikke er framskrivninger. */
export function tidsstegFor(register: Register, id: string): Tidssteg | null {
  const oppføring = register.get(id);
  if (!oppføring?.klasse.startsWith("Framskrevet")) return null;
  const estimert = (oppføring.data as { estimertTidspunkt?: string }).estimertTidspunkt;
  const timer = timerFram(estimert, SCENARIOTID);
  if (timer === 1) return "+1t";
  if (timer === 3) return "+3t";
  return "alle";
}

/* ───────────── Eksempelverdi ───────────── */

function formater(verdi: unknown): string {
  if (verdi === undefined || verdi === null) return "ikke satt";
  if (typeof verdi === "boolean") return verdi ? "true" : "false";
  if (typeof verdi === "number") return String(verdi);
  if (typeof verdi === "string")
    return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(verdi) ? formaterTid(verdi) : verdi;
  if (Array.isArray(verdi)) {
    if (verdi.every((v) => typeof v === "string")) return verdi.join(", ") || "ingen";
    return `${verdi.length} ${verdi.length === 1 ? "verdi" : "verdier"}`;
  }
  const post = verdi as Post;
  if (typeof post["lokalId"] === "string") return post["lokalId"];
  if (typeof post["type"] === "string" && "coordinates" in post) {
    const antall = JSON.stringify(post["coordinates"]).match(/\[-?\d/g)?.length ?? 0;
    return post["type"] === "Point" ? "Point" : `${post["type"]} · ${antall} koordinater`;
  }
  return JSON.stringify(verdi);
}

export interface Eksempel {
  /** Navnet på objektet verdien er hentet fra. */
  fra: string;
  verdi: string | null;
}

/** Verdien det valgte elementet har på objektet som er uthevet i kartet. */
export function eksempelFor(
  s: Scenario,
  register: Register,
  mål: Skjemamål,
  aktivId: string | null,
): Eksempel | null {
  if (!aktivId) return null;
  const entitet = finnEntitet(mål.entityId);
  const oppføring = register.get(aktivId);
  if (!entitet || !oppføring) return null;
  const fra = oppføring.tittel;
  const attributt = finnAttributt(entitet, mål.attributeName);
  if (attributt) {
    const instans = instanserAv(s, entitet.id).find(
      (i) => i.id === aktivId && harVerdi(i.data[attributt.nøkkel]),
    );
    return { fra, verdi: formater(instans?.data[attributt.nøkkel]) };
  }
  if (entitet.type === "CodeList") {
    if (mål.codeValue) return { fra, verdi: mål.codeValue };
    const [bruk] = brukAv(entitet.id);
    const instans = bruk
      ? instanserAv(s, bruk.entitet.id).find((i) => i.id === aktivId)
      : undefined;
    return { fra, verdi: instans && bruk ? formater(instans.data[bruk.attributt.nøkkel]) : null };
  }
  return { fra, verdi: null };
}
