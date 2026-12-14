import type { CSSProperties, ReactNode } from "react";
import { KOMPLEKSITET, PRIORITET_HENDELSE, etikett } from "@/data/codelists";
import { PRIORITETSFARGE, type Vurdering } from "@/lib/situasjonsbilde";

export const fargevariabel = (variabel: string) => ({ "--f": `var(${variabel})` }) as CSSProperties;

export function Merke({ variabel, children }: { variabel: string; children: ReactNode }) {
  return (
    <span
      style={fargevariabel(variabel)}
      className="inline-flex items-center gap-1.5 rounded-sm border border-(--f) px-1.5 py-0.5 text-[11px] font-semibold leading-none text-foreground"
    >
      <span className="size-2 rounded-full bg-(--f)" />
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

export function Vurderingsmerker({ vurdering, aktør }: { vurdering: Vurdering | null; aktør: string }) {
  if (!vurdering) {
    return <span className="text-[11px] text-muted-foreground">Ikke vurdert av {aktør}</span>;
  }
  return (
    <>
      <Merke variabel={PRIORITETSFARGE[vurdering.prioritet]}>
        Prioritet: {etikett(PRIORITET_HENDELSE, vurdering.prioritet).toLowerCase()}
      </Merke>
      <span className="inline-flex items-center rounded-sm border border-border px-1.5 py-0.5 text-[11px] font-medium leading-none text-foreground">
        {etikett(KOMPLEKSITET, vurdering.kompleksitet)}
      </span>
    </>
  );
}
