import { DummyText } from "@/components/DummyText";
import {
  ArrowLeftRight,
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  TriangleAlert,
} from "lucide-react";
import { Fragment, useEffect, useRef, type CSSProperties } from "react";
import { Merknadsinnhold } from "./Klassekort";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useSchemaExplorer } from "@/context/SchemaExplorerContext";
import {
  PAKKEFARGE,
  brukAv,
  finnEntitet,
  fokussti,
  type SchemaEntity,
  type Skjemamål,
} from "@/data/schemaGraph";
import {
  aktivRestriksjon,
  arvekjede,
  avstamning,
  nabolag,
  nøkkelverdier,
  type Liveobjekt,
  type Nabo,
} from "@/lib/nabolag";
import type { Register } from "@/lib/situasjonsbilde";
import { treffFor } from "@/lib/skjemautforsker";
import type { Scenario } from "@/types/geografiskeHendelser";

const STEREOTYPE = { FeatureType: "«FeatureType»", dataType: "«dataType»", CodeList: "«CodeList»" };

const pakkestil = (entitet: SchemaEntity | undefined) =>
  ({ "--pk": `var(${PAKKEFARGE[entitet?.pakke ?? "Fellesegenskaper"]})` }) as CSSProperties;

/** Om et element i skjemaet beskriver det valgte objektet: klassen, en superklasse eller en type den bruker. */
function gjelder(entityId: string, live: Liveobjekt, dybde = 0): boolean {
  if (arvekjede(live.entityId).some((e) => e.id === entityId)) return true;
  if (dybde > 1) return false;
  return brukAv(entityId).some((bruk) => gjelder(bruk.entitet.id, live, dybde + 1));
}

const hodeknapp =
  "flex shrink-0 items-center gap-1 rounded-sm border border-foreground/15 px-2 py-1 text-[11px] font-semibold text-foreground hover:border-(--spot) hover:bg-(--spot)/15 focus-visible:outline-2 focus-visible:outline-ring";

function Nabochip({ nabo, onVelg }: { nabo: Nabo; onVelg: (id: string) => void }) {
  return (
    <button
      type="button"
      onClick={() => onVelg(nabo.id)}
      style={pakkestil(finnEntitet(nabo.klasse))}
      className="gh-linse-nabo"
      title={`Gå til ${nabo.klasse}: ${nabo.tittel}`}
    >
      <span className="font-mono text-[10px] text-muted-foreground">
        <span className="text-foreground">{nabo.symbol}</span> {nabo.rolle}
        {nabo.multiplisitet ? ` (${nabo.multiplisitet})` : ""} →
      </span>
      <span className="min-w-0 truncate text-[11.5px]">
        <span className="font-mono font-semibold text-(--pk)">{nabo.klasse}</span>
        <span className="text-foreground">
          : <DummyText text={nabo.tittel} />
        </span>
        {nabo.videre && (
          <span className="text-muted-foreground">
            {" "}
            → <DummyText text={nabo.videre} />
          </span>
        )}
      </span>
    </button>
  );
}

interface NabolagslinseProps {
  scenario: Scenario;
  register: Register;
  /** Velger objektet, flyr kartet dit og oppdaterer detaljpanelet. */
  onVelg: (id: string) => void;
  onMinimer: () => void;
  /** Melder høyden, slik at kartkontrollene kan stå over linsen. */
  onHøyde: (høyde: number) => void;
}

/**
 * Svevende linse nederst i kartet i røntgen-modus: arvekjeden, eieren, det valgte objektet med
 * nøkkelverdier, naboene det kan surfes videre til, og utledningskjeden for utledede felt.
 */
export function Nabolagslinse({
  scenario,
  register,
  onVelg,
  onMinimer,
  onHøyde,
}: NabolagslinseProps) {
  const { liveObject, schemaFocus, focusFromUI, openModelAt } = useSchemaExplorer();
  const element = useRef<HTMLElement>(null);
  const meld = useRef(onHøyde);
  meld.current = onHøyde;

  useEffect(() => {
    const el = element.current;
    if (!el) return;
    const observatør = new ResizeObserver(() => meld.current(el.offsetHeight));
    observatør.observe(el);
    return () => {
      observatør.disconnect();
      meld.current(0);
    };
  }, []);

  const uiFokus = schemaFocus?.source === "ui" ? schemaFocus : null;
  const live =
    liveObject && (!uiFokus || gjelder(uiFokus.entityId, liveObject)) ? liveObject : null;
  const entitet = finnEntitet(live?.entityId ?? uiFokus?.entityId ?? "");
  const mål: Skjemamål | null = uiFokus ?? (live ? { entityId: live.entityId } : null);

  if (!entitet || !mål) {
    return (
      <section ref={element} aria-label="Live Nabolags-linse" className="gh-linse px-4 py-3">
        <div className="flex items-center gap-3">
          <p className="min-w-0 flex-1 text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">Live Nabolags-linse. </span>
            Klikk på et objekt i kartet eller på et skjemamerke for å se klassen, naboene og
            utledningen.
          </p>
          <button type="button" onClick={onMinimer} className={hodeknapp}>
            <ChevronDown className="size-3.5" aria-hidden />
            Minimer
          </button>
        </div>
      </section>
    );
  }

  const kjede = arvekjede(entitet.id);
  const merknad =
    entitet.schemaNoteId ?? kjede.find((e) => e.schemaNoteId !== undefined)?.schemaNoteId;
  const omgivelser = live ? nabolag(scenario, register, live.id) : { eiere: [], naboer: [] };
  const verdier = live ? nøkkelverdier(live.entityId, live.data) : [];
  const restriksjon = live ? aktivRestriksjon(live.entityId, live.data) : null;
  const utledning = live ? avstamning(scenario, live.id, uiFokus?.attributeName) : null;
  const forekomster = live ? [] : treffFor(scenario, { entityId: entitet.id });

  return (
    <section
      ref={element}
      aria-label="Live Nabolags-linse"
      style={pakkestil(entitet)}
      className="gh-linse"
    >
      <header className="flex flex-wrap items-center gap-x-2 gap-y-1.5 border-b border-foreground/10 px-3 py-2">
        <nav
          aria-label="Arvekjede"
          className="flex min-w-0 items-center gap-1 font-mono text-[11.5px]"
        >
          {kjede.map((ledd, indeks) => {
            const sist = indeks === kjede.length - 1;
            return (
              <Fragment key={ledd.id}>
                {indeks > 0 && (
                  <ChevronRight className="size-3 shrink-0 text-muted-foreground" aria-hidden />
                )}
                <button
                  type="button"
                  onClick={() => focusFromUI({ entityId: ledd.id })}
                  style={pakkestil(ledd)}
                  aria-current={sist ? "true" : undefined}
                  className={`truncate rounded-sm px-1 py-0.5 hover:bg-foreground/10 focus-visible:outline-2 focus-visible:outline-ring ${
                    sist ? "font-bold text-(--pk)" : "text-muted-foreground"
                  } ${ledd.abstrakt ? "italic" : ""}`}
                >
                  {ledd.umlName}
                </button>
              </Fragment>
            );
          })}
        </nav>
        {merknad !== undefined && (
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="flex shrink-0 items-center gap-1 rounded-full border border-varsel/60 bg-varsel/10 px-2 py-0.5 text-[10.5px] font-semibold text-varsel hover:bg-varsel/20 focus-visible:outline-2 focus-visible:outline-ring"
              >
                <TriangleAlert className="size-3" aria-hidden />
                Skjema-merknad
              </button>
            </PopoverTrigger>
            <PopoverContent
              side="top"
              align="start"
              className="w-96 rounded-sm p-3 text-xs leading-relaxed"
            >
              <Merknadsinnhold nummer={merknad} />
            </PopoverContent>
          </Popover>
        )}
        <div className="ml-auto flex items-center gap-1.5">
          <button type="button" onClick={() => openModelAt("split", mål)} className={hodeknapp}>
            Åpne i 50/50 Datamodell
            <ArrowLeftRight className="size-3.5" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => openModelAt("fullscreen", mål)}
            className={hodeknapp}
          >
            Fullskjerm UML
            <ArrowUpRight className="size-3.5" aria-hidden />
          </button>
          <button
            type="button"
            onClick={onMinimer}
            title="Minimer linsen og vis tidslinjen"
            className={hodeknapp}
          >
            <ChevronDown className="size-3.5" aria-hidden />
            Minimer
          </button>
        </div>
      </header>

      <div className="grid grid-cols-[minmax(0,0.9fr)_minmax(230px,1.1fr)_minmax(0,1.5fr)] items-stretch gap-0 px-3 py-2.5">
        <div className="flex min-w-0 flex-col justify-center gap-1.5 pr-3">
          <p className="text-[9.5px] font-semibold uppercase tracking-wider text-muted-foreground">
            Eier / kilde
          </p>
          {omgivelser.eiere.length > 0 ? (
            omgivelser.eiere.map((nabo) => (
              <Nabochip key={`${nabo.id}-${nabo.rolle}`} nabo={nabo} onVelg={onVelg} />
            ))
          ) : (
            <p className="rounded-sm border border-dashed border-foreground/15 px-2 py-1.5 text-[11px] text-muted-foreground">
              {live?.data["hendelseId"] === null
                ? "Fri ressurs – ikke knyttet til hendelse (0..1)"
                : live
                  ? "Ingen eier – toppnivå i skjemaet"
                  : entitet.definisjon}
            </p>
          )}
        </div>

        <article data-testid="linse-aktiv" className="gh-linse-kort">
          <p className="font-mono text-[9.5px] leading-4 text-(--pk)">
            {STEREOTYPE[entitet.type]} {entitet.pakke}::{entitet.umlName}
          </p>
          <h3 className="truncate text-[13px] font-bold leading-5 text-foreground">
            {live ? <DummyText truncate text={live.tittel} /> : fokussti(mål)}
          </h3>
          {live ? (
            <dl className="mt-1 space-y-0.5">
              {verdier.map((verdi) => (
                <div key={verdi.navn} className="flex items-baseline justify-between gap-2">
                  <dt className="min-w-0 truncate font-mono text-[10.5px] text-muted-foreground">
                    {verdi.mål ? (
                      <button
                        type="button"
                        onClick={() => verdi.mål && focusFromUI(verdi.mål)}
                        className="hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        {verdi.navn}
                      </button>
                    ) : (
                      verdi.navn
                    )}
                  </dt>
                  <dd className="gh-kort-verdi shrink-0">
                    <DummyText truncate text={verdi.verdi} />
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
              {forekomster.length} {forekomster.length === 1 ? "forekomst" : "forekomster"} i
              det aktive scenariet.
            </p>
          )}
          {restriksjon && (
            <button
              type="button"
              onClick={() => focusFromUI(restriksjon.mål)}
              className="mt-1.5 block max-w-full truncate rounded-sm border border-varsel/50 px-1.5 py-px text-left font-mono text-[10.5px] text-varsel hover:bg-varsel/15 focus-visible:outline-2 focus-visible:outline-ring"
            >
              {restriksjon.tekst}
            </button>
          )}
        </article>

        <div className="flex min-w-0 flex-col gap-1.5 pl-3">
          <p className="text-[9.5px] font-semibold uppercase tracking-wider text-muted-foreground">
            {live ? "Relasjoner og naboer" : "Forekomster i kartet"}
          </p>
          <div className="gh-kort-rull flex max-h-[132px] flex-col gap-1 pr-1">
            {live
              ? omgivelser.naboer.map((nabo) => (
                  <Nabochip key={`${nabo.id}-${nabo.rolle}`} nabo={nabo} onVelg={onVelg} />
                ))
              : forekomster.slice(0, 8).flatMap((instans) => {
                  const oppføring = register.get(instans.id);
                  return oppføring
                    ? [
                        <Nabochip
                          key={instans.id}
                          nabo={{
                            id: instans.id,
                            symbol: "→",
                            rolle: "forekomst",
                            klasse: oppføring.klasse,
                            tittel: oppføring.tittel,
                          }}
                          onVelg={onVelg}
                        />,
                      ]
                    : [];
                })}
            {live && omgivelser.naboer.length === 0 && (
              <p className="rounded-sm border border-dashed border-foreground/15 px-2 py-1.5 text-[11px] text-muted-foreground">
                Ingen relasjoner videre fra dette objektet.
              </p>
            )}
          </div>
        </div>
      </div>

      {utledning && (
        <button
          type="button"
          data-testid="avstamning"
          onClick={() => focusFromUI(utledning.mål)}
          title="Vis det utledede feltet i datamodellen"
          className="flex w-full flex-wrap items-center gap-x-2 gap-y-1 border-t border-foreground/10 px-3 py-1.5 text-left font-mono text-[11px] hover:bg-foreground/5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
        >
          <span className="text-muted-foreground">
            {utledning.mål.entityId === "Hendelse" ? "AktørPerspektiv" : "Observasjon"}
          </span>
          <span className="flex flex-wrap gap-1">
            {utledning.kilder.map((kilde) => (
              <span
                key={kilde.tekst}
                className={`rounded-sm border px-1.5 ${
                  kilde.styrer
                    ? "border-primary text-foreground"
                    : "border-foreground/15 text-muted-foreground"
                }`}
              >
                <DummyText text={kilde.tekst} />
              </span>
            ))}
          </span>
          <span className="text-(--spot)">➔</span>
          <span className="font-semibold text-foreground">{utledning.regel}</span>
          <span className="text-(--spot)">➔</span>
          <span className="rounded-sm bg-primary px-1.5 font-bold text-primary-foreground">
            {utledning.resultat}
          </span>
        </button>
      )}
    </section>
  );
}
