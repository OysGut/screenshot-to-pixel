import { useState, type FormEvent, type ReactNode } from "react";
import { LogOut, RotateCcw, ShieldCheck, UserRound } from "lucide-react";
import { toast } from "sonner";

import { SymbolAdmin } from "@/components/admin/SymbolAdmin";
import type { Symbolhopp } from "@/components/situasjon/Symboldekning";
import type { ScenarioId } from "@/data/scenarios";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/context/AuthContext";
import type { Endringslogg } from "@/lib/endringslogg";
import type { Register } from "@/lib/situasjonsbilde";

export type Adminfane = "symboler" | "scenario";

const FANER: readonly { id: Adminfane; navn: string }[] = [
  { id: "symboler", navn: "Symbol-admin" },
  { id: "scenario", navn: "Scenario & Nullstilling" },
];

const felt =
  "w-full rounded-sm border border-border bg-card px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring";

const fanestil = (aktiv: boolean) =>
  `border-b-2 px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring ${
    aktiv
      ? "border-primary text-foreground"
      : "border-transparent text-muted-foreground hover:text-foreground"
  }`;

/** Knapp som nullstiller scenariet etter en bekreftelse. Symbolene røres aldri. */
function Nullstillknapp({
  children,
  className,
  onBekreft,
}: {
  children: ReactNode;
  className: string;
  onBekreft: () => void;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <button type="button" className={className}>
          {children}
        </button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Nullstille scenariet?</AlertDialogTitle>
          <AlertDialogDescription>
            Nullstiller kun hendelser, tiltak, ressurser og observasjoner til utgangspunktet.
            Egendefinerte SVG-symboler beholdes urørt.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Avbryt</AlertDialogCancel>
          <AlertDialogAction onClick={onBekreft}>Nullstill scenario</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

type Innloggingsfane = "inn" | "ny";

function Innlogging({ onNullstill }: { onNullstill: () => void }) {
  const { loggInn, registrer } = useAuth();
  const [fane, setFane] = useState<Innloggingsfane>("inn");
  const [epost, setEpost] = useState("");
  const [passord, setPassord] = useState("");
  const [sender, setSender] = useState(false);
  const [feil, setFeil] = useState<string | null>(null);
  const [bekreft, setBekreft] = useState<string | null>(null);

  const byttFane = (ny: Innloggingsfane) => {
    setFane(ny);
    setFeil(null);
    setBekreft(null);
  };

  const send = async (hendelse: FormEvent) => {
    hendelse.preventDefault();
    setFeil(null);
    setBekreft(null);
    setSender(true);
    const adresse = epost.trim();
    try {
      if (fane === "inn") {
        setFeil(await loggInn(adresse, passord));
        return;
      }
      const svar = await registrer(adresse, passord);
      if (!svar.ok) setFeil(svar.feil);
      else if (svar.måBekrefte) {
        setBekreft(
          `Vi har sendt en e-post til ${adresse}. Åpne lenken i e-posten for å bekrefte adressen, og logg deretter inn her.`,
        );
        setPassord("");
      } else toast.success("Brukeren er registrert og innlogget");
    } finally {
      setSender(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 px-5 pb-5">
      <p className="rounded-md border border-border bg-card px-3 py-2 text-sm text-muted-foreground">
        Kartløsningen er åpen for alle. Logg inn for tilgang til admin-funksjoner – kun
        administrator (oystein@gutu.no) kan endre globale kartsymboler.
      </p>
      <div role="tablist" aria-label="Innlogging" className="flex border-b border-border">
        <button
          type="button"
          role="tab"
          aria-selected={fane === "inn"}
          onClick={() => byttFane("inn")}
          className={fanestil(fane === "inn")}
        >
          Logg inn
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={fane === "ny"}
          onClick={() => byttFane("ny")}
          className={fanestil(fane === "ny")}
        >
          Registrer bruker
        </button>
      </div>
      <form onSubmit={(hendelse) => void send(hendelse)} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-xs font-semibold text-foreground">
          E-postadresse
          <input
            type="email"
            required
            autoComplete="email"
            value={epost}
            onChange={(hendelse) => setEpost(hendelse.target.value)}
            placeholder="navn@etat.no"
            className={felt}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-foreground">
          Passord
          <input
            type="password"
            required
            minLength={6}
            autoComplete={fane === "inn" ? "current-password" : "new-password"}
            value={passord}
            onChange={(hendelse) => setPassord(hendelse.target.value)}
            className={felt}
          />
          {fane === "ny" && (
            <span className="font-normal text-muted-foreground">Minst seks tegn.</span>
          )}
        </label>
        {feil && (
          <p role="alert" className="rounded-sm border border-destructive px-3 py-2 text-sm text-foreground">
            {feil}
          </p>
        )}
        {bekreft && (
          <p role="status" className="rounded-sm border border-admin px-3 py-2 text-sm text-foreground">
            {bekreft}
          </p>
        )}
        <button
          type="submit"
          disabled={sender}
          className="rounded-sm bg-primary px-4 py-2 text-sm font-bold text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
        >
          {sender ? "Vent …" : fane === "inn" ? "Logg inn" : "Registrer bruker"}
        </button>
      </form>
      <div className="border-t border-border pt-3 text-center">
        <Nullstillknapp
          onBekreft={onNullstill}
          className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          Nullstill mitt testscenario
        </Nullstillknapp>
      </div>
    </div>
  );
}

function Scenariofane({
  logg,
  scenarionavn,
  onNullstill,
}: {
  logg: Endringslogg;
  scenarionavn: string;
  onNullstill: () => void;
}) {
  const linjer: readonly [string, number][] = [
    ["Tillagte hendelser", logg.nyeHendelser],
    ["Tillagte tiltakslokasjoner", logg.nyeTiltakslokasjoner],
    ["Tillagte observasjoner", logg.nyeObservasjoner],
    ["Endrede AktørPerspektiv", logg.endredeAktørPerspektiv],
    ["Endrede ressurstilordninger", logg.endredeRessurstilordninger],
    ["Ressurser med endret tilgjengelighet", logg.endredeTilgjengeligheter],
    ["Utkvitterte / arkiverte objekter", logg.arkiverte],
  ];
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
      <section aria-labelledby="endringslogg-tittel" className="max-w-xl">
        <h3 id="endringslogg-tittel" className="text-sm font-semibold text-foreground">
          Endringslogg for gjeldende økt
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Sammenlignet med utgangspunktet for «{scenarionavn}». Endringene finnes bare i denne
          nettleserfanen og forsvinner også når siden lastes på nytt.
        </p>
        <dl className="mt-3 divide-y divide-border rounded-md border border-border bg-card">
          {linjer.map(([navn, antall]) => (
            <div key={navn} className="flex items-center justify-between px-3 py-2 text-sm">
              <dt className="text-foreground">{navn}</dt>
              <dd
                className={`font-mono font-semibold ${antall > 0 ? "text-primary" : "text-muted-foreground"}`}
              >
                {antall}
              </dd>
            </div>
          ))}
        </dl>
        <p role="status" className="mt-2 text-xs text-muted-foreground">
          {logg.totalt === 0
            ? "Scenariet er uendret."
            : `${logg.totalt} endringer siden utgangspunktet.`}
        </p>
        <Nullstillknapp
          onBekreft={onNullstill}
          className="mt-4 inline-flex items-center gap-2 rounded-sm border border-border bg-card px-3 py-2 text-sm font-semibold text-foreground hover:border-primary focus-visible:outline-2 focus-visible:outline-ring"
        >
          <RotateCcw className="size-4" aria-hidden />
          Nullstill «{scenarionavn}» til utgangspunktet
        </Nullstillknapp>
      </section>
    </div>
  );
}

interface AdminModalProps {
  åpen: boolean;
  onÅpen: (åpen: boolean) => void;
  fane: Adminfane;
  onFane: (fane: Adminfane) => void;
  register: Register;
  logg: Endringslogg;
  /** Lukker vinduet og viser objektet i kartet. */
  onSeIKartet: (id: string) => void;
  aktivtScenario: ScenarioId;
  /** Scenario-hopp fra symbolkortene. */
  onHopp: Symbolhopp;
  onNullstill: () => void;
  /** Kortnavnet på det aktive scenariosettet; det er dette nullstillingen gjelder. */
  scenarionavn: string;
}

/** Innlogging, Symbol-admin og nullstilling av scenariet samlet på ett diskré sted. */
export function AdminModal({
  åpen,
  onÅpen,
  fane,
  onFane,
  register,
  logg,
  onSeIKartet,
  aktivtScenario,
  onHopp,
  onNullstill,
  scenarionavn,
}: AdminModalProps) {
  const { klar, bruker, erAdmin, loggUt } = useAuth();

  return (
    <Dialog open={åpen} onOpenChange={onÅpen}>
      <DialogContent
        className={
          bruker
            ? "flex h-[90vh] max-w-[1180px] flex-col gap-0 overflow-hidden p-0"
            : "max-w-md gap-0 overflow-hidden p-0"
        }
      >
        <DialogHeader className="px-5 py-3">
          <DialogTitle>Admin</DialogTitle>
          <DialogDescription>
            {bruker
              ? "Globale kartsymboler og nullstilling av scenariet."
              : "Innlogging for administrasjon av kartsymboler."}
          </DialogDescription>
        </DialogHeader>

        {!klar ? (
          <p className="px-5 pb-5 text-sm text-muted-foreground">Laster …</p>
        ) : !bruker ? (
          <Innlogging onNullstill={onNullstill} />
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-3 border-y border-border bg-panel px-5 py-2">
              <UserRound className="size-4 text-muted-foreground" aria-hidden />
              <span className="min-w-0 truncate font-mono text-sm text-foreground">
                {bruker.epost}
              </span>
              {erAdmin ? (
                <span className="inline-flex items-center gap-1 rounded-sm border border-admin bg-admin/15 px-2 py-0.5 text-xs font-bold text-admin">
                  <ShieldCheck className="size-3.5" aria-hidden />
                  Administrator
                </span>
              ) : (
                <span className="rounded-sm border border-border px-2 py-0.5 text-xs font-semibold text-muted-foreground">
                  Bruker (kun lesetilgang på symboler)
                </span>
              )}
              <button
                type="button"
                onClick={() => void loggUt()}
                className="ml-auto mr-8 inline-flex items-center gap-1.5 rounded-sm border border-border bg-card px-2.5 py-1.5 text-xs font-semibold text-foreground hover:border-primary focus-visible:outline-2 focus-visible:outline-ring"
              >
                <LogOut className="size-3.5" aria-hidden />
                Logg ut
              </button>
            </div>
            <div role="tablist" aria-label="Admin" className="flex border-b border-border px-5">
              {FANER.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  role="tab"
                  aria-selected={f.id === fane}
                  onClick={() => onFane(f.id)}
                  className={fanestil(f.id === fane)}
                >
                  {f.navn}
                </button>
              ))}
            </div>
            {fane === "symboler" ? (
              <SymbolAdmin
                kanEndre={erAdmin}
                register={register}
                onSeIKartet={onSeIKartet}
                aktivtScenario={aktivtScenario}
                onHopp={onHopp}
              />
            ) : (
              <Scenariofane logg={logg} scenarionavn={scenarionavn} onNullstill={onNullstill} />
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
