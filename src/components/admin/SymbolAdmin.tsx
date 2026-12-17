import {
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type DragEvent,
  type ReactNode,
} from "react";
import {
  ChevronDown,
  Download,
  FileUp,
  MapPin,
  RotateCcw,
  Save,
  Search,
  Upload,
  UploadCloud,
} from "lucide-react";
import { toast } from "sonner";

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
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { lesFilSomTekst, useSymbolRegistry } from "@/context/SymbolRegistryContext";
import { Dekningsbar, Scenariobrikker, type Symbolhopp } from "@/components/situasjon/Symboldekning";
import type { ScenarioId } from "@/data/scenarios";
import type { Register } from "@/lib/situasjonsbilde";
import { symboldekning, type Scenariotreff } from "@/lib/symboldekning";
import { matchFiler, normaliser } from "@/lib/symbolmatching";
import { SHAPE_NAVN, symbolrammer, type SymbolFrame } from "@/utils/symbolFrameExtractor";
import { MAX_SYMBOL_SCALE, MIN_SYMBOL_SCALE, STANDARD_SYMBOL_SCALE } from "@/lib/symbolregister";
import {
  SYMBOLOPPFØRINGER,
  SchemaSymbol,
  codeKeyFor,
  finnSymbol,
  nøkkelForObjekt,
  rammeFor,
  symbolbilde,
  type Symbolkategori,
  type Symboloppføring,
} from "@/utils/symbolMapper";

type Fane = "Alle" | Exclude<Symbolkategori, "Aktør">;

const FANER: readonly Fane[] = [
  "Alle",
  "Hendelser",
  "Tiltak",
  "Ressurser",
  "Kontekst",
  "Hendelsesrelatert",
];

const kodelistenavn = (o: Symboloppføring) => (o.kodeliste === "Klasse" ? "Klasse" : o.kodeliste);

const erSvg = (fil: File) => /\.svg$/i.test(fil.name) || fil.type === "image/svg+xml";

const harFiler = (hendelse: DragEvent) => hendelse.dataTransfer.types.includes("Files");

function lastNed(tekst: string, filnavn: string) {
  const url = URL.createObjectURL(new Blob([tekst], { type: "application/json;charset=utf-8" }));
  const lenke = document.createElement("a");
  lenke.href = url;
  lenke.download = filnavn;
  document.body.appendChild(lenke);
  lenke.click();
  lenke.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

const knapp =
  "inline-flex items-center gap-1.5 rounded-sm border border-border bg-card px-2.5 py-1.5 text-xs font-semibold text-foreground hover:border-primary focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50";

function Statusmerke({ o, egen }: { o: Symboloppføring; egen: boolean }) {
  if (egen)
    return (
      <span className="rounded-sm border border-(--spot) bg-(--spot)/15 px-1.5 py-0.5 text-[10px] font-bold text-(--spot)">
        Egendefinert (ny SVG)
      </span>
    );
  if (o.fil)
    return (
      <span
        title={`public/symbols/${o.fil}`}
        className="max-w-full truncate rounded-sm border border-border px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground"
      >
        Standard (public/symbols/{o.fil})
      </span>
    );
  return (
    <span className="rounded-sm border border-border px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
      Fallback
    </span>
  );
}

function Symbolkort({
  o,
  egenFil,
  ramme,
  kartId,
  treff,
  aktivtScenario,
  kanEndre,
  onFil,
  onTilbakestill,
  onSeIKartet,
  onHopp,
}: {
  o: Symboloppføring;
  egenFil: string | null;
  /** Ytterformen og rammefargen fokuspulsen bruker for dette symbolet. */
  ramme: SymbolFrame;
  kartId: string | null;
  /** Scenarioene som viser symbolet; hver brikke hopper dit. */
  treff: readonly Scenariotreff[] | undefined;
  aktivtScenario: ScenarioId;
  onHopp: Symbolhopp;
  /** Bare administrator får bytte og tilbakestille; andre ser symbolet skrivebeskyttet. */
  kanEndre: boolean;
  onFil: (fil: File) => void;
  onTilbakestill: () => void;
  onSeIKartet: (id: string) => void;
}) {
  const [drar, setDrar] = useState(false);
  const filvelger = useRef<HTMLInputElement>(null);
  const nøkkel = { category: o.kategori, codelist: o.kodeliste, code: o.kode };
  return (
    <li
      data-testid={`symbolkort-${codeKeyFor(o)}`}
      data-dra={drar}
      onDragOver={(hendelse) => {
        if (!kanEndre || !harFiler(hendelse)) return;
        hendelse.preventDefault();
        hendelse.stopPropagation();
        setDrar(true);
      }}
      onDragLeave={() => setDrar(false)}
      onDrop={(hendelse) => {
        hendelse.preventDefault();
        hendelse.stopPropagation();
        setDrar(false);
        const [fil] = [...hendelse.dataTransfer.files];
        if (fil && kanEndre) onFil(fil);
      }}
      className="gh-symbolkort flex gap-3 rounded-md border border-border bg-card p-2.5"
    >
      <div className="flex shrink-0 gap-1" aria-label="Forhåndsvisning på lyst og mørkt underlag">
        <span title="Lyst gråtonekart" className="gh-symbolprove gh-symbolprove-lys">
          <SchemaSymbol {...nøkkel} size={34} puls />
        </span>
        <span title="Mørkt taktisk underlag" className="gh-symbolprove gh-symbolprove-mork">
          <SchemaSymbol {...nøkkel} size={34} puls />
        </span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="min-w-0">
          <p className="truncate font-mono text-[11px] text-muted-foreground">
            {kodelistenavn(o)} · <span className="text-foreground">{o.kode}</span>
          </p>
          <p className="truncate text-[13px] font-semibold text-foreground">{o.etikett}</p>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-1">
          <Statusmerke o={o} egen={egenFil !== null} />
          <span
            title="Form og rammefarge på fokuspulsen – hold pekeren over kortet for å se den"
            className="inline-flex items-center gap-1 rounded-sm border border-border px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground"
          >
            <span
              aria-hidden
              style={{ background: ramme.borderColor }}
              className="size-2 rounded-full ring-1 ring-foreground/40"
            />
            {SHAPE_NAVN[ramme.shapeKind]} · {ramme.borderColor.toUpperCase()}
          </span>
          {egenFil && (
            <span className="max-w-full truncate font-mono text-[10px] text-muted-foreground">
              {egenFil}
            </span>
          )}
        </div>
        <Scenariobrikker treff={treff} aktivtScenario={aktivtScenario} onHopp={onHopp} />
        <div className="mt-auto flex flex-wrap gap-1.5">
          {kanEndre && (
            <>
          <input
            ref={filvelger}
            type="file"
            accept=".svg,image/svg+xml"
            className="sr-only"
            aria-label={`Velg SVG for ${o.etikett}`}
            onChange={(hendelse) => {
              const [fil] = [...(hendelse.target.files ?? [])];
              if (fil) onFil(fil);
              hendelse.target.value = "";
            }}
          />
          <button type="button" onClick={() => filvelger.current?.click()} className={knapp}>
            <Upload className="size-3.5" aria-hidden />
            Bytt SVG
          </button>
            </>
          )}
          {kartId && (
            <button type="button" onClick={() => onSeIKartet(kartId)} className={knapp}>
              <MapPin className="size-3.5" aria-hidden />
              Se i kartet
            </button>
          )}
          {egenFil && kanEndre && (
            <button type="button" onClick={onTilbakestill} className={knapp}>
              <RotateCcw className="size-3.5" aria-hidden />
              Tilbakestill
            </button>
          )}
        </div>
      </div>
    </li>
  );
}

interface Masseresultat {
  treff: { fil: string; etiketter: string[] }[];
  utenTreff: { fil: string; tekst: string }[];
  forkastet: string[];
  feil: string[];
}

function Bryter({
  id,
  children,
  på,
  onEndre,
}: {
  id: string;
  children: ReactNode;
  på: boolean;
  onEndre: (på: boolean) => void;
}) {
  return (
    <label htmlFor={id} className="flex items-center gap-1.5 text-xs font-medium text-foreground">
      <Switch id={id} checked={på} onCheckedChange={onEndre} />
      {children}
    </label>
  );
}

interface SymbolAdminProps {
  /** Usann for innloggede uten administratorrolle: alt som endrer symbolene er skjult. */
  kanEndre: boolean;
  register: Register;
  /** Lukker vinduet og viser objektet i kartet. */
  onSeIKartet: (id: string) => void;
  aktivtScenario: ScenarioId;
  /** Scenario-hopp: bytter til scenariet, lukker vinduet og viser objektet i kartet. */
  onHopp: Symbolhopp;
}

/** Bytter ut kartsymboler med egne SVG-filer som publiseres for alle besøkende. */
export function SymbolAdmin({
  kanEndre,
  register,
  onSeIKartet,
  aktivtScenario,
  onHopp,
}: SymbolAdminProps) {
  const reg = useSymbolRegistry();
  const dekning = symboldekning();
  const [søk, setSøk] = useState("");
  const [fane, setFane] = useState<Fane>("Alle");
  const [kunIBruk, setKunIBruk] = useState(false);
  const [kunEndrede, setKunEndrede] = useState(false);
  const [masseÅpen, setMasseÅpen] = useState(true);
  const [drarOverSone, setDrarOverSone] = useState(false);
  const [resultat, setResultat] = useState<Masseresultat | null>(null);
  const [manuell, setManuell] = useState<Record<string, string>>({});
  const massevelger = useRef<HTMLInputElement>(null);
  const importvelger = useRef<HTMLInputElement>(null);

  /* Første objekt i scenarioet per symbol: avgjør «i bruk» og hvor «Se i kartet» flyr. */
  const iBruk = useMemo(() => {
    const kart = new Map<string, string>();
    for (const oppføring of register.values()) {
      const nøkkel = nøkkelForObjekt(oppføring.klasse, oppføring.data);
      if (!nøkkel) continue;
      const codeKey = codeKeyFor(finnSymbol(nøkkel));
      if (!kart.has(codeKey)) kart.set(codeKey, oppføring.id);
    }
    return kart;
  }, [register]);

  const synlige = useMemo(() => {
    const ord = normaliser(søk.trim());
    return SYMBOLOPPFØRINGER.filter((o) => {
      const codeKey = codeKeyFor(o);
      if (fane !== "Alle" && o.kategori !== fane) return false;
      if (kunIBruk && !iBruk.has(codeKey)) return false;
      if (kunEndrede && !(codeKey in reg.customSymbols)) return false;
      if (!ord) return true;
      const egen = reg.customSymbols[codeKey]?.fileName ?? "";
      return [o.kode, o.etikett, o.kodeliste, o.fil ?? "", egen].some((felt) =>
        normaliser(felt).includes(ord),
      );
    });
  }, [søk, fane, kunIBruk, kunEndrede, iBruk, reg.customSymbols]);

  const byttEn = async (o: Symboloppføring, fil: File) => {
    try {
      const svar = await reg.setCustomSymbol([codeKeyFor(o)], fil.name, await lesFilSomTekst(fil));
      if (svar.ok) toast.success(`Symbol publisert for alle brukere: ${o.etikett}`);
      else toast.error(svar.feil);
    } catch {
      toast.error(`Kunne ikke lese ${fil.name}.`);
    }
  };

  const etikettFor = (codeKey: string) =>
    SYMBOLOPPFØRINGER.find((o) => codeKeyFor(o) === codeKey)?.etikett ?? codeKey;

  const slippMange = async (filer: readonly File[]) => {
    const feil = filer.filter((f) => !erSvg(f)).map((f) => `${f.name} er ikke en .svg-fil.`);
    const svg = filer.filter(erSvg);
    const tekster = new Map<string, string>();
    for (const fil of svg) {
      try {
        tekster.set(fil.name, await lesFilSomTekst(fil));
      } catch {
        feil.push(`Kunne ikke lese ${fil.name}.`);
      }
    }
    const match = matchFiler([...tekster.keys()]);
    const treff: Masseresultat["treff"] = [];
    for (const { fil, codeKeys } of match.treff) {
      const svar = await reg.setCustomSymbol(codeKeys, fil, tekster.get(fil) ?? "");
      if (svar.ok) treff.push({ fil, etiketter: codeKeys.map(etikettFor) });
      else feil.push(svar.feil);
    }
    setResultat({
      treff,
      utenTreff: match.utenTreff.map((fil) => ({ fil, tekst: tekster.get(fil) ?? "" })),
      forkastet: match.forkastet,
      feil,
    });
    setMasseÅpen(true);
    if (treff.length > 0) toast.success(`${treff.length} symbolfiler publisert for alle brukere`);
  };

  const kobleManuelt = async (fil: string, tekst: string) => {
    const codeKey = manuell[fil];
    if (!codeKey) return;
    const svar = await reg.setCustomSymbol([codeKey], fil, tekst);
    if (!svar.ok) {
      toast.error(svar.feil);
      return;
    }
    toast.success(`Symbol publisert for alle brukere: ${etikettFor(codeKey)}`);
    setResultat((r) =>
      r
        ? {
            ...r,
            treff: [...r.treff, { fil, etiketter: [etikettFor(codeKey)] }],
            utenTreff: r.utenTreff.filter((u) => u.fil !== fil),
          }
        : r,
    );
  };

  const importer = async (fil: File) => {
    try {
      const svar = await reg.importPackage(await lesFilSomTekst(fil));
      if (!svar.ok) {
        toast.error(svar.feil);
        return;
      }
      toast.success(
        `${svar.antall} symboler publisert for alle brukere${svar.forkastet > 0 ? ` · ${svar.forkastet} hoppet over` : ""}`,
      );
    } catch {
      toast.error(`Kunne ikke lese ${fil.name}.`);
    }
  };

  const prosent = Math.round(reg.symbolScale * 100);

  const tilbakestill = async (o: Symboloppføring) => {
    const feil = await reg.resetSymbol(codeKeyFor(o));
    if (feil) toast.error(feil);
    else toast.success(`Tilbakestilt for alle brukere: ${o.etikett}`);
  };

  const tilbakestillAlle = async () => {
    const feil = await reg.resetAll();
    if (feil) {
      toast.error(feil);
      return;
    }
    setResultat(null);
    toast.success("Alle symboler er tilbakestilt til originalene for alle brukere");
  };

  const lagreGlobalStørrelse = async () => {
    const feil = await reg.saveGlobalScale();
    if (feil) toast.error(feil);
    else toast.success(`${prosent} % er lagret som global standardstørrelse`);
  };

  const publiserEldre = async () => {
    const antall = reg.legacyCount;
    const feil = await reg.publishLegacy();
    if (feil) toast.error(feil);
    else toast.success(`${antall} symboler fra denne nettleseren er publisert for alle brukere`);
  };

  /* Rammene leses fra SVG-filene i bakgrunnen; kortene oppdateres når de er klare. */
  useSyncExternalStore(symbolrammer.abonner, symbolrammer.versjon, symbolrammer.versjon);
  const rammen = (o: Symboloppføring) => {
    const { form, src } = symbolbilde(o, reg.customSymbols);
    return rammeFor(form, src);
  };

  return (
      <div
        onDragOver={(hendelse) => hendelse.preventDefault()}
        onDrop={(hendelse) => hendelse.preventDefault()}
        className="flex min-h-0 flex-1 flex-col"
      >
        {kanEndre ? (
          <p className="border-b border-border px-5 py-2 text-xs text-muted-foreground">
            Bytt kartsymboler med egne SVG-filer. Endringene lagres sentralt og vises for alle
            besøkende i kart, paneler, tegnforklaring, registrering og datamodell.
          </p>
        ) : (
          <p
            role="note"
            className="mx-5 mt-3 rounded-md border border-border bg-card px-3 py-2 text-sm text-foreground"
          >
            Du er innlogget uten administratorrettigheter. Kun{" "}
            <code className="font-mono text-(--spot)">oystein@gutu.no</code> kan endre de globale
            SVG-symbolene.
          </p>
        )}
        {kanEndre && reg.legacyCount > 0 && (
          <div className="flex flex-wrap items-center gap-3 border-b border-border bg-card px-5 py-2 text-xs text-foreground">
            <span>
              {reg.legacyCount} egendefinerte symboler fra før skylagringen ligger fortsatt bare i
              denne nettleseren.
            </span>
            <button type="button" onClick={() => void publiserEldre()} className={knapp}>
              <UploadCloud className="size-3.5" aria-hidden />
              Publiser dem for alle brukere
            </button>
          </div>
        )}

        <div className="flex flex-col gap-2.5 border-b border-border bg-panel px-5 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative min-w-[260px] flex-1">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <input
                type="search"
                value={søk}
                onChange={(hendelse) => setSøk(hendelse.target.value)}
                placeholder="Søk på kodelisteverdi, norsk navn eller filnavn…"
                aria-label="Søk i symboler"
                className="w-full rounded-sm border border-border bg-card py-1.5 pl-8 pr-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring"
              />
            </label>
            <button
              type="button"
              onClick={() => lastNed(reg.exportPackage(), "symbolpakke-geografiske-hendelser.json")}
              className={knapp}
            >
              <Download className="size-3.5" aria-hidden />
              Eksporter (.json)
            </button>
            {kanEndre && (
              <>
            <input
              ref={importvelger}
              type="file"
              accept=".json,application/json"
              className="sr-only"
              aria-label="Velg symbolpakke (.json)"
              onChange={(hendelse) => {
                const [fil] = [...(hendelse.target.files ?? [])];
                if (fil) void importer(fil);
                hendelse.target.value = "";
              }}
            />
            <button type="button" onClick={() => importvelger.current?.click()} className={knapp}>
              <FileUp className="size-3.5" aria-hidden />
              Importer (.json)
            </button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <button type="button" disabled={reg.customCount === 0} className={knapp}>
                  <RotateCcw className="size-3.5" aria-hidden />
                  Tilbakestill symboler til original
                </button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>
                    Tilbakestille symboler til original i public/symbols?
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    {reg.customCount} egendefinerte symboler slettes for alle brukere, og kartet går
                    tilbake til originalene i public/symbols/. Symbolstørrelsen beholdes.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Avbryt</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => void tilbakestillAlle()}
                  >
                    Tilbakestill alle
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <div
              role="radiogroup"
              aria-label="Pakke"
              className="flex overflow-hidden rounded-sm border border-border"
            >
              {FANER.map((navn) => (
                <button
                  key={navn}
                  type="button"
                  role="radio"
                  aria-checked={navn === fane}
                  onClick={() => setFane(navn)}
                  className={`border-r border-border px-2.5 py-1.5 text-xs font-semibold last:border-r-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring ${
                    navn === fane
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                  }`}
                >
                  {navn}
                </button>
              ))}
            </div>
            <Bryter id="symbol-i-bruk" på={kunIBruk} onEndre={setKunIBruk}>
              Kun i bruk i kartet
            </Bryter>
            <Bryter id="symbol-endrede" på={kunEndrede} onEndre={setKunEndrede}>
              Kun endrede
            </Bryter>
            <div className="ml-auto flex items-center gap-2 text-xs">
              <label htmlFor="symbolstørrelse" className="font-medium text-foreground">
                Symbolstørrelse i kartet:
              </label>
              <span className="text-muted-foreground">{MIN_SYMBOL_SCALE * 100} %</span>
              <Slider
                id="symbolstørrelse"
                aria-label="Symbolstørrelse i kartet"
                min={MIN_SYMBOL_SCALE * 100}
                max={MAX_SYMBOL_SCALE * 100}
                step={5}
                value={[prosent]}
                onValueChange={([verdi]) => reg.setSymbolScale((verdi ?? 100) / 100)}
                className="w-36"
              />
              <span className="text-muted-foreground">{MAX_SYMBOL_SCALE * 100} %</span>
              <output className="w-11 text-right font-mono font-semibold text-foreground">
                {prosent} %
              </output>
              <button
                type="button"
                onClick={() => reg.setSymbolScale(STANDARD_SYMBOL_SCALE)}
                disabled={reg.symbolScale === STANDARD_SYMBOL_SCALE}
                className={knapp}
              >
                100 %
              </button>
              {kanEndre && (
                <button
                  type="button"
                  onClick={() => void lagreGlobalStørrelse()}
                  disabled={reg.symbolScale === reg.globalSymbolScale}
                  title={`Global standard nå: ${Math.round(reg.globalSymbolScale * 100)} %`}
                  className={knapp}
                >
                  <Save className="size-3.5" aria-hidden />
                  Lagre som global standardstørrelse
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-3">
          {kanEndre && (
          <section
            aria-label="Masseopplasting"
            className="mb-3 rounded-md border border-border bg-card"
          >
            <button
              type="button"
              onClick={() => setMasseÅpen((å) => !å)}
              aria-expanded={masseÅpen}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              <ChevronDown
                className={`size-4 transition-transform ${masseÅpen ? "" : "-rotate-90"}`}
                aria-hidden
              />
              Masseopplasting
              <span className="font-normal text-muted-foreground">
                – automatisk matching mot kodelistene
              </span>
            </button>
            {masseÅpen && (
              <div className="px-3 pb-3">
                <input
                  ref={massevelger}
                  type="file"
                  accept=".svg,image/svg+xml"
                  multiple
                  className="sr-only"
                  aria-label="Velg flere SVG-filer"
                  onChange={(hendelse) => {
                    const filer = [...(hendelse.target.files ?? [])];
                    if (filer.length > 0) void slippMange(filer);
                    hendelse.target.value = "";
                  }}
                />
                <button
                  type="button"
                  data-dra={drarOverSone}
                  onClick={() => massevelger.current?.click()}
                  onDragOver={(hendelse) => {
                    if (!harFiler(hendelse)) return;
                    hendelse.preventDefault();
                    hendelse.stopPropagation();
                    setDrarOverSone(true);
                  }}
                  onDragLeave={() => setDrarOverSone(false)}
                  onDrop={(hendelse) => {
                    hendelse.preventDefault();
                    hendelse.stopPropagation();
                    setDrarOverSone(false);
                    void slippMange([...hendelse.dataTransfer.files]);
                  }}
                  className="gh-slippsone flex w-full items-center justify-center gap-2 rounded-md border border-dashed border-border px-4 py-4 text-center text-xs text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <UploadCloud className="size-5 shrink-0" aria-hidden />
                  <span>
                    Dra og slipp én eller flere nye <code className="font-mono">.svg</code>-filer
                    her for automatisk matching mot kodelistene
                  </span>
                </button>

                {resultat && (
                  <div
                    role="status"
                    aria-label="Resultat av masseopplasting"
                    className="mt-2.5 flex flex-col gap-2 text-xs"
                  >
                    {resultat.treff.length > 0 && (
                      <div>
                        <p className="font-semibold text-(--spot)">
                          {resultat.treff.length} filer fikk treff
                        </p>
                        <ul className="mt-1 flex flex-col gap-0.5">
                          {resultat.treff.map((t) => (
                            <li key={t.fil} className="text-muted-foreground">
                              <span className="font-mono text-foreground">{t.fil}</span> →{" "}
                              {t.etiketter.join(", ")}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {resultat.utenTreff.length > 0 && (
                      <div>
                        <p className="font-semibold text-foreground">
                          {resultat.utenTreff.length} filer uten treff – koble manuelt
                        </p>
                        <ul className="mt-1 flex flex-col gap-1.5">
                          {resultat.utenTreff.map((u) => (
                            <li key={u.fil} className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-foreground">{u.fil}</span>
                              <select
                                aria-label={`Kodelisteverdi for ${u.fil}`}
                                value={manuell[u.fil] ?? ""}
                                onChange={(hendelse) =>
                                  setManuell((m) => ({ ...m, [u.fil]: hendelse.target.value }))
                                }
                                className="rounded-sm border border-border bg-background px-2 py-1 text-xs text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                              >
                                <option value="">Velg kodelisteverdi …</option>
                                {FANER.slice(1).map((kategori) => (
                                  <optgroup key={kategori} label={kategori}>
                                    {SYMBOLOPPFØRINGER.filter((o) => o.kategori === kategori).map(
                                      (o) => (
                                        <option key={codeKeyFor(o)} value={codeKeyFor(o)}>
                                          {kodelistenavn(o)} · {o.kode} – {o.etikett}
                                        </option>
                                      ),
                                    )}
                                  </optgroup>
                                ))}
                              </select>
                              <button
                                type="button"
                                disabled={!manuell[u.fil]}
                                onClick={() => void kobleManuelt(u.fil, u.tekst)}
                                className={knapp}
                              >
                                Koble
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {resultat.forkastet.length > 0 && (
                      <p className="text-muted-foreground">
                        Eldre varianter som ble valgt bort:{" "}
                        <span className="font-mono">{resultat.forkastet.join(", ")}</span>
                      </p>
                    )}
                    {resultat.feil.map((feil) => (
                      <p key={feil} className="text-destructive">
                        {feil}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
          )}

          <div className="mb-3">
            <Dekningsbar dekning={dekning} />
          </div>
          <p className="mb-2 text-xs text-muted-foreground" role="status">
            Viser {synlige.length} av {SYMBOLOPPFØRINGER.length} symboler · {reg.customCount}{" "}
            egendefinerte
          </p>
          {synlige.length === 0 ? (
            <p className="rounded-md border border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground">
              Ingen symboler passer med søket og filtrene.
            </p>
          ) : (
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(330px,1fr))] gap-2.5">
              {synlige.map((o) => {
                const codeKey = codeKeyFor(o);
                return (
                  <Symbolkort
                    key={codeKey}
                    o={o}
                    egenFil={reg.customSymbols[codeKey]?.fileName ?? null}
                    ramme={rammen(o)}
                    kartId={iBruk.get(codeKey) ?? null}
                    treff={dekning.bySymbol.get(codeKey)}
                    aktivtScenario={aktivtScenario}
                    onHopp={onHopp}
                    kanEndre={kanEndre}
                    onFil={(fil) => void byttEn(o, fil)}
                    onTilbakestill={() => void tilbakestill(o)}
                    onSeIKartet={onSeIKartet}
                  />
                );
              })}
            </ul>
          )}
        </div>
      </div>
  );
}
