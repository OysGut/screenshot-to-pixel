import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import {
  CUSTOM_SYMBOLS_KEY,
  GLOBAL_SKALA_NØKKEL,
  STANDARD_SYMBOL_SCALE,
  SYMBOL_SCALE_KEY,
  gyldigSkala,
  lagSymbolpakke,
  radFor,
  sammeSymboler,
  svgFraDataUrl,
  svgFraTekst,
  symbolerFraRader,
  symbolregister,
  tolkCustomSymbols,
  tolkSymbolpakke,
  type CustomSymbol,
  type CustomSymbols,
  type Svgresultat,
} from "@/lib/symbolregister";
import { erKjentCodeKey } from "@/utils/symbolMapper";

/** Feiltekst, eller null når endringen ble lagret for alle brukere. */
type Lagresvar = string | null;

export type Importsvar =
  { ok: true; antall: number; forkastet: number } | { ok: false; feil: string };

interface SymbolRegistryValue {
  /** De globale symbolene, slik de er publisert for alle besøkende. */
  customSymbols: CustomSymbols;
  customCount: number;
  /** Størrelsen i denne nettleseren. Følger den globale standarden til brukeren velger selv. */
  symbolScale: number;
  globalSymbolScale: number;
  setSymbolScale: (skala: number) => void;
  /** Vasker SVG-teksten og publiserer den for alle oppgitte kodelisteverdier. Kun administrator. */
  setCustomSymbol: (
    codeKeys: readonly string[],
    fileName: string,
    svgTekst: string,
  ) => Promise<Svgresultat>;
  resetSymbol: (codeKey: string) => Promise<Lagresvar>;
  resetAll: () => Promise<Lagresvar>;
  saveGlobalScale: () => Promise<Lagresvar>;
  /** Alle overstyringer og størrelsen som JSON-tekst. */
  exportPackage: () => string;
  /** Erstatter de globale symbolene med innholdet i pakken. Kun administrator. */
  importPackage: (tekst: string) => Promise<Importsvar>;
  /** Symboler fra før skylagringen som fortsatt ligger i denne nettleseren. */
  legacyCount: number;
  publishLegacy: () => Promise<Lagresvar>;
}

const SymbolRegistryContext = createContext<SymbolRegistryValue | null>(null);

const INGEN_TILGANG = "Kun administrator kan endre de globale symbolene.";

const lagrefeil = (feil: { code?: string }) =>
  feil.code === "42501" ? INGEN_TILGANG : "Kunne ikke lagre i skyen. Prøv igjen.";

/** Leser en opplastet fil som tekst. */
export function lesFilSomTekst(fil: File): Promise<string> {
  return new Promise((løs, avvis) => {
    const leser = new FileReader();
    leser.onload = () => løs(typeof leser.result === "string" ? leser.result : "");
    leser.onerror = () => avvis(leser.error ?? new Error("Kunne ikke lese filen"));
    leser.readAsText(fil);
  });
}

/**
 * Kobler symbolregisteret til React og til skyen. Alle besøkende leser de globale symbolene uten
 * innlogging; bare administrator får skrive, og det er databasen som håndhever det. Symbolene selv
 * leses rett fra registeret av `SchemaSymbol`, så de oppdateres overalt, også i Leaflet-markørene.
 */
export function SymbolRegistryProvider({ children }: { children: ReactNode }) {
  const tilstand = useSyncExternalStore(
    symbolregister.abonner,
    symbolregister.les,
    symbolregister.les,
  );
  const { bruker, erAdmin } = useAuth();
  const brukerId = bruker?.id ?? null;
  const [globalSymbolScale, setGlobalSymbolScale] = useState(STANDARD_SYMBOL_SCALE);
  const [eldre, setEldre] = useState<Record<string, CustomSymbol>>({});
  /* Brukeren har valgt egen størrelse i denne nettleseren; da overstyrer ikke den globale. */
  const egenSkala = useRef(false);

  const hent = useCallback(async () => {
    const [symboler, innstilling] = await Promise.all([
      supabase.from("custom_symbols").select("code_key, file_name, svg_content, updated_at"),
      supabase.from("app_settings").select("value").eq("key", GLOBAL_SKALA_NØKKEL).maybeSingle(),
    ]);
    /* Uten svar fra skyen beholdes det som alt vises; standardfilene er alltid reserven. */
    if (symboler.error) return;
    const hentet = symbolerFraRader(symboler.data, erKjentCodeKey);
    const global = innstilling.data ? gyldigSkala(innstilling.data.value) : STANDARD_SYMBOL_SCALE;
    setGlobalSymbolScale(global);
    symbolregister.sett((f) => {
      const customSymbols = sammeSymboler(f.customSymbols, hentet) ? f.customSymbols : hentet;
      const symbolScale = egenSkala.current ? f.symbolScale : global;
      return customSymbols === f.customSymbols && symbolScale === f.symbolScale
        ? f
        : { customSymbols, symbolScale };
    });
  }, []);

  /* Lageret leses etter hydrering, slik at tjenerens HTML og første klienttegning er like. */
  useEffect(() => {
    try {
      const skala = window.localStorage.getItem(SYMBOL_SCALE_KEY);
      if (skala !== null) {
        egenSkala.current = true;
        symbolregister.sett((f) => ({ ...f, symbolScale: gyldigSkala(skala) }));
      }
      const lagret = window.localStorage.getItem(CUSTOM_SYMBOLS_KEY);
      if (lagret) setEldre(tolkCustomSymbols(JSON.parse(lagret), erKjentCodeKey).symboler);
    } catch {
      /* Uleselig lager: appen starter med globale symboler og global størrelse. */
    }
    void hent();
    /* Nye symboler fra administrator hentes når fanen får fokus igjen. */
    const vedFokus = () => {
      if (document.visibilityState === "visible") void hent();
    };
    document.addEventListener("visibilitychange", vedFokus);
    return () => document.removeEventListener("visibilitychange", vedFokus);
  }, [hent]);

  const setSymbolScale = useCallback((skala: number) => {
    const gyldig = gyldigSkala(skala);
    egenSkala.current = true;
    try {
      window.localStorage.setItem(SYMBOL_SCALE_KEY, String(gyldig));
    } catch {
      /* Størrelsen gjelder da bare til siden lastes på nytt. */
    }
    symbolregister.sett((f) => ({ ...f, symbolScale: gyldig }));
  }, []);

  /** Lagrer symbolene i skyen og viser dem lokalt først når skyen har tatt imot dem. */
  const publiser = useCallback(
    async (symboler: readonly { codeKey: string; fileName: string; svg: string }[]) => {
      if (!erAdmin) return INGEN_TILGANG;
      if (symboler.length === 0) return null;
      const updatedAt = new Date().toISOString();
      const { error } = await supabase.from("custom_symbols").upsert(
        symboler.map((s) => ({
          ...radFor(s.codeKey, s.fileName, s.svg),
          updated_at: updatedAt,
          updated_by: brukerId,
        })),
      );
      if (error) return lagrefeil(error);
      const nye = symbolerFraRader(
        symboler.map((s) => ({
          code_key: s.codeKey,
          file_name: s.fileName,
          svg_content: s.svg,
          updated_at: updatedAt,
        })),
        erKjentCodeKey,
      );
      symbolregister.sett((f) => ({ ...f, customSymbols: { ...f.customSymbols, ...nye } }));
      return null;
    },
    [erAdmin, brukerId],
  );

  /** Sletter i skyen. Databasen sletter stille ingenting for andre enn administrator. */
  const slett = useCallback(
    async (codeKeys: readonly string[]): Promise<Lagresvar> => {
      if (!erAdmin) return INGEN_TILGANG;
      if (codeKeys.length === 0) return null;
      const { data, error } = await supabase
        .from("custom_symbols")
        .delete()
        .in("code_key", [...codeKeys])
        .select("code_key");
      if (error) return lagrefeil(error);
      if (data.length === 0) return INGEN_TILGANG;
      const slettet = new Set(data.map((rad) => rad.code_key));
      symbolregister.sett((f) => ({
        ...f,
        customSymbols: Object.fromEntries(
          Object.entries(f.customSymbols).filter(([nøkkel]) => !slettet.has(nøkkel)),
        ),
      }));
      return null;
    },
    [erAdmin],
  );

  const setCustomSymbol = useCallback(
    async (codeKeys: readonly string[], fileName: string, svgTekst: string) => {
      const resultat = svgFraTekst(fileName, svgTekst);
      if (!resultat.ok) return resultat;
      const feil = await publiser(
        codeKeys.filter(erKjentCodeKey).map((codeKey) => ({ codeKey, fileName, svg: resultat.svg })),
      );
      return feil ? ({ ok: false, feil } as const) : resultat;
    },
    [publiser],
  );

  const resetSymbol = useCallback((codeKey: string) => slett([codeKey]), [slett]);

  const resetAll = useCallback(
    () => slett(Object.keys(symbolregister.les().customSymbols)),
    [slett],
  );

  const saveGlobalScale = useCallback(async (): Promise<Lagresvar> => {
    if (!erAdmin) return INGEN_TILGANG;
    const skala = symbolregister.les().symbolScale;
    const { error } = await supabase
      .from("app_settings")
      .upsert({ key: GLOBAL_SKALA_NØKKEL, value: skala, updated_at: new Date().toISOString() });
    if (error) return lagrefeil(error);
    setGlobalSymbolScale(skala);
    return null;
  }, [erAdmin]);

  const exportPackage = useCallback(
    () => JSON.stringify(lagSymbolpakke(symbolregister.les(), new Date().toISOString()), null, 2),
    [],
  );

  const somPublisering = (symboler: CustomSymbols) =>
    Object.values(symboler).flatMap((s) => {
      const svg = svgFraDataUrl(s.dataUrl);
      return svg ? [{ codeKey: s.codeKey, fileName: s.fileName, svg }] : [];
    });

  const importPackage = useCallback(
    async (tekst: string): Promise<Importsvar> => {
      const resultat = tolkSymbolpakke(tekst, erKjentCodeKey);
      if (!resultat.ok) return resultat;
      const nye = resultat.tilstand.customSymbols;
      const feil =
        (await publiser(somPublisering(nye))) ??
        (await slett(
          Object.keys(symbolregister.les().customSymbols).filter((nøkkel) => !(nøkkel in nye)),
        ));
      if (feil) return { ok: false, feil };
      setSymbolScale(resultat.tilstand.symbolScale);
      return { ok: true, antall: Object.keys(nye).length, forkastet: resultat.forkastet };
    },
    [publiser, slett, setSymbolScale],
  );

  const publishLegacy = useCallback(async (): Promise<Lagresvar> => {
    const feil = await publiser(somPublisering(eldre));
    if (feil) return feil;
    try {
      window.localStorage.removeItem(CUSTOM_SYMBOLS_KEY);
    } catch {
      /* Symbolene er publisert; den gamle kopien blir bare liggende. */
    }
    setEldre({});
    return null;
  }, [publiser, eldre]);

  const legacyCount = Object.keys(eldre).length;
  const verdi = useMemo<SymbolRegistryValue>(
    () => ({
      customSymbols: tilstand.customSymbols,
      customCount: Object.keys(tilstand.customSymbols).length,
      symbolScale: tilstand.symbolScale,
      globalSymbolScale,
      setSymbolScale,
      setCustomSymbol,
      resetSymbol,
      resetAll,
      saveGlobalScale,
      exportPackage,
      importPackage,
      legacyCount,
      publishLegacy,
    }),
    [
      tilstand,
      globalSymbolScale,
      setSymbolScale,
      setCustomSymbol,
      resetSymbol,
      resetAll,
      saveGlobalScale,
      exportPackage,
      importPackage,
      legacyCount,
      publishLegacy,
    ],
  );

  return <SymbolRegistryContext.Provider value={verdi}>{children}</SymbolRegistryContext.Provider>;
}

export function useSymbolRegistry(): SymbolRegistryValue {
  const verdi = useContext(SymbolRegistryContext);
  if (!verdi) throw new Error("useSymbolRegistry må brukes inne i SymbolRegistryProvider");
  return verdi;
}
