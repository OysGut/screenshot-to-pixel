import { DummyText } from "@/components/DummyText";
import type { ReactNode } from "react";
import {
  ArrowUp,
  Droplet,
  Focus,
  Plus,
  Radar,
  ScanLine,
  ShieldCheck,
  Wind,
  Workflow,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { SchemaSpotlight } from "@/components/SchemaSpotlight";
import { Switch } from "@/components/ui/switch";
import { useSchemaExplorer } from "@/context/SchemaExplorerContext";
import { SCENARIOTID } from "@/data/ringerikeScenario";
import { AKTØRFARGE, PERSPEKTIVER, formaterTid, type Perspektiv } from "@/lib/situasjonsbilde";
import { fargevariabel } from "./Merker";

interface ToppfeltProps {
  perspektiv: Perspektiv;
  onPerspektiv: (perspektiv: Perspektiv) => void;
  fremhevEgenEtat: boolean;
  onFremhevEgenEtat: (på: boolean) => void;
  øvelse: string | null;
  onRegistrer: () => void;
  onAdmin: () => void;
  /** Det operative søkefeltet. */
  søk: ReactNode;
  /** Ren operativ modus: prototypeknappene (Datamodell, Skjema-røntgen, Admin) skjules. */
  renModus: boolean;
  onAvsluttRenModus: () => void;
  vær: {
    panelÅpent: boolean;
    /** Kort oppsummering når minst ett værlag er på. retning er dit vinden blåser, i grader. */
    sammendrag: { type: "nedbør" | "vind"; tekst: string; retning: number } | null;
    onVeksle: () => void;
  };
}

export function Toppfelt({
  perspektiv,
  onPerspektiv,
  fremhevEgenEtat,
  onFremhevEgenEtat,
  øvelse,
  onRegistrer,
  onAdmin,
  søk,
  renModus,
  onAvsluttRenModus,
  vær,
}: ToppfeltProps) {
  const { erAdmin } = useAuth();
  const etatValgt = perspektiv !== "felles";
  const { modelViewMode, setModelViewMode, xrayMode, setXrayMode } = useSchemaExplorer();
  const toppknapp =
    "flex shrink-0 items-center gap-1.5 rounded-sm border px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
  return (
    <header className="relative z-30 shrink-0">
      {øvelse && (
        <SchemaSpotlight
          anchorId="øvelsesbanner"
          label="Øvelsesbanneret"
          className="gh-spotlight-inni"
          xray={{
            tekst: "Hendelse.øvelse : Boolean",
            mål: { entityId: "Hendelse", attributeName: "øvelse" },
          }}
        >
          <div role="alert" className="ovelsesstriper flex items-center justify-center px-4 py-2">
            <p className="flex flex-wrap items-center justify-center gap-x-3 rounded-sm bg-varsel-svart px-4 py-1 text-center text-sm font-bold tracking-widest text-varsel">
              <span>ØVELSE · ØVELSE · ØVELSE</span>
              <span className="font-medium tracking-normal text-foreground">
                <DummyText text={øvelse} />
              </span>
            </p>
          </div>
        </SchemaSpotlight>
      )}
      <div className="flex h-14 items-center gap-4 border-b border-border bg-panel px-4 max-[1500px]:gap-2.5">
        <div className="flex min-w-0 shrink items-center gap-3">
          <span
            title="Geografiske hendelser – Felles situasjonsbilde"
            className="grid size-8 shrink-0 place-items-center rounded-sm bg-primary text-primary-foreground"
          >
            <Radar className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 max-[1700px]:sr-only">
            <h1 className="truncate text-sm font-semibold tracking-wide text-foreground">
              Geografiske hendelser – Felles situasjonsbilde
            </h1>
            <p className="truncate font-mono text-[11px] text-muted-foreground">
              Ringerike · situasjon per {formaterTid(SCENARIOTID)}
            </p>
          </div>
        </div>

        {søk}

        <button
          type="button"
          onClick={onRegistrer}
          className="flex shrink-0 items-center gap-1.5 rounded-sm bg-primary px-3.5 py-2 text-sm font-bold text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <Plus className="size-4" strokeWidth={3} aria-hidden />
          Registrer
        </button>

        {!renModus && (
        <>
        <button
          type="button"
          onClick={() => setModelViewMode(modelViewMode === "closed" ? "split" : "closed")}
          aria-pressed={modelViewMode !== "closed"}
          title="Datamodell: vis SOSI/UML-modellen ved siden av kartet"
          className={`${toppknapp} ${
            modelViewMode !== "closed"
              ? "border-(--spot) bg-(--spot)/15 text-foreground"
              : "border-border text-foreground hover:border-(--spot)"
          }`}
        >
          <Workflow className="size-4 text-(--spot)" aria-hidden />
          <span className="max-[1450px]:sr-only">Datamodell</span>
        </button>
        <button
          type="button"
          onClick={() => setXrayMode(!xrayMode)}
          aria-pressed={xrayMode}
          aria-keyshortcuts="X"
          title="Vis skjemaet oppå kart og paneler (hurtigtast X)"
          className={`${toppknapp} ${
            xrayMode
              ? "gh-xray-knapp border-(--spot) bg-(--spot) text-varsel-svart"
              : "border-border text-foreground hover:border-(--spot)"
          }`}
        >
          <ScanLine className={`size-4 ${xrayMode ? "" : "text-(--spot)"}`} aria-hidden />
          <span className="max-[1450px]:sr-only">Skjema-røntgen</span>
          <span className="text-[10px] font-bold uppercase">{xrayMode ? "På" : "Av"}</span>
          <kbd
            className={`rounded-sm border px-1 font-mono text-[10px] font-bold leading-4 ${
              xrayMode ? "border-varsel-svart/50" : "border-border text-muted-foreground"
            }`}
          >
            X
          </kbd>
        </button>
        </>
        )}
        <button
          type="button"
          onClick={vær.onVeksle}
          aria-pressed={vær.panelÅpent}
          title="Vis eller skjul værpanelet"
          className={`${toppknapp} ${
            vær.panelÅpent || vær.sammendrag
              ? "border-foreground/50 bg-foreground/10 text-foreground"
              : "border-border text-foreground hover:border-foreground/50"
          }`}
        >
          <Wind className="size-4 text-muted-foreground" aria-hidden />
          Vær
          {vær.sammendrag && (
            <span
              data-testid="vaersammendrag"
              className="flex items-center gap-1 border-l border-foreground/25 pl-2 font-mono text-[11px] font-semibold"
            >
              {vær.sammendrag.type === "nedbør" ? (
                <Droplet className="size-3.5 text-(--vaer-nedbor-kurve)" aria-hidden />
              ) : (
                <ArrowUp
                  className="size-3.5 transition-transform duration-500"
                  style={{ transform: `rotate(${vær.sammendrag.retning}deg)` }}
                  aria-hidden
                />
              )}
              {vær.sammendrag.tekst}
            </span>
          )}
        </button>

        <div className="ml-auto flex items-center gap-2">
          <label
            htmlFor="fremhev-egen-etat"
            title={etatValgt ? "Fremhev egen etat i kartet" : "Velg en etat for å fremheve den i kartet"}
            className={`mr-2 flex shrink-0 items-center gap-2 whitespace-nowrap text-xs font-medium ${etatValgt ? "text-foreground" : "text-muted-foreground"}`}
          >
            <Switch
              id="fremhev-egen-etat"
              checked={etatValgt && fremhevEgenEtat}
              disabled={!etatValgt}
              onCheckedChange={onFremhevEgenEtat}
            />
            <span className="max-[1450px]:sr-only">
              Fremhev egen etat<span className="max-[2100px]:sr-only"> i kartet</span>
            </span>
          </label>
          <span
            id="perspektiv-etikett"
            className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground max-[1800px]:sr-only"
          >
            Aktørperspektiv
          </span>
          <SchemaSpotlight
            anchorId="perspektivvelger"
            label="Perspektivvelgeren"
            xray={{ tekst: "«dataType» AktørPerspektiv", mål: { entityId: "AktørPerspektiv" } }}
          >
            <div
              role="radiogroup"
              aria-labelledby="perspektiv-etikett"
              className="flex overflow-hidden rounded-sm border border-border"
            >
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
                    className={`flex items-center gap-1.5 border-b-[3px] border-r border-r-border px-3 py-1.5 text-xs font-semibold whitespace-nowrap last:border-r-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring max-[1450px]:px-2 ${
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
          </SchemaSpotlight>
          {renModus ? (
            <button
              type="button"
              onClick={onAvsluttRenModus}
              title="Ren operativ modus er på. Klikk for å vise prototypeknappene og kartverktøyene igjen (H)."
              aria-label="Avslutt ren operativ modus"
              className="ml-1 flex shrink-0 items-center rounded-sm border border-transparent px-2 py-2 text-muted-foreground/70 hover:border-border hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <Focus className="size-4" aria-hidden />
            </button>
          ) : (
          <button
            type="button"
            onClick={onAdmin}
            title={erAdmin ? "Admin – innlogget som administrator" : "Admin"}
            className="relative ml-1 flex shrink-0 items-center gap-1.5 rounded-sm border border-transparent px-2 py-2 text-xs font-medium text-muted-foreground hover:border-border hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <ShieldCheck className="size-4" aria-hidden />
            <span className="max-[1500px]:sr-only">Admin</span>
            {erAdmin && (
              <span
                role="img"
                aria-label="Innlogget som administrator"
                className="absolute right-0.5 top-0.5 size-2 rounded-full bg-admin"
              />
            )}
          </button>
          )}
        </div>
      </div>
    </header>
  );
}
