/** Hvilke faste etikettbokser kartet viser. Navnene er brukerens. */
export type LabelMode = "off" | "selected" | "all";

export const STANDARD_LABEL_MODE: LabelMode = "off";

export const LABEL_MODES: readonly { id: LabelMode; kort: string; navn: string }[] = [
  { id: "off", kort: "Av", navn: "Ingen faste etiketter – navn vises når pekeren holdes over" },
  { id: "selected", kort: "Valgt", navn: "Etikett bare på det valgte objektet" },
  { id: "all", kort: "Alle", navn: "Alle etiketter vises fast i kartet" },
];

/** Skal den faste etiketten til et objekt vises? Rutenett og fargekode bygg følger sitt eget kartlag. */
export const etikettSynlig = (modus: LabelMode, erValgt: boolean): boolean =>
  modus === "all" || (modus === "selected" && erValgt);
