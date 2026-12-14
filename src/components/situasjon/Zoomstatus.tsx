import { Crosshair, Globe2, Layers, Network, Scaling } from "lucide-react";
import { useSymbolRegistry } from "@/context/SymbolRegistryContext";
import { MAX_SYMBOL_SCALE, MIN_SYMBOL_SCALE, STANDARD_SYMBOL_SCALE } from "@/lib/symbolregister";
import { Switch } from "@/components/ui/switch";
import { LABEL_MODES, type LabelMode } from "@/lib/etiketter";
import { detaljnivå, zoomstatus, type Detaljnivå } from "@/lib/generalisering";

const NIVÅIKON: Record<Detaljnivå, typeof Globe2> = {
  oversikt: Globe2,
  operativt: Network,
  taktisk: Crosshair,
};

/** Størrelsen på et ressurssymbol i kartet ved 100 %; vises som piksler ved siden av prosenten. */
const RESSURSSYMBOL_PX = 34;

interface ZoomstatusProps {
  zoom: number;
  auto: boolean;
  onAuto: (på: boolean) => void;
  labelMode: LabelMode;
  onLabelMode: (modus: LabelMode) => void;
}

/** Tredelt hurtigbryter for faste etiketter. Brukes både på kartet og i Kartlag-kontrollen. */
export function Etikettbryter({
  labelMode,
  onLabelMode,
  navn = "Etiketter i kartet",
}: {
  labelMode: LabelMode;
  onLabelMode: (modus: LabelMode) => void;
  navn?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={navn}
      className="flex overflow-hidden rounded-sm border border-border"
    >
      {LABEL_MODES.map((modus) => (
        <button
          key={modus.id}
          type="button"
          role="radio"
          aria-checked={modus.id === labelMode}
          title={modus.navn}
          onClick={() => onLabelMode(modus.id)}
          className={`border-r border-border px-2 py-0.5 text-[11px] font-semibold last:border-r-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring ${
            modus.id === labelMode
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-secondary hover:text-foreground"
          }`}
        >
          {modus.kort}
        </button>
      ))}
    </div>
  );
}

/** Statusbrikke på kartet: zoomnivå, aktivt målestokksnivå og bryteren for auto-generalisering. */
export function Zoomstatus({ zoom, auto, onAuto, labelMode, onLabelMode }: ZoomstatusProps) {
  const Ikon = auto ? NIVÅIKON[detaljnivå(zoom)] : Layers;
  const { symbolScale, setSymbolScale } = useSymbolRegistry();
  const prosent = Math.round(symbolScale * 100);
  return (
    <section
      aria-label="Målestokksnivå"
      className="flex w-fit max-w-full flex-wrap items-center gap-x-3 gap-y-1.5 rounded-sm border border-border bg-panel/95 px-2.5 py-1.5 text-xs shadow-lg"
    >
      <p
        role="status"
        className="flex items-center gap-1.5 font-mono font-semibold text-foreground"
      >
        <Ikon className="size-3.5 text-primary" aria-hidden />
        {zoomstatus(zoom, auto)}
      </p>
      <div className="flex items-center gap-2 border-l border-border pl-3">
        <label htmlFor="auto-generalisering" className="font-semibold text-muted-foreground">
          Auto-generalisering
        </label>
        <Switch id="auto-generalisering" checked={auto} onCheckedChange={onAuto} />
        <span className="w-[4.5rem] font-semibold text-foreground">
          {auto ? "På" : "Av – vis alt"}
        </span>
      </div>
      <div className="flex items-center gap-2 border-l border-border pl-3">
        <span className="font-semibold text-muted-foreground">Etiketter:</span>
        <Etikettbryter labelMode={labelMode} onLabelMode={onLabelMode} />
      </div>
      <div className="flex items-center gap-2 border-l border-border pl-3">
        <label
          htmlFor="kart-symbolstørrelse"
          className="flex items-center gap-1.5 font-semibold text-muted-foreground"
        >
          <Scaling className="size-3.5" aria-hidden />
          Størrelse
        </label>
        <input
          id="kart-symbolstørrelse"
          type="range"
          min={MIN_SYMBOL_SCALE * 100}
          max={MAX_SYMBOL_SCALE * 100}
          step={5}
          value={prosent}
          onChange={(hendelse) => setSymbolScale(Number(hendelse.target.value) / 100)}
          aria-valuetext={`${prosent} %`}
          className="gh-skyver w-28"
        />
        <button
          type="button"
          onClick={() => setSymbolScale(STANDARD_SYMBOL_SCALE)}
          title="Klikk for å gå tilbake til 100 %"
          aria-label={`Symbolstørrelse ${prosent} %. Tilbakestill til 100 %`}
          className="w-[5.6rem] rounded-sm px-1 text-left font-mono font-semibold text-foreground hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
        >
          {prosent} %{" "}
          <span className="font-normal text-muted-foreground">
            ({Math.round(RESSURSSYMBOL_PX * symbolScale)}px)
          </span>
        </button>
      </div>
    </section>
  );
}
