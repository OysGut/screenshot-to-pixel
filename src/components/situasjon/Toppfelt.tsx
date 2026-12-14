import { Radar } from "lucide-react";
import { SCENARIOTID } from "@/data/ringerikeScenario";
import { AKTØRFARGE, PERSPEKTIVER, formaterTid, type Perspektiv } from "@/lib/situasjonsbilde";
import { fargevariabel } from "./Merker";

interface ToppfeltProps {
  perspektiv: Perspektiv;
  onPerspektiv: (perspektiv: Perspektiv) => void;
  øvelse: string | null;
}

export function Toppfelt({ perspektiv, onPerspektiv, øvelse }: ToppfeltProps) {
  return (
    <header className="shrink-0">
      {øvelse && (
        <div role="alert" className="ovelsesstriper flex items-center justify-center px-4 py-2">
          <p className="flex flex-wrap items-center justify-center gap-x-3 rounded-sm bg-varsel-svart px-4 py-1 text-center text-sm font-bold tracking-widest text-varsel">
            <span>ØVELSE · ØVELSE · ØVELSE</span>
            <span className="font-medium tracking-normal text-foreground">{øvelse}</span>
          </p>
        </div>
      )}
      <div className="flex h-14 items-center gap-4 border-b border-border bg-panel px-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-8 shrink-0 place-items-center rounded-sm bg-primary text-primary-foreground">
            <Radar className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold tracking-wide text-foreground">
              Geografiske hendelser – Felles situasjonsbilde
            </h1>
            <p className="truncate font-mono text-[11px] text-muted-foreground">
              Ringerike · situasjon per {formaterTid(SCENARIOTID)}
            </p>
          </div>
        </div>

        <div className="ml-auto flex items-center gap-2">
          <span id="perspektiv-etikett" className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Aktørperspektiv
          </span>
          <div role="radiogroup" aria-labelledby="perspektiv-etikett" className="flex overflow-hidden rounded-sm border border-border">
            {PERSPEKTIVER.map((valg) => {
              const aktiv = valg.id === perspektiv;
              const variabel = valg.id === "felles" ? "--foreground" : AKTØRFARGE[valg.id];
              return (
                <button
                  key={valg.id}
                  type="button"
                  role="radio"
                  aria-checked={aktiv}
                  onClick={() => onPerspektiv(valg.id)}
                  style={fargevariabel(variabel)}
                  className={`flex items-center gap-1.5 border-b-[3px] border-r border-r-border px-3 py-1.5 text-xs font-semibold last:border-r-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring ${
                    aktiv
                      ? "border-b-(--f) bg-accent text-foreground"
                      : "border-b-transparent text-muted-foreground hover:bg-secondary hover:text-foreground"
                  }`}
                >
                  <span className="size-2.5 rounded-full bg-(--f)" />
                  {valg.navn}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </header>
  );
}
