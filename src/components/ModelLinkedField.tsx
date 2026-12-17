import { Crosshair } from "lucide-react";
import { useEffect, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { useSchemaExplorer } from "@/context/SchemaExplorerContext";
import {
  PAKKEFARGE,
  finnEntitet,
  fokussti,
  type Diagramnavn,
  type Relasjonsmål,
} from "@/data/schemaGraph";
import { koblingsnøkkel, type Modellkobling } from "@/lib/modellkobling";

export interface ModelLinkedFieldProps {
  /** Klassen som definerer datapunktet, f.eks. `Ressurs`, `Hendelse` eller `Fellesegenskaper`. */
  entityId: string;
  /** Attributtnavnet slik det står i schemaGraph.ts, f.eks. `tilgjengelighetOps` eller `/prioritet`. */
  attributeName?: string;
  constraintName?: string;
  /** Kodelisten egenskapen henter verdier fra, f.eks. `TilgjengelighetOps`. */
  codeListId?: string;
  /** Kodeverdien som står i feltet nå, f.eks. `opptatt`. */
  codeValue?: string;
  /** Relasjonspilen datapunktet tilsvarer, for relasjonskort. */
  relasjon?: Relasjonsmål;
  packageName: Diagramnavn;
  /** true for identifikasjon, tidspunktene, gyldigFra, gyldigTil, kommentar og geometriobjekt. */
  isFellesegenskap?: boolean;
  /** Gjeldende verdi, vist i bunnlinjen i datamodellen. */
  liveValue?: string;
  className?: string;
  children: ReactNode;
}

/** Knapper, lenker og skjemafelt inni raden beholder sin egen oppførsel. */
const EGEN_OPPFØRSEL = "button, a, select, input, textarea, label, summary, [role='button']";

/**
 * Gjør et datapunkt i grensesnittet klikkbart inn i datamodellen, uavhengig av Skjema-røntgen,
 * så lenge modellen er åpen: den bytter til riktig fane, sentrerer klassen og tenner
 * attributtraden, kodeverdien eller relasjonspilen.
 */
export function ModelLinkedField({ className, children, ...kobling }: ModelLinkedFieldProps) {
  const {
    schemaFocus,
    modelViewMode,
    modelLinksEnabled,
    xrayMode,
    focusFromUI,
    refreshUIFocus,
  } = useSchemaExplorer();
  const nøkkel = koblingsnøkkel(kobling);
  const iFokus =
    modelLinksEnabled &&
    modelViewMode !== "closed" &&
    schemaFocus?.source === "ui" &&
    koblingsnøkkel(schemaFocus) === nøkkel;
  const { codeValue, liveValue } = kobling;

  /* Verdien endres mens datapunktet er i fokus: kodeverdien i modellen og bunnlinjen følger med. */
  const utdatert =
    iFokus && (schemaFocus.codeValue !== codeValue || schemaFocus.liveValue !== liveValue);
  useEffect(() => {
    if (utdatert) refreshUIFocus(kobling);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [utdatert, codeValue, liveValue]);

  /* Med lukket datamodell er raden et vanlig felt: klikk gjør ingenting før modellen er åpnet. */
  if (!modelLinksEnabled || modelViewMode === "closed")
    return <div className={className}>{children}</div>;

  const vis = () => focusFromUI(kobling);
  const vedKlikk = (hendelse: MouseEvent<HTMLDivElement>) => {
    const mål = hendelse.target as HTMLElement;
    const egen = mål.closest(EGEN_OPPFØRSEL);
    if (egen && hendelse.currentTarget.contains(egen)) return;
    /* Brukeren markerer tekst for å kopiere den. */
    if (window.getSelection()?.toString()) return;
    hendelse.stopPropagation();
    vis();
  };
  const pakke = finnEntitet(kobling.entityId)?.pakke;
  const sti = fokussti(kobling);

  return (
    <div
      data-modellfelt={nøkkel}
      data-modellfokus={iFokus ? "" : undefined}
      title={`Vis ${sti} i datamodellen`}
      onClick={vedKlikk}
      style={pakke ? ({ "--pk": `var(${PAKKEFARGE[pakke]})` } as CSSProperties) : undefined}
      className={`gh-modellfelt ${className ?? ""}`}
    >
      {children}
      {!xrayMode && (
        <button
          type="button"
          aria-label={`Vis ${sti} i datamodellen`}
          aria-pressed={iFokus}
          onClick={(hendelse) => {
            hendelse.stopPropagation();
            vis();
          }}
          className="gh-modellfelt-knapp"
        >
          <Crosshair className="size-3" aria-hidden />
        </button>
      )}
    </div>
  );
}

/** Kobler raden til datamodellen når stedet i modellen er kjent; ellers vises raden uendret. */
export function Modellfelt({
  kobling,
  className,
  children,
}: {
  kobling: Modellkobling | null;
  className?: string;
  children: ReactNode;
}) {
  if (!kobling) return className ? <div className={className}>{children}</div> : <>{children}</>;
  return (
    <ModelLinkedField {...kobling} {...(className ? { className } : {})}>
      {children}
    </ModelLinkedField>
  );
}
