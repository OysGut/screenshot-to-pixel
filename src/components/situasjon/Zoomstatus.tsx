import { Crosshair, Globe2, Layers, Network } from "lucide-react";
import { Switch } from "@/components/ui/switch";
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
}

/** Statusbrikke på kartet: zoomnivå, aktivt målestokksnivå og bryteren for auto-generalisering. */
export function Zoomstatus({ zoom, auto, onAuto }: ZoomstatusProps) {
  const Ikon = auto ? NIVÅIKON[detaljnivå(zoom)] : Layers;
  return (
    <section
      aria-label="Målestokksnivå"
      className="flex w-fit items-center gap-3 rounded-sm border border-border bg-panel/95 px-2.5 py-1.5 text-xs shadow-lg"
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
    </section>
  );
}
