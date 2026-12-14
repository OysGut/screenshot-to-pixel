import { Ban, CheckCircle2 } from "lucide-react";
import {
  OBSERVASJONSKVALITET,
  OBSERVASJONSMÅTE,
  POSISJONSKVALITET,
  TYPE_OBJECT,
  etikett,
} from "@/data/codelists";
import { USIKKERHETSRADIUS_M } from "@/lib/observasjonskjede";
import { hendelsestype, ressurstype } from "@/lib/situasjonsbilde";
import type { Scenario } from "@/types/geografiskeHendelser";
import {
  kildeOppfylt,
  observasjonsmangler,
  utkastMedKilde,
  utkastMedRessurs,
  type Observasjonskilde,
} from "@/utils/registrering";
import type { Registrering } from "./useRegistrering";
import {
  Felt,
  INNDATA,
  Kodevalg,
  Lagrefelt,
  Posisjonsfelt,
  Seksjon,
  definisjon,
  fraLokalTid,
  tilLokalTid,
} from "./Skjemadeler";

const KILDER: readonly { id: Observasjonskilde; navn: string }[] = [
  { id: "ressurs", navn: "Ressurs (observertAv)" },
  { id: "observatør", navn: "Observatør (observatør)" },
];

export function Observasjonsskjema({ reg, scenario }: { reg: Registrering; scenario: Scenario }) {
  const utkast = reg.observasjon;
  const sett = reg.setObservasjon;
  const oppfylt = kildeOppfylt(utkast);
  const ressursValgt = utkast.kilde === "ressurs";
  const observatørValgt = utkast.kilde === "observatør";
  const radius = USIKKERHETSRADIUS_M[utkast.posisjonskvalitet];

  return (
    <div className="space-y-5">
      <Seksjon tittel="Observert objekt">
        <label className="flex items-center gap-2 text-[13px] text-foreground">
          <input
            type="checkbox"
            checked={utkast.nyttObjekt}
            onChange={(e) => sett({ ...utkast, nyttObjekt: e.target.checked })}
            className="size-4 accent-(--primary)"
          />
          Opprett nytt Objekt
        </label>
        {utkast.nyttObjekt ? (
          <div className="grid grid-cols-2 gap-3">
            <Felt id="objekt-hendelse" navn="Tilknyttet hendelse" attributt="hendelseId" påkrevd>
              <select
                id="objekt-hendelse"
                value={utkast.objektHendelseId}
                onChange={(e) => sett({ ...utkast, objektHendelseId: e.target.value })}
                className={INNDATA}
              >
                {scenario.hendelser.map((h) => (
                  <option key={h.identifikasjon.lokalId} value={h.identifikasjon.lokalId}>
                    {h.betegnelse ?? hendelsestype(h).undertype}
                  </option>
                ))}
              </select>
            </Felt>
            <Felt
              id="objekt-type"
              navn="Type objekt"
              attributt="typeObjekt"
              påkrevd
              hjelp={definisjon(TYPE_OBJECT, utkast.typeObjekt)}
            >
              <Kodevalg
                id="objekt-type"
                liste={TYPE_OBJECT}
                verdi={utkast.typeObjekt}
                onVelg={(typeObjekt) => sett({ ...utkast, typeObjekt })}
              />
            </Felt>
            <div className="col-span-2">
              <Felt id="objekt-kommentar" navn="Kommentar om objektet" attributt="kommentar">
                <input
                  id="objekt-kommentar"
                  type="text"
                  value={utkast.objektkommentar}
                  onChange={(e) => sett({ ...utkast, objektkommentar: e.target.value })}
                  className={INNDATA}
                />
              </Felt>
            </div>
          </div>
        ) : (
          <Felt id="observasjon-objekt" navn="Eksisterende objekt" attributt="objekt" påkrevd>
            <select
              id="observasjon-objekt"
              value={utkast.objektId}
              onChange={(e) => sett({ ...utkast, objektId: e.target.value })}
              className={INNDATA}
            >
              {scenario.objekter.map((o) => (
                <option key={o.identifikasjon.lokalId} value={o.identifikasjon.lokalId}>
                  {etikett(TYPE_OBJECT, o.typeObjekt)}
                  {o.kommentar ? ` – ${o.kommentar}` : ""}
                </option>
              ))}
            </select>
          </Felt>
        )}
      </Seksjon>

      <Seksjon tittel="Kilde · restriksjon {Enten Ressurs eller Observatør}">
        <div role="radiogroup" aria-label="Kilde" className="grid grid-cols-2 gap-3">
          {KILDER.map((kilde) => {
            const valgt = utkast.kilde === kilde.id;
            return (
              <button
                key={kilde.id}
                type="button"
                role="radio"
                aria-checked={valgt}
                onClick={() => sett(utkastMedKilde(utkast, kilde.id))}
                className={`rounded-sm border-2 px-3 py-2 text-left text-[13px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                  valgt
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-foreground hover:border-primary"
                }`}
              >
                {kilde.navn}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <fieldset
            disabled={!ressursValgt}
            className={`space-y-3 rounded-sm border border-border p-3 ${ressursValgt ? "" : "opacity-45"}`}
          >
            <legend className="px-1 text-[11px] font-semibold text-muted-foreground">
              observertAv → Ressurs
            </legend>
            <Felt
              id="observasjon-ressurs"
              navn="Ressurs"
              attributt="observertAvRessursId"
              påkrevd={ressursValgt}
              hjelp="Ressursens posisjon brukes som observertFraPosisjon. Den kan overstyres under Posisjon."
            >
              <select
                id="observasjon-ressurs"
                value={utkast.ressursId}
                onChange={(e) =>
                  sett(
                    utkastMedRessurs(
                      utkast,
                      scenario.ressurser.find((r) => r.identifikasjon.lokalId === e.target.value),
                    ),
                  )
                }
                className={INNDATA}
              >
                <option value="">Velg ressurs …</option>
                {scenario.ressurser.map((r) => (
                  <option key={r.identifikasjon.lokalId} value={r.identifikasjon.lokalId}>
                    {r.ressursID} – {ressurstype(r)}
                  </option>
                ))}
              </select>
            </Felt>
          </fieldset>

          <fieldset
            disabled={!observatørValgt}
            className={`space-y-3 rounded-sm border border-border p-3 ${observatørValgt ? "" : "opacity-45"}`}
          >
            <legend className="px-1 text-[11px] font-semibold text-muted-foreground">
              observatør → Observatør
            </legend>
            <label className="flex items-center gap-2 text-[13px] text-foreground">
              <input
                type="checkbox"
                checked={utkast.nyObservatør}
                onChange={(e) =>
                  sett({ ...utkast, nyObservatør: e.target.checked, observatørId: "" })
                }
                className="size-4 accent-(--primary)"
              />
              Ny observatør
            </label>
            {utkast.nyObservatør ? (
              <>
                <Felt
                  id="observatør-kontakt"
                  navn="Kontaktinformasjon"
                  attributt="kontaktinformasjon"
                  påkrevd
                  feil={utkast.kontaktinformasjon.trim() === "" && "kontaktinformasjon er påkrevd"}
                >
                  <input
                    id="observatør-kontakt"
                    type="text"
                    value={utkast.kontaktinformasjon}
                    onChange={(e) => sett({ ...utkast, kontaktinformasjon: e.target.value })}
                    className={INNDATA}
                  />
                </Felt>
                <Felt id="observatør-virksomhet" navn="Virksomhet" attributt="virksomhet">
                  <input
                    id="observatør-virksomhet"
                    type="text"
                    value={utkast.virksomhet}
                    onChange={(e) => sett({ ...utkast, virksomhet: e.target.value })}
                    className={INNDATA}
                  />
                </Felt>
                <div className="flex gap-4 text-[13px] text-foreground">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={utkast.OPSoperatør}
                      onChange={(e) => sett({ ...utkast, OPSoperatør: e.target.checked })}
                      className="size-4 accent-(--primary)"
                    />
                    <code className="font-mono text-[12px]">OPSoperatør</code>
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={utkast.sensor}
                      onChange={(e) => sett({ ...utkast, sensor: e.target.checked })}
                      className="size-4 accent-(--primary)"
                    />
                    <code className="font-mono text-[12px]">sensor</code>
                  </label>
                </div>
              </>
            ) : (
              <Felt
                id="observasjon-observatør"
                navn="Eksisterende observatør"
                attributt="observatørId"
                påkrevd={observatørValgt}
              >
                <select
                  id="observasjon-observatør"
                  value={utkast.observatørId}
                  onChange={(e) => sett({ ...utkast, observatørId: e.target.value })}
                  className={INNDATA}
                >
                  <option value="">Velg observatør …</option>
                  {scenario.observatører.map((o) => (
                    <option key={o.identifikasjon.lokalId} value={o.identifikasjon.lokalId}>
                      {o.virksomhet ?? "Publikum"} – {o.kontaktinformasjon}
                    </option>
                  ))}
                </select>
              </Felt>
            )}
          </fieldset>
        </div>

        <p
          role="status"
          className={`flex items-center gap-2 rounded-sm border px-3 py-2 font-mono text-[12px] font-semibold ${
            oppfylt
              ? "border-etat-helse text-etat-helse"
              : "border-prio-hoy bg-prio-hoy/10 text-prio-hoy"
          }`}
        >
          {oppfylt ? (
            <CheckCircle2 className="size-4 shrink-0" aria-hidden />
          ) : (
            <Ban className="size-4 shrink-0" aria-hidden />
          )}
          {oppfylt
            ? "{Enten Ressurs eller Observatør: Oppfylt}"
            : "{Enten Ressurs eller Observatør: Ikke oppfylt} – ingen kilde er valgt, lagring er sperret"}
        </p>
      </Seksjon>

      <Seksjon tittel="Observasjonsdetaljer">
        <div className="grid grid-cols-3 gap-3">
          <Felt
            id="observasjon-måte"
            navn="Observasjonsmåte"
            attributt="observasjonsmåte"
            påkrevd
            hjelp={definisjon(OBSERVASJONSMÅTE, utkast.observasjonsmåte)}
          >
            <Kodevalg
              id="observasjon-måte"
              liste={OBSERVASJONSMÅTE}
              verdi={utkast.observasjonsmåte}
              onVelg={(observasjonsmåte) => sett({ ...utkast, observasjonsmåte })}
            />
          </Felt>
          <Felt
            id="observasjon-kvalitet"
            navn="Observasjonskvalitet"
            attributt="observasjonskvalitet"
            hjelp={definisjon(OBSERVASJONSKVALITET, utkast.observasjonskvalitet)}
          >
            <Kodevalg
              id="observasjon-kvalitet"
              liste={OBSERVASJONSKVALITET}
              verdi={utkast.observasjonskvalitet}
              onVelg={(observasjonskvalitet) => sett({ ...utkast, observasjonskvalitet })}
            />
          </Felt>
          <Felt
            id="observasjon-posisjonskvalitet"
            navn="Posisjonskvalitet"
            attributt="posisjonskvalitet"
            hjelp={`${definisjon(POSISJONSKVALITET, utkast.posisjonskvalitet) ?? ""} ${
              radius === null
                ? "Vises uten usikkerhetsområde i kartet."
                : radius === 0
                  ? "Vises med trådkors i kartet."
                  : `Vises med usikkerhetssirkel på ca. ${radius} m.`
            }`}
          >
            <Kodevalg
              id="observasjon-posisjonskvalitet"
              liste={POSISJONSKVALITET}
              verdi={utkast.posisjonskvalitet}
              onVelg={(posisjonskvalitet) => sett({ ...utkast, posisjonskvalitet })}
            />
          </Felt>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Felt id="observasjon-fra" navn="Observert fra" attributt="observasjonFraTid" påkrevd>
            <input
              id="observasjon-fra"
              type="datetime-local"
              value={tilLokalTid(utkast.observasjonFraTid)}
              onChange={(e) => sett({ ...utkast, observasjonFraTid: fraLokalTid(e.target.value) })}
              className={INNDATA}
            />
          </Felt>
          <Felt id="observasjon-til" navn="Observert til" attributt="observasjonTilTid" påkrevd>
            <input
              id="observasjon-til"
              type="datetime-local"
              value={tilLokalTid(utkast.observasjonTilTid)}
              onChange={(e) => sett({ ...utkast, observasjonTilTid: fraLokalTid(e.target.value) })}
              className={INNDATA}
            />
          </Felt>
        </div>
        <Felt id="observasjon-kommentar" navn="Kommentar" attributt="kommentar">
          <input
            id="observasjon-kommentar"
            type="text"
            value={utkast.kommentar}
            onChange={(e) => sett({ ...utkast, kommentar: e.target.value })}
            className={INNDATA}
          />
        </Felt>
      </Seksjon>

      <Seksjon tittel="Posisjon">
        <Posisjonsfelt
          navn="Objektets posisjon"
          attributt="objektPosisjon"
          påkrevd={utkast.nyttObjekt}
          geometri={utkast.objektPosisjon}
          merknad="Styrer /posisjon på objektet når observasjonen har best posisjonskvalitet."
          onVelg={() => reg.startPlassering("objektPosisjon")}
        />
        <Posisjonsfelt
          navn="Observert fra"
          attributt="observertFraPosisjon"
          påkrevd
          geometri={utkast.observertFraPosisjon}
          {...(ressursValgt && utkast.ressursId
            ? { merknad: "Hentet fra ressursens posisjon. Velg i kartet for å overstyre." }
            : {})}
          onVelg={() => reg.startPlassering("observertFraPosisjon")}
        />
      </Seksjon>

      <Lagrefelt
        mangler={observasjonsmangler(utkast)}
        knapp="Lagre observasjon"
        onLagre={reg.lagreObservasjon}
      />
    </div>
  );
}
