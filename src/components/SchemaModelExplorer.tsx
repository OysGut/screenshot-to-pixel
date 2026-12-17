import { DummyText } from "@/components/DummyText";
import {
  ArrowRight,
  Columns2,
  Crosshair,
  Maximize,
  TriangleAlert,
  Workflow,
  X,
} from "lucide-react";
import { Diagramlerret } from "@/components/schema/Diagramlerret";
import { Switch } from "@/components/ui/switch";
import {
  useSchemaExplorer,
  type ModelViewMode,
  type NotationMode,
} from "@/context/SchemaExplorerContext";
import { DIAGRAMFARGE, DIAGRAMNAVN, elementinfo, finnDiagram, finnEntitet, fokussti } from "@/data/schemaGraph";
import { eksempelFor } from "@/lib/skjemautforsker";
import type { Register } from "@/lib/situasjonsbilde";
import type { Scenario } from "@/types/geografiskeHendelser";

const BREDDE: Record<ModelViewMode, string> = { closed: "0%", split: "50%", fullscreen: "100%" };

const NOTASJONER: readonly { id: NotationMode; navn: string }[] = [
  { id: "uml", navn: "UML / SOSI" },
  { id: "fag", navn: "Fagvisning" },
];

const segment = (aktiv: boolean) =>
  `flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring ${
    aktiv
      ? "bg-foreground/15 text-foreground"
      : "text-muted-foreground hover:bg-foreground/8 hover:text-foreground"
  }`;

/** Stripen nederst i modellpanelet: definisjon, antall forekomster og en levende eksempelverdi. */
function Kontekststripe({ scenario, register }: { scenario: Scenario; register: Register }) {
  const {
    schemaFocus,
    matchingInstanceIds,
    activeInstanceId,
    modelViewMode,
    setModelViewMode,
    liveObject,
    focusFromModel,
    clearSchemaFocus,
  } = useSchemaExplorer();
  const info = schemaFocus ? elementinfo(schemaFocus) : null;

  if (!schemaFocus || !info) {
    return (
      <footer className="flex shrink-0 items-center gap-2 border-t border-foreground/10 bg-panel/70 px-4 py-2.5 text-xs text-muted-foreground backdrop-blur-md">
        <Crosshair className="size-3.5 shrink-0 text-(--spot)" aria-hidden />
        {liveObject ? (
          <p data-testid="live-objekt" className="min-w-0">
            Valgt i løsningen:{" "}
            <span className="font-semibold text-foreground">
              <DummyText text={liveObject.tittel} />
            </span>{" "}
            <code className="font-mono text-(--spot)">
              {finnEntitet(liveObject.entityId)?.pakke}::{liveObject.entityId}
            </code>{" "}
            – verdiene vises live på radene i boksene.
          </p>
        ) : (
          "Klikk på en klasse, egenskap, restriksjon eller kodeverdi for å se hvor den brukes i kartet og løsningen."
        )}
      </footer>
    );
  }

  const antall = matchingInstanceIds.length;
  const eksempel = eksempelFor(scenario, register, schemaFocus, activeInstanceId);
  const kodeinfo =
    schemaFocus.codeListId && schemaFocus.codeValue
      ? elementinfo({ entityId: schemaFocus.codeListId, codeValue: schemaFocus.codeValue })
      : null;
  return (
    <footer
      aria-label="Valgt element i datamodellen"
      className="shrink-0 border-t border-(--spot)/40 bg-panel/80 px-4 py-2.5 backdrop-blur-md animate-in fade-in slide-in-from-bottom-2 duration-300"
    >
      <div className="flex items-start gap-3">
        <Crosshair className="mt-0.5 size-4 shrink-0 text-(--spot)" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-baseline gap-x-2">
            <code className="font-mono text-[13px] font-semibold text-foreground">
              {fokussti(schemaFocus)}
            </code>
            <span className="text-xs text-muted-foreground">{info.fagNavn}</span>
            {info.schemaNoteId !== undefined && (
              <span className="flex items-center gap-1 text-[11px] font-semibold text-varsel">
                <TriangleAlert className="size-3" aria-hidden />
                Skjema-merknad {info.schemaNoteId}
              </span>
            )}
          </p>
          <p className="mt-0.5 text-xs leading-snug text-foreground/85">{info.definisjon}</p>
          {kodeinfo && schemaFocus.codeListId && (
            <p data-testid="kodeverdi-i-fokus" className="mt-0.5 text-xs leading-snug text-foreground/85">
              <code className="font-mono font-semibold text-(--spot)">
                {schemaFocus.codeListId} = {schemaFocus.codeValue}
              </code>{" "}
              <span className="font-semibold">{kodeinfo.fagNavn}:</span> {kodeinfo.definisjon}
            </p>
          )}
          <p className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-[11px] text-muted-foreground">
            <span data-testid="antall-forekomster">
              <span className="font-mono font-semibold text-foreground">{antall}</span>{" "}
              {antall === 1 ? "forekomst" : "forekomster"} i det aktive scenariet
            </span>
            {schemaFocus.liveValue ? (
              <span data-testid="live-verdi" className="min-w-0">
                Verdi i løsningen
                {liveObject ? (
                  <>
                    {" "}
                    på «<DummyText text={liveObject.tittel} />»
                  </>
                ) : null}
                :{" "}
                <code className="font-mono font-semibold text-json-tekst">
                  <DummyText text={schemaFocus.liveValue} />
                </code>
              </span>
            ) : eksempel && (
              <span data-testid="eksempelverdi" className="min-w-0">
                {eksempel.verdi !== null ? "Verdi på" : "Eksempel:"} «{eksempel.fra}»
                {eksempel.verdi !== null && (
                  <>
                    :{" "}
                    <code className="font-mono font-semibold text-json-tekst">
                      {eksempel.verdi}
                    </code>
                  </>
                )}
              </span>
            )}
          </p>
        </div>
        {modelViewMode === "fullscreen" && (
          <button
            type="button"
            onClick={() => {
              setModelViewMode("split");
              focusFromModel(schemaFocus);
            }}
            className="gh-glodknapp flex shrink-0 items-center gap-1.5 self-center rounded-md px-3 py-2 text-xs font-bold"
          >
            Vis hvor dette brukes (50/50 Split)
            <ArrowRight className="size-3.5" aria-hidden />
          </button>
        )}
        <button
          type="button"
          onClick={clearSchemaFocus}
          aria-label="Lukk fokus"
          className="shrink-0 rounded-sm p-1 text-muted-foreground hover:bg-foreground/10 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
    </footer>
  );
}

export function SchemaModelExplorer({
  scenario,
  register,
}: {
  scenario: Scenario;
  register: Register;
}) {
  const {
    modelViewMode,
    setModelViewMode,
    activePackage,
    setActivePackage,
    notationMode,
    setNotationMode,
    showFellesegenskaper,
    setShowFellesegenskaper,
  } = useSchemaExplorer();
  const åpen = modelViewMode !== "closed";

  return (
    <aside
      aria-label="Datamodell"
      aria-hidden={!åpen}
      style={{ width: BREDDE[modelViewMode] }}
      className={`shrink-0 overflow-hidden transition-[width] duration-300 ease-out ${
        åpen ? "border-l border-foreground/15" : ""
      }`}
    >
      {åpen && (
        <div className="flex h-full min-w-[520px] flex-col bg-(--modell-bak)">
          <header className="shrink-0 border-b border-foreground/10 bg-panel/70 backdrop-blur-md">
            <div className="flex items-center gap-2 px-3 pt-2">
              <Workflow className="size-4 shrink-0 text-(--spot)" aria-hidden />
              <h2 className="mr-auto truncate text-[13px] font-semibold tracking-wide text-foreground">
                Datamodell
                <span className="ml-2 font-mono text-[10.5px] font-normal text-muted-foreground">
                  Geografiske hendelser · SOSI/UML
                </span>
              </h2>
              <div
                role="group"
                aria-label="Visning av datamodellen"
                className="flex shrink-0 overflow-hidden rounded-md border border-foreground/15"
              >
                <button
                  type="button"
                  aria-pressed={modelViewMode === "split"}
                  onClick={() => setModelViewMode("split")}
                  className={segment(modelViewMode === "split")}
                >
                  <Columns2 className="size-3.5" aria-hidden />
                  50/50 Split
                </button>
                <button
                  type="button"
                  aria-pressed={modelViewMode === "fullscreen"}
                  onClick={() => setModelViewMode("fullscreen")}
                  className={`${segment(modelViewMode === "fullscreen")} border-x border-foreground/15`}
                >
                  <Maximize className="size-3.5" aria-hidden />
                  Fullskjerm
                </button>
                <button
                  type="button"
                  onClick={() => setModelViewMode("closed")}
                  className={segment(false)}
                >
                  <X className="size-3.5" aria-hidden />
                  Lukk
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-3 pb-1.5 pt-2">
              <div
                role="radiogroup"
                aria-label="Notasjon"
                className="flex overflow-hidden rounded-md border border-foreground/15"
              >
                {NOTASJONER.map((valg) => (
                  <button
                    key={valg.id}
                    type="button"
                    role="radio"
                    aria-checked={notationMode === valg.id}
                    onClick={() => setNotationMode(valg.id)}
                    className={segment(notationMode === valg.id)}
                  >
                    {valg.navn}
                  </button>
                ))}
              </div>
              <label
                htmlFor="vis-fellesegenskaper"
                className="flex items-center gap-2 text-[11px] font-semibold text-muted-foreground"
              >
                <Switch
                  id="vis-fellesegenskaper"
                  checked={showFellesegenskaper}
                  onCheckedChange={setShowFellesegenskaper}
                />
                Fellesegenskaper
              </label>
            </div>

            <div role="tablist" aria-label="Pakker" className="flex gap-0.5 overflow-x-auto px-2">
              {DIAGRAMNAVN.map((navn) => {
                const aktiv = navn === activePackage;
                return (
                  <button
                    key={navn}
                    type="button"
                    role="tab"
                    aria-selected={aktiv}
                    onClick={() => setActivePackage(navn)}
                    style={{ "--pk": `var(${DIAGRAMFARGE[navn]})` } as React.CSSProperties}
                    className={`flex shrink-0 items-center gap-1.5 border-b-2 px-2.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring ${
                      aktiv
                        ? "border-(--pk) text-foreground"
                        : "border-transparent text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <span
                      className={`size-2 rounded-full bg-(--pk) transition-opacity ${aktiv ? "" : "opacity-50"}`}
                    />
                    {navn}
                  </button>
                );
              })}
            </div>
          </header>

          <Diagramlerret
            key={activePackage}
            diagram={finnDiagram(activePackage)}
            scenario={scenario}
          />
          <Kontekststripe scenario={scenario} register={register} />
        </div>
      )}
    </aside>
  );
}
