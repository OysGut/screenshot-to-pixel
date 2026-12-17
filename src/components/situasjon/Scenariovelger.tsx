import { ChevronDown, ChevronLeft, ChevronRight, Map as Kartikon } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SCENARIOSETT,
  nabosett,
  settstørrelse,
  type ScenarioId,
  type ScenarioSet,
} from "@/data/scenarios";

export interface Scenariovalg {
  aktivt: ScenarioSet;
  onVelg: (id: ScenarioId) => void;
}

const erScenarioId = (verdi: string): verdi is ScenarioId =>
  SCENARIOSETT.some((sett) => sett.id === verdi);

/** Listen over scenariosett; felles for velgeren i toppfeltet og stripen i venstremenyen. */
function Scenarioliste({ aktivt, onVelg }: Scenariovalg) {
  return (
    <DropdownMenuContent align="start" className="w-[23rem]">
      <DropdownMenuLabel className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        Velg scenario
      </DropdownMenuLabel>
      <DropdownMenuRadioGroup
        value={aktivt.id}
        onValueChange={(id) => erScenarioId(id) && onVelg(id)}
      >
        {SCENARIOSETT.map((sett) => {
          const antall = settstørrelse(sett);
          return (
            <DropdownMenuRadioItem key={sett.id} value={sett.id} className="items-start py-2">
              <span className="min-w-0">
                <span className="block text-sm font-semibold leading-snug text-foreground">
                  {sett.name}
                </span>
                <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                  {sett.description}
                </span>
                <span className="mt-1 block font-mono text-[11px] text-muted-foreground">
                  {antall.hendelser} hendelser · {antall.ressurser} ressurser
                </span>
              </span>
            </DropdownMenuRadioItem>
          );
        })}
      </DropdownMenuRadioGroup>
    </DropdownMenuContent>
  );
}

/** Nedtrekkslisten i toppfeltet, rett til høyre for tittelen. */
export function Scenariovelger({ aktivt, onVelg }: Scenariovalg) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Scenario: ${aktivt.shortLabel}. Bytt scenario`}
        title={`Scenario: ${aktivt.name}`}
        className="flex min-w-0 shrink-0 items-center gap-1.5 rounded-sm border border-border px-2.5 py-2 text-xs font-semibold text-foreground hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[state=open]:border-primary"
      >
        <Kartikon className="size-4 shrink-0 text-primary" aria-hidden />
        <span className="truncate max-[1399px]:sr-only min-[1900px]:hidden">{aktivt.region}</span>
        <span className="truncate max-[1900px]:hidden">{aktivt.shortLabel}</span>
        <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
      </DropdownMenuTrigger>
      <Scenarioliste aktivt={aktivt} onVelg={onVelg} />
    </DropdownMenu>
  );
}

const bla =
  "grid size-7 shrink-0 place-items-center rounded-sm border border-border text-muted-foreground hover:border-primary hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring";

/** Scenariostripen øverst i venstremenyen: aktivt scenario, bla til forrige/neste og «Bytt scenario». */
export function Scenariostripe({ aktivt, onVelg }: Scenariovalg) {
  const forrige = nabosett(aktivt.id, -1);
  const neste = nabosett(aktivt.id, 1);
  return (
    <section
      aria-label="Scenario"
      className="flex shrink-0 items-center gap-1.5 border-b border-border px-3 py-2"
    >
      <button
        type="button"
        onClick={() => onVelg(forrige.id)}
        aria-label={`Forrige scenario: ${forrige.shortLabel}`}
        title={`Forrige scenario: ${forrige.shortLabel}`}
        className={bla}
      >
        <ChevronLeft className="size-4" aria-hidden />
      </button>
      <DropdownMenu>
        <DropdownMenuTrigger
          title={aktivt.name}
          className="flex min-w-0 flex-1 items-center gap-2 rounded-sm border border-border bg-card px-2 py-1 text-left hover:border-primary focus-visible:outline-2 focus-visible:outline-ring data-[state=open]:border-primary"
        >
          <Kartikon className="size-4 shrink-0 text-primary" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-[10px] font-semibold uppercase leading-tight tracking-wider text-muted-foreground">
              Bytt scenario
            </span>
            <span className="block truncate text-xs font-semibold leading-tight text-foreground">
              {aktivt.shortLabel}
            </span>
          </span>
          <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
        </DropdownMenuTrigger>
        <Scenarioliste aktivt={aktivt} onVelg={onVelg} />
      </DropdownMenu>
      <button
        type="button"
        onClick={() => onVelg(neste.id)}
        aria-label={`Neste scenario: ${neste.shortLabel}`}
        title={`Neste scenario: ${neste.shortLabel}`}
        className={bla}
      >
        <ChevronRight className="size-4" aria-hidden />
      </button>
    </section>
  );
}
