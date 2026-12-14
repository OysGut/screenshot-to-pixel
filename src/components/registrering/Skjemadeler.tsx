import type { ReactNode } from "react";
import type * as GeoJSON from "geojson";
import { CheckCircle2, MapPin, TriangleAlert } from "lucide-react";
import type { Kodeliste } from "@/data/codelists";
import { geometribeskrivelse } from "@/utils/registrering";

export const INNDATA =
  "w-full rounded-sm border border-border bg-background px-2 py-1.5 text-[13px] text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50";

interface FeltProps {
  id: string;
  navn: string;
  /** Attributtnavnet i applikasjonsskjemaet. */
  attributt: string;
  påkrevd?: boolean;
  hjelp?: ReactNode;
  feil?: string | false;
  children: ReactNode;
}

export function Felt({ id, navn, attributt, påkrevd, hjelp, feil, children }: FeltProps) {
  return (
    <div className="min-w-0">
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-xs font-semibold text-foreground">
          {navn}
          {påkrevd && <span className="text-prio-hoy"> *</span>}
        </label>
        <code className="truncate font-mono text-[10.5px] text-muted-foreground">{attributt}</code>
      </div>
      {children}
      {feil && (
        <p
          role="alert"
          className="mt-1 flex items-start gap-1 text-[11px] font-semibold text-prio-hoy"
        >
          <TriangleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
          {feil}
        </p>
      )}
      {hjelp && <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{hjelp}</p>}
    </div>
  );
}

interface KodevalgProps<K extends string> {
  id: string;
  liste: Kodeliste<K>;
  verdi: K | "";
  onVelg: (kode: K) => void;
  /** Teksten for «ingen verdi valgt». Uten den må en verdi alltid være valgt. */
  tom?: string;
  deaktivert?: boolean;
  feil?: boolean;
}

/** Nedtrekksliste med alle verdiene i en kodeliste, vist som norsk etikett og kodenavn. */
export function Kodevalg<K extends string>({
  id,
  liste,
  verdi,
  onVelg,
  tom,
  deaktivert,
  feil,
}: KodevalgProps<K>) {
  return (
    <select
      id={id}
      value={verdi}
      disabled={deaktivert}
      aria-invalid={feil || undefined}
      onChange={(hendelse) => {
        const valgt = liste.verdier.find((v) => v.kode === hendelse.target.value);
        if (valgt) onVelg(valgt.kode);
      }}
      className={`${INNDATA} ${feil ? "border-prio-hoy" : ""}`}
    >
      {tom !== undefined && <option value="">{tom}</option>}
      {liste.verdier.map((v) => (
        <option key={v.kode} value={v.kode}>
          {v.etikett} ({v.kode})
        </option>
      ))}
    </select>
  );
}

export const definisjon = (liste: Kodeliste, kode: string) =>
  liste.verdier.find((v) => v.kode === kode)?.definisjon;

interface PosisjonsfeltProps {
  navn: string;
  attributt: string;
  geometri: GeoJSON.Geometry | null;
  påkrevd?: boolean;
  merknad?: string;
  deaktivert?: boolean;
  onVelg: () => void;
}

export function Posisjonsfelt({
  navn,
  attributt,
  geometri,
  påkrevd,
  merknad,
  deaktivert,
  onVelg,
}: PosisjonsfeltProps) {
  return (
    <div className="rounded-sm border border-border bg-card px-3 py-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-semibold text-foreground">
          {navn}
          {påkrevd && <span className="text-prio-hoy"> *</span>}
        </span>
        <code className="font-mono text-[10.5px] text-muted-foreground">{attributt}</code>
      </div>
      <div className="mt-1.5 flex items-center gap-3">
        <p
          className={`min-w-0 flex-1 font-mono text-[12px] ${geometri ? "text-json-tekst" : "text-muted-foreground"}`}
        >
          {geometribeskrivelse(geometri)}
        </p>
        <button
          type="button"
          onClick={onVelg}
          disabled={deaktivert}
          aria-label={`Velg posisjon i kartet: ${attributt}`}
          className="flex shrink-0 items-center gap-1.5 rounded-sm border border-primary px-2.5 py-1.5 text-xs font-semibold text-primary hover:bg-primary hover:text-primary-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50"
        >
          <MapPin className="size-3.5" aria-hidden />
          {geometri ? "Velg på nytt i kartet" : "Velg posisjon i kartet"}
        </button>
      </div>
      {merknad && <p className="mt-1 text-[11px] text-muted-foreground">{merknad}</p>}
    </div>
  );
}

export const Seksjon = ({ tittel, children }: { tittel: string; children: ReactNode }) => (
  <section className="space-y-3">
    <h3 className="border-b border-border pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
      {tittel}
    </h3>
    {children}
  </section>
);

interface LagrefeltProps {
  mangler: readonly string[];
  knapp: string;
  onLagre: () => void;
}

/** Lagreknappen er sperret til alle påkrevde felt og restriksjoner er oppfylt. */
export function Lagrefelt({ mangler, knapp, onLagre }: LagrefeltProps) {
  const klar = mangler.length === 0;
  return (
    <div className="flex items-start gap-4 border-t border-border pt-3">
      <div className="min-w-0 flex-1 text-[12px]">
        {klar ? (
          <p className="flex items-center gap-1.5 font-semibold text-etat-helse">
            <CheckCircle2 className="size-4" aria-hidden />
            Alle påkrevde felt og restriksjoner er oppfylt.
          </p>
        ) : (
          <ul aria-label="Mangler før lagring" className="space-y-0.5 text-muted-foreground">
            {mangler.map((mangel) => (
              <li key={mangel} className="flex items-start gap-1.5">
                <TriangleAlert className="mt-px size-3.5 shrink-0 text-prio-middels" aria-hidden />
                {mangel}
              </li>
            ))}
          </ul>
        )}
      </div>
      <button
        type="button"
        onClick={onLagre}
        disabled={!klar}
        className="shrink-0 rounded-sm bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-40"
      >
        {knapp}
      </button>
    </div>
  );
}

const fyll = (tall: number) => String(tall).padStart(2, "0");

/** ISO-tidspunkt vist i nettleserens tidssone, i formatet et datetime-local-felt bruker. */
export function tilLokalTid(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  return `${d.getFullYear()}-${fyll(d.getMonth() + 1)}-${fyll(d.getDate())}T${fyll(d.getHours())}:${fyll(d.getMinutes())}`;
}

export const fraLokalTid = (verdi: string) => (verdi ? new Date(verdi).toISOString() : "");
