import { useEffect, useRef, type ReactNode } from "react";
import { useSchemaExplorer } from "@/context/SchemaExplorerContext";
import { fokussti } from "@/data/schemaGraph";

interface SchemaSpotlightProps {
  /** Navnet elementer i datamodellen peker på gjennom `uiAnchor`. */
  anchorId: string;
  /** Hva dette stedet i grensesnittet er, lest opp sammen med taggen. */
  label: string;
  className?: string;
  children: ReactNode;
}

/**
 * Markerer et sted i grensesnittet der et element fra datamodellen brukes. Når elementet er valgt
 * i modellen, rulles stedet inn i synsfeltet og får en pulserende ramme med en liten tagg.
 */
export function SchemaSpotlight({ anchorId, label, className, children }: SchemaSpotlightProps) {
  const { schemaFocus, spotlightActive } = useSchemaExplorer();
  const element = useRef<HTMLDivElement>(null);
  const ankere = spotlightActive ? (schemaFocus?.uiAnchor?.split(" ") ?? []) : [];
  const aktiv = ankere.includes(anchorId);
  const første = ankere[0] === anchorId;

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
      {children}
    </div>
  );
}
