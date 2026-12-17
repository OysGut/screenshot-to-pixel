import { DummyText } from "@/components/DummyText";
import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { POSISJONSKVALITET, TYPE_OBJECT, etikett } from "@/data/codelists";
import { observasjonerFor, observasjonskilde } from "@/lib/observasjonskjede";
import type { Objekt, Scenario } from "@/types/geografiskeHendelser";
import {
  OBSERVASJONSNØKKEL,
  SchemaSymbol,
  objektnøkkel,
  tonetBakgrunn,
} from "@/utils/symbolMapper";

interface ObjektlisteProps {
  scenario: Scenario;
  valgtId: string | null;
  onFokus: (id: string) => void;
}

const valgtklasse = (valgt: boolean) => (valgt ? "bg-accent" : "bg-card hover:bg-secondary");
const fokusring =
  "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring";

export function Objektliste({ scenario, valgtId, onFokus }: ObjektlisteProps) {
  const [lukket, setLukket] = useState<readonly string[]>([]);
  const iGruppe = new Set(scenario.objektgrupper.flatMap((g) => g.objektIds));
  const øvrige = scenario.objekter.filter((o) => !iGruppe.has(o.identifikasjon.lokalId));

  const objektkort = (objekt: Objekt, medObservasjoner: boolean) => {
    const id = objekt.identifikasjon.lokalId;
    const observasjoner = observasjonerFor(scenario, objekt);
    return (
      <li key={id}>
        <button
          type="button"
          onClick={() => onFokus(id)}
          aria-current={id === valgtId ? "true" : undefined}
          className={`grid w-full grid-cols-[auto_minmax(0,1fr)] gap-2.5 px-3 py-2 text-left ${valgtklasse(id === valgtId)} ${fokusring}`}
        >
          <SchemaSymbol
            {...objektnøkkel(objekt)}
            size={28}
            bakgrunn={tonetBakgrunn("--kart-objekt")}
            kant="var(--kart-objekt)"
            className="mt-0.5"
          />
          <span className="min-w-0">
            <span className="block text-[13px] font-semibold leading-snug text-foreground">
              <DummyText text={objekt.kommentar ?? etikett(TYPE_OBJECT, objekt.typeObjekt)} />
            </span>
            <span className="mt-1 flex flex-wrap items-center gap-1 text-[11px] leading-none">
              <span className="rounded-sm bg-secondary px-1.5 py-0.5 font-semibold text-foreground">
                <span className="font-mono font-normal text-muted-foreground">typeObjekt: </span>
                {etikett(TYPE_OBJECT, objekt.typeObjekt).toLowerCase()}
              </span>
              <span className="rounded-sm border border-border px-1.5 py-0.5 text-foreground">
                <span className="font-mono font-semibold text-primary">/posisjonskvalitet: </span>
                {etikett(POSISJONSKVALITET, objekt.posisjonskvalitet).toLowerCase()}
              </span>
              <span className="rounded-sm border border-border px-1.5 py-0.5 text-muted-foreground">
                {observasjoner.length}{" "}
                {observasjoner.length === 1 ? "observasjon" : "observasjoner"}
              </span>
            </span>
          </span>
        </button>
        {medObservasjoner && (
          <ul className="border-t border-border">
            {observasjoner.map((observasjon) => {
              const observasjonId = observasjon.identifikasjon.lokalId;
              const kilde = observasjonskilde(scenario, observasjon);
              return (
                <li key={observasjonId}>
                  <button
                    type="button"
                    onClick={() => onFokus(observasjonId)}
                    className={`flex w-full items-center gap-2 py-1.5 pl-8 pr-3 text-left ${valgtklasse(observasjonId === valgtId)} ${fokusring}`}
                  >
                    <SchemaSymbol {...OBSERVASJONSNØKKEL} size={18} kant="var(--kart-objekt)" />
                    <span className="min-w-0 flex-1 truncate text-[11px] text-foreground">
                      <span className="font-mono text-muted-foreground">Observasjon ← </span>
                      <DummyText text={kilde.etikett} />
                    </span>
                    <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                      {observasjon.posisjonskvalitet ?? "ikkeSatt"}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </li>
    );
  };

  return (
    <div>
      <h2 className="px-4 pb-2 pt-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        Objektgrupper
      </h2>
      {scenario.objektgrupper.map((gruppe) => {
        const åpen = !lukket.includes(gruppe.id);
        const medlemmer = scenario.objekter.filter((o) =>
          gruppe.objektIds.includes(o.identifikasjon.lokalId),
        );
        const Pil = åpen ? ChevronDown : ChevronRight;
        return (
          <section key={gruppe.id} className="mx-3 mb-3 rounded-sm border border-border">
            <div
              className={`flex items-stretch ${gruppe.id === valgtId ? "bg-accent" : "bg-secondary"}`}
            >
              <button
                type="button"
                aria-expanded={åpen}
                aria-label={`${åpen ? "Skjul" : "Vis"} objektene i ${gruppe.navn}`}
                onClick={() =>
                  setLukket((forrige) =>
                    åpen ? [...forrige, gruppe.id] : forrige.filter((id) => id !== gruppe.id),
                  )
                }
                className={`px-2 text-muted-foreground hover:text-foreground ${fokusring}`}
              >
                <Pil className="size-4" aria-hidden />
              </button>
              <button
                type="button"
                onClick={() => onFokus(gruppe.id)}
                className={`min-w-0 flex-1 py-2 pr-3 text-left hover:bg-accent ${fokusring}`}
              >
                <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-primary">
                  Objektgruppe
                </span>
                <span className="block text-sm font-semibold leading-snug text-foreground">
                  <DummyText text={gruppe.navn} />
                </span>
                <span className="block text-[11px] text-muted-foreground">
                  {medlemmer.length} objekter
                </span>
              </button>
            </div>
            {åpen && (
              <ul className="divide-y divide-border border-t border-border">
                {medlemmer.map((o) => objektkort(o, false))}
              </ul>
            )}
          </section>
        );
      })}

      <h2 className="px-4 pb-2 pt-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        Øvrige observerte objekter
      </h2>
      {øvrige.length > 0 ? (
        <ul className="mx-3 divide-y divide-border rounded-sm border border-border">
          {øvrige.map((o) => objektkort(o, true))}
        </ul>
      ) : (
        <p className="mx-3 rounded-sm border border-border bg-card px-3 py-2 text-xs text-muted-foreground">
          Alle objekter inngår i en objektgruppe.
        </p>
      )}
    </div>
  );
}
