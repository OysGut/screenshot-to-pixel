import { Crosshair, Globe2, Layers, Network } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { LABEL_MODES, type LabelMode } from "@/lib/etiketter";
import { detaljnivå, zoomstatus, type Detaljnivå } from "@/lib/generalisering";

const NIVÅIKON: Record<Detaljnivå, typeof Globe2> = {
  oversikt: Globe2,
  operativt: Network,
  taktisk: Crosshair,
};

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
    </section>
  );
}
