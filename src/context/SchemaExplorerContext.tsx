import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { ankerFor, type Diagramnavn, type Skjemamål } from "@/data/schemaGraph";
import { treffFor } from "@/lib/skjemautforsker";
import type { Scenario } from "@/types/geografiskeHendelser";

export type ModelViewMode = "closed" | "split" | "fullscreen";
export type NotationMode = "uml" | "fag";
export type FocusSource = "model" | "map" | "ui";

export interface SchemaFocus {
  entityId: string;
  attributeName?: string;
  constraintName?: string;
  codeValue?: string;
  uiAnchor?: string;
  source: FocusSource;
  activeInstanceIndex: number;
}

interface SchemaExplorerValue {
  modelViewMode: ModelViewMode;
  setModelViewMode: (mode: ModelViewMode) => void;
  xrayMode: boolean;
  setXrayMode: (på: boolean) => void;
  activePackage: Diagramnavn;
  setActivePackage: (pakke: Diagramnavn) => void;
  notationMode: NotationMode;
  setNotationMode: (mode: NotationMode) => void;
  showFellesegenskaper: boolean;
  setShowFellesegenskaper: (vis: boolean) => void;
  schemaFocus: SchemaFocus | null;
  /** Objektene i scenarioet som fokuset peker på, i rekkefølgen de blas gjennom. */
  matchingInstanceIds: readonly string[];
  activeInstanceId: string | null;
  /** Fokuset slår bare ut i kart og paneler når de er synlige ved siden av modellen. */
  spotlightActive: boolean;
  focusFromModel: (mål: Skjemamål) => void;
  clearSchemaFocus: () => void;
  nextMatchingInstance: () => void;
  prevMatchingInstance: () => void;
}

const SchemaExplorerContext = createContext<SchemaExplorerValue | null>(null);

export function SchemaExplorerProvider({
  scenario,
  children,
}: {
  scenario: Scenario;
  children: ReactNode;
}) {
  const [modelViewMode, setModelViewMode] = useState<ModelViewMode>("closed");
  const [xrayMode, setXrayMode] = useState(false);
  const [activePackage, setActivePackage] = useState<Diagramnavn>("Oversikt");
  const [notationMode, setNotationMode] = useState<NotationMode>("uml");
  const [showFellesegenskaper, setShowFellesegenskaper] = useState(false);
  const [schemaFocus, setSchemaFocus] = useState<SchemaFocus | null>(null);

  const matchingInstanceIds = useMemo(
    () => (schemaFocus ? treffFor(scenario, schemaFocus).map((i) => i.id) : []),
    [scenario, schemaFocus],
  );
  const antall = matchingInstanceIds.length;
  const activeInstanceId =
    schemaFocus && antall > 0
      ? (matchingInstanceIds[Math.min(schemaFocus.activeInstanceIndex, antall - 1)] ?? null)
      : null;

  const focusFromModel = useCallback((mål: Skjemamål) => {
    setSchemaFocus({ ...mål, uiAnchor: ankerFor(mål), source: "model", activeInstanceIndex: 0 });
  }, []);

  const clearSchemaFocus = useCallback(() => setSchemaFocus(null), []);

  const bla = useCallback(
    (steg: number) =>
      setSchemaFocus((forrige) =>
        forrige && antall > 0
          ? {
              ...forrige,
              activeInstanceIndex:
                (Math.min(forrige.activeInstanceIndex, antall - 1) + steg + antall) % antall,
            }
          : forrige,
      ),
    [antall],
  );
  const nextMatchingInstance = useCallback(() => bla(1), [bla]);
  const prevMatchingInstance = useCallback(() => bla(-1), [bla]);

  const verdi = useMemo<SchemaExplorerValue>(
    () => ({
      modelViewMode,
      setModelViewMode,
      xrayMode,
      setXrayMode,
      activePackage,
      setActivePackage,
      notationMode,
      setNotationMode,
      showFellesegenskaper,
      setShowFellesegenskaper,
      schemaFocus,
      matchingInstanceIds,
      activeInstanceId,
      spotlightActive: schemaFocus !== null && modelViewMode === "split",
      focusFromModel,
      clearSchemaFocus,
      nextMatchingInstance,
      prevMatchingInstance,
    }),
    [
      modelViewMode,
      xrayMode,
      activePackage,
      notationMode,
      showFellesegenskaper,
      schemaFocus,
      matchingInstanceIds,
      activeInstanceId,
      focusFromModel,
      clearSchemaFocus,
      nextMatchingInstance,
      prevMatchingInstance,
    ],
  );

  return <SchemaExplorerContext.Provider value={verdi}>{children}</SchemaExplorerContext.Provider>;
}

export function useSchemaExplorer(): SchemaExplorerValue {
  const verdi = useContext(SchemaExplorerContext);
  if (!verdi) throw new Error("useSchemaExplorer må brukes inne i SchemaExplorerProvider");
  return verdi;
}
