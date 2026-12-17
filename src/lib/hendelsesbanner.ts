import { KOMPLEKSITET, PRIORITET_HENDELSE, etikett } from "@/data/codelists";
import { VURDERINGSNAVN, vurderingFor, type Perspektiv } from "@/lib/situasjonsbilde";
import type { Hendelse, PrioritetHendelse } from "@/types/geografiskeHendelser";
import { hendelsesnøkkel } from "@/utils/symbolMapper";

/* ───────────── Toppbanner for aktiv hendelse ───────────── */

export interface Hendelsesbanner {
  /** Klassenavn og kodeverdi fra skjemaet, f.eks. «Naturhendelse · skogGressMarkbrann». */
  typetekst: string;
  /** Prioritet og kompleksitet i valgt aktørperspektiv. */
  vurderingstekst: string;
  /** Styrer fargeaksenten; en etat uten egen vurdering gir «ikkeSatt». */
  prioritet: PrioritetHendelse;
}

export function hendelsesbanner(hendelse: Hendelse, perspektiv: Perspektiv): Hendelsesbanner {
  const kode = hendelsesnøkkel(hendelse).code;
  const typetekst =
    kode === hendelse.hendelsesType ? hendelse.hendelsesType : `${hendelse.hendelsesType} · ${kode}`;
  const vurdering = vurderingFor(hendelse, perspektiv);
  const prioritet = vurdering ? etikett(PRIORITET_HENDELSE, vurdering.prioritet) : "";
  const kompleksitet = vurdering ? etikett(KOMPLEKSITET, vurdering.kompleksitet) : "";
  const vurderingstekst = !vurdering
    ? `${VURDERINGSNAVN[perspektiv]}: ikke vurdert`
    : perspektiv === "felles"
      ? `Felles /prioritet: ${prioritet} · /kompleksitet: ${kompleksitet}`
      : `${VURDERINGSNAVN[perspektiv]}: ${prioritet} · ${kompleksitet}`;
  return { typetekst, vurderingstekst, prioritet: vurdering?.prioritet ?? "ikkeSatt" };
}
