import type { CSSProperties, ReactNode } from "react";
import { KOMPLEKSITET, PRIORITET_HENDELSE, etikett } from "@/data/codelists";
import { PRIORITETSFARGE, VURDERINGSNAVN, type Perspektiv, type Vurdering } from "@/lib/situasjonsbilde";

/**
 * Fargen til et merke: `--f` er fargen selv, `--fb` kantfargen og `--fk` ytterkanten rundt en
 * fargeprikk. De to siste er lyse for sorte etatsfarger, som ellers forsvinner mot mørke paneler.
 */
export const fargevariabel = (variabel: string) =>
  ({
    "--f": `var(${variabel})`,
    "--fb": `var(${variabel}-kant, var(${variabel}))`,
    "--fk": `var(${variabel}-kant, transparent)`,
  }) as CSSProperties;

export function Merke({ variabel, children }: { variabel: string; children: ReactNode }) {
  return (
    <span
      style={fargevariabel(variabel)}
      className="inline-flex items-center gap-1.5 rounded-sm border border-(--fb) px-1.5 py-0.5 text-[11px] font-semibold leading-none text-foreground"
    >
      <span className="size-2 rounded-full bg-(--f) gh-fargekant" />
      {children}
    </span>
  );
}

export function Øvelsesmerke() {
  return (
    <span className="inline-flex items-center rounded-sm bg-varsel px-1.5 py-0.5 text-[11px] font-bold leading-none tracking-wider text-varsel-svart">
      ØVELSE
    </span>
  );
}

/** Felles bilde viser de utledede verdiene med skråstrek, en etat viser sin egen vurdering. */
export function Vurderingsmerker({
  vurdering,
  perspektiv,
  aktør,
}: {
  vurdering: Vurdering | null;
  perspektiv: Perspektiv;
  aktør: string;
}) {
  if (!vurdering) {
    return <span className="text-[11px] text-muted-foreground">Ikke vurdert av {aktør}</span>;
  }
  const utledet = perspektiv === "felles";
  return (
    <>
      {!utledet && (
        <span className="basis-full text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          {VURDERINGSNAVN[perspektiv]}
        </span>
      )}
      <Merke variabel={PRIORITETSFARGE[vurdering.prioritet]}>
        <span className={utledet ? "font-mono" : ""}>{utledet ? "/prioritet" : "Prioritet"}:</span>
        {etikett(PRIORITET_HENDELSE, vurdering.prioritet).toLowerCase()}
      </Merke>
      <span className="inline-flex items-center gap-1 rounded-sm border border-border px-1.5 py-0.5 text-[11px] font-medium leading-none text-foreground">
        {utledet && <span className="font-mono font-semibold">/kompleksitet:</span>}
        {utledet ? etikett(KOMPLEKSITET, vurdering.kompleksitet).toLowerCase() : etikett(KOMPLEKSITET, vurdering.kompleksitet)}
      </span>
    </>
  );
}
