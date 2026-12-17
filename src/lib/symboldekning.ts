import { SCENARIOSETT, type ScenarioId, type ScenarioSet } from "@/data/scenarios";
import { byggRegister, type Oppføring } from "@/lib/situasjonsbilde";
import { tiltakHarKartsymbol } from "@/lib/tegnforklaring";
import type { Tiltakslokasjon } from "@/types/geografiskeHendelser";
import { arkivFor } from "@/utils/lifecycle";
import {
  SYMBOLOPPFØRINGER,
  codeKeyFor,
  finnSymbol,
  nøkkelForObjekt,
  type Symboloppføring,
} from "@/utils/symbolMapper";

/** Ett scenario som viser symbolet, og objektet scenario-hoppet lander på. */
export interface Scenariotreff {
  scenarioId: ScenarioId;
  /** Teksten på brikken, f.eks. «Oslo». */
  chipLabel: string;
  /** Hele scenarionavnet, til sveveteksten. */
  name: string;
  objectId: string;
  /** Tittelen på objektet hoppet lander på. */
  objectTitle: string;
  /** Antall objekter i scenariet som vises med symbolet. */
  count: number;
}

export interface Symboldekning {
  scenarioCount: number;
  /** Antall symbolverdier i biblioteket: kodelisteverdier og klasser med eget symbol. */
  total: number;
  /** Hvor mange av dem minst ett scenario viser. */
  testable: number;
  /** Hele prosent, rundet ned: 100 betyr at ingen mangler. */
  percent: number;
  /** Nøkkelen er `codeKeyFor(oppføring)`; treffene står i scenarioenes rekkefølge. */
  bySymbol: ReadonlyMap<string, readonly Scenariotreff[]>;
  missing: readonly Symboloppføring[];
}

const RESSURSKLASSER = new Set(["Transportmiddel", "Personell", "Drone", "Depot", "AnnenRessurs"]);

/** Symbolet objektet vises med i kartet, og etatens symbol når objektet har en aktør. */
function symbolnøkler(oppføring: Oppføring): string[] {
  const nøkkel = nøkkelForObjekt(oppføring.klasse, oppføring.data);
  const aktør = (oppføring.data as { aktør?: unknown }).aktør;
  return [
    ...(nøkkel ? [codeKeyFor(finnSymbol(nøkkel))] : []),
    ...(typeof aktør === "string"
      ? [codeKeyFor({ kategori: "Aktør", kodeliste: "Aktør", kode: aktør })]
      : []),
  ];
}

/**
 * Hvor godt et objekt egner seg som landingssted: aktive objekter foran arkiverte, og objekter
 * som faktisk har symbolet sitt i kartet foran flater, linjer og objekter uten geometri.
 */
function egnethet(oppføring: Oppføring, arkivert: boolean, forAktør: boolean): number {
  const synlig =
    oppføring.klasse === "Tiltakslokasjon"
      ? tiltakHarKartsymbol(oppføring.data as Tiltakslokasjon)
      : oppføring.geometrier.length > 0;
  return (
    (arkivert ? 0 : 4) +
    (synlig ? 2 : 0) +
    (forAktør && RESSURSKLASSER.has(oppføring.klasse) ? 1 : 0)
  );
}

/**
 * Skanner scenariosettene og finner, for hver symbolverdi i standarden, hvilke scenarioer som
 * har minst ett objekt som vises med symbolet, og hvilket objekt et scenario-hopp skal lande på.
 */
export function computeSymbolScenarioCoverage(
  allScenarios: readonly ScenarioSet[] = SCENARIOSETT,
): Symboldekning {
  const bySymbol = new Map<string, Scenariotreff[]>();
  for (const sett of allScenarios) {
    const arkiverte = arkivFor(sett.data).alle;
    const beste = new Map<string, { oppføring: Oppføring; poeng: number; count: number }>();
    for (const oppføring of byggRegister(sett.data).values())
      for (const codeKey of symbolnøkler(oppføring)) {
        const poeng = egnethet(oppføring, arkiverte.has(oppføring.id), codeKey.startsWith("Aktør"));
        const forrige = beste.get(codeKey);
        if (!forrige) beste.set(codeKey, { oppføring, poeng, count: 1 });
        else if (poeng > forrige.poeng) beste.set(codeKey, { oppføring, poeng, count: forrige.count + 1 });
        else forrige.count += 1;
      }
    for (const [codeKey, { oppføring, count }] of beste) {
      const treff = bySymbol.get(codeKey) ?? [];
      treff.push({
        scenarioId: sett.id,
        chipLabel: sett.chipLabel,
        name: sett.name,
        objectId: oppføring.id,
        objectTitle: oppføring.tittel,
        count,
      });
      bySymbol.set(codeKey, treff);
    }
  }
  const missing = SYMBOLOPPFØRINGER.filter((o) => !bySymbol.has(codeKeyFor(o)));
  const total = SYMBOLOPPFØRINGER.length;
  const testable = total - missing.length;
  return {
    scenarioCount: allScenarios.length,
    total,
    testable,
    percent: total === 0 ? 0 : Math.floor((testable / total) * 100),
    bySymbol,
    missing,
  };
}

let lagret: Symboldekning | null = null;

/** Dekningen for de innebygde scenariosettene. De endres aldri, så den regnes ut én gang. */
export const symboldekning = (): Symboldekning => (lagret ??= computeSymbolScenarioCoverage());
