import type * as GeoJSON from "geojson";
import { useState, type ReactNode } from "react";
import { Check, Copy, MousePointerClick, PanelRightClose } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { finnKodeverdi } from "@/data/codelists";
import {
  AKTØRFARGE,
  alleKoordinater,
  formaterTid,
  kodelisteFor,
  referertAv,
  type Oppføring,
  type Perspektiv,
  type Register,
} from "@/lib/situasjonsbilde";
import type { Aktør } from "@/types/geografiskeHendelser";
import { fargevariabel } from "./Merker";

const FELLES_NØKLER = [
  "identifikasjon",
  "registreringstidspunkt",
  "oppdateringstidspunkt",
  "gyldigFra",
  "gyldigTil",
  "kommentar",
  "geometriobjekt",
];

const UTLEDET: Record<string, readonly string[]> = {
  Objekt: ["posisjon", "posisjonskvalitet"],
  Hendelse: ["prioritet", "kompleksitet"],
};

const HENDELSESKLASSER = ["Naturhendelse", "Ulykke", "Sikkerhetshendelse", "PlanlagtHendelse", "Helsesamvirke", "AnnenHendelse"];

type Post = Record<string, unknown>;

const erPost = (verdi: unknown): verdi is Post => typeof verdi === "object" && verdi !== null && !Array.isArray(verdi);
const erGeometri = (verdi: unknown): verdi is GeoJSON.Geometry =>
  erPost(verdi) && typeof verdi["type"] === "string" && ("coordinates" in verdi || "geometries" in verdi);
const erTidspunkt = (verdi: unknown): verdi is string =>
  typeof verdi === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(verdi);
const erRelasjon = (nøkkel: string) => /Ids?$/.test(nøkkel);

function geometritekst(geometri: GeoJSON.Geometry): string {
  const koordinater = alleKoordinater(geometri);
  if (geometri.type === "Point") {
    const [lng = 0, lat = 0] = geometri.coordinates;
    return `Point · ${lat.toFixed(5)}° N, ${lng.toFixed(5)}° Ø`;
  }
  return `${geometri.type} · ${koordinater.length} koordinater`;
}

interface PanelProps {
  oppføring: Oppføring | null;
  register: Register;
  perspektiv: Perspektiv;
  onVelg: (id: string) => void;
  onLukk: () => void;
}

export function Inspeksjonspanel({ oppføring, register, perspektiv, onVelg, onLukk }: PanelProps) {
  return (
    <aside className="flex w-[380px] shrink-0 flex-col border-l border-border bg-panel" aria-label="Inspeksjon av valgt objekt">
      <div className="flex items-start gap-3 border-b border-border px-4 py-3">
        <div className="min-w-0 flex-1">
          {oppføring ? (
            <>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">{oppføring.klasse}</p>
              <h2 className="text-base font-semibold leading-snug text-foreground">{oppføring.tittel}</h2>
              {oppføring.undertittel && <p className="mt-0.5 text-xs text-muted-foreground">{oppføring.undertittel}</p>}
            </>
          ) : (
            <h2 className="text-base font-semibold text-foreground">Inspeksjon</h2>
          )}
        </div>
        <button
          type="button"
          onClick={onLukk}
          aria-label="Skjul inspeksjonspanel"
          className="rounded-sm p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          <PanelRightClose className="size-4" aria-hidden />
        </button>
      </div>

      {oppføring ? (
        <Tabs defaultValue="detaljer" className="flex min-h-0 flex-1 flex-col gap-0">
          <TabsList className="mx-4 mt-3 grid h-9 grid-cols-2 rounded-sm bg-secondary">
            <TabsTrigger value="detaljer" className="rounded-sm text-xs">
              Detaljer
            </TabsTrigger>
            <TabsTrigger value="json" className="rounded-sm text-xs">
              Røntgenvisning (JSON)
            </TabsTrigger>
          </TabsList>
          <TabsContent value="detaljer" className="min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-3">
            <Detaljer oppføring={oppføring} register={register} perspektiv={perspektiv} onVelg={onVelg} />
          </TabsContent>
          <TabsContent value="json" className="flex min-h-0 flex-1 flex-col px-4 pb-4 pt-3">
            <Røntgenvisning key={oppføring.id} oppføring={oppføring} />
          </TabsContent>
        </Tabs>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-8 text-center">
          <MousePointerClick className="size-8 text-muted-foreground" aria-hidden />
          <p className="text-sm text-muted-foreground">
            Klikk på en hendelse i listen eller på et objekt i kartet for å se detaljer og Røntgenvisning.
          </p>
        </div>
      )}
    </aside>
  );
}

/* ───────────── Detaljer ───────────── */

function Seksjon({ tittel, children }: { tittel: string; children: ReactNode }) {
  return (
    <section className="mt-5 first:mt-0">
      <h3 className="mb-2 border-b border-border pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        {tittel}
      </h3>
      <dl className="space-y-2.5">{children}</dl>
    </section>
  );
}

function Rad({ navn, utledet, children }: { navn: string; utledet?: boolean; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[148px_minmax(0,1fr)] gap-3">
      <dt className="break-words font-mono text-[11px] leading-5 text-muted-foreground">
        {utledet ? "/" : ""}
        {navn}
        {utledet && <span className="ml-1 rounded-sm bg-secondary px-1 font-sans text-[10px] text-foreground">utledet</span>}
      </dt>
      <dd className="min-w-0 text-[13px] leading-5 text-foreground">{children}</dd>
    </div>
  );
}

function Kodevisning({ klasse, nøkkel, kode }: { klasse: string; nøkkel: string; kode: string }) {
  const liste = kodelisteFor(klasse, nøkkel);
  const verdi = liste ? finnKodeverdi(liste, kode) : undefined;
  if (!liste || !verdi) return <span>{kode}</span>;
  const aktørfarge = liste.navn === "Aktør" || liste.navn === "Hovedaktør" ? AKTØRFARGE[kode as Aktør] : undefined;
  return (
    <div>
      <p className="flex flex-wrap items-center gap-x-2">
        {aktørfarge && <span style={fargevariabel(aktørfarge)} className="size-2.5 rounded-full bg-(--f)" />}
        <span className="font-semibold">{verdi.etikett}</span>
        <code className="rounded-sm bg-secondary px-1 font-mono text-[11px] text-json-tekst">{verdi.kode}</code>
      </p>
      <p className="text-xs leading-snug text-muted-foreground">
        <span className="font-mono text-[10px]">{liste.navn}: </span>
        {verdi.definisjon}
      </p>
    </div>
  );
}

function Lenke({ id, register, onVelg }: { id: string; register: Register; onVelg: (id: string) => void }) {
  const mål = register.get(id);
  if (!mål) return <code className="font-mono text-[11px] text-muted-foreground">{id}</code>;
  return (
    <button
      type="button"
      onClick={() => onVelg(id)}
      className="block w-full rounded-sm border border-border bg-card px-2 py-1 text-left hover:border-primary hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
    >
      <span className="block truncate text-xs font-semibold text-foreground">{mål.tittel}</span>
      <span className="block truncate font-mono text-[10px] text-muted-foreground">{mål.klasse}</span>
    </button>
  );
}

function Detaljer({
  oppføring,
  register,
  perspektiv,
  onVelg,
}: {
  oppføring: Oppføring;
  register: Register;
  perspektiv: Perspektiv;
  onVelg: (id: string) => void;
}) {
  const data = oppføring.data as Post;
  const klasse = oppføring.klasse;
  const utledede = UTLEDET[HENDELSESKLASSER.includes(klasse) ? "Hendelse" : klasse] ?? [];
  const egne = Object.entries(data).filter(([nøkkel]) => !FELLES_NØKLER.includes(nøkkel) && !erRelasjon(nøkkel));
  const relasjoner = Object.entries(data).filter(([nøkkel]) => erRelasjon(nøkkel));
  const innkommende = referertAv(register, oppføring.id);
  const grupper = new Map<string, Oppføring[]>();
  for (const referanse of innkommende) {
    grupper.set(referanse.klasse, [...(grupper.get(referanse.klasse) ?? []), referanse]);
  }
  const identifikasjon = erPost(data["identifikasjon"]) ? data["identifikasjon"] : null;

  const verdi = (nøkkel: string, innhold: unknown): ReactNode => {
    if (innhold === null) return <span className="text-muted-foreground">Ingen</span>;
    if (typeof innhold === "boolean") {
      return (
        <span className="font-semibold">
          {innhold ? "Ja" : "Nei"} <code className="font-mono text-[11px] font-normal text-json-logisk">{String(innhold)}</code>
        </span>
      );
    }
    if (typeof innhold === "number") return <span className="font-mono">{innhold}</span>;
    if (erGeometri(innhold)) return <span className="font-mono text-xs">{geometritekst(innhold)}</span>;
    if (erTidspunkt(innhold)) return formaterTid(innhold);
    if (typeof innhold === "string") {
      return kodelisteFor(klasse, nøkkel) ? <Kodevisning klasse={klasse} nøkkel={nøkkel} kode={innhold} /> : innhold;
    }
    if (Array.isArray(innhold)) {
      if (innhold.length === 0) return <span className="text-muted-foreground">Ingen</span>;
      if (nøkkel === "aktørPerspektiv") {
        return (
          <ul className="space-y-2">
            {innhold.filter(erPost).map((rad) => {
              const aktør = String(rad["aktør"]);
              return (
                <li
                  key={aktør}
                  className={`rounded-sm border px-2 py-1.5 ${aktør === perspektiv ? "border-primary bg-secondary" : "border-border"}`}
                >
                  <Kodevisning klasse={klasse} nøkkel="opphavsaktør" kode={aktør} />
                  <div className="mt-1.5 space-y-1.5 border-t border-border pt-1.5">
                    <Kodevisning klasse={klasse} nøkkel="prioritet" kode={String(rad["prioritet"])} />
                    {typeof rad["kompleksitet"] === "string" && (
                      <Kodevisning klasse={klasse} nøkkel="kompleksitet" kode={rad["kompleksitet"]} />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        );
      }
      if (nøkkel === "referanseruter") {
        return (
          <p className="flex flex-wrap gap-1">
            {innhold.filter(erPost).map((rute) => (
              <code key={String(rute["referanse"])} className="rounded-sm bg-secondary px-1.5 py-0.5 font-mono text-xs">
                {String(rute["referanse"])}
              </code>
            ))}
          </p>
        );
      }
      if (nøkkel === "fargekodeBygg") {
        return (
          <ul className="space-y-1.5">
            {innhold.filter(erPost).map((side) => (
              <li key={String(side["bygningsSide"])}>
                <Kodevisning klasse={klasse} nøkkel="bygningsSide" kode={String(side["bygningsSide"])} />
              </li>
            ))}
          </ul>
        );
      }
      if (innhold.every((element) => typeof element === "string")) {
        return (
          <ul className="list-inside list-disc">
            {innhold.map((element) => (
              <li key={String(element)}>{String(element)}</li>
            ))}
          </ul>
        );
      }
      return (
        <ul className="space-y-1">
          {innhold.filter(erPost).map((element, indeks) => {
            const id = erPost(element["identifikasjon"]) ? String(element["identifikasjon"]["lokalId"]) : String(indeks);
            return (
              <li key={id}>
                <Lenke id={id} register={register} onVelg={onVelg} />
              </li>
            );
          })}
        </ul>
      );
    }
    return <code className="font-mono text-xs">{JSON.stringify(innhold)}</code>;
  };

  return (
    <div>
      <Seksjon tittel="Egenskaper">
        {egne.map(([nøkkel, innhold]) => (
          <Rad key={nøkkel} navn={nøkkel} utledet={utledede.includes(nøkkel)}>
            {verdi(nøkkel, innhold)}
          </Rad>
        ))}
      </Seksjon>

      {(relasjoner.length > 0 || grupper.size > 0) && (
        <Seksjon tittel="Relasjoner">
          {relasjoner.map(([nøkkel, innhold]) => {
            const ider = Array.isArray(innhold) ? innhold.map(String) : typeof innhold === "string" ? [innhold] : [];
            return (
              <Rad key={nøkkel} navn={nøkkel}>
                {ider.length === 0 ? (
                  <span className="text-muted-foreground">
                    {nøkkel === "hendelseId" ? "Ingen – fri ressurs" : "Ingen"}
                  </span>
                ) : (
                  <ul className="space-y-1">
                    {ider.map((id) => (
                      <li key={id}>
                        <Lenke id={id} register={register} onVelg={onVelg} />
                      </li>
                    ))}
                  </ul>
                )}
              </Rad>
            );
          })}
          {[...grupper.entries()].map(([gruppeklasse, medlemmer]) => (
            <Rad key={gruppeklasse} navn={`← ${gruppeklasse}`}>
              <ul className="space-y-1">
                {medlemmer.map((medlem) => (
                  <li key={medlem.id}>
                    <Lenke id={medlem.id} register={register} onVelg={onVelg} />
                  </li>
                ))}
              </ul>
            </Rad>
          ))}
        </Seksjon>
      )}

      {identifikasjon ? (
        <Seksjon tittel="Fellesegenskaper">
          <Rad navn="lokalId">
            <code className="break-all font-mono text-xs">{String(identifikasjon["lokalId"])}</code>
          </Rad>
          <Rad navn="navnerom">
            <code className="break-all font-mono text-xs">{String(identifikasjon["navnerom"])}</code>
          </Rad>
          {typeof identifikasjon["versjonId"] === "string" && (
            <Rad navn="versjonId">
              <code className="font-mono text-xs">{identifikasjon["versjonId"]}</code>
            </Rad>
          )}
          {FELLES_NØKLER.slice(1).map((nøkkel) => {
            const innhold = data[nøkkel];
            if (typeof innhold !== "string") return null;
            return (
              <Rad key={nøkkel} navn={nøkkel}>
                {erTidspunkt(innhold) ? formaterTid(innhold) : innhold}
              </Rad>
            );
          })}
        </Seksjon>
      ) : (
        <p className="mt-5 rounded-sm border border-border bg-card px-3 py-2 text-xs text-muted-foreground">
          {klasse} arver ikke Fellesegenskaper i applikasjonsskjemaet.
        </p>
      )}
    </div>
  );
}

/* ───────────── Røntgenvisning ───────────── */

const JSON_MØNSTER = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g;

function fargeleggJson(tekst: string): ReactNode[] {
  const deler: ReactNode[] = [];
  let forrige = 0;
  for (const treff of tekst.matchAll(JSON_MØNSTER)) {
    const start = treff.index;
    if (start > forrige) deler.push(tekst.slice(forrige, start));
    const [hele, streng, kolon, logisk, tall] = treff;
    if (streng && kolon) {
      deler.push(
        <span key={start} className="text-json-nokkel">
          {streng}
        </span>,
        kolon,
      );
    } else if (streng) {
      deler.push(
        <span key={start} className="text-json-tekst">
          {streng}
        </span>,
      );
    } else if (logisk) {
      deler.push(
        <span key={start} className="text-json-logisk">
          {logisk}
        </span>,
      );
    } else if (tall) {
      deler.push(
        <span key={start} className="text-json-tall">
          {tall}
        </span>,
      );
    }
    forrige = start + hele.length;
  }
  deler.push(tekst.slice(forrige));
  return deler;
}

function Røntgenvisning({ oppføring }: { oppføring: Oppføring }) {
  const [kopiert, setKopiert] = useState(false);
  const json = JSON.stringify(oppføring.data, null, 2);

  const kopier = async () => {
    try {
      await navigator.clipboard.writeText(json);
      setKopiert(true);
      window.setTimeout(() => setKopiert(false), 2000);
    } catch {
      setKopiert(false);
    }
  };

  return (
    <>
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="min-w-0 text-xs text-muted-foreground">
          Objektet slik det er lagret, i samsvar med klassen{" "}
          <code className="font-mono text-foreground">{oppføring.klasse}</code>.
        </p>
        <button
          type="button"
          onClick={kopier}
          className="flex shrink-0 items-center gap-1.5 rounded-sm border border-border bg-card px-2.5 py-1.5 text-xs font-semibold text-foreground hover:border-primary focus-visible:outline-2 focus-visible:outline-ring"
        >
          {kopiert ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
          {kopiert ? "Kopiert" : "Kopier JSON"}
        </button>
      </div>
      <pre
        data-testid="rontgen-json"
        className="min-h-0 flex-1 overflow-auto rounded-sm border border-border bg-background p-3 font-mono text-[11.5px] leading-relaxed text-foreground"
      >
        {fargeleggJson(json)}
      </pre>
    </>
  );
}
