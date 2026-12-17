/** Merket som skiller konstruerte testdata fra verdier som kommer fra applikasjonsskjemaet. */
export const DUMMYMERKE = "(dummy)";

const SLUTT = /\s*\(dummy\)\s*$/;

export const erDummy = (tekst: string): boolean => SLUTT.test(tekst);

/** Teksten uten merket på slutten, til sammenligning og sortering. */
export const utenDummy = (tekst: string): string => tekst.replace(SLUTT, "");

/** Legger merket bak teksten. En tekst som allerede er merket, endres ikke. */
export const medDummy = (tekst: string): string =>
  erDummy(tekst) ? tekst : `${tekst.trimEnd()} ${DUMMYMERKE}`;

export interface Tekstdel {
  tekst: string;
  dummy: boolean;
}

/** Deler en tekst ved hvert merke, slik at merket kan vises nedtonet. */
export function dummydeler(tekst: string): Tekstdel[] {
  return tekst
    .split(DUMMYMERKE)
    .flatMap((del, i): Tekstdel[] => [
      ...(i > 0 ? [{ tekst: DUMMYMERKE, dummy: true }] : []),
      ...(del ? [{ tekst: del, dummy: false }] : []),
    ]);
}

/** Som `dummydeler`, for HTML som allerede er escapet (Leaflet-etiketter og svevetekster). */
export const dummyHtml = (html: string): string =>
  html.replaceAll(DUMMYMERKE, `<span class="gh-dummy">${DUMMYMERKE}</span>`);

/** Åpne kodelister: standarden har ikke definert verdier, så alle verdier her er eksempeldata. */
export const ÅPNE_KODELISTER = {
  TypeUtstyr:
    "Kodelisten `TypeUtstyr` er foreløpig utelatt fra standarden – verdiene her er eksempeldata (dummy).",
  Lokalitetstype:
    "Innholdet i kodelisten `Lokalitetstype` defineres ikke i denne standarden – verdiene her er eksempeldata (dummy).",
} as const;

export const DUMMYFORKLARING =
  "Verdier merket `(dummy)` er konstruerte testdata eller eksempler for åpne kodelister som foreløpig ikke er definert i standarden (`TypeUtstyr`, `Lokalitetstype`). Alle øvrige klasser, felt og kodelister kommer direkte fra applikasjonsskjemaet Geografiske hendelser.";
