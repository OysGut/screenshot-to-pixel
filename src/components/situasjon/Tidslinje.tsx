import { ChevronDown, ChevronUp, Info, Pause, Play, Timer } from "lucide-react";
import { SchemaSpotlight } from "@/components/SchemaSpotlight";
import { RESTRIKSJON_FRAMSKREVET_SKADESTED, TIDSSTEG, type Tidssteg } from "@/lib/tidslinje";

interface TidslinjeProps {
  tidssteg: Tidssteg;
  spiller: boolean;
  framskrivningPå: boolean;
  onTidssteg: (tidssteg: Tidssteg) => void;
  onSpill: (spiller: boolean) => void;
  /** Sammenlagt vises tidslinjen som en tynn pille med aktivt tidssteg. */
  sammenlagt: boolean;
  onSammenlagt: (sammenlagt: boolean) => void;
}

export function Tidslinje({
  tidssteg,
  spiller,
  framskrivningPå,
  onTidssteg,
  onSpill,
  sammenlagt,
  onSammenlagt,
}: TidslinjeProps) {
  if (sammenlagt) {
    const aktivt = TIDSSTEG.find((steg) => steg.id === tidssteg);
    return (
      <button
        type="button"
        onClick={() => onSammenlagt(false)}
        aria-expanded={false}
        aria-label={`Vis tidslinjen. Aktivt tidssteg: ${aktivt?.navn ?? ""}`}
        title="Vis tidslinjen"
        className="gh-tidspille absolute bottom-3 left-1/2 z-[1000] flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-border bg-panel/85 px-3 py-1 text-[11.5px] font-semibold text-foreground shadow-lg backdrop-blur-sm hover:border-primary focus-visible:outline-2 focus-visible:outline-ring"
      >
        <Timer className={`size-3.5 text-primary ${spiller ? "animate-pulse" : ""}`} aria-hidden />
        <span className="font-mono font-bold text-primary">{aktivt?.kort}</span>
        <span aria-hidden>·</span>
        Tidslinje
        <ChevronUp className="size-3.5 text-muted-foreground" aria-hidden />
      </button>
    );
  }
  return (
    <section
      aria-label="Tidslinje for framskrivning"
      className="gh-tidslinje absolute inset-x-3 bottom-3 z-[1000] @container mx-auto flex max-w-3xl items-stretch gap-2 rounded-sm border border-border bg-panel/90 p-1.5 shadow-lg backdrop-blur-sm"
    >
      <button
        type="button"
        onClick={() => onSpill(!spiller)}
        aria-pressed={spiller}
        className={`flex shrink-0 items-center gap-1.5 rounded-sm px-3 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-ring ${
          spiller ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground hover:bg-accent"
        }`}
      >
        {spiller ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
        {spiller ? "Pause" : "Spill av"}
      </button>

      <SchemaSpotlight
        anchorId="tidslinje"
        label="Tidslinjen"
        className="flex min-w-0 flex-1"
        xray={{ tekst: "Skadested ➔ FramskrevetSkadested", mål: { entityId: "FramskrevetSkadested" } }}
      >
      <div role="radiogroup" aria-label="Tidssteg" className="grid min-w-0 flex-1 grid-cols-4 gap-1">
        {TIDSSTEG.map((steg) => {
          const aktiv = steg.id === tidssteg;
          return (
            <button
              key={steg.id}
              type="button"
              role="radio"
              aria-checked={aktiv}
              onClick={() => onTidssteg(steg.id)}
              className={`flex min-w-0 flex-col items-center justify-center rounded-sm border px-1.5 py-1 leading-tight focus-visible:outline-2 focus-visible:outline-ring ${
                aktiv
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-foreground hover:border-primary"
              }`}
            >
              <span className="font-mono text-[10px] font-semibold opacity-80">{steg.kort}</span>
              <span className="text-center text-[11.5px] font-semibold @max-[560px]:sr-only">
                {steg.navn}
              </span>
            </button>
          );
        })}
      </div>
      </SchemaSpotlight>

      <div className="group relative flex shrink-0">
        <button
          type="button"
          aria-describedby="restriksjon-framskrevet"
          className="flex items-center gap-1.5 rounded-sm border border-border bg-card px-2.5 text-[11px] font-semibold text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          <Info className="size-3.5" aria-hidden />
          <span className="@max-[560px]:sr-only">Restriksjon</span>
        </button>
        <p
          id="restriksjon-framskrevet"
          role="tooltip"
          className="invisible absolute bottom-full right-0 mb-2 w-72 rounded-sm border border-border bg-popover p-3 text-xs leading-relaxed text-popover-foreground shadow-lg group-focus-within:visible group-hover:visible"
        >
          {RESTRIKSJON_FRAMSKREVET_SKADESTED}
          {!framskrivningPå && (
            <span className="mt-2 block font-semibold text-primary">
              Kartlaget «Framskrivning» er slått av, så prognosene vises ikke.
            </span>
          )}
        </p>
      </div>
      <button
        type="button"
        onClick={() => onSammenlagt(true)}
        aria-expanded
        aria-label="Skjul tidslinjen"
        title="Skjul tidslinjen"
        className="flex shrink-0 items-center rounded-sm border border-border bg-card px-1.5 text-muted-foreground hover:border-primary hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
      >
        <ChevronDown className="size-4" aria-hidden />
      </button>
    </section>
  );
}
