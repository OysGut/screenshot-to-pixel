import { DummyText } from "@/components/DummyText";
import { ArrowRight, Crosshair, TriangleAlert } from "lucide-react";
import { useEffect, useRef, type CSSProperties } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Kodetekst } from "@/components/situasjon/Skjemamerknader";
import type { NotationMode, SchemaFocus } from "@/context/SchemaExplorerContext";
import {
  FOTHØYDE,
  KORTBREDDE,
  MAKS_KODERADER,
  PAKKEFARGE,
  RADHØYDE,
  SEKSJONSHØYDE,
  hjemmediagram,
  korthøyde,
  type Diagramnavn,
  type Diagramnode,
  type SchemaAttribute,
  type SchemaEntity,
  type Skjemamål,
  type Stereotype,
} from "@/data/schemaGraph";
import { SKJEMAMERKNADER } from "@/data/skjemamerknader";
import { brikkeverdi } from "@/lib/nabolag";
import { SYMBOLOPPFØRINGER, SchemaSymbol } from "@/utils/symbolMapper";

const STEREOTYPE_FAG: Record<Stereotype, string> = {
  FeatureType: "Objekttype",
  dataType: "Datatype",
  CodeList: "Kodeliste",
};

const BASISTYPE_FAG: Record<string, string> = {
  CharacterString: "tekst",
  Boolean: "ja eller nei",
  DateTime: "tidspunkt",
  Integer: "heltall",
  GM_Point: "punkt i kartet",
  GM_Curve: "linje i kartet",
  GM_Surface: "flate i kartet",
  GM_Object: "punkt, linje eller flate",
};

const MULTIPLISITET_FAG: Record<string, string> = {
  "0..1": "valgfri",
  "0..*": "flere mulig",
  "1..*": "minst én",
};

/** Kodeverdiene som har et ekte symbol i public/symbols. */
const SYMBOLER = new Map(
  SYMBOLOPPFØRINGER.filter((o) => o.fil !== null).map((o) => [`${o.kodeliste}/${o.kode}`, o]),
);

function fagtype(attributt: SchemaAttribute): string {
  const type = BASISTYPE_FAG[attributt.type] ?? `velges fra ${attributt.type}`;
  const antall = MULTIPLISITET_FAG[attributt.multiplisitet];
  const utledet = attributt.utledet ? "beregnes automatisk" : null;
  return [type, antall, utledet].filter(Boolean).join(" · ");
}

/** Innholdet i sprettruten for en skjema-merknad. Brukes også av Nabolags-linsen. */
export function Merknadsinnhold({ nummer }: { nummer: number }) {
  const merknad = SKJEMAMERKNADER.find((m) => m.nummer === nummer);
  if (!merknad) return null;
  const kritisk = merknad.alvorlighet === "Kritisk";
  return (
    <>
      <p className="mb-1 flex items-center gap-2">
        <span
          className={`rounded-sm px-1.5 py-px text-[10px] font-bold uppercase tracking-wider text-varsel-svart ${
            kritisk ? "bg-prio-hoy" : "bg-varsel"
          }`}
        >
          {merknad.alvorlighet}
        </span>
        <span className="font-mono text-[10px] text-muted-foreground">
          Skjema-merknad {merknad.nummer} · {merknad.pakke}
        </span>
      </p>
      <p className="text-[13px] font-semibold text-foreground">
        <Kodetekst tekst={merknad.tittel} />
      </p>
      <p className="mt-1.5 text-muted-foreground">
        <Kodetekst tekst={merknad.avvik} />
      </p>
      <p className="mt-1.5 text-foreground">
        <span className="font-semibold">I prototypen: </span>
        <Kodetekst tekst={merknad.håndtering} />
      </p>
    </>
  );
}

function Merknadsikon({ nummer, liten }: { nummer: number; liten?: boolean }) {
  const merknad = SKJEMAMERKNADER.find((m) => m.nummer === nummer);
  if (!merknad) return null;
  const kritisk = merknad.alvorlighet === "Kritisk";
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-ingen-pan
          aria-label={`Skjema-merknad ${nummer}: ${merknad.alvorlighet}`}
          className={`grid shrink-0 place-items-center rounded-sm focus-visible:outline-2 focus-visible:outline-ring ${
            liten ? "size-4" : "size-5"
          } ${kritisk ? "text-prio-hoy" : "text-varsel"} hover:bg-foreground/10`}
        >
          <TriangleAlert className={liten ? "size-3" : "size-3.5"} strokeWidth={2.4} aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-96 rounded-sm p-3 text-xs leading-relaxed">
        <Merknadsinnhold nummer={nummer} />
      </PopoverContent>
    </Popover>
  );
}

interface KlassekortProps {
  node: Diagramnode;
  entitet: SchemaEntity;
  diagram: Diagramnavn;
  notasjon: NotationMode;
  antall: number | null;
  fokus: SchemaFocus | null;
  /** Verdiene det valgte objektet har for egenskapene i klassen. null når objektet ikke er en forekomst. */
  live: Record<string, unknown> | null;
  onFokus: (mål: Skjemamål) => void;
  onPakke: (navn: Diagramnavn) => void;
}

const flertall = (antall: number, en: string, flere: string) =>
  `${antall} ${antall === 1 ? en : flere}`;

export function Klassekort({
  node,
  entitet,
  diagram,
  notasjon,
  antall,
  fokus,
  live,
  onFokus,
  onPakke,
}: KlassekortProps) {
  const uml = notasjon === "uml";
  const kompakt = node.kompakt ?? false;
  const iFokus = fokus?.entityId === entitet.id;
  /* Kodeverdien i fokus: valgt i kodelisten selv, eller verdien på egenskapen som bruker listen. */
  const kodeIFokus =
    fokus && fokus.codeValue && (fokus.codeListId ? fokus.codeListId === entitet.id : iFokus)
      ? fokus.codeValue
      : null;
  const brukesAvFokus = fokus?.codeListId === entitet.id;
  const rull = useRef<HTMLDivElement>(null);
  const kodeindeks = kodeIFokus ? entitet.verdier.findIndex((v) => v.kode === kodeIFokus) : -1;
  /* Lange kodelister ruller inni kortet; verdien i fokus skal alltid være synlig. */
  useEffect(() => {
    const liste = rull.current;
    if (!liste || kodeindeks < 0) return;
    const topp = kodeindeks * RADHØYDE;
    if (topp >= liste.scrollTop && topp + RADHØYDE <= liste.scrollTop + liste.clientHeight) return;
    liste.scrollTop = Math.max(0, topp - (liste.clientHeight - RADHØYDE) / 2);
  }, [kodeindeks]);
  const klasseValgt =
    iFokus &&
    !fokus.attributeName &&
    !fokus.constraintName &&
    !fokus.codeValue &&
    !fokus.relasjon;
  const hjem = hjemmediagram(entitet);
  const stil = {
    left: node.x,
    top: node.y,
    width: KORTBREDDE,
    height: korthøyde(entitet, kompakt),
    "--pk": `var(${PAKKEFARGE[entitet.pakke]})`,
  } as CSSProperties;

  const rad = (
    nøkkel: string,
    valgt: boolean,
    mål: Skjemamål,
    tittel: string,
    innhold: React.ReactNode,
    merknad?: number,
    verdi?: string | null,
  ) => (
    <div key={nøkkel} className="relative" style={{ height: RADHØYDE }}>
      <button
        type="button"
        title={tittel}
        data-valgt={valgt ? "" : undefined}
        aria-pressed={valgt}
        onClick={() => onFokus(mål)}
        className="gh-kort-rad"
      >
        {innhold}
        {verdi && (
          <code
            data-testid={`live-${entitet.id}-${nøkkel}`}
            className={`gh-kort-verdi ${merknad !== undefined ? "mr-4" : ""}`}
          >
            <DummyText truncate text={verdi} />
          </code>
        )}
        <Crosshair className="gh-kort-sikte" aria-hidden />
      </button>
      {merknad !== undefined && (
        <span className="absolute right-7 top-1">
          <Merknadsikon nummer={merknad} liten />
        </span>
      )}
    </div>
  );

  const egenskaper = entitet.attributter.map((x) =>
    rad(
      x.umlName,
      iFokus && !fokus.relasjon && fokus.attributeName === x.umlName,
      { entityId: entitet.id, attributeName: x.umlName },
      `${x.definisjon} Klikk for å se i kartet og løsningen.`,
      uml ? (
        <span className="min-w-0 truncate">
          <span className="text-muted-foreground">+ </span>
          <span className={x.utledet ? "text-primary" : "text-foreground"}>
            {x.utledet ? "/" : ""}
            {x.nøkkel}
          </span>
          <span className="text-muted-foreground">: </span>
          <span className="text-(--modell-type)">{x.type}</span>
          {x.multiplisitet !== "1" && (
            <span className="text-muted-foreground"> [{x.multiplisitet}]</span>
          )}
          {x.standardverdi && <span className="text-muted-foreground"> = {x.standardverdi}</span>}
        </span>
      ) : (
        <span className="min-w-0 truncate font-sans">
          <span className="font-semibold text-foreground">{x.fagNavn}</span>
          <span className="text-muted-foreground"> · {fagtype(x)}</span>
        </span>
      ),
      x.schemaNoteId,
      live ? brikkeverdi(live[x.nøkkel]) : null,
    ),
  );

  const restriksjoner = entitet.restriksjoner.map((x) =>
    rad(
      x.umlName,
      iFokus && fokus.constraintName === x.umlName,
      { entityId: entitet.id, constraintName: x.umlName },
      `${x.definisjon} Klikk for å se i kartet og løsningen.`,
      <span className={`min-w-0 truncate text-varsel ${uml ? "" : "font-sans font-medium"}`}>
        {uml ? `{${x.umlName}}` : x.fagNavn}
      </span>,
      x.schemaNoteId,
    ),
  );

  const koder = entitet.verdier.map((v) => {
    const symbol = SYMBOLER.get(`${entitet.id}/${v.kode}`);
    return rad(
      v.kode,
      kodeIFokus === v.kode,
      { entityId: entitet.id, codeValue: v.kode },
      `${v.definisjon} Klikk for å se i kartet og løsningen.`,
      <>
        {symbol && (
          <SchemaSymbol
            category={symbol.kategori}
            codelist={symbol.kodeliste}
            code={symbol.kode}
            size={17}
            className="shrink-0"
          />
        )}
        <span className={`min-w-0 truncate ${uml ? "" : "font-sans"}`}>
          {uml ? v.kode : v.etikett}
        </span>
      </>,
    );
  });

  const tomt = entitet.type !== "CodeList" && egenskaper.length + restriksjoner.length === 0;

  return (
    <article
      aria-label={`${entitet.umlName}, ${STEREOTYPE_FAG[entitet.type].toLowerCase()}`}
      data-kort={entitet.id}
      data-aktiv={iFokus || brukesAvFokus ? "" : undefined}
      data-fra-ui={(iFokus || brukesAvFokus) && fokus?.source === "ui" ? "" : undefined}
      data-live={live ? "" : undefined}
      style={stil}
      className="gh-kort"
    >
      <div className="h-[3px] bg-(--pk)" />
      <div className="relative h-[51px]">
        <button
          type="button"
          title={`${entitet.definisjon} Klikk for å se hvor klassen brukes.`}
          aria-pressed={klasseValgt}
          data-valgt={klasseValgt ? "" : undefined}
          onClick={() => onFokus({ entityId: entitet.id })}
          className="gh-kort-hode"
        >
          <span className="block font-mono text-[9.5px] leading-4 text-(--pk)">
            {uml ? `«${entitet.type}»` : STEREOTYPE_FAG[entitet.type]}
            {!uml && entitet.abstrakt ? " · abstrakt" : ""}
          </span>
          <span
            key={notasjon}
            className={`block truncate text-[13px] font-bold leading-5 text-foreground animate-in fade-in duration-300 ${
              entitet.abstrakt ? "italic" : ""
            }`}
          >
            {uml ? entitet.umlName : entitet.fagNavn}
          </span>
        </button>
        <div className="absolute right-2 top-1 flex items-center gap-1">
          {antall !== null && (
            <span
              data-testid={`antall-${entitet.id}`}
              title={`${antall} forekomster i det aktive scenariet`}
              className="rounded-full border border-(--pk)/50 bg-(--pk)/15 px-1.5 font-mono text-[9.5px] font-semibold leading-4 text-foreground"
            >
              {antall} i kartet
            </span>
          )}
          {entitet.schemaNoteId !== undefined && <Merknadsikon nummer={entitet.schemaNoteId} />}
        </div>
      </div>

      {kompakt || tomt ? (
        <div
          style={{ height: FOTHØYDE }}
          className="flex items-center justify-between gap-2 border-t border-foreground/8 px-3 text-[10.5px] text-muted-foreground"
        >
          <span className="truncate">
            {tomt
              ? entitet.arver
                ? `Arver alt fra ${entitet.arver}`
                : "Ingen egne egenskaper"
              : [
                  flertall(entitet.attributter.length, "egenskap", "egenskaper"),
                  entitet.restriksjoner.length > 0
                    ? flertall(entitet.restriksjoner.length, "restriksjon", "restriksjoner")
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
          </span>
          {kompakt && hjem !== diagram && (
            <button
              type="button"
              onClick={() => onPakke(hjem)}
              className="flex shrink-0 items-center gap-0.5 rounded-sm px-1 font-semibold text-(--pk) hover:bg-foreground/10 focus-visible:outline-2 focus-visible:outline-ring"
            >
              {hjem}
              <ArrowRight className="size-3" aria-hidden />
            </button>
          )}
        </div>
      ) : entitet.type === "CodeList" ? (
        <div key={notasjon} className="animate-in fade-in duration-300">
          <div
            ref={rull}
            data-rull
            style={{ maxHeight: MAKS_KODERADER * RADHØYDE }}
            className="gh-kort-rull border-t border-foreground/8"
          >
            {koder}
          </div>
          {entitet.verdier.length > MAKS_KODERADER && (
            <p
              style={{ height: RADHØYDE }}
              className="flex items-center border-t border-foreground/8 px-3 text-[10px] text-muted-foreground"
            >
              Viser {MAKS_KODERADER} av {entitet.verdier.length} verdier · rull for alle ▾
            </p>
          )}
        </div>
      ) : (
        <div key={notasjon} className="animate-in fade-in duration-300">
          <div className="border-t border-foreground/8">{egenskaper}</div>
          {restriksjoner.length > 0 && (
            <>
              <p
                style={{ height: SEKSJONSHØYDE }}
                className="flex items-end border-t border-foreground/8 px-3 pb-0.5 font-mono text-[9px] uppercase tracking-wider text-muted-foreground"
              >
                {uml ? "constraints" : "Regler"}
              </p>
              {restriksjoner}
            </>
          )}
        </div>
      )}
    </article>
  );
}
