import { DummyText } from "@/components/DummyText";
import { SchemaSpotlight } from "@/components/SchemaSpotlight";
import { useState } from "react";
import { AKTØR, TILGJENGELIGHET_HENDELSE, TILGJENGELIGHET_OPS, etikett } from "@/data/codelists";
import { AKTØRFARGE, TILGJENGELIGHETSFARGE, ressurstype } from "@/lib/situasjonsbilde";
import type { Ressurs, Scenario } from "@/types/geografiskeHendelser";
import { harUlikTilgjengelighet } from "@/utils/schemaValidation";
import { SchemaSymbol, ressursnøkkel, tonetBakgrunn } from "@/utils/symbolMapper";
import { fargevariabel } from "./Merker";

function Statusbrikke({
  prefiks,
  variabel,
  verdi,
}: {
  prefiks: string;
  variabel: string;
  verdi: string;
}) {
  return (
    <span
      style={fargevariabel(variabel)}
      className="inline-flex items-center gap-1 rounded-sm border border-(--fb) px-1.5 py-0.5 text-[11px] leading-none text-foreground"
    >
      <span className="size-2 shrink-0 rounded-full bg-(--f) gh-fargekant" />
      <span className="font-mono font-semibold">{prefiks}:</span>
      {verdi.toLowerCase()}
    </span>
  );
}

/** Begge tilgjengelighetene side om side. Uenighet mellom operasjonssentral og innsatsleder rammes inn. */
export function Tilgjengelighetsbrikker({ ressurs }: { ressurs: Ressurs }) {
  const ulik = harUlikTilgjengelighet(ressurs);
  return (
    <span
      data-ulik={ulik ? "true" : undefined}
      title={
        ulik ? "Operasjonssentralen og innsatsleder vurderer tilgjengeligheten ulikt" : undefined
      }
      className={`inline-flex flex-wrap items-center gap-1 rounded-sm ${ulik ? "bg-varsel/15 p-1 outline outline-2 outline-varsel" : ""}`}
    >
      <Statusbrikke
        prefiks="OPS"
        variabel={TILGJENGELIGHETSFARGE[ressurs.tilgjengelighetOps]}
        verdi={etikett(TILGJENGELIGHET_OPS, ressurs.tilgjengelighetOps)}
      />
      {ulik && (
        <span className="text-xs font-bold text-varsel" aria-label="ulik">
          ≠
        </span>
      )}
      <Statusbrikke
        prefiks="IL"
        variabel={TILGJENGELIGHETSFARGE[ressurs.tilgjengelighetHendelse]}
        verdi={etikett(TILGJENGELIGHET_HENDELSE, ressurs.tilgjengelighetHendelse)}
      />
    </span>
  );
}

const ressursundertype = (ressurs: Ressurs) => {
  const type = ressurstype(ressurs);
  return type === ressurs.ressursType ? type : `${ressurs.ressursType} · ${type}`;
};

interface RessurslisteProps {
  scenario: Scenario;
  aktivHendelseId: string | null;
  valgtId: string | null;
  onFokus: (id: string) => void;
  onTilordne: (ressursId: string, hendelseId: string) => void;
}

export function Ressursliste({
  scenario,
  aktivHendelseId,
  valgtId,
  onFokus,
  onTilordne,
}: RessurslisteProps) {
  const [kunValgt, setKunValgt] = useState(false);
  const frie = scenario.ressurser.filter((r) => r.hendelseId === null);
  const aktivHendelse = scenario.hendelser.find(
    (h) => h.identifikasjon.lokalId === aktivHendelseId,
  );
  const grupper = scenario.hendelser
    .filter((h) => !kunValgt || h.identifikasjon.lokalId === aktivHendelseId)
    .map((hendelse) => ({
      hendelse,
      ressurser: scenario.ressurser.filter((r) => r.hendelseId === hendelse.identifikasjon.lokalId),
    }));

  const kort = (ressurs: Ressurs) => {
    const id = ressurs.identifikasjon.lokalId;
    const fri = ressurs.hendelseId === null;
    return (
      <li key={id} className={id === valgtId ? "bg-accent" : "bg-card"}>
        <button
          type="button"
          onClick={() => onFokus(id)}
          aria-current={id === valgtId ? "true" : undefined}
          className="grid w-full grid-cols-[auto_minmax(0,1fr)] gap-2.5 px-3 py-2 text-left hover:bg-secondary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
        >
          <SchemaSymbol
            {...ressursnøkkel(ressurs)}
            size={30}
            bakgrunn={tonetBakgrunn(AKTØRFARGE[ressurs.aktør])}
            className="mt-0.5"
          />
          <span className="min-w-0">
            <span className="flex items-center gap-2">
              <span
                style={fargevariabel(AKTØRFARGE[ressurs.aktør])}
                className={`rounded-sm border-2 border-(--fb) px-1.5 py-0.5 font-mono text-xs font-semibold text-foreground ${fri ? "border-dashed" : ""}`}
              >
                <DummyText text={ressurs.ressursID} />
              </span>
              <span
                style={fargevariabel(AKTØRFARGE[ressurs.aktør])}
                className="flex min-w-0 items-center gap-1 text-[11px] text-foreground"
              >
                <span className="size-2 shrink-0 rounded-full bg-(--f) gh-fargekant" />
                <span className="truncate">{etikett(AKTØR, ressurs.aktør)}</span>
              </span>
            </span>
            <span className="mt-1 block truncate text-xs text-muted-foreground">
              {ressursundertype(ressurs)}
            </span>
            <span className="mt-1.5 block">
              <Tilgjengelighetsbrikker ressurs={ressurs} />
            </span>
            {fri && (
              <span className="mt-1.5 inline-block rounded-sm border border-dashed border-border px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                Ikke knyttet til hendelse
              </span>
            )}
          </span>
        </button>
        {fri && (
          <div className="px-3 pb-2 pl-[52px]">
            <button
              type="button"
              disabled={!aktivHendelse}
              onClick={() => aktivHendelse && onTilordne(id, aktivHendelse.identifikasjon.lokalId)}
              aria-label={`Tilordne ${ressurs.ressursID} til valgt hendelse`}
              title={
                aktivHendelse
                  ? `Tilordne til ${aktivHendelse.betegnelse ?? "valgt hendelse"}`
                  : "Velg en hendelse først"
              }
              className="rounded-sm border border-primary px-2 py-1 text-[11px] font-semibold text-primary hover:bg-primary hover:text-primary-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:border-border disabled:text-muted-foreground disabled:hover:bg-transparent"
            >
              Tilordne til valgt hendelse
            </button>
          </div>
        )}
      </li>
    );
  };

  return (
    <div>
      <div className="px-4 pb-2 pt-3">
        <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Tilordnede ressurser
        </h2>
        <div
          role="radiogroup"
          aria-label="Filter for tilordnede ressurser"
          className="grid grid-cols-2 overflow-hidden rounded-sm border border-border"
        >
          {[
            { verdi: true, navn: "Kun valgt hendelse" },
            { verdi: false, navn: "Alle" },
          ].map((valg) => (
            <button
              key={valg.navn}
              type="button"
              role="radio"
              aria-checked={kunValgt === valg.verdi}
              onClick={() => setKunValgt(valg.verdi)}
              className={`px-2 py-1 text-[11px] font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring ${
                kunValgt === valg.verdi
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-secondary hover:text-foreground"
              }`}
            >
              {valg.navn}
            </button>
          ))}
        </div>
      </div>

      {kunValgt && !aktivHendelse && (
        <p className="mx-3 rounded-sm border border-border bg-card px-3 py-2 text-xs text-muted-foreground">
          Ingen hendelse er valgt. Velg en hendelse i fanen Hendelser eller i kartet.
        </p>
      )}

      {grupper.map(({ hendelse, ressurser }) => (
        <section
          key={hendelse.identifikasjon.lokalId}
          className="mx-3 mb-3 rounded-sm border border-border"
        >
          <h3 className="flex items-center justify-between gap-2 bg-secondary px-3 py-1.5 text-xs font-semibold text-foreground">
            <span className="min-w-0 truncate">
              <DummyText truncate text={hendelse.betegnelse ?? ""} />
            </span>
            <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
              {ressurser.length}
            </span>
          </h3>
          {ressurser.length > 0 ? (
            <ul className="divide-y divide-border border-t border-border">{ressurser.map(kort)}</ul>
          ) : (
            <p className="border-t border-border bg-card px-3 py-2 text-xs text-muted-foreground">
              Ingen ressurser tilordnet.
            </p>
          )}
        </section>
      ))}

      <SchemaSpotlight
        anchorId="frie-ressurser"
        label="Frie ressurser"
        className="mt-2 pb-1"
        xray={{ tekst: "Ressurs.hendelse [0..1]", mål: { entityId: "Ressurs" } }}
      >
      <h2 className="px-4 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        Frie ressurser
      </h2>
      <p className="px-4 pb-2 text-[11px] text-muted-foreground">
        Ikke tilordnet hendelse – relasjonen{" "}
        <code className="font-mono text-foreground">hendelse</code> er{" "}
        <code className="font-mono text-foreground">0..1</code>.
      </p>
      {frie.length > 0 ? (
        <ul className="mx-3 divide-y divide-border rounded-sm border border-dashed border-border">
          {frie.map(kort)}
        </ul>
      ) : (
        <p className="mx-3 rounded-sm border border-dashed border-border bg-card px-3 py-2 text-xs text-muted-foreground">
          Alle ressurser er tilordnet en hendelse.
        </p>
      )}
      </SchemaSpotlight>
    </div>
  );
}
