import { useState } from "react";
import { Archive, ArchiveRestore, CheckCheck } from "lucide-react";

import { SchemaSpotlight, type Røntgenmerke } from "@/components/SchemaSpotlight";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { STATUS } from "@/data/codelists";
import { formaterTid, type Oppføring, type Register } from "@/lib/situasjonsbilde";
import type { Fellesegenskaper, Scenario, Status } from "@/types/geografiskeHendelser";
import {
  berørtAvAvslutning,
  harLivssyklus,
  type Arkiv,
  type Hendelsesavslutning,
} from "@/utils/lifecycle";
import { Lenke } from "./Paneldeler";

/** Livssyklusendringer fra detaljpanelet. Alle går via scenarioet i ruten. */
export interface Livssyklushandlinger {
  onStatus: (tiltakId: string, status: Status) => void;
  onArkiver: (id: string) => void;
  onAvsluttHendelse: (hendelseId: string, valg: Hendelsesavslutning) => void;
  onGjenåpne: (id: string) => void;
  onMerknad: (nummer: number) => void;
}

const knapp =
  "inline-flex items-center gap-1.5 rounded-sm border border-border bg-card px-2.5 py-1.5 text-xs font-semibold text-foreground hover:border-primary focus-visible:outline-2 focus-visible:outline-ring";

const kode = "font-mono text-[11px] text-json-tekst";

function Hendelsesdialog({
  antall,
  onBekreft,
}: {
  antall: { aktiveTiltak: number; tilordnedeRessurser: number };
  onBekreft: (valg: Hendelsesavslutning) => void;
}) {
  const [kvitterTiltak, setKvitterTiltak] = useState(true);
  const [frigiRessurser, setFrigiRessurser] = useState(true);
  return (
    <AlertDialog
      onOpenChange={(åpen) => {
        if (!åpen) return;
        setKvitterTiltak(true);
        setFrigiRessurser(true);
      }}
    >
      <AlertDialogTrigger asChild>
        <button type="button" className={knapp}>
          <Archive className="size-3.5" aria-hidden />
          Avslutt / Arkiver (sett gyldigTil)
        </button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Avslutt og arkiver hendelse?</AlertDialogTitle>
          <AlertDialogDescription>
            <code className="font-mono">Fellesegenskaper.gyldigTil</code> stemples med tidspunktet
            nå, og <code className="font-mono">versjonId</code> økes. Hendelsen har ingen egen status
            i applikasjonsskjemaet. Den flyttes ut av det aktive kartet og kan gjenåpnes fra Arkiv.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex flex-col gap-3 text-sm text-foreground">
          <label className="flex items-start gap-2.5">
            <Checkbox
              checked={kvitterTiltak}
              onCheckedChange={(på) => setKvitterTiltak(på === true)}
              className="mt-0.5"
            />
            <span>
              Kvitter ut alle aktive tiltakslokasjoner på hendelsen ({antall.aktiveTiltak}){" "}
              <span className="block text-xs text-muted-foreground">
                <code className="font-mono">status = gjennomførtEllerAvsluttet</code> +{" "}
                <code className="font-mono">gyldigTil</code>
              </span>
            </span>
          </label>
          <label className="flex items-start gap-2.5">
            <Checkbox
              checked={frigiRessurser}
              onCheckedChange={(på) => setFrigiRessurser(på === true)}
              className="mt-0.5"
            />
            <span>
              Frigi alle tilordnede ressurser tilbake til fri ressurs-pool (
              {antall.tilordnedeRessurser}){" "}
              <span className="block text-xs text-muted-foreground">
                <code className="font-mono">hendelseId = null</code>,{" "}
                <code className="font-mono">tilgjengelighetOps = ledig</code>,{" "}
                <code className="font-mono">tilgjengelighetHendelse = ikkeSatt</code>
              </span>
            </span>
          </label>
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel>Avbryt</AlertDialogCancel>
          <AlertDialogAction onClick={() => onBekreft({ kvitterTiltak, frigiRessurser })}>
            Avslutt og arkiver
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function Arkiverdialog({ klasse, onBekreft }: { klasse: string; onBekreft: () => void }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <button type="button" className={knapp}>
          <Archive className="size-3.5" aria-hidden />
          Avslutt / Arkiver (sett gyldigTil)
        </button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Avslutte og arkivere?</AlertDialogTitle>
          <AlertDialogDescription>
            <code className="font-mono">{klasse}</code> har ingen egen status.{" "}
            <code className="font-mono">Fellesegenskaper.gyldigTil</code> stemples med tidspunktet
            nå, <code className="font-mono">versjonId</code> økes, og objektet flyttes til Arkiv.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Avbryt</AlertDialogCancel>
          <AlertDialogAction onClick={onBekreft}>Avslutt og arkiver</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

const HENDELSESKLASSER = [
  "Naturhendelse",
  "Ulykke",
  "Sikkerhetshendelse",
  "PlanlagtHendelse",
  "Helsesamvirke",
  "AnnenHendelse",
];

/**
 * Utkvittering, arkivering og gjenåpning. Viser forskjellen i skjemaet: bare `Tiltakslokasjon` har
 * `status`; alle andre klasser avsluttes med `Fellesegenskaper.gyldigTil` alene.
 */
export function Livssyklus({
  oppføring,
  scenario,
  register,
  arkiv,
  handlinger,
  onVelg,
}: {
  oppføring: Oppføring;
  scenario: Scenario;
  register: Register;
  arkiv: Arkiv;
  handlinger: Livssyklushandlinger;
  onVelg: (id: string) => void;
}) {
  const { id, klasse } = oppføring;
  const egenLivssyklus = harLivssyklus(klasse);
  const arkivertSelv = arkiv.egne.has(id);
  const følgerHendelse = !arkivertSelv && arkiv.alle.has(id);
  if (!egenLivssyklus && !følgerHendelse) return null;

  const data = oppføring.data as Fellesegenskaper & { status?: Status };
  const erTiltak = klasse === "Tiltakslokasjon";
  const erHendelse = HENDELSESKLASSER.includes(klasse);
  const versjon = data.identifikasjon.versjonId;

  const merke: Røntgenmerke = erTiltak
    ? {
        tekst: "Tiltakslokasjon.status + Fellesegenskaper.gyldigTil",
        mål: { entityId: "Tiltakslokasjon", attributeName: "status" },
      }
    : erHendelse
      ? {
          tekst:
            "Kun Fellesegenskaper.gyldigTil (mangler egen Hendelse.status · se Merknad #10)",
          mål: { entityId: "Fellesegenskaper", attributeName: "gyldigTil" },
          onKlikk: () => handlinger.onMerknad(10),
        }
      : {
          tekst: "Kun Fellesegenskaper.gyldigTil",
          mål: { entityId: "Fellesegenskaper", attributeName: "gyldigTil" },
        };

  return (
    <SchemaSpotlight
      anchorId="livssyklus"
      label="Livssyklus og utkvittering"
      className="mb-5"
      xray={merke}
    >
      {arkivertSelv ? (
        <section
          aria-label="Arkivert"
          data-testid="arkivert-hode"
          className="gh-arkivhode rounded-sm border px-3 py-2.5"
        >
          <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-foreground">
            <Archive className="size-4" aria-hidden />
            Arkivert / avsluttet
          </h3>
          <dl className="mt-2 grid grid-cols-[92px_minmax(0,1fr)] gap-x-3 gap-y-1 text-xs">
            <dt className="font-mono text-muted-foreground">gyldigTil</dt>
            <dd className="text-foreground">
              {data.gyldigTil ? formaterTid(data.gyldigTil) : "ikke satt"}
            </dd>
            {erTiltak && (
              <>
                <dt className="font-mono text-muted-foreground">status</dt>
                <dd>
                  <code className={kode}>{data.status}</code>
                </dd>
              </>
            )}
            <dt className="font-mono text-muted-foreground">versjonId</dt>
            <dd>
              <code className={kode}>{versjon ?? "ikke satt"}</code>
            </dd>
          </dl>
          <button type="button" onClick={() => handlinger.onGjenåpne(id)} className={`mt-2.5 ${knapp}`}>
            <ArchiveRestore className="size-3.5" aria-hidden />
            Gjenåpne
          </button>
        </section>
      ) : følgerHendelse ? (
        <section aria-label="Arkivert med hendelsen" className="gh-arkivhode rounded-sm border px-3 py-2.5">
          <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-foreground">
            <Archive className="size-4" aria-hidden />
            Hendelsen er arkivert
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
            Objektet har ikke egen <code className="font-mono">gyldigTil</code>, men følger hendelsen
            ut av det aktive situasjonsbildet. Gjenåpne hendelsen for å hente det tilbake.
          </p>
          {oppføring.hendelseId && (
            <div className="mt-2">
              <Lenke id={oppføring.hendelseId} register={register} onVelg={onVelg} />
            </div>
          )}
        </section>
      ) : (
        <section aria-label="Livssyklus" className="rounded-sm border border-border bg-card px-3 py-2.5">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Livssyklus / Status
          </h3>
          {erTiltak ? (
            <>
              <div
                role="radiogroup"
                aria-label="status"
                className="mt-2 grid grid-cols-3 overflow-hidden rounded-sm border border-border"
              >
                {STATUS.verdier.map((verdi) => {
                  const valgt = data.status === verdi.kode;
                  return (
                    <button
                      key={verdi.kode}
                      type="button"
                      role="radio"
                      aria-checked={valgt}
                      title={`${verdi.kode}: ${verdi.definisjon}`}
                      onClick={() => handlinger.onStatus(id, verdi.kode)}
                      className={`border-r border-border px-1.5 py-1.5 text-[11px] font-semibold leading-tight last:border-r-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring ${
                        valgt
                          ? "bg-primary text-primary-foreground"
                          : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                      }`}
                    >
                      {verdi.etikett}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">
                <span className="font-mono">status: </span>
                <code className={kode}>{data.status}</code> ·{" "}
                <span className="font-mono">versjonId: </span>
                <code className={kode}>{versjon ?? "ikke satt"}</code>
              </p>
              <button
                type="button"
                onClick={() => handlinger.onStatus(id, "gjennomførtEllerAvsluttet")}
                className={`mt-2 ${knapp}`}
              >
                <CheckCheck className="size-3.5" aria-hidden />
                Kvitter ut tiltak
              </button>
            </>
          ) : (
            <>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                <code className="font-mono text-foreground">{erHendelse ? "Hendelse" : klasse}</code>{" "}
                har ingen egen status i applikasjonsskjemaet og avsluttes bare med{" "}
                <code className="font-mono text-foreground">Fellesegenskaper.gyldigTil</code>.{" "}
                <span className="font-mono">versjonId: </span>
                <code className={kode}>{versjon ?? "ikke satt"}</code>
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {erHendelse ? (
                  <Hendelsesdialog
                    antall={berørtAvAvslutning(scenario, id)}
                    onBekreft={(valg) => handlinger.onAvsluttHendelse(id, valg)}
                  />
                ) : (
                  <Arkiverdialog klasse={klasse} onBekreft={() => handlinger.onArkiver(id)} />
                )}
                {erHendelse && (
                  <button
                    type="button"
                    onClick={() => handlinger.onMerknad(10)}
                    className="text-[11px] text-muted-foreground underline underline-offset-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    Se Merknad #10
                  </button>
                )}
              </div>
            </>
          )}
        </section>
      )}
    </SchemaSpotlight>
  );
}
