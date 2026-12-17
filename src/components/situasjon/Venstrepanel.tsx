import { DummyText } from "@/components/DummyText";
import type { ReactNode } from "react";
import { SchemaSpotlight } from "@/components/SchemaSpotlight";
import { Archive, CheckCircle2, ChevronRight, Grid3x3, Layers, TriangleAlert } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { LABEL_MODES, type LabelMode } from "@/lib/etiketter";
import { lagmerknad } from "@/lib/generalisering";
import { Etikettbryter } from "./Zoomstatus";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  KARTLAG,
  PERSPEKTIVER,
  PRIORITETSFARGE,
  formaterTid,
  hendelsestype,
  vurderingFor,
  type LagId,
  type Lagvalg,
  type Perspektiv,
} from "@/lib/situasjonsbilde";
import type { Hendelse, Scenario } from "@/types/geografiskeHendelser";
import { SchemaSymbol, hendelsesnøkkel } from "@/utils/symbolMapper";
import { Merke, Vurderingsmerker, fargevariabel, Øvelsesmerke } from "./Merker";
import { Objektliste } from "./Objektliste";
import { Ressursliste } from "./Ressursliste";
import { Scenariostripe, type Scenariovalg } from "./Scenariovelger";

/** Et avsluttet objekt slik arkivlisten viser det. */
export interface Arkivoppføring {
  id: string;
  klasse: string;
  tittel: string;
  gyldigTil: string | null;
}

interface VenstrepanelProps {
  scenariovalg: Scenariovalg;
  /** Det aktive situasjonsbildet, uten arkiverte objekter. */
  scenario: Scenario;
  arkiv: {
    vis: boolean;
    onVis: (vis: boolean) => void;
    oppføringer: readonly Arkivoppføring[];
  };
  perspektiv: Perspektiv;
  aktivHendelseId: string | null;
  valgtId: string | null;
  lag: Lagvalg;
  antallAvvik: number;
  zoom: number;
  autoGeneralisering: boolean;
  labelMode: LabelMode;
  onLabelMode: (modus: LabelMode) => void;
  onFokus: (id: string) => void;
  onLag: (id: LagId, på: boolean) => void;
  onTilordne: (ressursId: string, hendelseId: string) => void;
}

const FANER = ["hendelser", "ressurser", "objekter"] as const;
const FANENAVN: Record<(typeof FANER)[number], string> = {
  hendelser: "Hendelser",
  ressurser: "Ressurser",
  objekter: "Objekter",
};

function Sammenleggbar({
  ikon,
  tittel,
  antall,
  åpen,
  children,
}: {
  ikon: ReactNode;
  tittel: string;
  antall: string;
  åpen?: boolean;
  children: ReactNode;
}) {
  return (
    <details open={åpen} className="group border-b border-border">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
        <ChevronRight className="size-3.5 transition-transform group-open:rotate-90" aria-hidden />
        {ikon}
        <span className="flex-1">{tittel}</span>
        <span className="font-mono normal-case tracking-normal">{antall}</span>
      </summary>
      <div className="pb-3">{children}</div>
    </details>
  );
}

const Seksjonstittel = ({ children }: { children: string }) => (
  <h2 className="px-4 pb-2 pt-4 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
    {children}
  </h2>
);

export function Venstrepanel({
  scenariovalg,
  scenario,
  arkiv,
  perspektiv,
  aktivHendelseId,
  valgtId,
  lag,
  antallAvvik,
  zoom,
  autoGeneralisering,
  labelMode,
  onLabelMode,
  onFokus,
  onLag,
  onTilordne,
}: VenstrepanelProps) {
  const perspektivnavn = PERSPEKTIVER.find((p) => p.id === perspektiv)?.navn ?? "";
  const iSammensatt = new Set(scenario.sammensatteHendelser.flatMap((s) => s.hendelseIds));
  const frittstående = scenario.hendelser.filter((h) => !iSammensatt.has(h.identifikasjon.lokalId));
  const antall = {
    hendelser: scenario.hendelser.length,
    ressurser: scenario.ressurser.length,
    objekter: scenario.objekter.length,
  };
  const lagPå = KARTLAG.filter((kartlag) => lag[kartlag.id]).length;

  const hendelseskort = (hendelse: Hendelse) => {
    const id = hendelse.identifikasjon.lokalId;
    const type = hendelsestype(hendelse);
    const vurdering = vurderingFor(hendelse, perspektiv);
    const aktiv = id === aktivHendelseId;
    return (
      <li key={id}>
        <button
          type="button"
          onClick={() => onFokus(id)}
          aria-current={aktiv ? "true" : undefined}
          style={fargevariabel(PRIORITETSFARGE[vurdering?.prioritet ?? "ikkeSatt"])}
          className={`grid w-full grid-cols-[auto_minmax(0,1fr)] gap-3 border-l-4 border-l-(--fb) px-3 py-2.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring ${
            aktiv ? "bg-accent" : "bg-card hover:bg-secondary"
          }`}
        >
          <SchemaSymbol
            {...hendelsesnøkkel(hendelse)}
            size={34}
            kant="var(--f)"
            className="mx-1 mt-1.5"
          />
          <span className="min-w-0">
            <span className="block text-sm font-semibold leading-snug text-foreground">
              <DummyText text={hendelse.betegnelse ?? ""} />
            </span>
            <span className="mt-0.5 block truncate text-xs text-muted-foreground">
              {type.klasse} · {type.undertype}
            </span>
            <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {hendelse.øvelse && <Øvelsesmerke />}
              <Vurderingsmerker
                vurdering={vurdering}
                perspektiv={perspektiv}
                aktør={perspektivnavn}
              />
            </span>
          </span>
        </button>
      </li>
    );
  };

  return (
    <aside
      className="flex w-80 shrink-0 flex-col border-r border-border bg-panel"
      aria-label="Hendelser, ressurser, objekter og kartlag"
    >
      <Scenariostripe {...scenariovalg} />
      <Tabs defaultValue="hendelser" className="flex min-h-0 flex-1 flex-col gap-0">
        <TabsList className="mx-3 mt-3 grid h-9 shrink-0 grid-cols-3 rounded-sm bg-secondary">
          {FANER.map((fane) => (
            <TabsTrigger key={fane} value={fane} className="gap-1.5 rounded-sm px-1 text-xs">
              {FANENAVN[fane]}
              <span className="rounded-sm bg-card px-1 font-mono text-[10px] font-semibold text-foreground">
                {antall[fane]}
              </span>
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="hendelser" className="mt-0 min-h-0 flex-1 overflow-y-auto pb-3">
          <Seksjonstittel>{`Hendelser · ${perspektivnavn}`}</Seksjonstittel>
          <SchemaSpotlight
            anchorId="hendelsesliste"
            label="Hendelseslisten"
            xray={{ tekst: "SammensattHendelse ◇─ Hendelse", mål: { entityId: "SammensattHendelse" } }}
          >

          {scenario.sammensatteHendelser.map((sammensatt) => {
            const id = sammensatt.identifikasjon.lokalId;
            return (
              <section key={id} className="mx-3 mb-3 rounded-sm border border-border">
                <button
                  type="button"
                  onClick={() => onFokus(id)}
                  className={`w-full px-3 py-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring ${
                    id === valgtId ? "bg-accent" : "bg-secondary hover:bg-accent"
                  }`}
                >
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-primary">
                    Sammensatt hendelse
                  </span>
                  <span className="block text-sm font-semibold leading-snug text-foreground">
                    <DummyText text={sammensatt.kommentar ?? ""} />
                  </span>
                </button>
                <ul className="divide-y divide-border border-t border-border">
                  {scenario.hendelser
                    .filter((h) => sammensatt.hendelseIds.includes(h.identifikasjon.lokalId))
                    .map(hendelseskort)}
                </ul>
              </section>
            );
          })}

          <ul className="mx-3 divide-y divide-border rounded-sm border border-border">
            {frittstående.map(hendelseskort)}
          </ul>
          </SchemaSpotlight>
        </TabsContent>
        <TabsContent value="ressurser" className="mt-0 min-h-0 flex-1 overflow-y-auto pb-3">
          <Ressursliste
            scenario={scenario}
            aktivHendelseId={aktivHendelseId}
            valgtId={valgtId}
            onFokus={onFokus}
            onTilordne={onTilordne}
          />
        </TabsContent>
        <TabsContent value="objekter" className="mt-0 min-h-0 flex-1 overflow-y-auto pb-3">
          <Objektliste scenario={scenario} valgtId={valgtId} onFokus={onFokus} />
        </TabsContent>
      </Tabs>

      <div className="max-h-[55%] shrink-0 overflow-y-auto border-t border-border">
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-2">
          <label
            htmlFor="vis-arkiverte"
            className="flex min-w-0 items-center gap-2 text-xs font-medium text-foreground"
          >
            <Archive className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
            Vis arkiverte
            <span
              data-testid="arkivantall"
              aria-label={`${arkiv.oppføringer.length} arkiverte objekter`}
              className="rounded-sm bg-card px-1.5 font-mono text-[10px] font-semibold text-foreground"
            >
              {arkiv.oppføringer.length}
            </span>
          </label>
          <Switch
            id="vis-arkiverte"
            checked={arkiv.vis}
            onCheckedChange={arkiv.onVis}
            className="shrink-0"
          />
        </div>
        {arkiv.vis && (
          <Sammenleggbar
            åpen
            ikon={<Archive className="size-3.5" aria-hidden />}
            tittel="Arkiv (avsluttet / gyldigTil)"
            antall={String(arkiv.oppføringer.length)}
          >
            {arkiv.oppføringer.length === 0 ? (
              <p className="px-4 text-xs text-muted-foreground">Ingen objekter er arkivert.</p>
            ) : (
              <ul className="mx-3 divide-y divide-border rounded-sm border border-border">
                {arkiv.oppføringer.map((arkivert) => (
                  <li key={arkivert.id}>
                    <button
                      type="button"
                      onClick={() => onFokus(arkivert.id)}
                      className={`grid w-full grid-cols-[auto_minmax(0,1fr)] gap-2 px-3 py-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring ${
                        arkivert.id === valgtId ? "bg-accent" : "bg-card hover:bg-secondary"
                      }`}
                    >
                      <Archive className="mt-0.5 size-3.5 text-muted-foreground" aria-hidden />
                      <span className="min-w-0">
                        <span className="block truncate text-[13px] font-semibold text-muted-foreground">
                          <DummyText truncate text={arkivert.tittel} />
                        </span>
                        <span className="block truncate font-mono text-[10.5px] text-muted-foreground">
                          {arkivert.klasse}
                        </span>
                        <span className="block truncate font-mono text-[10.5px] text-muted-foreground">
                          gyldigTil{" "}
                          {arkivert.gyldigTil ? formaterTid(arkivert.gyldigTil) : "ikke satt"}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Sammenleggbar>
        )}
        <Sammenleggbar
          ikon={<Layers className="size-3.5" aria-hidden />}
          tittel="Kartlag"
          antall={`${lagPå} av ${KARTLAG.length} på`}
        >
          <div className="mx-3 mb-2 flex items-center justify-between gap-3 rounded-sm border border-border bg-card px-3 py-2">
            <div className="min-w-0">
              <p className="text-xs font-medium text-foreground">Etiketter</p>
              <p className="mt-0.5 text-[10.5px] italic leading-snug text-muted-foreground">
                {LABEL_MODES.find((m) => m.id === labelMode)?.navn}
              </p>
            </div>
            <Etikettbryter
              labelMode={labelMode}
              onLabelMode={onLabelMode}
              navn="Etiketter i kartet (Kartlag)"
            />
          </div>
          <ul className="mx-3 divide-y divide-border rounded-sm border border-border bg-card">
            {KARTLAG.map((kartlag) => {
              const merknad = lag[kartlag.id]
                ? lagmerknad(kartlag.id, zoom, autoGeneralisering)
                : null;
              return (
                <li key={kartlag.id} className="flex items-center justify-between gap-3 px-3 py-2">
                  <div className="min-w-0">
                    <label
                      htmlFor={`lag-${kartlag.id}`}
                      className="block text-[13px] leading-snug text-foreground"
                    >
                      {kartlag.navn}
                    </label>
                    {merknad && (
                      <p
                        id={`lagmerknad-${kartlag.id}`}
                        className="mt-0.5 text-[10.5px] italic leading-snug text-muted-foreground"
                      >
                        {merknad}
                      </p>
                    )}
                  </div>
                  <Switch
                    id={`lag-${kartlag.id}`}
                    checked={lag[kartlag.id]}
                    onCheckedChange={(på) => onLag(kartlag.id, på)}
                    {...(merknad ? { "aria-describedby": `lagmerknad-${kartlag.id}` } : {})}
                    className="shrink-0"
                  />
                </li>
              );
            })}
          </ul>
        </Sammenleggbar>
        <Sammenleggbar
          ikon={<Grid3x3 className="size-3.5" aria-hidden />}
          tittel="Lokale referansesystemer"
          antall={String(scenario.lokaleReferansesystemer.length)}
        >
          <SchemaSpotlight
            anchorId="referansesystem-liste"
            label="Lokale referansesystemer"
            className="mx-3"
            xray={{
              tekst: "LokaltReferansesystem {XOR}",
              mål: {
                entityId: "LokaltReferansesystem",
                constraintName: "Akkurat én av (rutenett, fargekodebygg)",
              },
            }}
          >
          <ul className="divide-y divide-border rounded-sm border border-border">
            {scenario.lokaleReferansesystemer.map((system) => {
              const id = system.identifikasjon.lokalId;
              const hendelse = scenario.hendelser.find(
                (h) => h.identifikasjon.lokalId === system.hendelseId,
              );
              const innhold =
                system.typeReferansesystem === "rutenett"
                  ? `${system.referanseruter.length} ruter ${system.referanseruter[0]?.referanse ?? ""}–${system.referanseruter.at(-1)?.referanse ?? ""}`
                  : `${system.fargekodeBygg.length} sider`;
              return (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => onFokus(id)}
                    className={`block w-full px-3 py-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring ${
                      id === valgtId ? "bg-accent" : "bg-card hover:bg-secondary"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-foreground">
                        <DummyText truncate text={system.navn} />
                      </span>
                      {hendelse?.øvelse && <Øvelsesmerke />}
                      {system.hendelseId === aktivHendelseId && (
                        <span className="rounded-sm bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                          AKTIV
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block font-mono text-[11px] text-muted-foreground">
                      typeReferansesystem:{" "}
                      <span className="text-json-tekst">{system.typeReferansesystem}</span> –{" "}
                      {innhold}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          </SchemaSpotlight>
        </Sammenleggbar>

        <div className="px-3 pb-3 pt-3">
          <div className="flex items-start gap-2 rounded-sm border border-border bg-card px-3 py-2 text-xs">
            {antallAvvik === 0 ? (
              <CheckCircle2 className="mt-px size-4 shrink-0 text-ok" aria-hidden />
            ) : (
              <TriangleAlert className="mt-px size-4 shrink-0 text-prio-hoy" aria-hidden />
            )}
            <p className="text-muted-foreground">
              <span className="font-semibold text-foreground">Skjemavalidering: </span>
              {antallAvvik === 0
                ? "alle restriksjoner i applikasjonsskjemaet er oppfylt."
                : `${antallAvvik} avvik fra applikasjonsskjemaet.`}
            </p>
          </div>
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 px-1 text-[11px] text-muted-foreground">
            <span className="font-semibold">Ressursprikker:</span>
            <span>1. OPS · 2. hendelse</span>
            <Merke variabel="--tilgj-ledig">ledig</Merke>
            <Merke variabel="--tilgj-delvis">delvis</Merke>
            <Merke variabel="--tilgj-opptatt">opptatt</Merke>
          </div>
        </div>
      </div>
    </aside>
  );
}
