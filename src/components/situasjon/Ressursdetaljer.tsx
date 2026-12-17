import { DummyText } from "@/components/DummyText";
import { ScanEye } from "lucide-react";
import { Modellfelt } from "@/components/ModelLinkedField";
import { feltkobling } from "@/lib/modellkobling";
import { SchemaSpotlight } from "@/components/SchemaSpotlight";
import {
  TILGJENGELIGHET_HENDELSE,
  TILGJENGELIGHET_OPS,
  finnKodeverdi,
  type Kodeliste,
} from "@/data/codelists";
import { TILGJENGELIGHETSFARGE, type Register } from "@/lib/situasjonsbilde";
import { ressursrelasjoner } from "@/lib/ressursrelasjoner";
import type {
  Ressurs,
  Scenario,
  TilgjengelighetHendelse,
  TilgjengelighetOps,
} from "@/types/geografiskeHendelser";
import { harUlikTilgjengelighet } from "@/utils/schemaValidation";
import { fargevariabel } from "./Merker";
import { Lenke, Merknad, Tilleggstittel, type Ressurshandlinger } from "./Paneldeler";

function Tilgjengelighetsboks<K extends TilgjengelighetOps | TilgjengelighetHendelse>({
  rolle,
  attributt,
  liste,
  verdi,
  onEndre,
}: {
  rolle: string;
  attributt: string;
  liste: Kodeliste<K>;
  verdi: K;
  onEndre: (verdi: K) => void;
}) {
  const felt = `${attributt}-felt`;
  return (
    <div
      style={fargevariabel(TILGJENGELIGHETSFARGE[verdi])}
      className="rounded-sm border border-border border-t-4 border-t-(--fb) bg-card px-2.5 py-2"
    >
      <label htmlFor={felt} className="block text-xs font-semibold leading-snug text-foreground">
        {rolle}
      </label>
      <code className="block font-mono text-[10px] text-muted-foreground">{attributt}</code>
      <select
        id={felt}
        value={verdi}
        onChange={(e) => onEndre(e.target.value as K)}
        className="mt-1.5 w-full rounded-sm border border-input bg-background px-1.5 py-1 font-mono text-xs text-foreground focus-visible:outline-2 focus-visible:outline-ring"
      >
        {liste.verdier.map((kodeverdi) => (
          <option key={kodeverdi.kode} value={kodeverdi.kode}>
            {kodeverdi.kode}
          </option>
        ))}
      </select>
      <p
        data-testid={`${attributt}-definisjon`}
        className="mt-1.5 text-[11px] leading-snug text-muted-foreground"
      >
        «{finnKodeverdi(liste, verdi)?.definisjon}»
      </p>
    </div>
  );
}

const handlingsknapp =
  "rounded-sm border px-2.5 py-1.5 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:border-border disabled:text-muted-foreground disabled:hover:bg-transparent";

export function Ressurstillegg({
  ressurs,
  scenario,
  register,
  aktivHendelseId,
  onVelg,
  handlinger,
}: {
  ressurs: Ressurs;
  scenario: Scenario;
  register: Register;
  aktivHendelseId: string | null;
  onVelg: (id: string) => void;
  handlinger: Ressurshandlinger;
}) {
  const id = ressurs.identifikasjon.lokalId;
  const ulik = harUlikTilgjengelighet(ressurs);
  const aktivHendelse = scenario.hendelser.find(
    (h) => h.identifikasjon.lokalId === aktivHendelseId,
  );
  const alleredeTilordnet = aktivHendelse !== undefined && ressurs.hendelseId === aktivHendelseId;
  const relasjoner = ressursrelasjoner(scenario, ressurs);
  const harRessursrelasjoner =
    relasjoner.transportmiddel !== null ||
    relasjoner.droneoperatør !== null ||
    relasjoner.personellOmBord.length > 0 ||
    relasjoner.droner.length > 0 ||
    ressurs.ressursType === "Drone";

  return (
    <div className="mb-5 space-y-5">
      <section aria-label="Dobbel tilgjengelighet">
        <Tilleggstittel>Dobbel tilgjengelighet</Tilleggstittel>
        <div className="grid grid-cols-2 gap-2">
          <SchemaSpotlight
            anchorId="tilgjengelighet-ops"
            label="Operasjonssentral-kortet"
            xray={{ tekst: "TilgjengelighetOps", mål: { entityId: "Ressurs", attributeName: "tilgjengelighetOps" } }}
          >
          <Modellfelt kobling={feltkobling(ressurs.ressursType, "tilgjengelighetOps", ressurs.tilgjengelighetOps)}>
          <Tilgjengelighetsboks
            rolle="Operasjonssentralen"
            attributt="tilgjengelighetOps"
            liste={TILGJENGELIGHET_OPS}
            verdi={ressurs.tilgjengelighetOps}
            onEndre={(tilgjengelighetOps) =>
              handlinger.onTilgjengelighet(id, { tilgjengelighetOps })
            }
          />
          </Modellfelt>
          </SchemaSpotlight>
          <SchemaSpotlight
            anchorId="tilgjengelighet-hendelse"
            label="Innsatsleder-kortet"
            xray={{ tekst: "TilgjengelighetHendelse", mål: { entityId: "Ressurs", attributeName: "tilgjengelighetHendelse" } }}
          >
          <Modellfelt kobling={feltkobling(ressurs.ressursType, "tilgjengelighetHendelse", ressurs.tilgjengelighetHendelse)}>
          <Tilgjengelighetsboks
            rolle="Innsatsleder på stedet"
            attributt="tilgjengelighetHendelse"
            liste={TILGJENGELIGHET_HENDELSE}
            verdi={ressurs.tilgjengelighetHendelse}
            onEndre={(tilgjengelighetHendelse) =>
              handlinger.onTilgjengelighet(id, { tilgjengelighetHendelse })
            }
          />
          </Modellfelt>
          </SchemaSpotlight>
        </div>
        {ulik && (
          <p
            data-testid="ulik-tilgjengelighet"
            className="mt-2 rounded-sm border border-varsel bg-varsel/15 px-2.5 py-1.5 text-xs font-medium text-foreground"
          >
            <span className="font-bold text-varsel">≠ </span>
            Operasjonssentralen og innsatsleder vurderer ressursen ulikt:{" "}
            <code className="font-mono">OPS: {ressurs.tilgjengelighetOps}</code>,{" "}
            <code className="font-mono">IL: {ressurs.tilgjengelighetHendelse}</code>.
          </p>
        )}
        <div className="mt-2">
          <Merknad>
            «Identiske kodenavn i to separate kodelister med ulik definisjon avhengig av perspektiv
            (OPS vs. innsatsleder).»
          </Merknad>
        </div>
      </section>

      <section aria-label="Hendelsestilordning">
        <Tilleggstittel>
          Hendelsestilordning <span className="font-mono normal-case tracking-normal">(0..1)</span>
        </Tilleggstittel>
        {ressurs.hendelseId ? (
          <Lenke id={ressurs.hendelseId} register={register} onVelg={onVelg} />
        ) : (
          <p className="rounded-sm border border-dashed border-border bg-card px-2.5 py-1.5 text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">Ikke knyttet til hendelse.</span>{" "}
            Ressursen ligger i fri pool.
          </p>
        )}
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!aktivHendelse || alleredeTilordnet}
            onClick={() =>
              aktivHendelse && handlinger.onTilordne(id, aktivHendelse.identifikasjon.lokalId)
            }
            className={`${handlingsknapp} border-primary text-primary hover:bg-primary hover:text-primary-foreground`}
          >
            Tilordne til aktiv hendelse
          </button>
          <button
            type="button"
            disabled={ressurs.hendelseId === null}
            onClick={() => handlinger.onFrigi(id)}
            className={`${handlingsknapp} border-border text-foreground hover:border-primary hover:bg-secondary`}
          >
            Frigi ressurs til fri pool
          </button>
        </div>
        <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">
          <DummyText
            text={
              !aktivHendelse
                ? "Velg en hendelse i listen eller kartet for å kunne tilordne ressursen."
                : alleredeTilordnet
                  ? `Aktiv hendelse er ${aktivHendelse.betegnelse ?? "valgt hendelse"}, som ressursen allerede er tilordnet.`
                  : `Aktiv hendelse: ${aktivHendelse.betegnelse ?? "valgt hendelse"}. Tilordning setter OPS: opptatt og IL: ledig.`
            }
          />
        </p>
      </section>

      {harRessursrelasjoner && (
        <section aria-label="Relasjoner til andre ressurser">
          <Tilleggstittel>Relasjoner til andre ressurser</Tilleggstittel>
          <dl className="space-y-2">
            {ressurs.ressursType === "Personell" && (
              <Relasjon navn="transportmiddel (0..1)">
                {relasjoner.transportmiddel ? (
                  <Lenke
                    id={relasjoner.transportmiddel.identifikasjon.lokalId}
                    register={register}
                    onVelg={onVelg}
                  />
                ) : (
                  <Ingen />
                )}
              </Relasjon>
            )}
            {relasjoner.droner.length > 0 && (
              <Relasjon navn="← droneoperatør for">
                {relasjoner.droner.map((drone) => (
                  <Lenke
                    key={drone.identifikasjon.lokalId}
                    id={drone.identifikasjon.lokalId}
                    register={register}
                    onVelg={onVelg}
                  />
                ))}
              </Relasjon>
            )}
            {ressurs.ressursType === "Transportmiddel" && (
              <Relasjon navn="← personell om bord">
                {relasjoner.personellOmBord.length > 0 ? (
                  relasjoner.personellOmBord.map((p) => (
                    <Lenke
                      key={p.identifikasjon.lokalId}
                      id={p.identifikasjon.lokalId}
                      register={register}
                      onVelg={onVelg}
                    />
                  ))
                ) : (
                  <Ingen />
                )}
              </Relasjon>
            )}
            {ressurs.ressursType === "Drone" && (
              <>
                <Relasjon navn="droneoperatør (0..1)">
                  {relasjoner.droneoperatør ? (
                    <Lenke
                      id={relasjoner.droneoperatør.identifikasjon.lokalId}
                      register={register}
                      onVelg={onVelg}
                    />
                  ) : (
                    <Ingen />
                  )}
                </Relasjon>
                <SchemaSpotlight
                  anchorId="drone-synsfelt"
                  label="Synsfeltet til dronen"
                  xray={{ tekst: "Drone.synsfelt : GM_Surface", mål: { entityId: "Drone", attributeName: "synsfelt" } }}
                >
                <Relasjon navn="synsfelt">
                  {ressurs.synsfelt ? (
                    <button
                      type="button"
                      onClick={() => handlinger.onSynsfelt(id)}
                      className={`${handlingsknapp} flex items-center gap-1.5 border-border text-foreground hover:border-primary hover:bg-secondary`}
                    >
                      <ScanEye className="size-3.5" aria-hidden />
                      Vis synsfeltet i kartet
                    </button>
                  ) : (
                    <Ingen />
                  )}
                </Relasjon>
                </SchemaSpotlight>
              </>
            )}
          </dl>
        </section>
      )}

      <section aria-label="Tilknyttede tiltakslokasjoner">
        <Tilleggstittel>
          Tilknyttede tiltakslokasjoner{" "}
          <span className="font-mono normal-case tracking-normal">(0..*)</span>
        </Tilleggstittel>
        {relasjoner.tiltakslokasjoner.length > 0 ? (
          <ul className="flex flex-wrap gap-1.5">
            {relasjoner.tiltakslokasjoner.map((tiltak) => (
              <li key={tiltak.identifikasjon.lokalId}>
                <button
                  type="button"
                  onClick={() => onVelg(tiltak.identifikasjon.lokalId)}
                  className="rounded-full border border-border bg-card px-2.5 py-1 text-xs font-semibold text-foreground hover:border-primary hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <DummyText text={register.get(tiltak.identifikasjon.lokalId)?.tittel ?? ""} />{" "}
                  <code className="font-mono text-[10px] font-normal text-json-tekst">
                    {tiltak.type}
                  </code>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-muted-foreground">Ingen tiltakslokasjoner.</p>
        )}
      </section>
    </div>
  );
}

const Ingen = () => <span className="text-xs text-muted-foreground">Ingen</span>;

function Relasjon({ navn, children }: { navn: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[124px_minmax(0,1fr)] gap-3">
      <dt className="font-mono text-[11px] leading-5 text-muted-foreground">{navn}</dt>
      <dd className="min-w-0 space-y-1">{children}</dd>
    </div>
  );
}
