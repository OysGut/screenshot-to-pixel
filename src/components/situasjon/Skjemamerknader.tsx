import { Fragment, useState } from "react";
import { ClipboardCopy, FileWarning } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  ALVORLIGHETER,
  SKJEMAMERKNADER,
  merknaderMed,
  merknaderSomMarkdown,
  type Alvorlighet,
} from "@/data/skjemamerknader";

const ALVORLIGHETSFARGE: Record<Alvorlighet, string> = {
  Kritisk: "border-prio-hoy bg-prio-hoy text-varsel-svart",
  Høy: "border-prio-middels bg-prio-middels text-varsel-svart",
  Middels: "border-prio-lav bg-prio-lav text-varsel-svart",
  Rådgivende: "border-border bg-secondary text-foreground",
};

/** Navn fra UML-modellen står i `backticks` i dataene og vises som kode. */
export function Kodetekst({ tekst }: { tekst: string }) {
  return (
    <>
      {tekst.split("`").map((del, indeks) =>
        indeks % 2 === 1 ? (
          <code
            key={indeks}
            className="rounded-sm bg-secondary px-1 py-px font-mono text-[0.92em] text-json-tekst"
          >
            {del}
          </code>
        ) : (
          <Fragment key={indeks}>{del}</Fragment>
        ),
      )}
    </>
  );
}

const FILTRE: readonly (Alvorlighet | "Alle")[] = ["Alle", ...ALVORLIGHETER];

interface SkjemamerknaderProps {
  åpen: boolean;
  onÅpen: (åpen: boolean) => void;
  /** Merknaden vinduet åpner på, f.eks. når et røntgenmerke viser til den. */
  fokusNummer: number | null;
}

export function Skjemamerknader({ åpen, onÅpen, fokusNummer }: SkjemamerknaderProps) {
  const [filter, setFilter] = useState<Alvorlighet | "Alle">("Alle");
  /* En merknad det vises til, skal alltid være med i listen. */
  const viste = merknaderMed(fokusNummer === null ? filter : "Alle");

  const kopier = async () => {
    try {
      await navigator.clipboard.writeText(merknaderSomMarkdown(viste));
      toast.success("Merknader kopiert til utklippstavlen");
    } catch {
      toast.error("Kunne ikke kopiere. Nettleseren ga ikke tilgang til utklippstavlen.");
    }
  };

  return (
    <Dialog open={åpen} onOpenChange={onÅpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-2 rounded-sm border border-border bg-panel px-3 py-1.5 text-xs font-semibold text-foreground shadow-lg hover:border-primary focus-visible:outline-2 focus-visible:outline-ring"
        >
          <FileWarning className="size-4" aria-hidden />
          Skjema-merknader
          <span className="rounded-full bg-primary px-1.5 font-mono text-[11px] font-bold text-primary-foreground">
            {SKJEMAMERKNADER.length}
          </span>
        </button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[88vh] max-w-4xl flex-col gap-0 p-0">
        <DialogHeader className="border-b border-border px-5 py-4">
          <DialogTitle>Skjema-merknader</DialogTitle>
          <DialogDescription>
            Avvik i utkastet til applikasjonsskjemaet «Geografiske hendelser», hvordan prototypen
            håndterer dem, og forslag til forbedringer i UML-modellen.
          </DialogDescription>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <div
              role="radiogroup"
              aria-label="Alvorlighetsgrad"
              className="flex overflow-hidden rounded-sm border border-border"
            >
              {FILTRE.map((valg) => {
                const antall = merknaderMed(valg).length;
                return (
                  <button
                    key={valg}
                    type="button"
                    role="radio"
                    aria-checked={valg === (fokusNummer === null ? filter : "Alle")}
                    onClick={() => {
                      setFilter(valg);
                      /* Et valgt filter gjelder foran merknaden vinduet åpnet på. */
                      onÅpen(true);
                    }}
                    className={`border-r border-border px-3 py-1.5 text-xs font-semibold last:border-r-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring ${
                      valg === filter
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                    }`}
                  >
                    {valg} <span className="font-mono font-normal">{antall}</span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={kopier}
              className="ml-auto flex items-center gap-2 rounded-sm border border-border bg-secondary px-3 py-1.5 text-xs font-semibold text-foreground hover:border-primary focus-visible:outline-2 focus-visible:outline-ring"
            >
              <ClipboardCopy className="size-4" aria-hidden />
              Kopier som Markdown
            </button>
          </div>
        </DialogHeader>
        <ol className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-4">
          {viste.map((merknad) => (
            <li
              key={merknad.nummer}
              ref={
                merknad.nummer === fokusNummer
                  ? (element) => element?.scrollIntoView({ block: "center" })
                  : undefined
              }
              aria-current={merknad.nummer === fokusNummer ? "true" : undefined}
              className={`rounded-sm border bg-card ${
                merknad.nummer === fokusNummer ? "border-(--spot) ring-2 ring-(--spot)" : "border-border"
              }`}
            >
              <div className="flex items-start gap-3 border-b border-border px-4 py-3">
                <span className="mt-0.5 font-mono text-sm font-bold text-muted-foreground">
                  {merknad.nummer}
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-semibold leading-snug text-foreground">
                    <Kodetekst tekst={merknad.tittel} />
                  </h3>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">{merknad.pakke}</p>
                </div>
                <span
                  className={`shrink-0 rounded-sm border px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider ${ALVORLIGHETSFARGE[merknad.alvorlighet]}`}
                >
                  {merknad.alvorlighet}
                </span>
              </div>
              <dl className="grid grid-cols-[11rem_minmax(0,1fr)] gap-x-4 gap-y-2 px-4 py-3 text-[13px] leading-relaxed">
                <dt className="font-semibold text-muted-foreground">Avvik i utkastet</dt>
                <dd className="text-foreground">
                  <Kodetekst tekst={merknad.avvik} />
                </dd>
                <dt className="font-semibold text-muted-foreground">Håndtering i prototypen</dt>
                <dd className="text-foreground">
                  <Kodetekst tekst={merknad.håndtering} />
                </dd>
                <dt className="font-semibold text-muted-foreground">Anbefaling til UML</dt>
                <dd className="text-foreground">
                  <Kodetekst tekst={merknad.anbefaling} />
                </dd>
              </dl>
            </li>
          ))}
        </ol>
      </DialogContent>
    </Dialog>
  );
}
