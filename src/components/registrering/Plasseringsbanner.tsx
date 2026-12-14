import { Crosshair } from "lucide-react";
import type { Plassering } from "./useRegistrering";

const TEKST: Record<Plassering["geometritype"], string> = {
  punkt: "Klikk i kartet for å angi posisjon",
  flate: "Klikk i kartet for å opprette en flate på ca. 150 m rundt klikkpunktet",
  linje: "Klikk to eller flere punkter i kartet for å tegne linjen",
};

interface PlasseringsbannerProps {
  plassering: Plassering;
  onFullfør: () => void;
  onAvbryt: () => void;
}

export function Plasseringsbanner({ plassering, onFullfør, onAvbryt }: PlasseringsbannerProps) {
  const linje = plassering.geometritype === "linje";
  return (
    <div
      role="status"
      className="flex w-fit items-center gap-3 rounded-sm border-2 border-primary bg-panel px-4 py-2 shadow-lg"
    >
      <Crosshair className="size-5 shrink-0 text-primary" aria-hidden />
      <p className="text-[13px] text-foreground">
        <span className="font-bold">Plasseringsmodus:</span> {TEKST[plassering.geometritype]}{" "}
        <span className="text-muted-foreground">(trykk Avbryt eller ESC for å gå tilbake)</span>
        {linje && (
          <span className="ml-2 font-mono text-[12px] text-json-tekst">
            {plassering.punkter.length} punkter
          </span>
        )}
      </p>
      {linje && (
        <button
          type="button"
          onClick={onFullfør}
          disabled={plassering.punkter.length < 2}
          className="shrink-0 rounded-sm bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-40"
        >
          Fullfør linje
        </button>
      )}
      <button
        type="button"
        onClick={onAvbryt}
        className="shrink-0 rounded-sm border border-border bg-secondary px-3 py-1.5 text-xs font-semibold text-foreground hover:border-primary focus-visible:outline-2 focus-visible:outline-ring"
      >
        Avbryt
      </button>
    </div>
  );
}
