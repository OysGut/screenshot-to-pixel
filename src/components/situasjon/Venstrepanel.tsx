import { CheckCircle2, Grid3x3, Layers, TriangleAlert } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { TILGJENGELIGHET_OPS, etikett } from "@/data/codelists";
import {
  AKTØRFARGE,
  KARTLAG,
  PERSPEKTIVER,
  PRIORITETSFARGE,
  hendelsestype,
  ressurstype,
  vurderingFor,
  type LagId,
  type Lagvalg,
  type Perspektiv,
} from "@/lib/situasjonsbilde";
import type { Hendelse, Scenario } from "@/types/geografiskeHendelser";
import { SchemaSymbol, hendelsesnøkkel, ressursnøkkel, tonetBakgrunn } from "@/utils/symbolMapper";
import { Merke, Vurderingsmerker, fargevariabel, Øvelsesmerke } from "./Merker";

interface VenstrepanelProps {
  scenario: Scenario;
  perspektiv: Perspektiv;
  aktivHendelseId: string | null;
  valgtId: string | null;
  lag: Lagvalg;
  antallAvvik: number;
  onFokus: (id: string) => void;
  onLag: (id: LagId, på: boolean) => void;
}

const Seksjonstittel = ({ children }: { children: string }) => (
  <h2 className="px-4 pb-2 pt-4 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
    {children}
  </h2>
);

export function Venstrepanel({
  scenario,
  perspektiv,
  aktivHendelseId,
  valgtId,
  lag,
  antallAvvik,
  onFokus,
  onLag,
}: VenstrepanelProps) {
  const perspektivnavn = PERSPEKTIVER.find((p) => p.id === perspektiv)?.navn ?? "";
  const iSammensatt = new Set(scenario.sammensatteHendelser.flatMap((s) => s.hendelseIds));
  const frittstående = scenario.hendelser.filter((h) => !iSammensatt.has(h.identifikasjon.lokalId));
  const frie = scenario.ressurser.filter((r) => r.hendelseId === null);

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
          className={`grid w-full grid-cols-[auto_minmax(0,1fr)] gap-3 border-l-4 border-l-(--f) px-3 py-2.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring ${
            aktiv ? "bg-accent" : "bg-card hover:bg-secondary"
          }`}
        >
          <SchemaSymbol {...hendelsesnøkkel(hendelse)} size={34} kant="var(--f)" className="mx-1 mt-1.5" />
          <span className="min-w-0">
            <span className="block text-sm font-semibold leading-snug text-foreground">{hendelse.betegnelse}</span>
            <span className="mt-0.5 block truncate text-xs text-muted-foreground">
              {type.klasse} · {type.undertype}
            </span>
            <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {hendelse.øvelse && <Øvelsesmerke />}
              <Vurderingsmerker vurdering={vurdering} perspektiv={perspektiv} aktør={perspektivnavn} />
            </span>
          </span>
        </button>
      </li>
    );
  };

  return (
    <aside className="flex w-80 shrink-0 flex-col overflow-y-auto border-r border-border bg-panel" aria-label="Hendelser og kartlag">
      <Seksjonstittel>{`Hendelser · ${perspektivnavn}`}</Seksjonstittel>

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
              <span className="block text-sm font-semibold leading-snug text-foreground">{sammensatt.kommentar}</span>
            </button>
            <ul className="divide-y divide-border border-t border-border">
              {scenario.hendelser.filter((h) => sammensatt.hendelseIds.includes(h.identifikasjon.lokalId)).map(hendelseskort)}
            </ul>
          </section>
        );
      })}

      <ul className="mx-3 divide-y divide-border rounded-sm border border-border">{frittstående.map(hendelseskort)}</ul>

      <Seksjonstittel>Frie ressurser</Seksjonstittel>
      <ul className="mx-3 divide-y divide-border rounded-sm border border-border">
        {frie.map((ressurs) => {
          const id = ressurs.identifikasjon.lokalId;
          return (
            <li key={id}>
              <button
                type="button"
                onClick={() => onFokus(id)}
                className={`flex w-full items-center gap-2 px-3 py-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring ${
                  id === valgtId ? "bg-accent" : "bg-card hover:bg-secondary"
                }`}
              >
                <SchemaSymbol {...ressursnøkkel(ressurs)} size={26} bakgrunn={tonetBakgrunn(AKTØRFARGE[ressurs.aktør])} />
                <span
                  style={fargevariabel(AKTØRFARGE[ressurs.aktør])}
                  className="rounded-sm border-2 border-dashed border-(--f) px-1.5 py-0.5 font-mono text-xs font-semibold text-foreground"
                >
                  {ressurs.ressursID}
                </span>
                <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{ressurstype(ressurs)}</span>
                <span className="text-[11px] font-medium text-foreground">
                  OPS: {etikett(TILGJENGELIGHET_OPS, ressurs.tilgjengelighetOps).toLowerCase()}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <h2 className="flex items-center gap-2 px-4 pb-2 pt-5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        <Layers className="size-3.5" aria-hidden />
        Kartlag
      </h2>
      <ul className="mx-3 divide-y divide-border rounded-sm border border-border bg-card">
        {KARTLAG.map((kartlag) => (
          <li key={kartlag.id} className="flex items-center justify-between gap-3 px-3 py-2">
            <label htmlFor={`lag-${kartlag.id}`} className="min-w-0 text-[13px] leading-snug text-foreground">
              {kartlag.navn}
            </label>
            <Switch
              id={`lag-${kartlag.id}`}
              checked={lag[kartlag.id]}
              onCheckedChange={(på) => onLag(kartlag.id, på)}
              className="shrink-0"
            />
          </li>
        ))}
      </ul>

      <h2 className="flex items-center gap-2 px-4 pb-2 pt-5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        <Grid3x3 className="size-3.5" aria-hidden />
        Lokale referansesystemer
      </h2>
      <ul className="mx-3 divide-y divide-border rounded-sm border border-border">
        {scenario.lokaleReferansesystemer.map((system) => {
          const id = system.identifikasjon.lokalId;
          const hendelse = scenario.hendelser.find((h) => h.identifikasjon.lokalId === system.hendelseId);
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
                  <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-foreground">{system.navn}</span>
                  {hendelse?.øvelse && <Øvelsesmerke />}
                  {system.hendelseId === aktivHendelseId && (
                    <span className="rounded-sm bg-primary px-1 text-[10px] font-bold text-primary-foreground">AKTIV</span>
                  )}
                </span>
                <span className="mt-0.5 block font-mono text-[11px] text-muted-foreground">
                  typeReferansesystem: <span className="text-json-tekst">{system.typeReferansesystem}</span> – {innhold}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="mt-auto px-3 pb-3 pt-4">
        <div className="flex items-start gap-2 rounded-sm border border-border bg-card px-3 py-2 text-xs">
          {antallAvvik === 0 ? (
            <CheckCircle2 className="mt-px size-4 shrink-0 text-etat-helse" aria-hidden />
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
    </aside>
  );
}
