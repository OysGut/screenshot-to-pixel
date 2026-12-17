import type { CSSProperties } from "react";
import { X } from "lucide-react";

import { DummyText } from "@/components/DummyText";
import { SchemaSpotlight } from "@/components/SchemaSpotlight";
import { hendelsesbanner } from "@/lib/hendelsesbanner";
import type { Perspektiv } from "@/lib/situasjonsbilde";
import type { Hendelse, PrioritetHendelse } from "@/types/geografiskeHendelser";
import { SchemaSymbol, hendelsesnøkkel } from "@/utils/symbolMapper";

/** Navn på CSS-variabler i src/styles.css. */
const BANNERFARGE: Record<PrioritetHendelse, string> = {
  høy: "--banner-hoy",
  middels: "--banner-middels",
  lav: "--banner-lav",
  ingen: "--banner-ingen",
  ikkeSatt: "--banner-ingen",
};

interface HendelsesbannerProps {
  hendelse: Hendelse;
  perspektiv: Perspektiv;
  onOversikt: () => void;
}

/**
 * Den aktive hendelsen øverst på skjermen. En øvelse beholder det gul/svarte varselbanneret; en
 * skarp hendelse får et eget banner uten skravering, slik at de to aldri kan forveksles.
 */
export function Hendelsesbanner({ hendelse, perspektiv, onOversikt }: HendelsesbannerProps) {
  if (hendelse.øvelse) {
    return (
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
              <DummyText text={hendelse.betegnelse ?? "Øvelse"} />
            </span>
          </p>
        </div>
      </SchemaSpotlight>
    );
  }

  const banner = hendelsesbanner(hendelse, perspektiv);
  return (
    <section
      aria-label="Aktiv hendelse"
      data-testid="hendelsesbanner"
      data-prioritet={banner.prioritet}
      style={{ "--b": `var(${BANNERFARGE[banner.prioritet]})` } as CSSProperties}
      className="gh-hendelsesbanner"
    >
      <SchemaSymbol {...hendelsesnøkkel(hendelse)} size={30} kant="var(--b)" />
      <span className="gh-hendelsespille">Skarp hendelse</span>
      <h2 className="min-w-0 truncate text-[15px] font-bold leading-tight text-white">
        <DummyText truncate text={hendelse.betegnelse ?? "Hendelse uten betegnelse"} />
      </h2>
      <span className="shrink-0 font-mono text-[11.5px] text-white/75 max-[1300px]:hidden">
        {banner.typetekst}
      </span>
      <span className="shrink-0 rounded-sm border border-(--b) px-2 py-0.5 text-xs font-semibold text-white">
        {banner.vurderingstekst}
      </span>
      <button
        type="button"
        onClick={onOversikt}
        title="Fjern valgt hendelse og zoom ut til hele scenarioområdet"
        className="ml-auto flex shrink-0 items-center gap-1 rounded-sm border border-white/25 px-2 py-1 text-xs font-medium text-white/80 hover:border-white/60 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <X className="size-3.5" aria-hidden />
        Oversikt
      </button>
    </section>
  );
}
