import { DummyText } from "@/components/DummyText";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import type * as GeoJSON from "geojson";
import {
  Boxes,
  Check,
  CornerDownLeft,
  Grid3x3,
  Loader2,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  TriangleAlert,
  Wind,
  X,
  Zap,
  ZoomIn,
} from "lucide-react";

import { Merke, Vurderingsmerker, Øvelsesmerke, fargevariabel } from "@/components/situasjon/Merker";
import { Tilgjengelighetsbrikker } from "@/components/situasjon/Ressursliste";
import { AKTØR, etikett } from "@/data/codelists";
import {
  AKTØRFARGE,
  BYGGFARGE,
  PERSPEKTIVER,
  PRIORITETSFARGE,
  formaterKlokke,
} from "@/lib/situasjonsbilde";
import {
  HURTIGFILTRE,
  STEDSSØK_MIN_TEGN,
  STEDSSØK_VENT_MS,
  avstandOgRetning,
  formaterAvstand,
  formaterEta,
  formaterMeter,
  søk,
  søkSteder,
  type Hurtigfilter,
  type Stedstreff,
  type Søkekontekst,
  type Treff,
  type Treffforklaring,
} from "@/utils/searchEngine";
import {
  SchemaSymbol,
  hendelsesnøkkel,
  kontekstnøkkel,
  objektnøkkel,
  ressursnøkkel,
  tiltaksnøkkel,
  tonetBakgrunn,
} from "@/utils/symbolMapper";

const SKRIVEFELT = "input, textarea, select, [contenteditable='true'], [role='textbox']";
const SYMBOL_PX = 30;

export interface Søkeutgangspunkt {
  id: string;
  navn: string;
  punkt: GeoJSON.Position;
}

interface OperationalSearchProps {
  /** Alt søket leser, uten utgangspunktet for avstandene. Det settes her. */
  kilde: Omit<Søkekontekst, "origo">;
  /** Aktiv hendelse: avstand, retning og ETA måles hit, og frie ressurser tilordnes hit. */
  aktivHendelse: Søkeutgangspunkt | null;
  /** Kartsentrum, brukt som utgangspunkt når ingen hendelse er aktiv. */
  hentKartsenter: () => GeoJSON.Position | null;
  onVelg: (treff: Treff) => void;
  onTilordne: (ressursId: string) => void;
  onKvitterUt: (tiltakId: string) => void;
  onSted: (sted: Stedstreff) => void;
}

type Rad = { slag: "lokal"; treff: Treff } | { slag: "sted"; sted: Stedstreff };

function Brikke({
  variabel,
  children,
  tittel,
}: {
  variabel?: string;
  children: ReactNode;
  tittel?: string;
}) {
  return (
    <span
      title={tittel}
      style={variabel ? fargevariabel(variabel) : undefined}
      className={`inline-flex shrink-0 items-center gap-1 rounded-sm border px-1.5 py-0.5 text-[11px] font-semibold leading-none ${
        variabel ? "border-(--fb) text-foreground" : "border-border text-muted-foreground"
      }`}
    >
      {variabel && <span className="size-2 shrink-0 rounded-full bg-(--f) gh-fargekant" />}
      {children}
    </span>
  );
}

/** Forklarer hvilket felt i modellen som ga treffet når søket ikke traff i tittelen. */
function Treffchip({ forklaring }: { forklaring: Treffforklaring }) {
  return (
    <span
      data-testid="treff-i"
      title={`Treff i ${forklaring.felt}: ${forklaring.verdi}`}
      className="mt-1.5 flex w-fit max-w-full min-w-0 items-baseline gap-1 rounded-sm border border-primary/40 bg-primary/10 px-1.5 py-0.5 text-[11px] leading-4"
    >
      <span className="shrink-0 text-muted-foreground">Treff i</span>
      <code className="shrink-0 font-mono text-[10.5px] font-semibold text-primary">
        {forklaring.felt}:
      </code>
      <span className="min-w-0 truncate font-medium text-foreground">
        <DummyText truncate text={forklaring.verdi} />
      </span>
    </span>
  );
}

const Skille = () => <span aria-hidden> · </span>;

/** Avstand og retning fra utgangspunktet, f.eks. «2,4 km SV». */
function Avstandstekst({ treff, eta }: { treff: Treff; eta?: number | null }) {
  if (!treff.avstand) return null;
  return (
    <span className="shrink-0 font-mono text-[11px] font-semibold text-foreground">
      {formaterAvstand(treff.avstand)}
      {eta != null && treff.avstand.meter >= 25 && ` · ${formaterEta(eta)}`}
    </span>
  );
}

function symbolFor(treff: Treff): ReactNode {
  const ikonboks =
    "grid size-[30px] shrink-0 place-items-center rounded-sm border border-border bg-card text-muted-foreground";
  switch (treff.slag) {
    case "ressurs":
      return (
        <SchemaSymbol
          {...ressursnøkkel(treff.ressurs)}
          size={SYMBOL_PX}
          bakgrunn={tonetBakgrunn(AKTØRFARGE[treff.ressurs.aktør])}
        />
      );
    case "tiltak":
      return <SchemaSymbol {...tiltaksnøkkel(treff.tiltak)} size={SYMBOL_PX} />;
    case "hendelse":
      return (
        <SchemaSymbol
          {...hendelsesnøkkel(treff.hendelse)}
          size={SYMBOL_PX}
          kant={`var(${PRIORITETSFARGE[treff.vurdering?.prioritet ?? treff.hendelse.prioritet]})`}
        />
      );
    case "sammensatt":
      return (
        <SchemaSymbol
          category="Hendelser"
          codelist="Klasse"
          code="SammensattHendelse"
          size={SYMBOL_PX}
        />
      );
    case "objekt":
      return <SchemaSymbol {...objektnøkkel(treff.objekt)} size={SYMBOL_PX} />;
    case "objektgruppe":
      return (
        <span className={ikonboks}>
          <Boxes className="size-4" aria-hidden />
        </span>
      );
    case "kontekst":
      return <SchemaSymbol {...kontekstnøkkel(treff.kontekst)} size={SYMBOL_PX} />;
    case "rute":
      return (
        <span className="grid size-[30px] shrink-0 place-items-center rounded-sm border border-dashed border-foreground/60 bg-card font-mono text-[11px] font-bold text-foreground">
          {treff.tittel.replace("Rute ", "")}
        </span>
      );
    case "byggside": {
      const farge = treff.side ? BYGGFARGE[treff.side] : null;
      return (
        <span
          style={
            farge
              ? { background: `var(${farge.farge})`, borderColor: `var(${farge.kant})` }
              : undefined
          }
          className="size-[30px] shrink-0 rounded-sm border-[3px] outline outline-1 outline-border"
        />
      );
    }
    case "referansesystem":
      return (
        <span className={ikonboks}>
          <Grid3x3 className="size-4" aria-hidden />
        </span>
      );
  }
}

function Kortinnhold({ treff, perspektiv }: { treff: Treff; perspektiv: Søkekontekst["perspektiv"] }) {
  const tittel = (
    <span className="min-w-0 truncate text-[13px] font-semibold text-foreground">
      <DummyText truncate text={treff.tittel} />
    </span>
  );
  const arkivert = treff.arkivert && <Brikke>Arkivert</Brikke>;
  const linje1 = "flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1";
  const linje2 = "mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-muted-foreground";

  switch (treff.slag) {
    case "ressurs": {
      const r = treff.ressurs;
      return (
        <>
          <span className={linje1}>
            <span
              style={fargevariabel(AKTØRFARGE[r.aktør])}
              className={`rounded-sm border-2 border-(--fb) px-1.5 py-0.5 font-mono text-xs font-semibold text-foreground ${treff.fri ? "border-dashed" : ""}`}
            >
              <DummyText text={r.ressursID} />
            </span>
            <Tilgjengelighetsbrikker ressurs={r} />
            {treff.vindgrense && (
              <Brikke
                variabel={treff.vindgrense.status === "rød" ? "--tilgj-opptatt" : "--tilgj-delvis"}
                tittel={`${treff.vindgrense.tekst} ved vindkastene på valgt tidssteg`}
              >
                <TriangleAlert className="size-3" aria-hidden />
                Vindgrense
              </Brikke>
            )}
            {arkivert}
          </span>
          <span className={linje2}>
            <span className="min-w-0 truncate">
              {treff.typenavn}
              <Skille />
              {etikett(AKTØR, r.aktør)}
              {treff.fri && (
                <>
                  <Skille />
                  Ikke knyttet til hendelse
                </>
              )}
            </span>
            <Avstandstekst treff={treff} eta={treff.etaMinutter} />
          </span>
        </>
      );
    }
    case "tiltak": {
      const t = treff.tiltak;
      return (
        <>
          <span className={linje1}>
            {tittel}
            <Brikke>Pri #{t.prioritetTiltak}</Brikke>
            <Brikke
              variabel={
                treff.arkivert
                  ? "--arkiv"
                  : t.status === "pågåendeEllerAktivt"
                    ? "--tilgj-ledig"
                    : "--tilgj-ikke-satt"
              }
            >
              {treff.statusnavn}
            </Brikke>
            {t.typeFaresone === "rødSone" && <Brikke variabel="--sone-rod">Rød sone</Brikke>}
            {t.typeFaresone === "gulSone" && <Brikke variabel="--sone-gul">Gul sone</Brikke>}
            {treff.rute && <Brikke>{treff.rute}</Brikke>}
            {t.bevarÅsted && (
              <Brikke variabel="--varsel" tittel="bevarÅsted = true">
                <ShieldCheck className="size-3" aria-hidden />
                Bevar åsted
              </Brikke>
            )}
          </span>
          <span className={linje2}>
            <span className="min-w-0 truncate">
              {etikett(AKTØR, t.aktør)}
              <Skille />
              {treff.antallRessurser === 0
                ? "ingen ressurser"
                : `${treff.antallRessurser} ${treff.antallRessurser === 1 ? "ressurs" : "ressurser"}`}
            </span>
            <Avstandstekst treff={treff} />
          </span>
        </>
      );
    }
    case "hendelse": {
      const h = treff.hendelse;
      const aktør = PERSPEKTIVER.find((p) => p.id === perspektiv)?.navn ?? "";
      return (
        <>
          <span className={linje1}>
            {tittel}
            {h.øvelse && <Øvelsesmerke />}
            {arkivert}
          </span>
          <span className={linje1 + " mt-1"}>
            <Vurderingsmerker vurdering={treff.vurdering} perspektiv={perspektiv} aktør={aktør} />
          </span>
          <span className={linje2}>
            <span className="min-w-0 truncate">
              {treff.typenavn}
              <Skille />
              {treff.oppsummering}
              <Skille />
              lokalitetstype: <DummyText text={h.lokalitetstype} />
            </span>
          </span>
        </>
      );
    }
    case "sammensatt":
      return (
        <>
          <span className={linje1}>
            {tittel}
            {arkivert}
          </span>
          <span className={linje2}>
            SammensattHendelse
            <Skille />
            {treff.antallHendelser} hendelser
          </span>
        </>
      );
    case "objekt":
      return (
        <>
          <span className={linje1}>
            {tittel}
            <Brikke tittel="Utledet fra observasjonene">
              <span className="font-mono">/posisjonskvalitet:</span> {treff.posisjonskvalitet}
            </Brikke>
            {arkivert}
          </span>
          <span className={linje2}>
            <span className="min-w-0 truncate">
              {treff.antallObservasjoner}{" "}
              {treff.antallObservasjoner === 1 ? "observasjon" : "observasjoner"}
              {treff.kildetype && (
                <>
                  <Skille />
                  Kilde: {treff.kildetype}
                </>
              )}
              {treff.observert && (
                <>
                  <Skille />
                  kl. {formaterKlokke(treff.observert)}
                </>
              )}
            </span>
            <Avstandstekst treff={treff} />
          </span>
        </>
      );
    case "objektgruppe":
      return (
        <>
          <span className={linje1}>
            {tittel}
            {arkivert}
          </span>
          <span className={linje2}>
            Objektgruppe
            <Skille />
            {treff.antallObjekter} objekter
            <Avstandstekst treff={treff} />
          </span>
        </>
      );
    case "kontekst":
      return (
        <>
          <span className={linje1}>
            {tittel}
            {treff.iVindsektor && (
              <Brikke variabel="--tilgj-delvis" tittel="Ligger i aktiv vind- og spredningsvifte">
                <Wind className="size-3" aria-hidden />I vindsektor
              </Brikke>
            )}
            {treff.strømFrakoblet && (
              <Brikke variabel="--kart-kontekst" tittel="TypeKontekst = spenningsløsKraftledning">
                <Zap className="size-3" aria-hidden />
                Strøm frakoblet
              </Brikke>
            )}
            {arkivert}
          </span>
          <span className={linje2}>
            <span className="min-w-0 truncate">
              {treff.kontekst.kommentar && (
                <>
                  <DummyText text={treff.kontekst.kommentar} />
                  <Skille />
                </>
              )}
              {etikett(AKTØR, treff.kontekst.aktør)}
              {treff.tilSkadested !== null && (
                <>
                  <Skille />
                  {formaterMeter(treff.tilSkadested)} til nærmeste skadested
                </>
              )}
            </span>
            <Avstandstekst treff={treff} />
          </span>
        </>
      );
    case "rute":
    case "byggside":
    case "referansesystem":
      return (
        <>
          <span className={linje1}>
            {tittel}
            <span className="min-w-0 truncate text-[12px] text-muted-foreground">
              · <DummyText truncate text={treff.undertittel} />
            </span>
            {arkivert}
          </span>
          <span className={linje2}>
            <span className="min-w-0 truncate">
              {treff.slag === "rute"
                ? "Referanserute"
                : treff.slag === "byggside"
                  ? "FargekodeByggSide"
                  : "LokaltReferansesystem"}
              {treff.slag !== "referansesystem" && " · zoomer til zoom 17"}
            </span>
            <Avstandstekst treff={treff} />
          </span>
        </>
      );
  }
}

/** Operativt søk i toppfeltet: sanntidstreff i situasjonsbildet og oppslag hos Kartverket. */
export function OperationalSearch({
  kilde,
  aktivHendelse,
  hentKartsenter,
  onVelg,
  onTilordne,
  onKvitterUt,
  onSted,
}: OperationalSearchProps) {
  const [tekst, setTekst] = useState("");
  const [åpen, setÅpen] = useState(false);
  const [filtre, setFiltre] = useState<ReadonlySet<Hurtigfilter>>(new Set());
  const [aktivRad, setAktivRad] = useState(0);
  const [kartsenter, setKartsenter] = useState<GeoJSON.Position | null>(null);
  const [steder, setSteder] = useState<{ q: string; treff: Stedstreff[] }>({ q: "", treff: [] });
  const [søkerSteder, setSøkerSteder] = useState(false);
  const [mac, setMac] = useState(false);
  const rot = useRef<HTMLDivElement>(null);
  const felt = useRef<HTMLInputElement>(null);
  const liste = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => setMac(/Mac|iPhone|iPad/.test(navigator.platform)), []);

  const åpne = () => {
    if (!åpen) setKartsenter(hentKartsenter());
    setÅpen(true);
  };
  const lukk = () => {
    setÅpen(false);
    setAktivRad(0);
  };

  /* Ctrl+K, ⌘K og / setter fokus i søkefeltet fra hvor som helst. */
  const åpneRef = useRef(åpne);
  åpneRef.current = åpne;
  useEffect(() => {
    const vedTast = (hendelse: KeyboardEvent) => {
      const kommando = (hendelse.ctrlKey || hendelse.metaKey) && hendelse.key.toLowerCase() === "k";
      const skråstrek =
        hendelse.key === "/" &&
        !hendelse.ctrlKey &&
        !hendelse.metaKey &&
        !hendelse.altKey &&
        !(hendelse.target instanceof Element && hendelse.target.closest(SKRIVEFELT));
      if (!kommando && !skråstrek) return;
      hendelse.preventDefault();
      felt.current?.focus();
      felt.current?.select();
      åpneRef.current();
    };
    window.addEventListener("keydown", vedTast);
    return () => window.removeEventListener("keydown", vedTast);
  }, []);

  useEffect(() => {
    if (!åpen) return;
    const vedTrykk = (hendelse: PointerEvent) => {
      if (hendelse.target instanceof Node && !rot.current?.contains(hendelse.target)) lukk();
    };
    document.addEventListener("pointerdown", vedTrykk);
    return () => document.removeEventListener("pointerdown", vedTrykk);
  }, [åpen]);

  const origo = aktivHendelse?.punkt ?? kartsenter;
  const resultat = useMemo(
    () => (åpen ? søk({ ...kilde, origo }, tekst, filtre) : { seksjoner: [], antall: 0 }),
    [åpen, kilde, origo, tekst, filtre],
  );

  /* Kartverket: begge oppslagene går samtidig, og feil gir bare en tom seksjon. */
  const q = tekst.trim();
  useEffect(() => {
    if (q.length < STEDSSØK_MIN_TEGN) {
      setSøkerSteder(false);
      return;
    }
    const avbryter = new AbortController();
    setSøkerSteder(true);
    const tidtaker = window.setTimeout(() => {
      søkSteder(q, avbryter.signal)
        .then((treff) => {
          if (avbryter.signal.aborted) return;
          setSteder({ q, treff });
          setSøkerSteder(false);
        })
        .catch(() => {
          if (!avbryter.signal.aborted) setSøkerSteder(false);
        });
    }, STEDSSØK_VENT_MS);
    return () => {
      window.clearTimeout(tidtaker);
      avbryter.abort();
    };
  }, [q]);
  const stedstreff = q.length >= STEDSSØK_MIN_TEGN && steder.q === q ? steder.treff : [];

  const rader = useMemo<Rad[]>(
    () => [
      ...resultat.seksjoner.flatMap((s) => s.treff.map((treff): Rad => ({ slag: "lokal", treff }))),
      ...stedstreff.map((sted): Rad => ({ slag: "sted", sted })),
    ],
    [resultat, stedstreff],
  );
  const aktiv = Math.min(aktivRad, Math.max(rader.length - 1, 0));

  useEffect(() => {
    liste.current?.querySelector(`[data-rad="${aktiv}"]`)?.scrollIntoView({ block: "nearest" });
  }, [aktiv]);

  const velg = (rad: Rad) => {
    if (rad.slag === "lokal") onVelg(rad.treff);
    else onSted(rad.sted);
    lukk();
    felt.current?.blur();
  };

  const vedTast = (hendelse: React.KeyboardEvent<HTMLInputElement>) => {
    if (hendelse.key === "Escape") {
      hendelse.preventDefault();
      if (åpen) lukk();
      else setTekst("");
      felt.current?.blur();
      return;
    }
    if (hendelse.key === "ArrowDown" || hendelse.key === "ArrowUp") {
      hendelse.preventDefault();
      if (!åpen) {
        åpne();
        return;
      }
      if (rader.length === 0) return;
      const steg = hendelse.key === "ArrowDown" ? 1 : -1;
      setAktivRad((aktiv + steg + rader.length) % rader.length);
      return;
    }
    if (hendelse.key === "Enter") {
      const rad = rader[aktiv];
      if (!åpen || !rad) return;
      hendelse.preventDefault();
      velg(rad);
    }
  };

  const veksleFilter = (filter: Hurtigfilter) => {
    setAktivRad(0);
    setFiltre((forrige) => {
      const neste = new Set(forrige);
      if (!neste.delete(filter)) neste.add(filter);
      return neste;
    });
  };

  const handling =
    "flex shrink-0 items-center gap-1 rounded-sm border px-2 py-1 text-[11px] font-bold focus-visible:outline-2 focus-visible:outline-ring";
  let radnummer = -1;
  const tomt = tekst.trim() === "" && filtre.size === 0;

  return (
    <div ref={rot} className="relative min-w-[190px] max-w-[400px] flex-[1_1_340px]">
      <label className="flex h-9 items-center gap-2 rounded-sm border border-border bg-card px-2.5 text-sm focus-within:border-primary focus-within:ring-1 focus-within:ring-primary">
        <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <input
          ref={felt}
          type="text"
          role="combobox"
          aria-label="Operativt søk"
          aria-expanded={åpen}
          aria-controls={`${id}-liste`}
          aria-autocomplete="list"
          aria-activedescendant={åpen && rader.length > 0 ? `${id}-rad-${aktiv}` : undefined}
          aria-keyshortcuts="Control+K Meta+K /"
          autoComplete="off"
          spellCheck={false}
          placeholder="Søk ressurser, tiltak, sted, B2…"
          value={tekst}
          onChange={(hendelse) => {
            setTekst(hendelse.target.value);
            setAktivRad(0);
            åpne();
          }}
          onFocus={åpne}
          onKeyDown={vedTast}
          className="min-w-0 flex-1 bg-transparent text-[13px] text-foreground outline-hidden placeholder:text-muted-foreground"
        />
        {tekst ? (
          <button
            type="button"
            onClick={() => {
              setTekst("");
              setAktivRad(0);
              felt.current?.focus();
            }}
            aria-label="Tøm søket"
            className="rounded-sm p-0.5 text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            <X className="size-3.5" aria-hidden />
          </button>
        ) : (
          <kbd className="shrink-0 rounded-sm border border-border px-1.5 font-mono text-[10px] font-semibold leading-4 text-muted-foreground">
            {mac ? "⌘K" : "Ctrl K"}
          </kbd>
        )}
      </label>

      {åpen && (
        <div
          onMouseDown={(hendelse) => {
            /* Klikk i trefflisten skal ikke ta fokus fra søkefeltet. */
            hendelse.preventDefault();
          }}
          className="gh-sokepanel absolute left-0 top-full z-10 mt-1.5 flex max-h-[min(76vh,720px)] w-[min(700px,calc(100vw_-_2rem))] flex-col overflow-hidden rounded-md border border-border bg-popover text-popover-foreground"
        >
          <div className="shrink-0 border-b border-border px-3 py-2">
            <div role="group" aria-label="Hurtigfiltre" className="flex flex-wrap gap-1.5">
              {HURTIGFILTRE.map((filter) => {
                const på = filtre.has(filter.id);
                return (
                  <button
                    key={filter.id}
                    type="button"
                    aria-pressed={på}
                    onClick={() => veksleFilter(filter.id)}
                    className={`rounded-full border px-2.5 py-1 text-[11.5px] font-semibold focus-visible:outline-2 focus-visible:outline-ring ${
                      på
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-foreground hover:border-primary"
                    }`}
                  >
                    {filter.navn}
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 truncate text-[11px] text-muted-foreground">
              Avstand, retning og ETA fra{" "}
              <span className="font-semibold text-foreground">
                <DummyText
                  text={aktivHendelse ? aktivHendelse.navn : "kartsentrum (ingen aktiv hendelse)"}
                />
              </span>
            </p>
          </div>

          <div
            ref={liste}
            id={`${id}-liste`}
            role="listbox"
            aria-label="Søketreff"
            className="min-h-0 flex-1 overflow-y-auto"
          >
            {resultat.seksjoner.map((seksjon) => (
              <div key={seksjon.gruppe} role="group" aria-label={seksjon.navn}>
                <p className="sticky top-0 z-[1] flex items-center gap-2 border-b border-border bg-panel px-3 py-1 text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground">
                  {tomt && seksjon.gruppe === "Hendelse" ? "Aktive hendelser" : seksjon.navn}
                  <span className="rounded-full bg-secondary px-1.5 font-mono text-[10.5px] text-foreground">
                    {seksjon.antall}
                  </span>
                  {seksjon.antall > seksjon.treff.length && (
                    <span className="font-medium normal-case tracking-normal">
                      viser de {seksjon.treff.length} øverste
                    </span>
                  )}
                </p>
                {seksjon.treff.map((treff) => {
                  radnummer += 1;
                  const nummer = radnummer;
                  const valgt = nummer === aktiv;
                  const kanKvitteres =
                    treff.slag === "tiltak" &&
                    !treff.arkivert &&
                    treff.tiltak.status !== "gjennomførtEllerAvsluttet";
                  return (
                    <div
                      key={treff.nøkkel}
                      id={`${id}-rad-${nummer}`}
                      data-rad={nummer}
                      role="option"
                      aria-selected={valgt}
                      onClick={() => velg({ slag: "lokal", treff })}
                      onMouseMove={() => setAktivRad(nummer)}
                      className={`grid cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 border-b border-border/60 px-3 py-2 ${
                        valgt ? "bg-accent" : ""
                      } ${treff.arkivert ? "opacity-70" : ""}`}
                    >
                      {symbolFor(treff)}
                      <span className="min-w-0">
                        <Kortinnhold treff={treff} perspektiv={kilde.perspektiv} />
                        {treff.treffI && <Treffchip forklaring={treff.treffI} />}
                      </span>
                      <span className="flex items-center gap-1.5">
                        {treff.slag === "ressurs" && treff.fri && !treff.arkivert && (
                          <button
                            type="button"
                            disabled={!aktivHendelse}
                            title={
                              aktivHendelse
                                ? `Tilordne ${treff.tittel} til ${aktivHendelse.navn}`
                                : "Velg en hendelse først"
                            }
                            onClick={(hendelse) => {
                              hendelse.stopPropagation();
                              onTilordne(treff.id);
                            }}
                            className={`${handling} border-primary bg-primary text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:border-border disabled:bg-transparent disabled:text-muted-foreground`}
                          >
                            <Plus className="size-3" strokeWidth={3} aria-hidden />
                            Tilordne
                          </button>
                        )}
                        {kanKvitteres && (
                          <button
                            type="button"
                            title="Kvitter ut tiltaket: status = gjennomførtEllerAvsluttet og gyldigTil settes"
                            onClick={(hendelse) => {
                              hendelse.stopPropagation();
                              onKvitterUt(treff.id);
                            }}
                            className={`${handling} border-border text-muted-foreground hover:border-primary hover:text-foreground`}
                          >
                            <Check className="size-3" strokeWidth={3} aria-hidden />
                            Kvitter ut
                          </button>
                        )}
                        {valgt ? (
                          <CornerDownLeft className="size-3.5 text-primary" aria-hidden />
                        ) : (
                          <ZoomIn className="size-3.5 text-muted-foreground/60" aria-hidden />
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
            ))}

            {q.length >= STEDSSØK_MIN_TEGN && (stedstreff.length > 0 || søkerSteder) && (
              <div role="group" aria-label="Kartverket · Stedsnavn & Adresser">
                <p className="sticky top-0 z-[1] flex items-center gap-2 border-b border-border bg-panel px-3 py-1 text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground">
                  Kartverket · Stedsnavn & Adresser
                  {søkerSteder ? (
                    <Loader2 className="size-3 animate-spin" aria-label="Søker" />
                  ) : (
                    <span className="rounded-full bg-secondary px-1.5 font-mono text-[10.5px] text-foreground">
                      {stedstreff.length}
                    </span>
                  )}
                </p>
                {stedstreff.map((sted) => {
                  radnummer += 1;
                  const nummer = radnummer;
                  const valgt = nummer === aktiv;
                  const avstand = origo ? avstandOgRetning(origo, sted.punkt) : null;
                  return (
                    <div
                      key={sted.nøkkel}
                      id={`${id}-rad-${nummer}`}
                      data-rad={nummer}
                      role="option"
                      aria-selected={valgt}
                      onClick={() => velg({ slag: "sted", sted })}
                      onMouseMove={() => setAktivRad(nummer)}
                      className={`grid cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 border-b border-border/60 px-3 py-1.5 ${
                        valgt ? "bg-accent" : ""
                      }`}
                    >
                      <span className="grid size-[30px] place-items-center rounded-sm border border-border bg-card text-primary">
                        <MapPin className="size-4" aria-hidden />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-[13px] font-semibold text-foreground">
                          {sted.navn}
                        </span>
                        <span className="block truncate text-[11.5px] text-muted-foreground">
                          {sted.type}
                          {sted.kommune && ` · ${sted.kommune}`}
                          {` · ${sted.kilde === "stedsnavn" ? "Stedsnavn" : "Adresse"}`}
                        </span>
                      </span>
                      {avstand && (
                        <span className="font-mono text-[11px] font-semibold text-foreground">
                          {formaterAvstand(avstand)}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {rader.length === 0 && !søkerSteder && (
              <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                Ingen treff. Prøv «ledig ambulanse», «helikopter», «bevar åsted» eller «B2».
              </p>
            )}
          </div>

          <p className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-t border-border bg-panel px-3 py-1.5 text-[11px] text-muted-foreground">
            <span>
              <kbd className="gh-tast">↑</kbd> <kbd className="gh-tast">↓</kbd> bla
            </span>
            <span>
              <kbd className="gh-tast">Enter</kbd> velg og zoom
            </span>
            <span>
              <kbd className="gh-tast">Esc</kbd> lukk
            </span>
            <span className="ml-auto" role="status">
              {resultat.antall + stedstreff.length} treff
            </span>
          </p>
        </div>
      )}
    </div>
  );
}
