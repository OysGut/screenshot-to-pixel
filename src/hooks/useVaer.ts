import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  hentLivevær,
  scenarioserie,
  tørkeserie,
  type Nedbørsperiode,
  type Værmodus,
  type Værserie,
} from "@/services/weatherService";

import { synligeVærlag, værlagVedPåslag, type Værlagvalg } from "@/lib/vaerlag";

export type { Værlagvalg };

export type Værlag = keyof Værlagvalg;

type Livetilstand =
  | { status: "tom" }
  | { status: "laster"; serie: Værserie | null; hentet: string | null }
  | { status: "klar"; serie: Værserie; hentet: string }
  | { status: "feil"; serie: Værserie | null; hentet: string | null };

export interface Værtilstand {
  modus: Værmodus;
  /** Serien nøkkeltall og kartlag leser. Ved feil i live-modus er dette tørkescenarioet. */
  serie: Værserie;
  /** Live-data hentes for første gang, så det finnes ennå ingenting å vise. */
  laster: boolean;
  /** Live-data oppdateres i bakgrunnen mens forrige henting fortsatt vises. */
  oppdaterer: boolean;
  /** Henting feilet og scenariovær vises i stedet. */
  reserve: boolean;
  hentet: string | null;
  panelÅpent: boolean;
  /** Værlagene som faktisk vises i kartet; alle er av når hovedbryteren er av. */
  lag: Værlagvalg;
  /** Minst ett værlag er synlig i kartet. */
  noeLagPå: boolean;
  /** Hovedbryteren: av fjerner all værvisning, på henter fram underlagene brukeren sist hadde. */
  settVisning: (på: boolean) => void;
  periode: Nedbørsperiode;
  kunOverTerskel: boolean;
  velgModus: (modus: Værmodus) => void;
  hentPåNytt: () => void;
  vekslePanel: () => void;
  lukkPanel: () => void;
  settLag: (lag: Værlag, på: boolean) => void;
  settPeriode: (periode: Nedbørsperiode) => void;
  settKunOverTerskel: (på: boolean) => void;
  testStyrtregn: () => void;
}

/** Tilstanden for værlaget: datakilde, kartlag, periode og henting av live vær. */
export function useVær(): Værtilstand {
  const [modus, setModus] = useState<Værmodus>("tørke");
  const [panelÅpent, setPanelÅpent] = useState(false);
  /* Underlagene brukeren sist valgte huskes også mens hovedbryteren er av. */
  const [visning, setVisning] = useState<{ aktivert: boolean; valg: Værlagvalg }>({
    aktivert: true,
    valg: { vind: false, vifte: false, nedbør: false },
  });
  const lag = useMemo(() => synligeVærlag(visning.aktivert, visning.valg), [visning]);
  const [periode, settPeriode] = useState<Nedbørsperiode>(24);
  const [kunOverTerskel, settKunOverTerskel] = useState(true);
  const [live, setLive] = useState<Livetilstand>({ status: "tom" });
  const [forsøk, setForsøk] = useState(0);
  const harÅpnet = useRef(false);

  useEffect(() => {
    if (modus !== "live") return;
    const avbryt = new AbortController();
    setLive((forrige) => ({
      status: "laster",
      serie: forrige.status === "tom" ? null : forrige.serie,
      hentet: forrige.status === "tom" ? null : forrige.hentet,
    }));
    hentLivevær(avbryt.signal)
      .then((serie) => setLive({ status: "klar", serie, hentet: new Date().toISOString() }))
      .catch(() => {
        if (avbryt.signal.aborted) return;
        setLive((forrige) => ({
          status: "feil",
          serie: forrige.status === "tom" ? null : forrige.serie,
          hentet: forrige.status === "tom" ? null : forrige.hentet,
        }));
      });
    return () => avbryt.abort();
  }, [modus, forsøk]);

  const liveserie = live.status === "tom" ? null : live.serie;
  const serie = useMemo(
    () => (modus === "live" ? (liveserie ?? tørkeserie()) : scenarioserie(modus)),
    [modus, liveserie],
  );

  const vekslePanel = useCallback(() => {
    /* Første gang panelet åpnes slås vindlagene på, så været er synlig i kartet med en gang. */
    if (!harÅpnet.current) {
      harÅpnet.current = true;
      setVisning((f) => ({ aktivert: true, valg: { ...f.valg, vind: true, vifte: true } }));
    }
    setPanelÅpent((åpent) => !åpent);
  }, []);

  return {
    modus,
    serie,
    laster: modus === "live" && liveserie === null && live.status !== "feil",
    oppdaterer: modus === "live" && live.status === "laster" && liveserie !== null,
    reserve: modus === "live" && live.status === "feil",
    hentet: modus === "live" && live.status !== "tom" ? live.hentet : null,
    panelÅpent,
    lag,
    noeLagPå: lag.vind || lag.vifte || lag.nedbør,
    periode,
    kunOverTerskel,
    velgModus: setModus,
    hentPåNytt: useCallback(() => setForsøk((n) => n + 1), []),
    vekslePanel,
    lukkPanel: useCallback(() => setPanelÅpent(false), []),
    settVisning: useCallback(
      (på: boolean) =>
        setVisning((f) => ({ aktivert: på, valg: på ? værlagVedPåslag(f.valg) : f.valg })),
      [],
    ),
    /* Et underlag som slås på mens været er av, skrur på været med bare det laget. */
    settLag: useCallback(
      (id: Værlag, på: boolean) =>
        setVisning((f) => ({
          aktivert: f.aktivert || på,
          valg: { ...synligeVærlag(f.aktivert, f.valg), [id]: på },
        })),
      [],
    ),
    settPeriode,
    settKunOverTerskel,
    testStyrtregn: useCallback(() => {
      setModus("styrtregn");
      setVisning((f) => ({
        aktivert: true,
        valg: { ...synligeVærlag(f.aktivert, f.valg), nedbør: true },
      }));
    }, []),
  };
}
