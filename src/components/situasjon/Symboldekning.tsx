import { ArrowUpRight } from "lucide-react";

import type { ScenarioId } from "@/data/scenarios";
import { utenDummy } from "@/lib/dummy";
import type { Scenariotreff, Symboldekning } from "@/lib/symboldekning";

/** Bytter til scenariet og viser objektet i kartet. */
export type Symbolhopp = (scenarioId: ScenarioId, objectId: string) => void;

/** Hvor stor del av symbolbiblioteket som kan ses i et scenario. */
export function Dekningsbar({ dekning }: { dekning: Symboldekning }) {
  const { scenarioCount, testable, total, percent, missing } = dekning;
  return (
    <div data-testid="symboldekning" className="rounded-sm border border-border bg-card px-3 py-2">
      <p className="flex flex-wrap items-baseline gap-x-2 text-xs text-muted-foreground">
        <span className="font-semibold text-foreground">
          Symboldekning på tvers av {scenarioCount} scenarioer:
        </span>
        <span>
          <span className="font-mono font-semibold text-foreground">
            {testable} / {total}
          </span>{" "}
          kodelisteverdier testbare
        </span>
        <span className="font-mono font-semibold text-ok">({percent} %)</span>
      </p>
      <div
        role="progressbar"
        aria-label="Symboldekning"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={testable}
        className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-secondary"
      >
        <div className="h-full rounded-full bg-ok" style={{ width: `${(testable / Math.max(total, 1)) * 100}%` }} />
      </div>
      <p className="mt-1.5 text-[11px] text-muted-foreground">
        {missing.length === 0
          ? "Klikk på en scenario-brikke ved et symbol for å hoppe rett til et objekt som viser det i kartet."
          : `Uten scenario ennå: ${missing.map((o) => o.kode).join(", ")}.`}
      </p>
    </div>
  );
}

/** Klikkbare brikker for scenarioene der symbolet finnes. */
export function Scenariobrikker({
  treff,
  aktivtScenario,
  onHopp,
}: {
  treff: readonly Scenariotreff[] | undefined;
  aktivtScenario: ScenarioId;
  onHopp: Symbolhopp;
}) {
  if (!treff || treff.length === 0)
    return <span className="text-[10px] text-muted-foreground">Ikke i noe scenario</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {treff.map((t) => (
        <button
          key={t.scenarioId}
          type="button"
          data-aktiv={t.scenarioId === aktivtScenario}
          title={`Vis i kartet: ${utenDummy(t.objectTitle)} · ${t.name}${t.count > 1 ? ` (${t.count} objekter)` : ""}`}
          onClick={() => onHopp(t.scenarioId, t.objectId)}
          className="inline-flex items-center gap-0.5 rounded-sm border border-border bg-secondary px-1.5 py-0.5 text-[10px] font-semibold text-foreground hover:border-primary focus-visible:outline-2 focus-visible:outline-ring data-[aktiv=true]:border-ok"
        >
          {t.chipLabel}
          <ArrowUpRight className="size-3" aria-hidden />
        </button>
      ))}
    </span>
  );
}
