import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { useSchemaExplorer } from "@/context/SchemaExplorerContext";
import { PAKKEFARGE, finnEntitet, fokussti, type Skjemamål } from "@/data/schemaGraph";

/** Skjemamerket stedet får i røntgen-modus. */
export interface Røntgenmerke {
  /** Teksten på mikrochipen, i UML-notasjon. */
  tekst: string;
  mål: Skjemamål;
  /** Vis chipen bare når pekeren er over stedet. Brukes for tette rader. */
  diskret?: boolean;
  /** Erstatter hoppet til datamodellen, f.eks. for å åpne en skjema-merknad. */
  onKlikk?: () => void;
}

interface SchemaSpotlightProps {
  /** Navnet elementer i datamodellen peker på gjennom `uiAnchor`. */
  anchorId: string;
  /** Hva dette stedet i grensesnittet er, lest opp sammen med taggen. */
  label: string;
  xray?: Røntgenmerke | null;
  className?: string;
  children: ReactNode;
}

/**
 * Markerer et sted i grensesnittet der et element fra datamodellen brukes. Vei 2: når elementet
 * velges i modellen, rulles stedet inn i synsfeltet og får en pulserende ramme med en tagg.
 * Vei 1: i røntgen-modus får stedet en stiplet pakkefarget kontur og en klikkbar UML-mikrochip.
 */
export function SchemaSpotlight({
  anchorId,
  label,
  xray,
  className,
  children,
}: SchemaSpotlightProps) {
  const { schemaFocus, spotlightActive, xrayMode, focusFromUI } = useSchemaExplorer();
  const element = useRef<HTMLDivElement>(null);
  const ankere = spotlightActive ? (schemaFocus?.uiAnchor?.split(" ") ?? []) : [];
  const aktiv = ankere.includes(anchorId);
  const første = ankere[0] === anchorId;
  const merke = xrayMode && !aktiv ? xray : null;
  const pakke = merke ? finnEntitet(merke.mål.entityId)?.pakke : undefined;
  const iFokus =
    merke !== null &&
    merke !== undefined &&
    schemaFocus?.source === "ui" &&
    fokussti(schemaFocus) === fokussti(merke.mål);

  useEffect(() => {
    if (!første) return;
    /* Panelet kan nettopp ha byttet objekt eller fane; rullingen venter til innholdet har fått plass. */
    const ramme = window.requestAnimationFrame(() =>
      element.current?.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" }),
    );
    return () => window.cancelAnimationFrame(ramme);
  }, [første, schemaFocus]);

  return (
    <div
      ref={element}
      data-schema-anchor={anchorId}
      data-spotlight={aktiv ? "aktiv" : undefined}
      data-xray={merke ? (merke.diskret ? "diskret" : "synlig") : undefined}
      data-xray-fokus={iFokus ? "" : undefined}
      style={pakke ? ({ "--pk": `var(${PAKKEFARGE[pakke]})` } as CSSProperties) : undefined}
      className={`gh-spotlight ${aktiv ? "gh-spotlight-aktiv" : ""} ${className ?? ""}`}
    >
      {aktiv && schemaFocus && (
        <span
          className="gh-spotlight-tagg"
          role="status"
          aria-label={`${label}: her brukes ${fokussti(schemaFocus)}`}
        >
          Her brukes <code>{fokussti(schemaFocus)}</code>
        </span>
      )}
      {merke && (
        <button
          type="button"
          className="gh-xray-chip"
          title={
            merke.onKlikk ? label : `${label}: vis ${fokussti(merke.mål)} i datamodellen`
          }
          onClick={(hendelse) => {
            hendelse.stopPropagation();
            if (merke.onKlikk) merke.onKlikk();
            else focusFromUI(merke.mål);
          }}
        >
          {merke.tekst}
        </button>
      )}
      {children}
    </div>
  );
}
