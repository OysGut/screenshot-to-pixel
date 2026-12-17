import type { LagId } from "@/lib/situasjonsbilde";
import type { Ressurs, Scenario } from "@/types/geografiskeHendelser";

/** Målestokksnivåene i den semantiske zoomen, fra lengst ute til lengst inne. */
export type Detaljnivå = "oversikt" | "operativt" | "taktisk";

export const OVERSIKT_MAKS_ZOOM = 11;
export const TAKTISK_MIN_ZOOM = 14;
export const RUTENETT_MIN_ZOOM = 13;
export const FARGEKODE_MIN_ZOOM = 15;
/** Zoomnivået kartet flyr til når en hendelse klikkes på oversiktsnivå. */
export const HENDELSE_INNZOOM = 14;
export const KLYNGEAVSTAND_PX = 38;
export const SPREDNINGSTERSKEL_PX = 12;
export const SPREDNINGSRADIUS_PX = 20;

export function detaljnivå(zoom: number): Detaljnivå {
  if (zoom <= OVERSIKT_MAKS_ZOOM) return "oversikt";
  if (zoom < TAKTISK_MIN_ZOOM) return "operativt";
  return "taktisk";
}

export const NIVÅNAVN: Record<Detaljnivå, { navn: string; innhold: string }> = {
  oversikt: { navn: "Oversiktsnivå", innhold: "Kun hendelser" },
  operativt: { navn: "Operativt nivå", innhold: "Klustret" },
  taktisk: { navn: "Taktisk detaljnivå", innhold: "Alle symboler" },
};

/** Teksten i statusbrikken på kartet. */
export function zoomstatus(zoom: number, auto: boolean): string {
  const nivå = NIVÅNAVN[detaljnivå(zoom)];
  return auto
    ? `Zoom ${zoom} · ${nivå.navn} (${nivå.innhold})`
    : `Zoom ${zoom} · Uten generalisering (Alt vises)`;
}

/**
 * Forklaringen som vises ved et påslått kartlag når målestokken skjuler hele eller deler av det.
 * null = laget vises fullt ut.
 */
export function lagmerknad(lag: LagId, zoom: number, auto: boolean): string | null {
  if (!auto) return null;
  const nivå = detaljnivå(zoom);
  const fraOperativt = `skjult på oversiktsnivå · synlig fra zoom ${OVERSIKT_MAKS_ZOOM + 1}`;
  switch (lag) {
    case "hendelsesområde":
      return nivå === "oversikt" ? "forenklet kontur på oversiktsnivå" : null;
    case "referansesystem":
      if (zoom < RUTENETT_MIN_ZOOM)
        return `rutenett synlig fra zoom ${RUTENETT_MIN_ZOOM} · fargekode bygg fra zoom ${FARGEKODE_MIN_ZOOM}`;
      return zoom < FARGEKODE_MIN_ZOOM
        ? `fargekode bygg synlig fra zoom ${FARGEKODE_MIN_ZOOM}`
        : null;
    case "ressurser":
      if (nivå === "oversikt")
        return `kun frie ressurser som prikker · alle synlige fra zoom ${OVERSIKT_MAKS_ZOOM + 1}`;
      return nivå === "operativt"
        ? `klustret · personell i transportmiddel synlig fra zoom ${TAKTISK_MIN_ZOOM}`
        : null;
    case "objekter":
      if (nivå === "oversikt") return fraOperativt;
      return nivå === "operativt"
        ? `klustret · observasjoner synlig fra zoom ${TAKTISK_MIN_ZOOM}`
        : null;
    case "tiltak":
    case "kontekst":
      if (nivå === "oversikt") return fraOperativt;
      return nivå === "operativt" ? `symboler klustret til zoom ${TAKTISK_MIN_ZOOM}` : null;
    default:
      return nivå === "oversikt" ? fraOperativt : null;
  }
}

const FLATEKLASSER = [
  "Hendelsesområde",
  "Innsatsområde",
  "Skadested",
  "FramskrevetHendelsesområde",
  "FramskrevetInnsatsområde",
  "FramskrevetSkadested",
];
const HENDELSESKLASSER = [
  "Naturhendelse",
  "Ulykke",
  "Sikkerhetshendelse",
  "PlanlagtHendelse",
  "Helsesamvirke",
  "AnnenHendelse",
  "SammensattHendelse",
];

/** Laveste zoomnivå der et objekt vises som seg selv, uten å være skjult eller slått sammen. */
export function minsteZoomFor(oppføring: { klasse: string; data: object }): number {
  if (HENDELSESKLASSER.includes(oppføring.klasse)) return 0;
  if (FLATEKLASSER.includes(oppføring.klasse)) return OVERSIKT_MAKS_ZOOM + 1;
  if (oppføring.klasse === "LokaltReferansesystem") {
    const type = (oppføring.data as { typeReferansesystem?: string }).typeReferansesystem;
    return type === "fargekodeBygg" ? FARGEKODE_MIN_ZOOM + 1 : TAKTISK_MIN_ZOOM;
  }
  return TAKTISK_MIN_ZOOM;
}

/* ───────────── Klustring i skjermkoordinater ───────────── */

export type Klyngekategori = "ressurs" | "tiltak" | "kontekst" | "objekt";

export const KLYNGEKATEGORIER: readonly Klyngekategori[] = [
  "ressurs",
  "tiltak",
  "kontekst",
  "objekt",
];

/** Navn på CSS-variabler i src/styles.css. */
export const KLYNGEFARGE: Record<Klyngekategori, string> = {
  ressurs: "--klynge-ressurs",
  tiltak: "--klynge-tiltak",
  kontekst: "--klynge-kontekst",
  objekt: "--klynge-objekt",
};

const KATEGORINAVN: Record<Klyngekategori, [entall: string, flertall: string]> = {
  ressurs: ["ressurs", "ressurser"],
  tiltak: ["tiltakslokasjon", "tiltakslokasjoner"],
  kontekst: ["kontekstobjekt", "kontekstobjekter"],
  objekt: ["objekt", "objekter"],
};

export interface Skjermpunkt {
  id: string;
  x: number;
  y: number;
}

export interface Klyngepunkt extends Skjermpunkt {
  kategori: Klyngekategori;
}

export interface Klynge {
  medlemmer: Klyngepunkt[];
  x: number;
  y: number;
}

const avstand = (a: Skjermpunkt, b: Skjermpunkt) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * Slår sammen punkter som ligger nærmere hverandre enn grensen. Hvert punkt som ennå ikke er med i
 * en klynge, starter en ny og tar med seg alle ledige punkter innenfor grensen.
 */
export function klynger(punkter: readonly Klyngepunkt[], grense = KLYNGEAVSTAND_PX): Klynge[] {
  const ledige = [...punkter];
  const resultat: Klynge[] = [];
  while (ledige.length > 0) {
    const kjerne = ledige.shift();
    if (!kjerne) break;
    const medlemmer = [kjerne];
    for (let i = ledige.length - 1; i >= 0; i--) {
      const kandidat = ledige[i];
      if (kandidat && avstand(kjerne, kandidat) < grense) {
        medlemmer.push(kandidat);
        ledige.splice(i, 1);
      }
    }
    resultat.push({
      medlemmer,
      x: medlemmer.reduce((sum, p) => sum + p.x, 0) / medlemmer.length,
      y: medlemmer.reduce((sum, p) => sum + p.y, 0) / medlemmer.length,
    });
  }
  return resultat;
}

export function klyngeantall(klynge: Klynge): [Klyngekategori, number][] {
  return KLYNGEKATEGORIER.map((kategori): [Klyngekategori, number] => [
    kategori,
    klynge.medlemmer.filter((p) => p.kategori === kategori).length,
  ]).filter(([, antall]) => antall > 0);
}

/** Tooltip for en klynge, f.eks. «3 ressurser, 2 tiltakslokasjoner – klikk for å zoome inn». */
export function klyngetekst(klynge: Klynge): string {
  const deler = klyngeantall(klynge).map(
    ([kategori, antall]) => `${antall} ${KATEGORINAVN[kategori][antall === 1 ? 0 : 1]}`,
  );
  return `${deler.join(", ")} – klikk for å zoome inn`;
}

/** Fargekanten rundt klyngebrikken: én sektor per kategori, i forhold til antallet. */
export function klyngering(klynge: Klynge): string {
  const totalt = klynge.medlemmer.length;
  let start = 0;
  const sektorer = klyngeantall(klynge).map(([kategori, antall]) => {
    const slutt = start + (antall / totalt) * 100;
    const sektor = `var(${KLYNGEFARGE[kategori]}) ${start.toFixed(1)}% ${slutt.toFixed(1)}%`;
    start = slutt;
    return sektor;
  });
  return `conic-gradient(${sektorer.join(", ")})`;
}

/* ───────────── Mikro-spredning ───────────── */

export interface Forskyvning {
  dx: number;
  dy: number;
}

/**
 * Punkter som ligger oppå hverandre (nærmere enn terskelen, direkte eller via et annet punkt), spres
 * i en halvsirkel over den felles posisjonen. Punkter som står alene, får ingen forskyvning.
 */
export function spredning(
  punkter: readonly Skjermpunkt[],
  terskel = SPREDNINGSTERSKEL_PX,
  radius = SPREDNINGSRADIUS_PX,
  symbolbredde = 34,
): Map<string, Forskyvning> {
  const resultat = new Map<string, Forskyvning>();
  const besøkt = new Set<string>();
  for (const start of punkter) {
    if (besøkt.has(start.id)) continue;
    besøkt.add(start.id);
    const gruppe = [start];
    for (let i = 0; i < gruppe.length; i++) {
      const medlem = gruppe[i];
      if (!medlem) continue;
      for (const kandidat of punkter) {
        if (besøkt.has(kandidat.id) || avstand(medlem, kandidat) >= terskel) continue;
        besøkt.add(kandidat.id);
        gruppe.push(kandidat);
      }
    }
    if (gruppe.length < 2) continue;
    const antall = gruppe.length;
    const midtX = gruppe.reduce((sum, p) => sum + p.x, 0) / antall;
    const midtY = gruppe.reduce((sum, p) => sum + p.y, 0) / antall;
    /* Radien vokser med antallet, slik at nabosymboler i halvsirkelen ikke dekker hverandre. */
    const r =
      antall === 2
        ? radius
        : Math.max(radius, symbolbredde / 2 / Math.sin(Math.PI / (2 * (antall - 1))));
    [...gruppe]
      .sort((a, b) => a.id.localeCompare(b.id))
      .forEach((punkt, indeks) => {
        const vinkel = Math.PI - (Math.PI * indeks) / (antall - 1);
        resultat.set(punkt.id, {
          dx: Math.round(midtX + r * Math.cos(vinkel) - punkt.x),
          dy: Math.round(midtY - r * Math.sin(vinkel) - punkt.y),
        });
      });
  }
  return resultat;
}

/** Avstanden et symbol holder til midten av et hendelsessymbol på operativt nivå. */
export const HENDELSESKLARING_PX = 48;

/**
 * Forskyvningen som flytter et punkt ut av nærmeste hendelsessymbol. Punktet skyves oppover og bort
 * fra hendelsen, slik at det heller ikke havner bak navnet som står under symbolet.
 */
export function unnaHendelser(
  punkt: { x: number; y: number },
  hendelser: readonly { x: number; y: number }[],
  klaring = HENDELSESKLARING_PX,
): Forskyvning {
  const nærmeste = [...hendelser].sort(
    (a, b) => Math.hypot(a.x - punkt.x, a.y - punkt.y) - Math.hypot(b.x - punkt.x, b.y - punkt.y),
  )[0];
  if (!nærmeste) return { dx: 0, dy: 0 };
  const dx = punkt.x - nærmeste.x;
  const dy = punkt.y - nærmeste.y;
  const lengde = Math.hypot(dx, dy);
  if (lengde >= klaring) return { dx: 0, dy: 0 };
  const retning = lengde < 1 ? { x: 0.7, y: -0.7 } : { x: dx / lengde, y: -Math.abs(dy) / lengde };
  return {
    dx: Math.round(nærmeste.x + retning.x * klaring - punkt.x),
    dy: Math.round(nærmeste.y + retning.y * klaring - punkt.y),
  };
}

/* ───────────── Sammendrag ───────────── */

/** Antall personell per transportmiddel de sitter i. Personell uten kjent transportmiddel telles ikke. */
export function personellOmBord(ressurser: readonly Ressurs[]): Map<string, string[]> {
  const transportmidler = new Set(
    ressurser
      .filter((r) => r.ressursType === "Transportmiddel")
      .map((r) => r.identifikasjon.lokalId),
  );
  const resultat = new Map<string, string[]>();
  for (const ressurs of ressurser) {
    if (ressurs.ressursType !== "Personell" || !ressurs.transportmiddelId) continue;
    if (!transportmidler.has(ressurs.transportmiddelId)) continue;
    resultat.set(ressurs.transportmiddelId, [
      ...(resultat.get(ressurs.transportmiddelId) ?? []),
      ressurs.identifikasjon.lokalId,
    ]);
  }
  return resultat;
}

/** Skjermavstanden der to hendelser regnes som så tette at navn og teller må vises kompakt. */
export const HENDELSESTETTHET_PX = 230;

export function hendelserStårTett(
  punkt: Skjermpunkt,
  alle: readonly Skjermpunkt[],
  grense = HENDELSESTETTHET_PX,
): boolean {
  return alle.some((annen) => annen.id !== punkt.id && avstand(punkt, annen) < grense);
}

export function hendelsestall(s: Scenario, hendelseId: string) {
  return {
    tiltak: s.tiltakslokasjoner.filter((t) => t.hendelseId === hendelseId).length,
    ressurser: s.ressurser.filter((r) => r.hendelseId === hendelseId).length,
  };
}

/** Tellerbrikken under en hendelse på oversiktsnivå, f.eks. «8 tiltak · 6 ress.». */
export function hendelsesoppsummering(s: Scenario, hendelseId: string): string {
  const { tiltak, ressurser } = hendelsestall(s, hendelseId);
  return [tiltak > 0 ? `${tiltak} tiltak` : "", ressurser > 0 ? `${ressurser} ress.` : ""]
    .filter(Boolean)
    .join(" · ");
}

/**
 * Hendelsessymbolet (`Hendelse.punkt`) skjules på taktisk detaljnivå, slik at det ikke dekker
 * skadested, bygg og tiltak; hendelsen står da i toppbanneret. Det vises likevel uten
 * auto-generalisering og når hendelsen er et treff fra datamodellen.
 */
export function hendelsessymbolSkjult(zoom: number, auto: boolean, iSpotlight: boolean): boolean {
  return auto && !iSpotlight && detaljnivå(zoom) === "taktisk";
}
