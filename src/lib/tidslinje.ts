export type Tidssteg = "nå" | "+1t" | "+3t" | "alle";

export const TIDSSTEG: readonly { id: Tidssteg; navn: string; kort: string }[] = [
  { id: "nå", navn: "Nåsituasjon (T+0)", kort: "T+0" },
  { id: "+1t", navn: "Prognose +1 time", kort: "+1t" },
  { id: "+3t", navn: "Prognose +3 timer", kort: "+3t" },
  { id: "alle", navn: "Sammenlign alle", kort: "Alle" },
];

export const AVSPILLINGSINTERVALL_MS = 1800;

const AVSPILLINGSREKKEFØLGE: readonly Tidssteg[] = ["nå", "+1t", "+3t"];

const HORISONT: Record<Exclude<Tidssteg, "alle">, number> = { nå: 0, "+1t": 1, "+3t": 3 };

export type Synlighet = "skjult" | "svak" | "tydelig";

/** Hele timer fra scenariets nå til estimert tidspunkt. null når framskrivningen mangler tidspunkt. */
export function timerFram(estimertTidspunkt: string | undefined, nå: string): number | null {
  if (!estimertTidspunkt) return null;
  return Math.round((Date.parse(estimertTidspunkt) - Date.parse(nå)) / 3_600_000);
}

/**
 * Hvordan en framskrivning vises på et tidssteg: framskrivningen for valgt tidspunkt er tydelig,
 * tidligere framskrivninger viser utviklingen dit med svak stipling, og senere er skjult.
 */
export function framskrivningssynlighet(timer: number | null, tidssteg: Tidssteg): Synlighet {
  if (tidssteg === "alle") return "tydelig";
  const horisont = HORISONT[tidssteg];
  if (horisont === 0) return "skjult";
  if (timer === null) return "tydelig";
  if (timer > horisont) return "skjult";
  return timer === horisont ? "tydelig" : "svak";
}

/** Nåsituasjonen dempes når kartet viser en prognose, men ikke ved sammenligning. */
export const nåsituasjonDempet = (tidssteg: Tidssteg) => tidssteg === "+1t" || tidssteg === "+3t";

export function nesteAvspillingssteg(tidssteg: Tidssteg): Tidssteg {
  const indeks = AVSPILLINGSREKKEFØLGE.indexOf(tidssteg);
  return AVSPILLINGSREKKEFØLGE[(indeks + 1) % AVSPILLINGSREKKEFØLGE.length] ?? "nå";
}

export const tidsetikett = (timer: number | null) => (timer === null ? "prognose" : `+${timer}t`);

export const RESTRIKSJON_FRAMSKREVET_SKADESTED =
  "Restriksjon i skjemaet: Kun spredningstyper som brannfront, flomområde og skredområde kan framskrives – ikke aktivtBrannområde eller brentOmråde.";
