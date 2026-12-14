import { AKTØRFARGE } from "@/lib/situasjonsbilde";
import type { Synlighet } from "@/lib/tidslinje";
import type { Tiltakslokasjon, TypeFaresone, TypeSkadested } from "@/types/geografiskeHendelser";

/**
 * Strek og fyll for en flate eller linje i kartet. Fargen er navnet på en CSS-variabel i src/styles.css,
 * slik at kartet og tegnforklaringen tegner samme stil.
 */
export interface Kartstil {
  variabel: string;
  vekt: number;
  /** Stiplemønster (dash-array). */
  strek?: string;
  fyll?: number;
  /** Gjennomsiktighet på streken. */
  styrke?: number;
  /** Rette, avkuttede ender i stedet for runde. */
  butt?: true;
}

const SONEFARGE: Record<TypeFaresone, string> = {
  rødSone: "--sone-rod",
  gulSone: "--sone-gul",
  grønnSone: "--sone-gronn",
};

export function tiltaksstil(
  tiltak: Pick<Tiltakslokasjon, "type" | "typeFaresone" | "typeRute" | "aktør">,
): Kartstil {
  switch (tiltak.type) {
    case "faresone":
      return {
        variabel: SONEFARGE[tiltak.typeFaresone ?? "rødSone"],
        vekt: 3,
        fyll: tiltak.typeFaresone === "gulSone" ? 0.16 : 0.2,
      };
    case "begrensningslinjeVåt":
      return { variabel: "--kart-vann", vekt: 6 };
    case "begrensningslinjeTørr":
      return { variabel: "--kart-brent", vekt: 6, strek: "14 8" };
    case "vannbombing":
      return { variabel: "--kart-vann", vekt: 2.5, strek: "6 6", fyll: 0.28 };
    case "sikkerRute":
      return { variabel: "--kart-rute", vekt: 6 };
    case "kjørerute":
      return {
        variabel: "--kart-kjorerute",
        vekt: 6,
        ...(tiltak.typeRute === "enveis" ? { strek: "16 9" } : {}),
      };
    case "avsperring":
      return { variabel: "--sone-rod", vekt: 8, strek: "5 7", butt: true };
    case "søketeigsone":
      return { variabel: "--kart-sok", vekt: 3, strek: "9 6", fyll: 0.12 };
    default:
      return { variabel: AKTØRFARGE[tiltak.aktør], vekt: 3, fyll: 0.15 };
  }
}

export function skadestedstil(type: TypeSkadested | undefined): Kartstil {
  switch (type) {
    case "brentOmråde":
      return { variabel: "--kart-brent", vekt: 2, fyll: 0.6 };
    case "brannfront":
      return { variabel: "--kart-brannfront", vekt: 7 };
    case "aktivtBrannområde":
      return { variabel: "--kart-brann", vekt: 2, fyll: 0.5 };
    default:
      return { variabel: "--prio-hoy", vekt: 3, fyll: 0.3 };
  }
}

export const HENDELSESOMRÅDESTIL: Kartstil = {
  variabel: "--kart-hendelsesomrade",
  vekt: 2.5,
  fyll: 0.08,
};
export const INNSATSOMRÅDESTIL: Kartstil = {
  variabel: "--kart-innsatsomrade",
  vekt: 3,
  fyll: 0.07,
};
export const SYNSFELTSTIL: Kartstil = { variabel: "--kart-drone", vekt: 2, fyll: 0.32 };
export const KONTEKSTSTIL: Kartstil = {
  variabel: "--kart-kontekst",
  vekt: 5,
  strek: "2 9",
  fyll: 0.15,
};
export const RUTENETTSTIL: Kartstil = { variabel: "--kart-rutenett", vekt: 1.5, fyll: 0.26 };
export const OBSERVASJONSLINJESTIL: Kartstil = { variabel: "--kart-objekt", vekt: 2, strek: "3 6" };
/** Vises bare mens en ressurs, et objekt eller en observasjon er valgt. */
export const RELASJONSLINJESTIL: Kartstil = { variabel: "--kart-relasjon", vekt: 3, strek: "9 7" };
export const SIKTELINJESTIL: Kartstil = { variabel: "--kart-objekt", vekt: 2, strek: "5 6" };
export const USIKKERHETSSTIL: Kartstil = {
  variabel: "--kart-objekt",
  vekt: 2.5,
  strek: "7 7",
  fyll: 0.1,
};

/** Framskrivninger er alltid stiplet: tydelig for valgt tidssteg, svak for tidligere tidssteg. */
export function prognosestil(synlighet: Synlighet, variabel: string, vekt: number): Kartstil {
  return synlighet === "tydelig"
    ? { variabel, vekt, strek: "12 8", fyll: 0.07 }
    : { variabel, vekt: Math.max(1.5, vekt - 2), strek: "3 9", styrke: 0.65, fyll: 0.02 };
}

/** Fargen på framskrevne skadesteder følger hvor langt fram prognosen gjelder. */
export const prognosefarge = (timer: number | null) =>
  timer !== null && timer <= 1 ? "--kart-prognose-1t" : "--kart-prognose-3t";

/* ───────────── Værlag: monokrom vind og kjølig blå nedbør ───────────── */

type Horisont = 0 | 1 | 3;

/** Viften er sølvhvit på mørkt kart og skifergrå på lyst, aldri rød, gul eller grønn. */
const vindsektorfarge = (mørktKart: boolean) =>
  mørktKart ? "--vaer-sektor-mork" : "--vaer-sektor-lys";

/** På lyst kart må den mørke viften være litt kraftigere for å skilles fra gråtonene. */
export const vindkjernestil = (mørktKart: boolean): Kartstil => ({
  variabel: vindsektorfarge(mørktKart),
  vekt: 1.5,
  fyll: mørktKart ? 0.2 : 0.26,
  styrke: 0.9,
});

/** Den ytre usikkerhetsviften blir svakere jo lenger fram prognosen gjelder. */
export const vindviftestil = (mørktKart: boolean, timer: Horisont): Kartstil => ({
  variabel: vindsektorfarge(mørktKart),
  vekt: 1.3,
  strek: "6 5",
  fyll: (timer === 3 ? 0.08 : 0.12) + (mørktKart ? 0 : 0.05),
  styrke: timer === 3 ? 0.7 : 0.85,
});

/** Samme blåtone med lavere metning jo lenger fram prognosen gjelder. */
const NEDBØRSFARGE: Record<Horisont, string> = {
  0: "--vaer-nedbor-0",
  1: "--vaer-nedbor-1",
  3: "--vaer-nedbor-3",
};

/** Fyllet er så svakt at fire soner oppå hverandre holder seg under 18 %. */
export const isohyetstil = (timer: Horisont): Kartstil => ({
  variabel: NEDBØRSFARGE[timer],
  vekt: 1.3,
  fyll: 0.042,
  styrke: timer === 3 ? 0.7 : 0.9,
});

/** Historikk: arkiverte objekter vises dempet, i skifergrått og stiplet, aldri som pågående operasjon. */
export const ARKIVSTIL = { variabel: "--arkiv", strek: "5 6", styrke: 0.42, gråtone: 0.85 };
