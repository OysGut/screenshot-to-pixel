import { HOVEDAKTØR, etikett } from "@/data/codelists";
import { SCENARIOTID } from "@/data/scenarios/hjelpere";
import { finnEntitet, type SchemaEntity, type Skjemamål } from "@/data/schemaGraph";
import { observasjonerFor, observasjonskilde } from "@/lib/observasjonskjede";
import { ressursrelasjoner } from "@/lib/ressursrelasjoner";
import { formaterKlokke, type Oppføring, type Register } from "@/lib/situasjonsbilde";
import { tidsetikett, timerFram } from "@/lib/tidslinje";
import type { Hendelse, Objekt, Observasjon, Scenario } from "@/types/geografiskeHendelser";
import {
  aktørerSomStyrerKompleksitet,
  aktørerSomStyrerPrioritet,
  styrendeObservasjon,
} from "@/utils/schemaValidation";

type Post = Record<string, unknown>;

/* ───────────── Verdier slik de vises i brikker ───────────── */

const erTidspunkt = (verdi: string) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(verdi);

/** En kjøretidsverdi kort nok til å stå på en attributtrad. null når egenskapen ikke er satt. */
export function brikkeverdi(verdi: unknown): string | null {
  if (verdi === undefined || verdi === null) return null;
  if (typeof verdi === "boolean") return verdi ? "true" : "false";
  if (typeof verdi === "number") return String(verdi);
  if (typeof verdi === "string") return erTidspunkt(verdi) ? `kl. ${formaterKlokke(verdi)}` : verdi;
  if (Array.isArray(verdi)) return verdi.length === 0 ? "ingen" : `${verdi.length} stk.`;
  const post = verdi as Post;
  if (typeof post["lokalId"] === "string") return `${post["lokalId"].slice(0, 8)}…`;
  if (typeof post["type"] === "string" && "coordinates" in post) return `${post["type"]} ✓`;
  return "✓";
}

/* ───────────── Arv ───────────── */

/** Klassen og superklassene dens, fra roten og ned: Fellesegenskaper ▸ Ressurs ▸ Drone. */
export function arvekjede(entityId: string): SchemaEntity[] {
  const kjede: SchemaEntity[] = [];
  let entitet = finnEntitet(entityId);
  while (entitet) {
    kjede.unshift(entitet);
    entitet = entitet.arver ? finnEntitet(entitet.arver) : undefined;
  }
  const [rot] = kjede;
  const felles = finnEntitet("Fellesegenskaper");
  if (rot?.arverFelles && felles) kjede.unshift(felles);
  return kjede;
}

/** Objektet som er valgt i kartet eller panelene, sett som en forekomst av en klasse i skjemaet. */
export interface Liveobjekt {
  id: string;
  entityId: string;
  tittel: string;
  data: Post;
}

export function liveobjekt(oppføring: Oppføring | undefined): Liveobjekt | null {
  if (!oppføring || !finnEntitet(oppføring.klasse)) return null;
  return {
    id: oppføring.id,
    entityId: oppføring.klasse,
    tittel: oppføring.tittel,
    data: oppføring.data as Post,
  };
}

/**
 * Verdiene det valgte objektet har for egenskapene i en klasse. Gjelder klassen selv, superklassene
 * og Identifikasjon; null for klasser objektet ikke er en forekomst av.
 */
export function liveverdier(entitet: SchemaEntity, live: Liveobjekt | null): Post | null {
  if (!live) return null;
  if (entitet.id === "Identifikasjon") {
    const identifikasjon = live.data["identifikasjon"];
    return typeof identifikasjon === "object" && identifikasjon !== null
      ? (identifikasjon as Post)
      : null;
  }
  return arvekjede(live.entityId).some((e) => e.id === entitet.id) ? live.data : null;
}

/** Egenskapen med gitt nøkkel på klassen eller en av superklassene. */
export function egenskapsmål(entityId: string, nøkkel: string): Skjemamål | null {
  for (const entitet of [...arvekjede(entityId)].reverse()) {
    const attributt = entitet.attributter.find((x) => x.nøkkel === nøkkel);
    if (attributt) return { entityId: entitet.id, attributeName: attributt.umlName };
  }
  return null;
}

/* ───────────── Nøkkelverdier og restriksjoner ───────────── */

/** De viktigste egenskapene per klasse, med UML-navn. Brukes i røntgen-etiketter og i linsen. */
const NØKKELFELT: Record<string, readonly string[]> = {
  Naturhendelse: ["naturhendelseType", "/prioritet", "/kompleksitet", "opphavsaktør", "øvelse"],
  Ulykke: ["ulykkeType", "/prioritet", "/kompleksitet", "opphavsaktør", "øvelse"],
  Sikkerhetshendelse: [
    "sikkerhetshendelseType",
    "/prioritet",
    "/kompleksitet",
    "opphavsaktør",
    "øvelse",
  ],
  PlanlagtHendelse: [
    "planlagtHendelsesType",
    "/prioritet",
    "/kompleksitet",
    "opphavsaktør",
    "øvelse",
  ],
  Helsesamvirke: ["samvirkeType", "/prioritet", "/kompleksitet", "opphavsaktør", "øvelse"],
  AnnenHendelse: ["beskrivelse", "/prioritet", "/kompleksitet", "opphavsaktør", "øvelse"],
  SammensattHendelse: ["kommentar"],
  Hendelsesområde: ["flate", "beskrivelse"],
  Innsatsområde: ["flate", "beskrivelse"],
  Skadested: ["typeSkadested", "sted"],
  FramskrevetHendelsesområde: ["estimertTidspunkt", "flate"],
  FramskrevetInnsatsområde: ["estimertTidspunkt", "flate"],
  FramskrevetSkadested: ["typeSkadested", "estimertTidspunkt", "sted"],
  Transportmiddel: ["type", "aktør", "tilgjengelighetOps", "tilgjengelighetHendelse"],
  Personell: ["rolle", "typeEkspert", "aktør", "tilgjengelighetOps", "tilgjengelighetHendelse"],
  Drone: ["dronetype", "synsfelt", "aktør", "tilgjengelighetOps", "tilgjengelighetHendelse"],
  Depot: ["aktør", "tilgjengelighetOps", "tilgjengelighetHendelse", "utstyr"],
  AnnenRessurs: ["type", "aktør", "tilgjengelighetOps", "tilgjengelighetHendelse"],
  Tiltakslokasjon: ["type", "typeFaresone", "typeRute", "bevarÅsted", "status", "aktør"],
  LokaltReferansesystem: ["typeReferansesystem", "navn"],
  Kontekst: ["type", "aktør"],
  Objekt: ["typeObjekt", "/posisjonskvalitet", "/posisjon"],
  Objektgruppe: ["navn"],
  Observasjon: ["observasjonsmåte", "posisjonskvalitet", "observasjonskvalitet"],
  Observatør: ["virksomhet", "OPSoperatør", "sensor"],
};

export interface Nøkkelverdi {
  /** UML-navnet, med skråstrek foran utledede egenskaper. */
  navn: string;
  verdi: string;
  mål: Skjemamål | null;
}

export function nøkkelverdier(entityId: string, data: Post, maks = 5): Nøkkelverdi[] {
  const verdier: Nøkkelverdi[] = [];
  for (const navn of NØKKELFELT[entityId] ?? []) {
    const nøkkel = navn.replace(/^\//, "");
    let verdi = brikkeverdi(data[nøkkel]);
    if (verdi === null) continue;
    if (nøkkel === "estimertTidspunkt" && typeof data[nøkkel] === "string")
      verdi = `${tidsetikett(timerFram(data[nøkkel], SCENARIOTID))} (${verdi})`;
    verdier.push({ navn, verdi, mål: egenskapsmål(entityId, nøkkel) });
    if (verdier.length === maks) break;
  }
  return verdier;
}

export interface AktivRestriksjon {
  /** Teksten slik den vises, f.eks. `{Type faresone: rødSone}`. */
  tekst: string;
  mål: Skjemamål;
}

/** Restriksjonen som gjelder for objektet, med verdien som oppfyller den. */
export function aktivRestriksjon(entityId: string, data: Post): AktivRestriksjon | null {
  const restriksjon = (entitet: string, navn: string, verdi: unknown): AktivRestriksjon => ({
    tekst: `{${navn}: ${String(verdi)}}`,
    mål: { entityId: entitet, constraintName: navn },
  });
  switch (entityId) {
    case "Tiltakslokasjon":
      if (data["typeFaresone"] !== undefined)
        return restriksjon(entityId, "Type faresone", data["typeFaresone"]);
      if (data["typeRute"] !== undefined)
        return restriksjon(entityId, "Type rute", data["typeRute"]);
      if (data["bevarÅsted"] !== undefined)
        return restriksjon(entityId, "Bevar åsted", data["bevarÅsted"]);
      return null;
    case "Observasjon":
      return restriksjon(
        entityId,
        "Enten Ressurs eller Observatør",
        data["observertAvRessursId"] !== undefined ? "Ressurs" : "Observatør",
      );
    case "LokaltReferansesystem":
      return restriksjon(
        entityId,
        "Akkurat én av (rutenett, fargekodebygg)",
        data["typeReferansesystem"],
      );
    case "FramskrevetSkadested":
      return data["typeSkadested"] !== undefined
        ? restriksjon(entityId, "FramskrevetSkadested", data["typeSkadested"])
        : null;
    case "AnnenHendelse":
      return restriksjon(entityId, "Beskrivelse er påkrevd", "✓");
    default:
      return null;
  }
}

/** Teknisk etikett for kartet: `Ressurser::Drone · dronetype=droneLuft · synsfelt=Polygon`. */
export function røntgenetikett(oppføring: Oppføring | undefined): string | null {
  const entitet = oppføring ? finnEntitet(oppføring.klasse) : undefined;
  if (!oppføring || !entitet) return null;
  const data = oppføring.data as Post;
  const verdier = nøkkelverdier(entitet.id, data, 3).map(
    (v) => `${v.navn}=${v.verdi.replace(" ✓", "")}`,
  );
  const restriksjon = aktivRestriksjon(entitet.id, data);
  const dekket =
    restriksjon && verdier.some((v) => restriksjon.tekst.includes(v.split("=")[1] ?? "¤"));
  return [
    `${entitet.pakke}::${entitet.umlName}`,
    ...verdier,
    ...(restriksjon && !dekket ? [restriksjon.tekst] : []),
  ].join(" · ");
}

/* ───────────── Nabolag ───────────── */

export type Relasjonssymbol = "◆" | "◇" | "→" | "←";

export interface Nabo {
  id: string;
  symbol: Relasjonssymbol;
  /** Rollenavnet i skjemaet, uten plusstegn. */
  rolle: string;
  multiplisitet?: string;
  klasse: string;
  tittel: string;
  /** Det nabo-objektet leder videre til, f.eks. objektet en observasjon gjelder. */
  videre?: string;
}

export interface Nabolag {
  /** Eier eller kilde: objektet det valgte objektet hører til. */
  eiere: Nabo[];
  naboer: Nabo[];
}

const idFor = (objekt: { identifikasjon: { lokalId: string } }) => objekt.identifikasjon.lokalId;

function observasjonstittel(s: Scenario, observasjon: Observasjon): string {
  const kilde = observasjonskilde(s, observasjon);
  return `${kilde.etikett}, ${observasjon.posisjonskvalitet ?? "ikkeSatt"}`;
}

/** Objektene rundt et valgt objekt: eieren til venstre og relasjonene videre til høyre. */
export function nabolag(s: Scenario, register: Register, id: string): Nabolag {
  const oppføring = register.get(id);
  if (!oppføring) return { eiere: [], naboer: [] };
  const eiere: Nabo[] = [];
  const naboer: Nabo[] = [];
  const nabo = (
    liste: Nabo[],
    målId: string | null | undefined,
    symbol: Relasjonssymbol,
    rolle: string,
    multiplisitet: string | undefined,
    tillegg: { tittel?: string; videre?: string } = {},
  ) => {
    const mål = målId ? register.get(målId) : undefined;
    if (!mål) return;
    liste.push({
      id: mål.id,
      symbol,
      rolle,
      klasse: mål.klasse,
      tittel: tillegg.tittel ?? mål.tittel,
      ...(multiplisitet ? { multiplisitet } : {}),
      ...(tillegg.videre ? { videre: tillegg.videre } : {}),
    });
  };
  const data = oppføring.data as Post;
  const klasse = oppføring.klasse;
  const hendelseId = oppføring.hendelseId;

  if (finnEntitet(klasse)?.arver === "Hendelse") {
    for (const sammensatt of s.sammensatteHendelser)
      if (sammensatt.hendelseIds.includes(id))
        nabo(eiere, idFor(sammensatt), "◇", "hendelse", "0..*");
    const egne = <T extends { hendelseId: string | null }>(liste: readonly T[]) =>
      liste.filter((x) => x.hendelseId === id);
    for (const x of egne(s.hendelsesområder))
      nabo(naboer, idFor(x), "◆", "hendelsesområde", "0..*");
    for (const x of egne(s.innsatsområder)) nabo(naboer, idFor(x), "◆", "innsatsområde", "0..*");
    for (const x of egne(s.skadesteder)) nabo(naboer, idFor(x), "◆", "skadested", "0..*");
    for (const x of egne(s.lokaleReferansesystemer))
      nabo(naboer, idFor(x), "◆", "lokaltReferansesystem", "0..*");
    for (const x of egne(s.objektgrupper)) nabo(naboer, x.id, "◇", "objektgruppe", "0..*");
    for (const x of egne(s.objekter)) nabo(naboer, idFor(x), "◇", "objekt", "0..*");
    for (const x of egne(s.kontekster)) nabo(naboer, idFor(x), "◆", "kontekst", "0..*");
    for (const x of egne(s.tiltakslokasjoner))
      nabo(naboer, idFor(x), "◆", "tiltakslokasjon", "0..*");
    for (const x of egne(s.ressurser)) nabo(naboer, idFor(x), "◇", "tilordnetRessurs", "0..*");
    return { eiere, naboer };
  }

  switch (klasse) {
    case "SammensattHendelse":
      for (const hendelse of (data["hendelseIds"] as string[]) ?? [])
        nabo(naboer, hendelse, "◇", "hendelse", "0..*");
      break;
    case "Hendelsesområde":
    case "Innsatsområde":
      nabo(
        eiere,
        hendelseId,
        "◆",
        klasse === "Hendelsesområde" ? "hendelsesområde" : "innsatsområde",
        "0..*",
      );
      for (const f of (data["scenario"] as { identifikasjon: { lokalId: string } }[]) ?? [])
        nabo(naboer, idFor(f), "◆", "scenario", "0..*");
      break;
    case "Skadested":
      nabo(eiere, hendelseId, "◆", "skadested", "0..*");
      for (const f of (data["framskriving"] as { identifikasjon: { lokalId: string } }[]) ?? [])
        nabo(naboer, idFor(f), "◆", "framskriving", "0..*");
      break;
    case "FramskrevetHendelsesområde":
      nabo(
        eiere,
        s.hendelsesområder.find((o) => o.scenario.some((f) => idFor(f) === id))?.identifikasjon
          .lokalId,
        "◆",
        "scenario",
        "0..*",
      );
      break;
    case "FramskrevetInnsatsområde":
      nabo(
        eiere,
        s.innsatsområder.find((o) => o.scenario.some((f) => idFor(f) === id))?.identifikasjon
          .lokalId,
        "◆",
        "scenario",
        "0..*",
      );
      break;
    case "FramskrevetSkadested":
      nabo(
        eiere,
        s.skadesteder.find((o) => o.framskriving.some((f) => idFor(f) === id))?.identifikasjon
          .lokalId,
        "◆",
        "framskriving",
        "0..*",
      );
      break;
    case "Tiltakslokasjon":
      nabo(eiere, hendelseId, "◆", "tiltakslokasjon", "0..*");
      for (const ressurs of s.ressurser)
        if (ressurs.tiltakslokasjonIds.includes(id))
          nabo(naboer, idFor(ressurs), "←", "ressurs", "0..*");
      break;
    case "Kontekst":
      nabo(eiere, hendelseId, "◆", "kontekst", "0..*");
      break;
    case "LokaltReferansesystem":
      nabo(eiere, hendelseId, "◆", "lokaltReferansesystem", "0..*");
      break;
    case "Objektgruppe":
      nabo(eiere, hendelseId, "◇", "objektgruppe", "0..*");
      for (const objekt of (data["objektIds"] as string[]) ?? [])
        nabo(naboer, objekt, "◇", "objekt", "1..*");
      break;
    case "Objekt": {
      nabo(eiere, hendelseId, "◇", "objekt", "0..*");
      for (const gruppe of s.objektgrupper)
        if (gruppe.objektIds.includes(id)) nabo(eiere, gruppe.id, "◇", "objekt", "1..*");
      for (const observasjon of observasjonerFor(s, oppføring.data as Objekt))
        nabo(naboer, idFor(observasjon), "→", "observasjon", "1..*", {
          tittel: observasjonstittel(s, observasjon),
        });
      break;
    }
    case "Observasjon": {
      const observasjon = oppføring.data as Observasjon;
      if (observasjon.observertAvRessursId)
        nabo(eiere, observasjon.observertAvRessursId, "→", "observertAv", "0..1");
      else nabo(eiere, observasjon.observatørId, "→", "observatør", "0..1");
      for (const objekt of observasjon.objektIds) nabo(naboer, objekt, "→", "objekt", "1..*");
      break;
    }
    case "Observatør":
      for (const observasjon of s.observasjoner)
        if (observasjon.observatørId === id)
          nabo(naboer, idFor(observasjon), "←", "observatør", "0..1", {
            tittel: observasjonstittel(s, observasjon),
          });
      break;
    default: {
      const ressurs = s.ressurser.find((r) => idFor(r) === id);
      if (!ressurs) break;
      nabo(eiere, ressurs.hendelseId, "◇", "tilordnetRessurs", "0..*");
      const relasjoner = ressursrelasjoner(s, ressurs);
      if (relasjoner.transportmiddel)
        nabo(naboer, idFor(relasjoner.transportmiddel), "→", "transportmiddel", "0..1");
      for (const person of relasjoner.personellOmBord)
        nabo(naboer, idFor(person), "←", "transportmiddel", "0..1");
      if (relasjoner.droneoperatør)
        nabo(naboer, idFor(relasjoner.droneoperatør), "→", "droneoperatør", "0..1");
      for (const drone of relasjoner.droner)
        nabo(naboer, idFor(drone), "←", "droneoperatør", "0..1");
      for (const observasjon of s.observasjoner) {
        if (observasjon.observertAvRessursId !== id) continue;
        const objekter = observasjon.objektIds.flatMap((o) => register.get(o) ?? []);
        nabo(naboer, idFor(observasjon), "←", "observertAv", "0..1", {
          tittel: observasjon.posisjonskvalitet ?? "ikkeSatt",
          ...(objekter[0]
            ? { videre: `Objekt: ${objekter[0].undertittel ?? objekter[0].tittel}` }
            : {}),
        });
      }
      for (const tiltak of relasjoner.tiltakslokasjoner)
        nabo(naboer, idFor(tiltak), "◇", "tiltakslokasjon", "0..*");
    }
  }
  return { eiere, naboer };
}

/* ───────────── Utledningskjede ───────────── */

export interface Avstamning {
  /** Kildene verdien utledes fra. `styrer` markerer kilden som bestemmer resultatet. */
  kilder: { tekst: string; styrer: boolean }[];
  regel: string;
  resultat: string;
  mål: Skjemamål;
}

const UTLEDET_HENDELSE = ["/prioritet", "/kompleksitet"];
const UTLEDET_OBJEKT = ["/posisjon", "/posisjonskvalitet"];

/**
 * Hvordan et utledet felt på valgt Hendelse eller Objekt blir til. `attributt` velger feltet;
 * uten det vises /prioritet for hendelser og /posisjonskvalitet for objekter.
 */
export function avstamning(s: Scenario, id: string, attributt?: string): Avstamning | null {
  const hendelse = s.hendelser.find((h) => idFor(h) === id);
  if (hendelse) return hendelsesavstamning(hendelse, attributt);
  const objekt = s.objekter.find((o) => idFor(o) === id);
  if (!objekt) return null;
  const observasjoner = observasjonerFor(s, objekt);
  const styrende = styrendeObservasjon(observasjoner);
  const felt = attributt && UTLEDET_OBJEKT.includes(attributt) ? attributt : "/posisjonskvalitet";
  const kildetekst = (o: Observasjon) => {
    const kilde = observasjonskilde(s, o);
    return kilde.type === "Ressurs" ? `Ressurs ${kilde.etikett}` : "Observatør";
  };
  return {
    kilder: observasjoner.map((o) => ({
      tekst: `${kildetekst(o)}: ${o.posisjonskvalitet ?? "ikkeSatt"}`,
      styrer: o === styrende,
    })),
    regel: "{XOR ✓} · Høyeste presisjon",
    resultat:
      felt === "/posisjon"
        ? `/posisjon = ${styrende ? `fra ${kildetekst(styrende)}` : "ikke satt"}`
        : `/posisjonskvalitet = ${objekt.posisjonskvalitet}`,
    mål: { entityId: "Objekt", attributeName: felt },
  };
}

function hendelsesavstamning(hendelse: Hendelse, attributt?: string): Avstamning {
  const kompleksitet = attributt === "/kompleksitet";
  const felt = attributt && UTLEDET_HENDELSE.includes(attributt) ? attributt : "/prioritet";
  const styrer = kompleksitet
    ? aktørerSomStyrerKompleksitet(hendelse.aktørPerspektiv)
    : aktørerSomStyrerPrioritet(hendelse.aktørPerspektiv);
  return {
    kilder: HOVEDAKTØR.verdier.map(({ kode }) => {
      const perspektiv = hendelse.aktørPerspektiv.find((p) => p.aktør === kode);
      const verdi = kompleksitet ? perspektiv?.kompleksitet : perspektiv?.prioritet;
      return {
        tekst: `${etikett(HOVEDAKTØR, kode)}: ${verdi ?? "ikke vurdert"}`,
        styrer: styrer.includes(kode),
      };
    }),
    regel: "Utledet (max)",
    resultat: `${felt} = ${kompleksitet ? hendelse.kompleksitet : hendelse.prioritet}`,
    mål: { entityId: "Hendelse", attributeName: felt },
  };
}
