import { DummyText } from "@/components/DummyText";
import { useState, type ReactNode } from "react";
import {
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudRain,
  Droplets,
  ExternalLink,
  Loader2,
  RefreshCw,
  Thermometer,
  TriangleAlert,
  Wind,
  X,
} from "lucide-react";

import { Switch } from "@/components/ui/switch";
import { useSchemaExplorer } from "@/context/SchemaExplorerContext";
import type { Værtilstand } from "@/hooks/useVaer";
import { TIDSSTEG, type Tidssteg } from "@/lib/tidslinje";
import {
  NEDBØRSTERSKEL,
  dronestatus,
  formaterVind,
  helikopterstatus,
  hendelsesrisiko,
  isohyetnivåer,
  nedbørsforløp,
  type Terskelstatus,
} from "@/lib/vaerlag";
import {
  NEDBØRSPERIODER,
  VÆRMODUSER,
  akkumulertVed,
  himmelretning,
  indeksFor,
  nedstrøms,
  værVed,
} from "@/services/weatherService";
import { Nedbørsgraf } from "./Nedborsgraf";

interface VærpanelProps {
  vær: Værtilstand;
  tidssteg: Tidssteg;
  /** Sårbare objekter som ligger i le for vinden fra aktiv hendelse. */
  iLe: readonly { id: string; tittel: string }[];
  hendelsesnavn: string | null;
  /** ressursID for scenariets drone i lufta og helikopter; null når scenariet ikke har noen. */
  luftressurser: { drone: string | null; helikopter: string | null };
  /** Flyr kartet til ressursen med denne ressursID-en. */
  onRessurs: (ressursID: string) => void;
  onVelg: (id: string) => void;
}

const tall = (verdi: number, desimaler = 0) =>
  verdi.toLocaleString("nb-NO", {
    minimumFractionDigits: desimaler,
    maximumFractionDigits: desimaler,
  });

const klokke = (iso: string) =>
  new Date(iso).toLocaleTimeString("nb-NO", { hour: "2-digit", minute: "2-digit" });

const overskrift = "text-[10px] font-semibold uppercase tracking-wider text-muted-foreground";

function Nøkkeltall({
  ikon,
  navn,
  children,
}: {
  ikon: ReactNode;
  navn: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-md border border-white/10 bg-white/5 px-2 py-1.5">
      <dt className="flex items-center gap-1 text-[10px] font-medium text-muted-foreground">
        {ikon}
        {navn}
      </dt>
      <dd className="mt-0.5 font-mono text-[13px] font-semibold leading-tight text-foreground">
        {children}
      </dd>
    </div>
  );
}

function Statusrad({
  navn,
  status,
  onKlikk,
  children,
}: {
  navn: string;
  status: Terskelstatus;
  onKlikk?: () => void;
  children?: ReactNode;
}) {
  const innhold = (
    <>
      <span className="gh-vaer-lys mt-1" data-status={status.status} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block text-[11.5px] font-semibold text-foreground">{navn}</span>
        <span className="block text-[11px] leading-snug text-muted-foreground">
          <span className="sr-only">Status {status.status}: </span>
          {status.tekst}
          {children}
        </span>
      </span>
    </>
  );
  const felles = "flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left";
  return (
    <li>
      {onKlikk ? (
        <button
          type="button"
          onClick={onKlikk}
          title={`Vis ${navn} i kartet`}
          className={`${felles} hover:bg-white/8 focus-visible:outline-2 focus-visible:outline-ring`}
        >
          {innhold}
        </button>
      ) : (
        <div className={felles}>{innhold}</div>
      )}
    </li>
  );
}

/** Kontrollpanel for værlaget: datakilde, nøkkeltall, kartlag, nedbørsgraf og operative terskler. */
export function Værpanel({
  vær,
  tidssteg,
  iLe,
  hendelsesnavn,
  luftressurser,
  onRessurs,
  onVelg,
}: VærpanelProps) {
  const { drone: droneId, helikopter: helikopterId } = luftressurser;
  const { xrayMode, openModelAt } = useSchemaExplorer();
  const [sammenlagt, setSammenlagt] = useState(false);
  const { serie } = vær;
  const time = værVed(serie, tidssteg);
  const steg = TIDSSTEG.find((s) => s.id === (tidssteg === "alle" ? "nå" : tidssteg));
  const stegnavn = steg?.kort ?? "T+0";
  const mmValgt = akkumulertVed(serie, vær.periode, tidssteg);
  const mm24 = akkumulertVed(serie, 24, tidssteg);
  const graftimer = vær.periode === 1 ? 6 : vær.periode;
  const forløp = nedbørsforløp(serie, graftimer, indeksFor(serie, tidssteg));
  const modus = VÆRMODUSER.find((m) => m.id === vær.modus);
  const drone = dronestatus(time.vindkast);
  const helikopter = helikopterstatus(time);
  const risiko = hendelsesrisiko(time, mm24);
  const terskel = NEDBØRSTERSKEL[vær.periode];
  const ingenKonturer =
    vær.lag.nedbør && isohyetnivåer(mmValgt, vær.periode, vær.kunOverTerskel).length === 0;

  return (
    <section
      aria-label="Vær og klima"
      data-ekstern={xrayMode ? "" : undefined}
      className="gh-vaerpanel pointer-events-auto flex max-h-full min-h-0 w-[304px] flex-col text-foreground"
    >
      {xrayMode && (
        <div className="border-b border-dashed border-(--vaer-ekstern) px-3 py-1.5 font-mono text-[10px] leading-snug text-(--vaer-ekstern)">
          <p>
            Ekstern referansetjeneste (MET Norway / NVE / Open-Meteo) · Ikke en del av «Geografiske
            hendelser»-skjemaet
          </p>
          <button
            type="button"
            onClick={() =>
              openModelAt("split", { entityId: "TypeEkspert", codeValue: "værKlimarisiko" })
            }
            className="mt-1 inline-flex items-center gap-1 text-left font-semibold text-(--spot) underline decoration-dotted underline-offset-2 hover:decoration-solid focus-visible:outline-2 focus-visible:outline-ring"
          >
            Se relaterte koder i datamodellen (værKlimarisiko / ekstremvær)
            <ExternalLink className="size-3 shrink-0" aria-hidden />
          </button>
        </div>
      )}

      <header className="flex items-center gap-2 px-3 py-2">
        <Wind className="size-4 shrink-0 text-(--vaer-sektor-mork)" aria-hidden />
        <div className="min-w-0 flex-1">
          <h2 className="text-[13px] font-semibold leading-tight">Vær &amp; klima</h2>
          <p className="truncate text-[10.5px] text-muted-foreground">
            <DummyText truncate text={modus?.navn ?? ""} />
          </p>
        </div>
        <span className="rounded-sm border border-white/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold">
          {stegnavn}
        </span>
        <button
          type="button"
          onClick={() => setSammenlagt((s) => !s)}
          aria-expanded={!sammenlagt}
          aria-label={sammenlagt ? "Utvid værpanelet" : "Slå sammen værpanelet"}
          className="rounded-sm p-1 text-muted-foreground hover:bg-white/10 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          {sammenlagt ? (
            <ChevronDown className="size-4" aria-hidden />
          ) : (
            <ChevronUp className="size-4" aria-hidden />
          )}
        </button>
        <button
          type="button"
          onClick={vær.lukkPanel}
          aria-label="Lukk værpanelet"
          className="rounded-sm p-1 text-muted-foreground hover:bg-white/10 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          <X className="size-4" aria-hidden />
        </button>
      </header>
      <div className="flex items-center gap-2 border-t border-white/10 px-3 py-1.5">
        <label
          htmlFor="vaer-hovedbryter"
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-[11.5px] font-semibold"
        >
          <Switch
            id="vaer-hovedbryter"
            checked={vær.noeLagPå}
            onCheckedChange={vær.settVisning}
          />
          <span className="truncate">Vis vær i kartet</span>
          <span className="font-mono text-[10px] font-bold uppercase text-muted-foreground">
            {vær.noeLagPå ? "På" : "Av"}
          </span>
        </label>
        <button
          type="button"
          onClick={() => vær.settVisning(false)}
          disabled={!vær.noeLagPå}
          title="Slå av all værvisning i kartet"
          className="flex shrink-0 items-center gap-1 rounded-sm border border-white/20 px-2 py-1 text-[11px] font-semibold hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-40 disabled:hover:bg-transparent"
        >
          <X className="size-3.5" aria-hidden />
          Slå av vær
        </button>
      </div>

      {!sammenlagt && (
        <div className="flex min-h-0 flex-col gap-3 overflow-y-auto border-t border-white/10 px-3 py-2.5">
          <div>
            <div
              role="radiogroup"
              aria-label="Datakilde for vær"
              className="grid grid-cols-3 overflow-hidden rounded-md border border-white/15"
            >
              {VÆRMODUSER.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={m.id === vær.modus}
                  title={m.navn}
                  onClick={() => vær.velgModus(m.id)}
                  className={`border-r border-white/15 px-1 py-1.5 text-[11px] font-semibold last:border-r-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring ${
                    m.id === vær.modus
                      ? "gh-dummy-arv bg-foreground/90 text-background"
                      : "text-muted-foreground hover:bg-white/10 hover:text-foreground"
                  }`}
                >
                  <DummyText text={m.kort} />
                </button>
              ))}
            </div>
            {vær.modus === "live" && (
              <div
                role="status"
                className="mt-1.5 text-[10.5px] leading-snug text-muted-foreground"
              >
                {vær.laster ? (
                  <p className="flex items-center gap-1.5">
                    <Loader2 className="size-3.5 animate-spin" aria-hidden />
                    Henter vær for {vær.sted.navn} fra Open-Meteo …
                  </p>
                ) : vær.reserve ? (
                  <p className="flex items-start gap-1.5 text-foreground">
                    <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                    <span>
                      Fikk ikke hentet live vær.{" "}
                      {vær.hentet
                        ? `Viser sist hentede data fra kl. ${klokke(vær.hentet)}.`
                        : "Viser «Scenariovær: Tørke & skogbrann (dummy)» i stedet."}{" "}
                      <button
                        type="button"
                        onClick={vær.hentPåNytt}
                        className="font-semibold underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        Prøv igjen
                      </button>
                    </span>
                  </p>
                ) : (
                  <p className="flex items-center gap-1.5">
                    <span>
                      Open-Meteo · {vær.sted.navn} · hentet kl. {vær.hentet ? klokke(vær.hentet) : "–"} ·
                      T+0 er nå, ikke scenariotiden
                    </span>
                    <button
                      type="button"
                      onClick={vær.hentPåNytt}
                      disabled={vær.oppdaterer}
                      aria-label="Hent live vær på nytt"
                      className="shrink-0 rounded-sm p-0.5 hover:bg-white/10 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      <RefreshCw
                        className={`size-3.5 ${vær.oppdaterer ? "animate-spin" : ""}`}
                        aria-hidden
                      />
                    </button>
                  </p>
                )}
              </div>
            )}
          </div>

          {vær.laster ? (
            <div aria-hidden className="grid grid-cols-2 gap-1.5">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-[46px] animate-pulse rounded-md bg-white/8" />
              ))}
            </div>
          ) : (
            <>
              <dl aria-label={`Nøkkeltall ${stegnavn}`} className="grid grid-cols-2 gap-1.5">
                <Nøkkeltall ikon={<Thermometer className="size-3" aria-hidden />} navn="Temperatur">
                  {tall(time.temperatur)} °C
                </Nøkkeltall>
                <Nøkkeltall ikon={<Droplets className="size-3" aria-hidden />} navn="Luftfuktighet">
                  {tall(time.luftfuktighet)} % RF
                </Nøkkeltall>
                <Nøkkeltall ikon={<Wind className="size-3" aria-hidden />} navn="Vind (kast)">
                  <span className="flex items-center gap-1.5">
                    <ArrowUp
                      className="size-4 shrink-0 transition-transform duration-500"
                      style={{ transform: `rotate(${nedstrøms(time.vindretning)}deg)` }}
                      aria-hidden
                    />
                    <span>
                      {formaterVind(time.vind)}
                      <span className="block text-[10.5px] font-medium text-muted-foreground">
                        kast {tall(time.vindkast, 1)} · fra {himmelretning(time.vindretning)} (
                        {time.vindretning}°)
                      </span>
                    </span>
                  </span>
                </Nøkkeltall>
                <Nøkkeltall ikon={<Cloud className="size-3" aria-hidden />} navn="Skydekke">
                  {tall(time.skydekke)} %
                  <span className="block text-[10.5px] font-medium text-muted-foreground">
                    nedbør {tall(time.nedbør, 1)} mm/t
                  </span>
                </Nøkkeltall>
              </dl>

              <div>
                <h3 className={overskrift}>Kartlag</h3>
                <ul className="mt-1 flex flex-col gap-1.5 text-[12px]">
                  {(
                    [
                      ["vind", "Vindstrømmer"],
                      ["vifte", "Vind-/spredningsvifte"],
                      ["nedbør", "Akkumulert nedbør"],
                    ] as const
                  ).map(([id, navn]) => (
                    <li key={id} className="flex items-center justify-between gap-2">
                      <label htmlFor={`vaerlag-${id}`} className="font-medium">
                        {navn}
                      </label>
                      <Switch
                        id={`vaerlag-${id}`}
                        checked={vær.lag[id]}
                        onCheckedChange={(på) => vær.settLag(id, på)}
                      />
                    </li>
                  ))}
                </ul>
                {vær.lag.vifte && (
                  <p className="mt-1 text-[10.5px] leading-snug text-muted-foreground">
                    Viften tegnes fra {hendelsesnavn ?? "aktiv hendelse"}.
                  </p>
                )}
                <div className="mt-2 flex items-center gap-2">
                  <div
                    role="radiogroup"
                    aria-label="Periode for akkumulert nedbør"
                    className="flex overflow-hidden rounded-md border border-white/15"
                  >
                    {NEDBØRSPERIODER.map((p) => (
                      <button
                        key={p}
                        type="button"
                        role="radio"
                        aria-checked={p === vær.periode}
                        onClick={() => vær.settPeriode(p)}
                        className={`border-r border-white/15 px-2 py-1 font-mono text-[11px] font-semibold last:border-r-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring ${
                          p === vær.periode
                            ? "bg-(--vaer-nedbor-0) text-white"
                            : "text-muted-foreground hover:bg-white/10 hover:text-foreground"
                        }`}
                      >
                        {p}t
                      </button>
                    ))}
                  </div>
                  <label
                    htmlFor="vaer-terskel"
                    title={`Skjuler nedbør under ${terskel} mm / ${vær.periode}t`}
                    className="ml-auto flex items-center gap-1.5 text-[11px] font-medium"
                  >
                    Kun over terskel
                    <Switch
                      id="vaer-terskel"
                      checked={vær.kunOverTerskel}
                      onCheckedChange={vær.settKunOverTerskel}
                    />
                  </label>
                </div>
                {ingenKonturer && (
                  <div
                    role="status"
                    className="mt-2 rounded-md border border-white/10 bg-white/5 px-2 py-1.5 text-[11px] leading-snug text-muted-foreground"
                  >
                    <p>
                      {tall(mmValgt, mmValgt > 0 && mmValgt < 10 ? 1 : 0)} mm nedbør – ingen
                      nedbørskonturer over terskel
                    </p>
                    {vær.modus !== "styrtregn" && (
                      <button
                        type="button"
                        onClick={vær.testStyrtregn}
                        className="mt-1.5 flex items-center gap-1.5 rounded-sm border border-(--vaer-nedbor-0) px-2 py-1 text-[11px] font-semibold text-foreground hover:bg-(--vaer-nedbor-0)/25 focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        <CloudRain className="size-3.5" aria-hidden />
                        Test med Styrtregn-scenario
                      </button>
                    )}
                  </div>
                )}
                {vær.lag.nedbør && vær.modus === "live" && !ingenKonturer && (
                  <p className="mt-1.5 text-[10.5px] leading-snug text-muted-foreground">
                    Konturene er skjematiske: mengden er målt i ett punkt ({vær.sted.navn}),
                    ikke i et felt.
                  </p>
                )}
              </div>

              <div>
                <h3 className={overskrift}>Akkumulert nedbør · siste {graftimer} t</h3>
                <div className="mt-1">
                  <Nedbørsgraf punkter={forløp} timer={graftimer} stegnavn={stegnavn} />
                </div>
              </div>

              <div>
                <h3 className={overskrift}>Operativ ressurs- og innsatsstatus</h3>
                <ul className="-mx-2 mt-0.5">
                  <Statusrad
                    navn={droneId ? `Drone (${droneId})` : "Drone"}
                    status={drone}
                    {...(droneId ? { onKlikk: () => onRessurs(droneId) } : {})}
                  >
                    {" "}
                    · kast {tall(time.vindkast, 1)} m/s
                  </Statusrad>
                  <Statusrad
                    navn={helikopterId ? `Helikopter (${helikopterId})` : "Helikopter"}
                    status={helikopter}
                    {...(helikopterId ? { onKlikk: () => onRessurs(helikopterId) } : {})}
                  />
                  <Statusrad navn="Hendelsesrisiko" status={risiko}>
                    {iLe.length > 0 && (
                      <span className="mt-0.5 block text-foreground">
                        I le for vinden:{" "}
                        {iLe.map((objekt) => (
                          <button
                            key={objekt.id}
                            type="button"
                            onClick={() => onVelg(objekt.id)}
                            className="font-semibold underline decoration-dotted underline-offset-2 hover:decoration-solid focus-visible:outline-2 focus-visible:outline-ring"
                          >
                            <DummyText text={objekt.tittel} />
                          </button>
                        ))}
                      </span>
                    )}
                  </Statusrad>
                </ul>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
