import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { toast } from "sonner";

import {
  CUSTOM_SYMBOLS_KEY,
  STANDARD_SYMBOL_SCALE,
  SYMBOL_SCALE_KEY,
  gyldigSkala,
  lagSymbolpakke,
  svgFraTekst,
  symbolregister,
  tolkCustomSymbols,
  tolkSymbolpakke,
  type CustomSymbol,
  type CustomSymbols,
  type Pakkeresultat,
  type Svgresultat,
} from "@/lib/symbolregister";
import { erKjentCodeKey } from "@/utils/symbolMapper";

interface SymbolRegistryValue {
  customSymbols: CustomSymbols;
  customCount: number;
  symbolScale: number;
  setSymbolScale: (skala: number) => void;
  /** Vasker SVG-teksten og bruker den for alle oppgitte kodelisteverdier. */
  setCustomSymbol: (codeKeys: readonly string[], fileName: string, svgTekst: string) => Svgresultat;
  resetSymbol: (codeKey: string) => void;
  resetAll: () => void;
  /** Alle overstyringer og størrelsen som JSON-tekst. */
  exportPackage: () => string;
  importPackage: (tekst: string) => Pakkeresultat;
}

const SymbolRegistryContext = createContext<SymbolRegistryValue | null>(null);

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
 * Kobler symbolregisteret til React og til nettleserens lager. Symbolene selv leses rett fra
 * registeret av `SchemaSymbol`, så de oppdateres overalt, også i Leaflet-markørene.
 */
export function SymbolRegistryProvider({ children }: { children: ReactNode }) {
  const tilstand = useSyncExternalStore(
    symbolregister.abonner,
    symbolregister.les,
    symbolregister.les,
  );
  const lastet = useRef(false);

  /* Lageret leses etter hydrering, slik at tjenerens HTML og første klienttegning er like. */
  useEffect(() => {
    try {
      const lagret = window.localStorage.getItem(CUSTOM_SYMBOLS_KEY);
      const skala = window.localStorage.getItem(SYMBOL_SCALE_KEY);
      const { symboler } = tolkCustomSymbols(lagret ? JSON.parse(lagret) : null, erKjentCodeKey);
      symbolregister.sett(() => ({
        customSymbols: symboler,
        symbolScale: skala === null ? STANDARD_SYMBOL_SCALE : gyldigSkala(skala),
      }));
    } catch {
      /* Uleselig lager: appen starter med standardsymbolene. */
    }
    lastet.current = true;
  }, []);

  useEffect(() => {
    if (!lastet.current) return;
    try {
      window.localStorage.setItem(CUSTOM_SYMBOLS_KEY, JSON.stringify(tilstand.customSymbols));
      window.localStorage.setItem(SYMBOL_SCALE_KEY, String(tilstand.symbolScale));
    } catch {
      toast.error("Symbolene fikk ikke plass i nettleserens lager og forsvinner ved omlasting.");
    }
  }, [tilstand]);

  const setSymbolScale = useCallback(
    (skala: number) => symbolregister.sett((f) => ({ ...f, symbolScale: gyldigSkala(skala) })),
    [],
  );

  const setCustomSymbol = useCallback(
    (codeKeys: readonly string[], fileName: string, svgTekst: string): Svgresultat => {
      const resultat = svgFraTekst(fileName, svgTekst);
      if (!resultat.ok) return resultat;
      const updatedAt = new Date().toISOString();
      const nye = Object.fromEntries(
        codeKeys
          .filter(erKjentCodeKey)
          .map((codeKey): [string, CustomSymbol] => [
            codeKey,
            { codeKey, fileName, dataUrl: resultat.dataUrl, updatedAt },
          ]),
      );
      symbolregister.sett((f) => ({ ...f, customSymbols: { ...f.customSymbols, ...nye } }));
      return resultat;
    },
    [],
  );

  const resetSymbol = useCallback(
    (codeKey: string) =>
      symbolregister.sett((f) => {
        if (!(codeKey in f.customSymbols)) return f;
        const { [codeKey]: _fjernet, ...resten } = f.customSymbols;
        return { ...f, customSymbols: resten };
      }),
    [],
  );

  const resetAll = useCallback(() => symbolregister.sett((f) => ({ ...f, customSymbols: {} })), []);

  const exportPackage = useCallback(
    () => JSON.stringify(lagSymbolpakke(symbolregister.les(), new Date().toISOString()), null, 2),
    [],
  );

  const importPackage = useCallback((tekst: string): Pakkeresultat => {
    const resultat = tolkSymbolpakke(tekst, erKjentCodeKey);
    if (resultat.ok) symbolregister.sett(() => resultat.tilstand);
    return resultat;
  }, []);

  const verdi = useMemo<SymbolRegistryValue>(
    () => ({
      customSymbols: tilstand.customSymbols,
      customCount: Object.keys(tilstand.customSymbols).length,
      symbolScale: tilstand.symbolScale,
      setSymbolScale,
      setCustomSymbol,
      resetSymbol,
      resetAll,
      exportPackage,
      importPackage,
    }),
    [
      tilstand,
      setSymbolScale,
      setCustomSymbol,
      resetSymbol,
      resetAll,
      exportPackage,
      importPackage,
    ],
  );

  return <SymbolRegistryContext.Provider value={verdi}>{children}</SymbolRegistryContext.Provider>;
}

export function useSymbolRegistry(): SymbolRegistryValue {
  const verdi = useContext(SymbolRegistryContext);
  if (!verdi) throw new Error("useSymbolRegistry må brukes inne i SymbolRegistryProvider");
  return verdi;
}
