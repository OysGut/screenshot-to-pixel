import {
  SYMBOLOPPFØRINGER,
  codeKeyFor,
  tolkFilnavn,
  type Symboloppføring,
} from "@/utils/symbolMapper";

/** Sammenligner navn uten hensyn til store bokstaver, mellomrom, understrek og bindestrek. */
export const normaliser = (navn: string) => navn.toLowerCase().replace(/[\s_\-.]+/g, "");

const KATEGORIPREFIKS: Partial<Record<Symboloppføring["kategori"], string>> = {
  Hendelser: "hendelse",
  Tiltak: "tiltak",
  Ressurser: "ressurs",
  Kontekst: "kontekst",
  Aktør: "aktør",
};

interface Tolket {
  fil: string;
  navn: string;
  nummer: number;
  bokstav: string;
}

function tolk(fil: string): Tolket {
  /* Bindestrek og mellomrom foran nummereringen leses som understrek, f.eks. «flom-alt3.svg». */
  const tolket = tolkFilnavn(
    fil
      .replace(/\.svg$/i, "")
      .replace(/[-\s]+(alt\d+)/gi, "_$1")
      .replace(/_ub$/i, ""),
  );
  return {
    fil,
    navn: normaliser(tolket.grunnnavn),
    nummer: tolket.nummer,
    bokstav: tolket.bokstav,
  };
}

/** Av flere varianter av samme symbol beholdes den med høyest nummerering; «A» går foran «B». */
export function høyesteVarianter(filer: readonly string[]): {
  valgt: string[];
  forkastet: string[];
} {
  const beste = new Map<string, Tolket>();
  const forkastet: string[] = [];
  for (const kandidat of filer.map(tolk)) {
    const forrige = beste.get(kandidat.navn);
    const bedre =
      !forrige ||
      kandidat.nummer > forrige.nummer ||
      (kandidat.nummer === forrige.nummer && kandidat.bokstav.localeCompare(forrige.bokstav) < 0);
    if (bedre) {
      if (forrige) forkastet.push(forrige.fil);
      beste.set(kandidat.navn, kandidat);
    } else forkastet.push(kandidat.fil);
  }
  return { valgt: [...beste.values()].map((b) => b.fil), forkastet };
}

/**
 * Kodelisteverdiene et filnavn hører til. Treff på selve koden (med eller uten pakkeprefiks) gir
 * bare den verdien; ellers får alle verdier som i dag bruker standardfilen med samme navn, treff.
 */
export function oppføringerFor(fil: string): Symboloppføring[] {
  const { navn } = tolk(fil);
  const påKode = SYMBOLOPPFØRINGER.filter((o) => {
    const kode = normaliser(o.kode);
    const prefiks = KATEGORIPREFIKS[o.kategori];
    return navn === kode || (prefiks !== undefined && navn === normaliser(prefiks) + kode);
  });
  if (påKode.length > 0) return påKode;
  return SYMBOLOPPFØRINGER.filter((o) => o.fil !== null && tolk(o.fil).navn === navn);
}

export interface Filmatch {
  fil: string;
  codeKeys: string[];
}

/** Matcher slupne filer mot kodelistene. Filer uten treff må kobles manuelt. */
export function matchFiler(filer: readonly string[]): {
  treff: Filmatch[];
  utenTreff: string[];
  forkastet: string[];
} {
  const { valgt, forkastet } = høyesteVarianter(filer);
  const treff: Filmatch[] = [];
  const utenTreff: string[] = [];
  for (const fil of valgt) {
    const codeKeys = oppføringerFor(fil).map(codeKeyFor);
    if (codeKeys.length > 0) treff.push({ fil, codeKeys });
    else utenTreff.push(fil);
  }
  return { treff, utenTreff, forkastet };
}
