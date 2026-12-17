import {
  SCHEMA_DIAGRAMS,
  finnAttributt,
  finnEntitet,
  hjemmediagram,
  type Diagramnavn,
  type SchemaDiagram,
  type SchemaRelation,
  type Skjemamål,
} from "@/data/schemaGraph";
import { arvekjede, brikkeverdi, egenskapsmål } from "@/lib/nabolag";

/** Et datapunkt i grensesnittet og stedet det hører hjemme i datamodellen. */
export interface Modellkobling extends Skjemamål {
  /** Diagramfanen der klassen vises med egenskapene sine. */
  packageName: Diagramnavn;
  /** Egenskapen arves fra Fellesegenskaper; arveboksen må være synlig. */
  isFellesegenskap?: boolean;
  /** Verdien datapunktet har nå, slik den vises i modellens bunnlinje. */
  liveValue?: string;
}

const visesFullt = (diagram: SchemaDiagram, id: string) =>
  diagram.noder.some((node) => node.id === id && !node.kompakt && !node.felles);
const iDiagram = (diagram: SchemaDiagram, id: string) =>
  diagram.noder.some((node) => node.id === id);

/**
 * Diagramfanen som viser klassen med alle egenskapene, helst sammen med kodelisten eller
 * naboklassen som også skal lyse. Fellesegenskaper vises i fanen til objektets egen klasse.
 */
export function diagramFor(
  entityId: string,
  sammenMed: readonly string[] = [],
  vert?: string,
): Diagramnavn {
  const entitet = finnEntitet(entityId);
  if (!entitet) return "Oversikt";
  if (entitet.pakke === "Fellesegenskaper") {
    const vertsklasse = vert ? finnEntitet(vert) : undefined;
    return vertsklasse && vertsklasse.pakke !== "Fellesegenskaper"
      ? diagramFor(vertsklasse.id)
      : "Oversikt";
  }
  const hjem = hjemmediagram(entitet);
  let beste: { navn: Diagramnavn; poeng: number } | null = null;
  for (const diagram of SCHEMA_DIAGRAMS) {
    if (!visesFullt(diagram, entityId)) continue;
    const poeng =
      sammenMed.filter((id) => iDiagram(diagram, id)).length * 2 + (diagram.navn === hjem ? 1 : 0);
    if (!beste || poeng > beste.poeng) beste = { navn: diagram.navn, poeng };
  }
  return beste?.navn ?? hjem;
}

/**
 * Nøkler som ikke er attributter i skjemaet: diskriminatoren (`ressursType`, `hendelsesType`) er
 * subklassen selv, og nøstede deler (`scenario`, `framskriving`) er en relasjon med samme rollenavn.
 */
function utenAttributt(klasse: string, nøkkel: string, innhold: unknown): Modellkobling | null {
  const live = brikkeverdi(innhold);
  const verdi = live !== null ? { liveValue: live } : {};
  if (typeof innhold === "string") {
    const subklasse = finnEntitet(innhold);
    if (subklasse && subklasse.type !== "CodeList")
      return { entityId: subklasse.id, packageName: diagramFor(subklasse.id), ...verdi };
  }
  const kjede = arvekjede(klasse).map((e) => e.id);
  for (const diagram of SCHEMA_DIAGRAMS)
    for (const relasjon of diagram.relasjoner)
      if (relasjon.rolle === `+${nøkkel}` && kjede.includes(relasjon.fra))
        return {
          entityId: relasjon.fra,
          relasjon: { fra: relasjon.fra, til: relasjon.til },
          packageName: diagram.navn,
          ...verdi,
        };
  return null;
}

/** Klassen selv, uten egenskap. */
export function klassekobling(klasse: string): Modellkobling | null {
  const entitet = finnEntitet(klasse);
  return entitet ? { entityId: entitet.id, packageName: diagramFor(entitet.id) } : null;
}

/**
 * Egenskapen bak en rad i grensesnittet: klassen som definerer den (også superklasser og
 * Fellesegenskaper), kodelisten den henter verdier fra og kodeverdien som står der nå.
 * vert er klassen til objektet som vises, når raden gjelder en datatype inni objektet.
 */
export function feltkobling(
  klasse: string,
  nøkkel: string,
  innhold: unknown,
  vert: string = klasse,
): Modellkobling | null {
  const mål = egenskapsmål(klasse, nøkkel);
  const entitet = mål ? finnEntitet(mål.entityId) : undefined;
  const attributt = entitet ? finnAttributt(entitet, mål?.attributeName) : undefined;
  if (!mål || !entitet || !attributt) return utenAttributt(klasse, nøkkel, innhold);
  const type = finnEntitet(attributt.type);
  const kodeliste = type?.type === "CodeList" ? type : undefined;
  const kode =
    kodeliste && typeof innhold === "string" && kodeliste.verdier.some((v) => v.kode === innhold)
      ? innhold
      : undefined;
  const felles = entitet.pakke === "Fellesegenskaper";
  const live = brikkeverdi(innhold);
  return {
    entityId: entitet.id,
    attributeName: attributt.umlName,
    ...(kodeliste ? { codeListId: kodeliste.id } : {}),
    ...(kode ? { codeValue: kode } : {}),
    packageName: diagramFor(entitet.id, type ? [type.id] : [], vert),
    ...(felles ? { isFellesegenskap: true } : {}),
    ...(live !== null ? { liveValue: live } : {}),
  };
}

/** Klassen en relasjonsnøkkel peker på når objektet det vises til ikke finnes i registeret. */
const RELASJONSKLASSE: Record<string, string> = {
  hendelseId: "Hendelse",
  hendelseIds: "Hendelse",
  sammensattHendelseIds: "SammensattHendelse",
  objektIds: "Objekt",
  observasjonIds: "Observasjon",
  observatørId: "Observatør",
  innmelderIds: "Observatør",
  observertAvRessursId: "Ressurs",
  tiltakslokasjonIds: "Tiltakslokasjon",
  transportmiddelId: "Transportmiddel",
  droneoperatørId: "Personell",
};

const klassekjede = (klasse: string) =>
  arvekjede(klasse)
    .map((e) => e.id)
    .filter((id) => id !== "Fellesegenskaper");

/**
 * Relasjonspilen mellom to klasser, slik den er tegnet i et av diagrammene. Arv følges, så
 * `Drone.hendelseId` finner aggregeringen mellom Hendelse og Ressurs. Den mest spesifikke
 * relasjonen vinner, og diagrammet til objektets egen pakke foretrekkes.
 */
export function relasjonskobling(
  klasse: string,
  nøkkel: string,
  målklasse?: string,
  liveValue?: string,
): Modellkobling | null {
  const mål = målklasse ?? RELASJONSKLASSE[nøkkel];
  if (!mål || !finnEntitet(klasse)) return null;
  const egne = klassekjede(klasse);
  const andre = klassekjede(mål);
  const hjem = diagramFor(egne.at(-1) ?? klasse);
  let beste: { relasjon: SchemaRelation; diagram: Diagramnavn; egen: string; poeng: number } | null =
    null;
  for (const diagram of SCHEMA_DIAGRAMS) {
    for (const relasjon of diagram.relasjoner) {
      const framover = egne.includes(relasjon.fra) && andre.includes(relasjon.til);
      const bakover = egne.includes(relasjon.til) && andre.includes(relasjon.fra);
      if (!framover && !bakover) continue;
      const egen = framover ? relasjon.fra : relasjon.til;
      const annen = framover ? relasjon.til : relasjon.fra;
      const poeng =
        (egne.indexOf(egen) + andre.indexOf(annen)) * 4 +
        (diagram.navn === hjem ? 2 : 0) +
        (visesFullt(diagram, egen) ? 1 : 0);
      if (!beste || poeng > beste.poeng) beste = { relasjon, diagram: diagram.navn, egen, poeng };
    }
  }
  const live = liveValue ? { liveValue } : {};
  if (beste)
    return {
      entityId: beste.egen,
      relasjon: { fra: beste.relasjon.fra, til: beste.relasjon.til },
      packageName: beste.diagram,
      ...live,
    };
  const målentitet = finnEntitet(mål);
  return målentitet
    ? { entityId: målentitet.id, packageName: diagramFor(målentitet.id), ...live }
    : null;
}

/** Hva en kobling peker på, uten verdien. To rader med samme nøkkel viser samme sted i modellen. */
export const koblingsnøkkel = (mål: Skjemamål) =>
  [
    mål.entityId,
    mål.attributeName ?? "",
    mål.constraintName ?? "",
    mål.relasjon ? `${mål.relasjon.fra}>${mål.relasjon.til}` : "",
    mål.attributeName || mål.relasjon ? "" : (mål.codeValue ?? ""),
  ].join("|");

/** Klassene som skal være synlige sammen med klassen i fokus. */
export function fokusnaboer(mål: Skjemamål): string[] {
  const naboer = new Set<string>();
  if (mål.codeListId) naboer.add(mål.codeListId);
  const entitet = finnEntitet(mål.entityId);
  const type = entitet ? finnAttributt(entitet, mål.attributeName)?.type : undefined;
  if (type && finnEntitet(type)) naboer.add(type);
  if (mål.relasjon) {
    naboer.add(mål.relasjon.fra);
    naboer.add(mål.relasjon.til);
  }
  naboer.delete(mål.entityId);
  return [...naboer];
}
