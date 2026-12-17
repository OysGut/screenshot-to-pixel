import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ankerFor,
  finnDiagram,
  finnEntitet,
  hjemmediagram,
  type Diagramnavn,
  type Relasjonsmål,
  type Skjemamål,
} from "@/data/schemaGraph";
import { fokusnaboer, type Modellkobling } from "@/lib/modellkobling";
import { liveobjekt, type Liveobjekt } from "@/lib/nabolag";
import type { Register } from "@/lib/situasjonsbilde";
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
  codeListId?: string;
  relasjon?: Relasjonsmål;
  /** Verdien datapunktet i grensesnittet hadde da det ble klikket, og senere endringer av den. */
  liveValue?: string;
  uiAnchor?: string;
  source: FocusSource;
  activeInstanceIndex: number;
}

/** Ber diagrammet panorere til en klasse. n øker for hver forespørsel, også til samme klasse. */
export interface PanTarget {
  entityId: string;
  /** Ta med superklassene i utsnittet, slik at arvede verdier også er synlige. */
  medSuperklasser: boolean;
  /** Kodelisten eller naboklassen som skal få plass i utsnittet sammen med klassen. */
  også: readonly string[];
  n: number;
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
  /** Fokus fra modellen slår ut i kart og paneler når de er synlige ved siden av modellen. */
  spotlightActive: boolean;
  /** Objektet som er valgt i kartet eller panelene, med kjøretidsverdiene sine. */
  liveObject: Liveobjekt | null;
  panTarget: PanTarget | null;
  focusFromModel: (mål: Skjemamål) => void;
  /** Fokus fra et skjemamerke i grensesnittet: modellen viser elementet, kartet står i ro. */
  focusFromUI: (mål: Skjemamål | Modellkobling) => void;
  /** Datapunktet i fokus har fått ny verdi: modellen følger med uten å flytte utsnittet. */
  refreshUIFocus: (mål: Modellkobling) => void;
  /** Av i ren operativ modus, der datamodellen ikke skal kunne åpnes fra detaljpanelet. */
  modelLinksEnabled: boolean;
  setModelLinksEnabled: (på: boolean) => void;
  /** Åpner modellen på elementet som er i fokus, eller på klassen til valgt objekt. */
  openModelAt: (mode: "split" | "fullscreen", mål?: Skjemamål | Modellkobling) => void;
  clearSchemaFocus: () => void;
  nextMatchingInstance: () => void;
  prevMatchingInstance: () => void;
}

const SchemaExplorerContext = createContext<SchemaExplorerValue | null>(null);

const SKRIVEFELT = "input, textarea, select, [contenteditable='true'], [role='textbox']";

export function SchemaExplorerProvider({
  scenario,
  register,
  selectedId,
  children,
}: {
  scenario: Scenario;
  register: Register;
  selectedId: string | null;
  children: ReactNode;
}) {
  const [modelViewMode, setModelViewMode] = useState<ModelViewMode>("closed");
  const [xrayMode, setXrayMode] = useState(false);
  const [activePackage, setActivePackage] = useState<Diagramnavn>("Oversikt");
  const [notationMode, setNotationMode] = useState<NotationMode>("uml");
  const [showFellesegenskaper, setShowFellesegenskaper] = useState(false);
  const [schemaFocus, setSchemaFocus] = useState<SchemaFocus | null>(null);
  const [panTarget, setPanTarget] = useState<PanTarget | null>(null);
  const [modelLinksEnabled, setModelLinksEnabled] = useState(true);

  const liveObject = useMemo(
    () => (selectedId ? liveobjekt(register.get(selectedId)) : null),
    [register, selectedId],
  );

  const matchingInstanceIds = useMemo(
    () => (schemaFocus ? treffFor(scenario, schemaFocus).map((i) => i.id) : []),
    [scenario, schemaFocus],
  );
  const antall = matchingInstanceIds.length;
  /* Et fokus fra grensesnittet følger objektet brukeren allerede ser på. */
  const activeInstanceId = !schemaFocus
    ? null
    : schemaFocus.source !== "model" && selectedId && matchingInstanceIds.includes(selectedId)
      ? selectedId
      : antall > 0
        ? (matchingInstanceIds[Math.min(schemaFocus.activeInstanceIndex, antall - 1)] ?? null)
        : null;

  /* Hurtigtasten X veksler røntgen, unntatt når brukeren skriver i et felt. */
  useEffect(() => {
    const vedTast = (hendelse: KeyboardEvent) => {
      if (hendelse.key.toLowerCase() !== "x" || hendelse.repeat) return;
      if (hendelse.ctrlKey || hendelse.metaKey || hendelse.altKey) return;
      if (hendelse.target instanceof Element && hendelse.target.closest(SKRIVEFELT)) return;
      setXrayMode((på) => !på);
    };
    window.addEventListener("keydown", vedTast);
    return () => window.removeEventListener("keydown", vedTast);
  }, []);

  const pakke = useRef(activePackage);
  pakke.current = activePackage;

  /** Bytter til fanen der klassen vises med egenskapene sine, og ber diagrammet panorere dit. */
  const visKlasse = useCallback(
    (
      entityId: string,
      medSuperklasser = false,
      også: readonly string[] = [],
      fane?: Diagramnavn,
    ) => {
      const entitet = finnEntitet(entityId);
      if (!entitet) return;
      if (entitet.pakke === "Fellesegenskaper") setShowFellesegenskaper(true);
      if (fane) {
        setActivePackage(fane);
      } else {
        const vistFullt = finnDiagram(pakke.current).noder.some(
          (node) => node.id === entityId && !node.kompakt && !node.felles,
        );
        if (!vistFullt && entitet.pakke !== "Fellesegenskaper")
          setActivePackage(hjemmediagram(entitet));
      }
      setPanTarget((forrige) => ({
        entityId,
        medSuperklasser,
        også,
        n: (forrige?.n ?? 0) + 1,
      }));
    },
    [],
  );

  const focusFromModel = useCallback((mål: Skjemamål) => {
    setSchemaFocus({ ...mål, uiAnchor: ankerFor(mål), source: "model", activeInstanceIndex: 0 });
  }, []);

  const focusFromUI = useCallback(
    (mål: Skjemamål | Modellkobling) => {
      const { packageName, isFellesegenskap, ...resten } = mål as Partial<Modellkobling> & Skjemamål;
      setSchemaFocus({
        ...resten,
        uiAnchor: ankerFor(resten),
        source: "ui",
        activeInstanceIndex: 0,
      });
      if (isFellesegenskap) setShowFellesegenskaper(true);
      visKlasse(resten.entityId, false, fokusnaboer(resten), packageName);
    },
    [visKlasse],
  );

  const refreshUIFocus = useCallback((mål: Modellkobling) => {
    setSchemaFocus((forrige) => {
      if (!forrige || forrige.source !== "ui") return forrige;
      const { codeValue: _kode, liveValue: _verdi, ...uendret } = forrige;
      return {
        ...uendret,
        ...(mål.codeValue ? { codeValue: mål.codeValue } : {}),
        ...(mål.liveValue ? { liveValue: mål.liveValue } : {}),
      };
    });
  }, []);

  const clearSchemaFocus = useCallback(() => setSchemaFocus(null), []);

  /* Vei 1: et nytt valg i kart eller paneler flytter modellen til klassen objektet tilhører. */
  const tilstand = useRef({ schemaFocus, activeInstanceId });
  tilstand.current = { schemaFocus, activeInstanceId };
  const forrigeLive = useRef<string | null>(null);
  const liveId = liveObject?.id ?? null;
  const liveKlasse = liveObject?.entityId ?? null;
  const åpen = modelViewMode !== "closed";
  useEffect(() => {
    const nyttValg = forrigeLive.current !== liveId;
    forrigeLive.current = liveId;
    if (!liveId || !liveKlasse) return;
    const { schemaFocus: fokus, activeInstanceId: aktiv } = tilstand.current;
    /* Valget kom fra et fokus i modellen: modellen skal bli stående der brukeren klikket. */
    if (fokus?.source === "model" && aktiv === liveId) return;
    /* Modellen ble åpnet på et fokus: det står, og diagrammet er allerede bedt om å vise det. */
    if (!nyttValg && fokus) return;
    if (fokus && fokus.source !== "model") setSchemaFocus(null);
    if (åpen) visKlasse(liveKlasse, true);
  }, [liveId, liveKlasse, åpen, visKlasse]);

  const openModelAt = useCallback(
    (mode: "split" | "fullscreen", mål?: Skjemamål | Modellkobling) => {
      setModelViewMode(mode);
      if (mål) focusFromUI(mål);
    },
    [focusFromUI],
  );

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
      spotlightActive: schemaFocus?.source === "model" && modelViewMode === "split",
      liveObject,
      panTarget,
      focusFromModel,
      focusFromUI,
      refreshUIFocus,
      modelLinksEnabled,
      setModelLinksEnabled,
      openModelAt,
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
      liveObject,
      panTarget,
      focusFromModel,
      focusFromUI,
      refreshUIFocus,
      modelLinksEnabled,
      openModelAt,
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
