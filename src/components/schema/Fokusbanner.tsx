import { ChevronLeft, ChevronRight, Crosshair, FlaskConical, X } from "lucide-react";
import { useSchemaExplorer } from "@/context/SchemaExplorerContext";
import { fokussti, registreringFor, type Registreringsmål } from "@/data/schemaGraph";

const knapp =
  "grid size-6 place-items-center rounded-sm text-foreground hover:bg-foreground/15 focus-visible:outline-2 focus-visible:outline-ring";

/** Flytende banner øverst på kartet mens et element fra datamodellen er i fokus. */
export function Fokusbanner({ onTest }: { onTest: (mål: Registreringsmål) => void }) {
  const {
    schemaFocus,
    spotlightActive,
    matchingInstanceIds,
    nextMatchingInstance,
    prevMatchingInstance,
    clearSchemaFocus,
  } = useSchemaExplorer();
  if (!schemaFocus || !spotlightActive) return null;
  const antall = matchingInstanceIds.length;
  const nummer = Math.min(schemaFocus.activeInstanceIndex, Math.max(antall - 1, 0)) + 1;
  const registrer = registreringFor(schemaFocus);

  return (
    <section
      aria-label="Fokus fra datamodellen"
      className="gh-fokusbanner flex max-w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-md px-2.5 py-1.5 text-xs animate-in fade-in slide-in-from-top-2 duration-300"
    >
      <Crosshair className="size-4 shrink-0 text-(--spot)" aria-hidden />
      <p role="status" className="min-w-0 text-foreground">
        <span className="text-muted-foreground">Utforsker: </span>
        <code className="font-mono font-semibold">{fokussti(schemaFocus)}</code>
        <span className="text-muted-foreground"> · </span>
        <span className="font-semibold">
          {antall === 0 ? "ingen forekomster i kartet" : `${nummer} av ${antall} i kartet`}
        </span>
      </p>
      {antall > 1 && (
        <span className="flex items-center">
          <button
            type="button"
            onClick={prevMatchingInstance}
            aria-label="Forrige forekomst"
            className={knapp}
          >
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={nextMatchingInstance}
            aria-label="Neste forekomst"
            className={knapp}
          >
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </span>
      )}
      {registrer && (
        <button
          type="button"
          onClick={() => onTest(registrer)}
          className="flex items-center gap-1 rounded-sm border border-(--spot)/60 px-2 py-0.5 font-semibold text-foreground hover:bg-(--spot)/20 focus-visible:outline-2 focus-visible:outline-ring"
        >
          <FlaskConical className="size-3.5" aria-hidden />
          Test i + Registrer
        </button>
      )}
      <button
        type="button"
        onClick={clearSchemaFocus}
        className="flex items-center gap-1 rounded-sm px-1.5 py-0.5 font-semibold text-muted-foreground hover:bg-foreground/15 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
      >
        <X className="size-3.5" aria-hidden />
        Lukk fokus
      </button>
    </section>
  );
}
