import { erDummy, medDummy } from "@/lib/dummy";
import {
  Suspense,
  useSyncExternalStore,
  lazy,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type Dispatch,
  type SetStateAction,
} from "react";
import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import type { Map as Leafletkart } from "leaflet";
import {
  ChevronUp,
  EyeOff,
  Focus,
  MapPin,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightOpen,
  ScanLine,
  Settings,
  Timer,
  Workflow,
} from "lucide-react";

import { toast } from "sonner";

import { OperationalSearch } from "@/components/OperationalSearch";
import { SchemaModelExplorer } from "@/components/SchemaModelExplorer";
import type { Stedstreff, Søkekontekst, Treff } from "@/utils/searchEngine";
import { AdminModal, type Adminfane } from "@/components/admin/AdminModal";
import { AuthProvider } from "@/context/AuthContext";
import { endringslogg } from "@/lib/endringslogg";
import { SymbolRegistryProvider, useSymbolRegistry } from "@/context/SymbolRegistryContext";
import { STANDARD_LABEL_MODE, type LabelMode } from "@/lib/etiketter";
import { symbolrammer } from "@/utils/symbolFrameExtractor";
import { WindParticleCanvas } from "@/components/WindParticleCanvas";
import { Værpanel } from "@/components/vaer/Vaerpanel";
import { useVær } from "@/hooks/useVaer";
import { iLe, isohyeter, knappesammendrag, vindsektorer, type Værkartlag } from "@/lib/vaerlag";
import { akkumulertVed, nedstrøms, timerFor, værVed } from "@/services/weatherService";
import { Fokusbanner } from "@/components/schema/Fokusbanner";
import { Nabolagslinse } from "@/components/schema/Nabolagslinse";
import { Plasseringsbanner } from "@/components/registrering/Plasseringsbanner";
import { Registreringsdialog } from "@/components/registrering/Registreringsdialog";
import { useRegistrering } from "@/components/registrering/useRegistrering";
import { Inspeksjonspanel } from "@/components/situasjon/Inspeksjonspanel";
import { Skjemamerknader } from "@/components/situasjon/Skjemamerknader";
import { Tegnforklaring } from "@/components/situasjon/Tegnforklaring";
import { Tidslinje } from "@/components/situasjon/Tidslinje";
import { Toppfelt } from "@/components/situasjon/Toppfelt";
import { Venstrepanel } from "@/components/situasjon/Venstrepanel";
import { Zoomstatus } from "@/components/situasjon/Zoomstatus";
import { SchemaExplorerProvider, useSchemaExplorer } from "@/context/SchemaExplorerContext";
import {
  SCENARIOTID,
  STANDARD_SCENARIO,
  ferskKopi,
  nedbørssentrumFor,
  scenariosett,
  type ScenarioId,
  type ScenarioSet,
} from "@/data/scenarios";
import { PAKKEFARGE } from "@/data/schemaGraph";
import {
  ALLE_LAG_PÅ,
  BAKGRUNNSKART,
  alleKoordinater,
  byggRegister,
  fokusgeometrier,
  type BakgrunnId,
  type Lagvalg,
  type Perspektiv,
  type Register,
} from "@/lib/situasjonsbilde";
import { kartmål, lagFor, tidsstegFor } from "@/lib/skjemautforsker";
import {
  AVSPILLINGSINTERVALL_MS,
  framskrivningssynlighet,
  nesteAvspillingssteg,
  timerFram,
  type Tidssteg,
} from "@/lib/tidslinje";
import type { Hovedaktør, Ressurs, Scenario, Status } from "@/types/geografiskeHendelser";
import {
  aktivtScenario,
  arkivFor,
  medArkivert,
  medAvsluttetHendelse,
  medGjenåpnet,
  medTiltaksstatus,
  type Hendelsesavslutning,
} from "@/utils/lifecycle";
import {
  frigittRessurs,
  medAktørPerspektiv,
  medTilgjengelighet,
  tilordnetHendelse,
  validerScenario,
  type Perspektivendring,
} from "@/utils/schemaValidation";

const Kart = lazy(() => import("@/components/situasjon/Kart"));

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Geografiske hendelser – Felles situasjonsbilde" },
      {
        name: "description",
        content:
          "Interaktivt kart over hendelser, tiltak, ressurser og kontekst i tre norske scenarier, bygget på applikasjonsskjemaet Geografiske hendelser.",
      },
      { property: "og:title", content: "Geografiske hendelser – Felles situasjonsbilde" },
      {
        property: "og:description",
        content:
          "Interaktivt kart over hendelser, tiltak, ressurser og kontekst i tre norske scenarier, bygget på applikasjonsskjemaet Geografiske hendelser.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Situasjonsbilde,
});

const Kartlaster = () => (
  <div className="grid h-full place-items-center text-sm text-muted-foreground">Laster kart …</div>
);

function Situasjonsbilde() {
  const [scenarioId, setScenarioId] = useState<ScenarioId>(STANDARD_SCENARIO);
  const sett = scenariosett(scenarioId);
  const [scenario, setScenario] = useState(() => scenariosett(STANDARD_SCENARIO).data);
  const [valgtId, setValgtId] = useState<string | null>(null);
  const register = useMemo(() => byggRegister(scenario), [scenario]);
  return (
    <AuthProvider>
    <SymbolRegistryProvider>
      <SchemaExplorerProvider scenario={scenario} register={register} selectedId={valgtId}>
        <Løsning
          sett={sett}
          onScenarioId={setScenarioId}
          scenario={scenario}
          setScenario={setScenario}
          register={register}
          valgtId={valgtId}
          setValgtId={setValgtId}
        />
      </SchemaExplorerProvider>
    </SymbolRegistryProvider>
    </AuthProvider>
  );
}

/** «Se i kartet» fra Symbol-admin zoomer minst så langt inn. */
const SYMBOL_MIN_ZOOM = 15;
/** Et scenario-hopp lander på objektets egen posisjon: hendelser på zoom 15 med symbolet synlig, øvrige på 16. */
const SYMBOLHOPP_ZOOM = { hendelse: 15, øvrige: 16 } as const;
/** Søketreff åpnes på et detaljnivå der objektet vises som seg selv: punkter, øvrige, ruter og byggsider. */
const SØKEZOOM = { punkt: 15, utstrekning: 14, referanse: 17 } as const;
const SKRIVEFELT = "input, textarea, select, [contenteditable='true'], [role='textbox']";

const PAKKENØKKEL = ["Hendelser", "Hendelsesrelatert", "Ressurser", "Tiltak", "Kontekst"] as const;

const kartknapp =
  "flex items-center gap-2 rounded-sm border border-border bg-panel px-3 py-1.5 text-xs font-semibold text-foreground shadow-lg hover:border-primary focus-visible:outline-2 focus-visible:outline-ring";

function Løsning({
  sett,
  onScenarioId,
  scenario,
  setScenario,
  register,
  valgtId,
  setValgtId,
}: {
  /** Det aktive scenariosettet; `scenario` er arbeidskopien av dataene i det. */
  sett: ScenarioSet;
  onScenarioId: (id: ScenarioId) => void;
  scenario: Scenario;
  setScenario: Dispatch<SetStateAction<Scenario>>;
  register: Register;
  valgtId: string | null;
  setValgtId: Dispatch<SetStateAction<string | null>>;
}) {
  const antallAvvik = useMemo(() => validerScenario(scenario).length, [scenario]);

  /* ───────────── Arkiv: avsluttede objekter holdes utenfor det aktive bildet ───────────── */

  const [showArchived, setShowArchived] = useState(false);
  const arkiv = useMemo(() => arkivFor(scenario), [scenario]);
  const aktivt = useMemo(() => aktivtScenario(scenario, arkiv), [scenario, arkiv]);
  /* Kartet tegner arkiverte objekter bare når brukeren ber om det, og da i historisk stil. */
  const kartscenario = showArchived ? scenario : aktivt;
  const arkiverteIKart = useMemo(
    () => (showArchived ? arkiv.alle : new Set<string>()),
    [showArchived, arkiv],
  );
  const arkivliste = useMemo(
    () =>
      [...arkiv.egne].flatMap((id) => {
        const oppføring = register.get(id);
        if (!oppføring) return [];
        const { gyldigTil } = oppføring.data as { gyldigTil?: string };
        return [{ id, klasse: oppføring.klasse, tittel: oppføring.tittel, gyldigTil: gyldigTil ?? null }];
      }),
    [arkiv, register],
  );
  const [merknader, setMerknader] = useState<{ åpen: boolean; nummer: number | null }>({
    åpen: false,
    nummer: null,
  });

  const [perspektiv, setPerspektiv] = useState<Perspektiv>("felles");
  const [lag, setLag] = useState<Lagvalg>(ALLE_LAG_PÅ);
  const [bakgrunn, setBakgrunn] = useState<BakgrunnId>("graatone");
  const [aktivHendelseId, setAktivHendelseId] = useState<string | null>(null);
  const [fokus, setFokus] = useState<{
    id: string;
    n: number;
    minZoom?: number;
    zoom?: number;
  } | null>(null);
  /* Hendelsen et scenario-hopp landet på; symbolet vises så lenge den er valgt. */
  const [symbolhopp, setSymbolhopp] = useState<string | null>(null);
  /* Et hopp til et annet scenario fullføres når det nye registeret er på plass. */
  const [ventendeHopp, setVentendeHopp] = useState<{ scenarioId: ScenarioId; id: string } | null>(
    null,
  );
  const [labelMode, setLabelMode] = useState<LabelMode>(STANDARD_LABEL_MODE);
  const [adminÅpen, setAdminÅpen] = useState(false);
  const [adminfane, setAdminfane] = useState<Adminfane>("symboler");
  const åpneSymbolAdmin = () => {
    setAdminfane("symboler");
    setAdminÅpen(true);
  };
  const logg = useMemo(() => endringslogg(sett.data, scenario), [sett, scenario]);

  const livssyklus = {
    onStatus: (id: string, status: Status) => {
      setScenario((forrige) => medTiltaksstatus(forrige, id, status, new Date().toISOString()));
      if (status === "gjennomførtEllerAvsluttet")
        toast.success(
          "Tiltak kvittert ut (gjennomførtEllerAvsluttet + gyldigTil satt) – flyttet til Arkiv",
        );
    },
    onArkiver: (id: string) => {
      setScenario((forrige) => medArkivert(forrige, id, new Date().toISOString()));
      toast.success("Avsluttet (gyldigTil satt) – flyttet til Arkiv");
    },
    onAvsluttHendelse: (id: string, valg: Hendelsesavslutning) => {
      setScenario((forrige) => medAvsluttetHendelse(forrige, id, new Date().toISOString(), valg));
      /* En avsluttet hendelse er ikke lenger den aktive; øvelsesbanner og vindvifte følger med ut. */
      setAktivHendelseId((forrige) => (forrige === id ? null : forrige));
      toast.success("Hendelse avsluttet (gyldigTil satt) – flyttet til Arkiv");
    },
    onGjenåpne: (id: string) => {
      setScenario((forrige) => medGjenåpnet(forrige, id, new Date().toISOString()));
      toast.success("Objekt gjenåpnet og tilbake i aktivt situasjonsbilde");
    },
    onMerknad: (nummer: number) => setMerknader({ åpen: true, nummer }),
  };
  const { customSymbols, symbolScale } = useSymbolRegistry();
  /* Kartet tegner markørene på nytt når et symbol byttes og når rammen til en SVG er lest. */
  const rammeversjon = useSyncExternalStore(
    symbolrammer.abonner,
    symbolrammer.versjon,
    symbolrammer.versjon,
  );
  const symbolversjon = useMemo(() => ({}), [customSymbols, rammeversjon]);
  const [panelÅpent, setPanelÅpent] = useState(true);
  const [tidssteg, setTidssteg] = useState<Tidssteg>("nå");
  const [spiller, setSpiller] = useState(false);
  const [fremhevEgenEtat, setFremhevEgenEtat] = useState(true);
  const [zoom, setZoom] = useState(12);
  const [autoGeneralisering, setAutoGeneralisering] = useState(true);

  /* ───────────── Ren operativ visning: kartverktøy, tidslinje og prototypeknapper kan skjules ───────────── */

  const [showMapControls, setShowMapControls] = useState(true);
  const [showTimeline, setShowTimeline] = useState(true);
  const [renModus, setRenModus] = useState(false);
  useEffect(() => {
    const vedTast = (hendelse: KeyboardEvent) => {
      if (hendelse.key.toLowerCase() !== "h" || hendelse.repeat) return;
      if (hendelse.ctrlKey || hendelse.metaKey || hendelse.altKey) return;
      if (hendelse.target instanceof Element && hendelse.target.closest(SKRIVEFELT)) return;
      setShowMapControls((vis) => !vis);
    };
    window.addEventListener("keydown", vedTast);
    return () => window.removeEventListener("keydown", vedTast);
  }, []);
  /* Når kartverktøyene vises igjen, er den rene modusen over. */
  useEffect(() => {
    if (showMapControls) setRenModus(false);
  }, [showMapControls]);
  const [søkenål, setSøkenål] = useState<Stedstreff | null>(null);

  useEffect(() => {
    if (!spiller) return;
    const tidtaker = window.setInterval(
      () => setTidssteg(nesteAvspillingssteg),
      AVSPILLINGSINTERVALL_MS,
    );
    return () => window.clearInterval(tidtaker);
  }, [spiller]);

  const spill = (på: boolean) => {
    if (på) {
      setLag((forrige) => ({ ...forrige, framskrivning: true }));
      setTidssteg((forrige) => (forrige === "alle" ? "nå" : forrige));
    }
    setSpiller(på);
  };

  const velgTidssteg = (steg: Tidssteg) => {
    setSpiller(false);
    setTidssteg(steg);
  };

  const endreAktørPerspektiv = (
    hendelseId: string,
    aktør: Hovedaktør,
    endring: Perspektivendring,
  ) =>
    setScenario((forrige) => ({
      ...forrige,
      hendelser: forrige.hendelser.map((h) =>
        h.identifikasjon.lokalId === hendelseId ? medAktørPerspektiv(h, aktør, endring) : h,
      ),
    }));

  const endreRessurs = (ressursId: string, endre: (ressurs: Ressurs) => Ressurs) =>
    setScenario((forrige) => ({
      ...forrige,
      ressurser: forrige.ressurser.map((r) =>
        r.identifikasjon.lokalId === ressursId ? endre(r) : r,
      ),
    }));

  const tilordneRessurs = (ressursId: string, hendelseId: string) =>
    endreRessurs(ressursId, (r) => tilordnetHendelse(r, hendelseId));

  const erHendelse = (id: string) =>
    scenario.hendelser.some((h) => h.identifikasjon.lokalId === id);

  const velg = (id: string) => {
    const oppføring = register.get(id);
    if (!oppføring) return;
    /* Et vanlig valg avslutter scenario-hoppet; `visSymbolobjekt` setter det på nytt etterpå. */
    setSymbolhopp(null);
    setValgtId(id);
    setPanelÅpent(true);
    if (erHendelse(id)) setAktivHendelseId(id);
    else if (oppføring.klasse === "SammensattHendelse") setAktivHendelseId(null);
    else if (oppføring.hendelseId) setAktivHendelseId(oppføring.hendelseId);
  };

  const velgOgFokuser = (id: string) => {
    /* Et arkivert objekt som velges, skal kunne ses i kartet. */
    if (arkiv.alle.has(id)) setShowArchived(true);
    const kartlag = register.get(id)?.lag;
    if (kartlag)
      setLag((forrige) => (forrige[kartlag] ? forrige : { ...forrige, [kartlag]: true }));
    const oppføring = register.get(id);
    if (oppføring?.klasse.startsWith("Framskrevet")) {
      const estimert = (oppføring.data as { estimertTidspunkt?: string }).estimertTidspunkt;
      if (framskrivningssynlighet(timerFram(estimert, SCENARIOTID), tidssteg) === "skjult")
        velgTidssteg("alle");
    }
    velg(id);
    setFokus((forrige) => ({ id, n: (forrige?.n ?? 0) + 1 }));
  };

  /* Fra Symbol-admin: vinduet lukkes og kartet zoomer inn til objektet som bruker symbolet. */
  const seSymbolIKartet = (id: string) => {
    setAdminÅpen(false);
    velgOgFokuser(id);
    setFokus((forrige) => ({ id, n: (forrige?.n ?? 0) + 1, minZoom: SYMBOL_MIN_ZOOM }));
  };

  /* Scenario-hopp fra Tegnforklaring og Symbol-admin: objektet velges, og kartet zoomer inn på det. */
  const visSymbolobjekt = (id: string) => {
    velgOgFokuser(id);
    const hendelse = erHendelse(id);
    setSymbolhopp(hendelse ? id : null);
    setFokus((forrige) => ({
      id,
      n: (forrige?.n ?? 0) + 1,
      zoom: hendelse ? SYMBOLHOPP_ZOOM.hendelse : SYMBOLHOPP_ZOOM.øvrige,
    }));
  };
  useEffect(() => {
    if (!ventendeHopp || ventendeHopp.scenarioId !== sett.id || !register.has(ventendeHopp.id))
      return;
    visSymbolobjekt(ventendeHopp.id);
    setVentendeHopp(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ventendeHopp, register, sett]);

  /* Et nyregistrert objekt velges først når scenarioet, og dermed registeret, inneholder det. */
  const [nyttValg, setNyttValg] = useState<string | null>(null);
  useEffect(() => {
    if (!nyttValg || !register.has(nyttValg)) return;
    velgOgFokuser(nyttValg);
    setNyttValg(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nyttValg, register]);

  const registrering = useRegistrering({
    scenario: aktivt,
    aktivHendelseId,
    aktør: perspektiv === "felles" ? null : perspektiv,
    navnerom: sett.navnerom,
    onLagret: (oppdater: (s: Scenario) => Scenario, velgId, kvittering) => {
      setScenario(oppdater);
      setNyttValg(velgId);
      toast.success(kvittering);
    },
  });
  const { plassering } = registrering;

  /* ───────────── Datamodell: spotlight ut i kart og paneler ───────────── */

  const {
    modelViewMode,
    setModelViewMode,
    schemaFocus,
    clearSchemaFocus,
    matchingInstanceIds,
    activeInstanceId,
    spotlightActive,
    xrayMode,
    setXrayMode,
    setModelLinksEnabled,
  } = useSchemaExplorer();
  /* I ren operativ modus skal ingen klikk i detaljpanelet åpne datamodellen. */
  useEffect(() => setModelLinksEnabled(!renModus), [renModus, setModelLinksEnabled]);
  const startRenModus = () => {
    setXrayMode(false);
    setModelViewMode("closed");
    setShowMapControls(false);
    setRenModus(true);
  };
  const [linseMinimert, setLinseMinimert] = useState(false);
  const [linsehøyde, setLinsehøyde] = useState(0);
  /* Linsen hører til røntgen uten åpen modell; da viker tidslinjen plass så de aldri overlapper. */
  const linseMulig = xrayMode && modelViewMode === "closed" && !plassering;
  const visLinse = linseMulig && !linseMinimert;
  const [listerISplit, setListerISplit] = useState(false);
  const visLister = modelViewMode === "closed" || listerISplit;

  const spotlight = useMemo(
    () =>
      spotlightActive
        ? {
            ider: matchingInstanceIds,
            beslektede: kartmål(scenario, matchingInstanceIds),
            aktivId: activeInstanceId,
          }
        : null,
    [spotlightActive, matchingInstanceIds, activeInstanceId, scenario],
  );

  const forrigeModus = useRef(modelViewMode);
  useEffect(() => {
    const byttet = forrigeModus.current !== modelViewMode;
    forrigeModus.current = modelViewMode;
    if (schemaFocus?.source !== "model" || modelViewMode !== "split") return;
    const tenn = () => {
      const lagPå = lagFor(register, matchingInstanceIds);
      const steg = activeInstanceId ? tidsstegFor(register, activeInstanceId) : null;
      if (lagPå.length > 0 || steg)
        setLag((forrige) => ({
          ...forrige,
          ...Object.fromEntries(lagPå.map((id) => [id, true])),
          ...(steg ? { framskrivning: true } : {}),
        }));
      setPanelÅpent(true);
      /* Utforskes gyldigTil eller et annet element med arkiverte treff, vises arkivet i kartet. */
      if (matchingInstanceIds.some((id) => arkiv.alle.has(id)) && schemaFocus.attributeName === "gyldigTil")
        setShowArchived(true);
      if (!activeInstanceId) return;
      if (arkiv.alle.has(activeInstanceId)) setShowArchived(true);
      if (steg) velgTidssteg(steg);
      velg(activeInstanceId);
      setFokus((forrige) => ({ id: activeInstanceId, n: (forrige?.n ?? 0) + 1 }));
    };
    if (!byttet) {
      tenn();
      return;
    }
    /* Kartet må ha fått sin nye bredde før det flyr til treffet. */
    const tidtaker = window.setTimeout(tenn, 380);
    return () => window.clearTimeout(tidtaker);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schemaFocus, modelViewMode]);

  const aktivHendelse = scenario.hendelser.find(
    (h) => h.identifikasjon.lokalId === aktivHendelseId,
  );

  /* ───────────── Værlag: synkronisert med tidslinjen ───────────── */

  const vær = useVær(sett.weatherPlace, sett.defaultWeatherMode);
  const [leafletkart, setLeafletkart] = useState<Leafletkart | null>(null);
  const værtime = værVed(vær.serie, tidssteg);
  /* Viften tegnes fra aktiv hendelse; uten valg brukes scenariets første hendelse. */
  const viftehendelse = aktivHendelse ?? aktivt.hendelser[0];
  const viftehendelseId = viftehendelse?.identifikasjon.lokalId ?? null;
  const vifteorigo = viftehendelse?.punkt.coordinates;
  const sektorer = useMemo(
    () => (vifteorigo ? vindsektorer(vifteorigo, vær.serie, tidssteg) : []),
    [vifteorigo, vær.serie, tidssteg],
  );
  const sårbareILe = useMemo(
    () =>
      aktivt.kontekster
        .filter((k) => k.type === "sårbartObjekt" && k.hendelseId === viftehendelseId)
        .filter((k) => {
          const punkt = alleKoordinater(k.posisjon)[0];
          return punkt !== undefined && sektorer.some((s) => iLe(s, punkt));
        })
        .map((k) => {
          const id = k.identifikasjon.lokalId;
          /* Kommentaren åpner med stedsnavnet; typen alene sier ikke hvilket objekt det gjelder. */
          const navn = k.kommentar?.split(/[./]/)[0]?.trim();
          const merket = navn && erDummy(k.kommentar ?? "") ? medDummy(navn) : navn;
          return { id, tittel: merket || (register.get(id)?.tittel ?? "Sårbart objekt") };
        }),
    [aktivt.kontekster, viftehendelseId, sektorer, register],
  );
  const mmValgt = akkumulertVed(vær.serie, vær.periode, tidssteg);
  const værkartlag = useMemo<Værkartlag | null>(() => {
    if (vær.laster || !(vær.lag.vifte || vær.lag.nedbør)) return null;
    return {
      sektorer: vær.lag.vifte ? sektorer : [],
      sektormerknad: sårbareILe[0] ? `I le: ${sårbareILe[0].tittel}` : null,
      isohyeter: vær.lag.nedbør
        ? isohyeter(mmValgt, vær.periode, vær.kunOverTerskel, nedbørssentrumFor(sett))
        : [],
      timer: timerFor(tidssteg),
    };
  }, [
    vær.laster,
    vær.lag,
    vær.periode,
    vær.kunOverTerskel,
    sektorer,
    sårbareILe,
    mmValgt,
    tidssteg,
    sett,
  ]);
  /* Vindtersklene i værpanelet gjelder scenariets egen drone i lufta og eget helikopter. */
  const luftressurser = useMemo(
    () => ({
      drone:
        aktivt.ressurser.find((r) => r.ressursType === "Drone" && r.dronetype === "droneLuft")
          ?.ressursID ?? null,
      helikopter:
        aktivt.ressurser.find(
          (r) => r.ressursType === "Transportmiddel" && r.type.startsWith("helikopter"),
        )?.ressursID ?? null,
    }),
    [aktivt.ressurser],
  );
  const værsammendrag =
    vær.noeLagPå && !vær.laster
      ? {
          ...knappesammendrag(værtime, { på: vær.lag.nedbør, mm: mmValgt, periode: vær.periode }),
          retning: nedstrøms(værtime.vindretning),
        }
      : null;
  /* ───────────── Operativt søk ───────────── */

  const vindkast = vær.noeLagPå && !vær.laster ? værtime.vindkast : null;
  const aktiveSektorer = vær.lag.vifte && !vær.laster ? sektorer : null;
  const søkekilde = useMemo<Omit<Søkekontekst, "origo">>(
    () => ({
      scenario,
      arkiverte: arkiv.alle,
      perspektiv,
      vindkast,
      sektorer: aktiveSektorer ?? [],
    }),
    [scenario, arkiv, perspektiv, vindkast, aktiveSektorer],
  );
  const søkeutgangspunkt = useMemo(() => {
    if (!aktivHendelse || arkiv.alle.has(aktivHendelse.identifikasjon.lokalId)) return null;
    const id = aktivHendelse.identifikasjon.lokalId;
    return {
      id,
      navn: aktivHendelse.betegnelse ?? register.get(id)?.tittel ?? "aktiv hendelse",
      punkt: aktivHendelse.punkt.coordinates,
    };
  }, [aktivHendelse, arkiv, register]);

  const åpneSøketreff = (treff: Treff) => {
    if ((treff.slag === "rute" || treff.slag === "byggside") && treff.punkt) {
      /* En rute eller byggside er en del av systemet sitt: systemet velges, kartet går til delen. */
      if (arkiv.alle.has(treff.id)) setShowArchived(true);
      setLag((forrige) => ({ ...forrige, referansesystem: true }));
      velg(treff.id);
      const [lengde = 0, bredde = 0] = treff.punkt;
      leafletkart?.flyTo([bredde, lengde], SØKEZOOM.referanse, { duration: 0.9 });
      return;
    }
    const erPunkt = register.get(treff.id)?.geometrier.every((g) => g.type === "Point") ?? true;
    velgOgFokuser(treff.id);
    setFokus((forrige) => ({
      id: treff.id,
      n: (forrige?.n ?? 0) + 1,
      minZoom: erPunkt ? SØKEZOOM.punkt : SØKEZOOM.utstrekning,
    }));
  };

  const tilordneFraSøk = (ressursId: string) => {
    if (!søkeutgangspunkt) return;
    tilordneRessurs(ressursId, søkeutgangspunkt.id);
    toast.success(
      `${register.get(ressursId)?.tittel ?? "Ressursen"} tilordnet ${søkeutgangspunkt.navn}`,
      { description: "tilgjengelighetOps = opptatt · tilgjengelighetHendelse = ledig" },
    );
  };

  const visSted = (sted: Stedstreff) => {
    setSøkenål(sted);
    const [lengde = 0, bredde = 0] = sted.punkt;
    leafletkart?.flyTo([bredde, lengde], Math.max(zoom, SØKEZOOM.punkt), { duration: 1.2 });
  };

  /* Laster en fersk kopi av et scenariosett og tømmer alt som viser til objekter i det forrige. */
  const lastScenario = (nytt: ScenarioSet) => {
    setAdminÅpen(false);
    setShowArchived(false);
    registrering.nullstill();
    setScenario(ferskKopi(nytt.id));
    setValgtId(null);
    setAktivHendelseId(null);
    setNyttValg(null);
    setSøkenål(null);
    setFokus(null);
    setSymbolhopp(null);
    setVentendeHopp(null);
    setSpiller(false);
    setTidssteg("nå");
    clearSchemaFocus();
  };

  /* Kartet følger det aktive settet, også når settet byttes før kartet er ferdig lastet. */
  const settIKartet = useRef<ScenarioId>(STANDARD_SCENARIO);
  useEffect(() => {
    if (!leafletkart || settIKartet.current === sett.id) return;
    settIKartet.current = sett.id;
    /* Et scenario-hopp flyr rett til objektet i stedet for først å vise hele scenarioområdet. */
    if (ventendeHopp && fokusgeometrier(register, ventendeHopp.id).length > 0) return;
    leafletkart.flyTo(sett.center, sett.defaultZoom, { duration: 1.4 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leafletkart, sett]);

  /* Nullstiller det aktive settet til utgangspunktet. Symbolregisteret røres ikke. */
  const nullstillScenario = () => {
    lastScenario(sett);
    leafletkart?.flyTo(sett.center, sett.defaultZoom, { duration: 1.4 });
    setPerspektiv("felles");
    vær.velgModus(sett.defaultWeatherMode);
    toast.success(`Scenariet «${sett.shortLabel}» er nullstilt til utgangspunktet`, {
      description: "Egendefinerte SVG-symboler er beholdt urørt.",
    });
  };

  /* Bytter scenariosett. Live vær beholdes og hentes for det nye stedet; ellers settets eget vær. */
  const byttScenario = (id: ScenarioId) => {
    if (id === sett.id) return;
    const nytt = scenariosett(id);
    onScenarioId(id);
    lastScenario(nytt);
    if (vær.modus !== "live") vær.velgModus(nytt.defaultWeatherMode);
    toast.success(`Scenario: ${nytt.name}`, { description: nytt.description });
  };
  const scenariovalg = { aktivt: sett, onVelg: byttScenario };

  /* Klikk på en scenario-brikke ved et symbol: bytt scenario om nødvendig, og vis objektet. */
  const hoppTilSymbol = (scenarioId: ScenarioId, id: string) => {
    setAdminÅpen(false);
    if (scenarioId === sett.id) {
      visSymbolobjekt(id);
      return;
    }
    byttScenario(scenarioId);
    setVentendeHopp({ scenarioId, id });
  };

  /* «Oversikt» i toppbanneret: ingen valgt hendelse, og hele scenarioområdet i kartet. */
  const tilOversikt = () => {
    setValgtId(null);
    setAktivHendelseId(null);
    setFokus(null);
    leafletkart?.flyTo(sett.center, sett.defaultZoom, { duration: 1.2 });
  };

  const visRessurs = (ressursID: string) => {
    const ressurs = scenario.ressurser.find((r) => "ressursID" in r && r.ressursID === ressursID);
    if (ressurs) velgOgFokuser(ressurs.identifikasjon.lokalId);
  };

  return (
    <div className="flex h-screen min-w-[1100px] flex-col overflow-hidden bg-background text-foreground">
      <Toppfelt
        scenariovalg={scenariovalg}
        perspektiv={perspektiv}
        onPerspektiv={setPerspektiv}
        fremhevEgenEtat={fremhevEgenEtat}
        onFremhevEgenEtat={setFremhevEgenEtat}
        aktivHendelse={aktivHendelse ?? null}
        onOversikt={tilOversikt}
        onRegistrer={registrering.åpne}
        onAdmin={() => setAdminÅpen(true)}
        renModus={renModus}
        onAvsluttRenModus={() => setShowMapControls(true)}
        søk={
          <OperationalSearch
            kilde={søkekilde}
            aktivHendelse={søkeutgangspunkt}
            hentKartsenter={() => {
              const senter = leafletkart?.getCenter();
              return senter ? [senter.lng, senter.lat] : null;
            }}
            onVelg={åpneSøketreff}
            onTilordne={tilordneFraSøk}
            onKvitterUt={(id) => livssyklus.onStatus(id, "gjennomførtEllerAvsluttet")}
            onSted={visSted}
          />
        }
        vær={{
          panelÅpent: vær.panelÅpent,
          sammendrag: værsammendrag,
          onVeksle: vær.vekslePanel,
          synlig: vær.noeLagPå,
          onSlåAv: () => vær.settVisning(false),
        }}
      />
      <Registreringsdialog reg={registrering} scenario={aktivt} />
      <AdminModal
        åpen={adminÅpen}
        onÅpen={setAdminÅpen}
        fane={adminfane}
        onFane={setAdminfane}
        register={register}
        logg={logg}
        onSeIKartet={seSymbolIKartet}
        aktivtScenario={sett.id}
        onHopp={hoppTilSymbol}
        onNullstill={nullstillScenario}
        scenarionavn={sett.shortLabel}
      />
      {xrayMode && <div className="gh-xray-kant" aria-hidden />}
      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 overflow-hidden" inert={modelViewMode === "fullscreen"}>
          {visLister && (
            <Venstrepanel
              scenariovalg={scenariovalg}
              scenario={aktivt}
              arkiv={{ vis: showArchived, onVis: setShowArchived, oppføringer: arkivliste }}
              perspektiv={perspektiv}
              aktivHendelseId={aktivHendelseId}
              valgtId={valgtId}
              lag={lag}
              antallAvvik={antallAvvik}
              zoom={zoom}
              autoGeneralisering={autoGeneralisering}
              labelMode={labelMode}
              onLabelMode={setLabelMode}
              onFokus={velgOgFokuser}
              onLag={(id, på) => setLag((forrige) => ({ ...forrige, [id]: på }))}
              onTilordne={tilordneRessurs}
            />
          )}

          <main
            style={
              visLinse && linsehøyde > 0
                ? ({ "--kartbunn": `${linsehøyde + 22}px` } as CSSProperties)
                : !visLinse && !showTimeline
                  ? ({ "--kartbunn": "44px" } as CSSProperties)
                  : undefined
            }
            className="@container relative isolate min-w-0 flex-1"
          >
            <ClientOnly fallback={<Kartlaster />}>
              <Suspense fallback={<Kartlaster />}>
                <Kart
                  scenario={kartscenario}
                  arkiverte={arkiverteIKart}
                  register={register}
                  lag={lag}
                  perspektiv={perspektiv}
                  bakgrunn={bakgrunn}
                  tidssteg={tidssteg}
                  fremhevEgenEtat={fremhevEgenEtat}
                  valgtId={valgtId && (showArchived || !arkiv.alle.has(valgtId)) ? valgtId : null}
                  fokus={fokus}
                  visHendelsessymbol={symbolhopp === valgtId ? symbolhopp : null}
                  labelMode={labelMode}
                  symbolversjon={symbolversjon}
                  symbolScale={symbolScale}
                  zoom={zoom}
                  autoGeneralisering={autoGeneralisering}
                  plassering={
                    plassering
                      ? { linje: plassering.geometritype === "linje", punkter: plassering.punkter }
                      : null
                  }
                  spotlight={spotlight}
                  xray={xrayMode}
                  vær={værkartlag}
                  søkenål={søkenål}
                  onVelg={velg}
                  onKart={setLeafletkart}
                  onZoom={setZoom}
                  onKartklikk={registrering.kartklikk}
                />
              </Suspense>
            </ClientOnly>
            {vær.lag.vind && !vær.laster && (
              <WindParticleCanvas
                map={leafletkart}
                vindretning={værtime.vindretning}
                vindhastighet={værtime.vind}
                mørktKart={bakgrunn === "mork"}
              />
            )}

            <div className="pointer-events-none absolute inset-x-3 top-3 bottom-[calc(var(--kartbunn,68px)_+_84px)] z-[1000] flex items-start gap-2 @max-[860px]:flex-col">
              <div className="flex min-w-0 flex-1 flex-col items-start gap-2 *:pointer-events-auto @max-[860px]:flex-none">
                {xrayMode && (
                  <section aria-label="Skjema-røntgen" role="status" className="gh-xray-banner">
                    <p className="min-w-0">
                      <ScanLine className="mr-1.5 inline size-3.5 text-(--spot)" aria-hidden />
                      <span className="font-bold text-(--spot)">Skjema-røntgen AKTIV</span> · Klikk
                      på kartobjekter eller blå/pakkefargede skjemamerker for å utforske modellen ·
                      Trykk{" "}
                      <kbd className="rounded-sm border border-foreground/30 px-1 font-mono">X</kbd>{" "}
                      for å avslutte
                    </p>
                    <ul aria-label="Pakkefarger" className="flex flex-wrap gap-x-2.5 gap-y-0.5">
                      {PAKKENØKKEL.map((pakke) => (
                        <li key={pakke} className="flex items-center gap-1 font-mono text-[10px]">
                          <span
                            style={{ background: `var(${PAKKEFARGE[pakke]})` }}
                            className="size-2 rounded-full"
                          />
                          {pakke}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                <Fokusbanner
                  onTest={(mål) => {
                    registrering.setFane(mål);
                    registrering.åpne();
                  }}
                />
                {søkenål && (
                  <p
                    role="status"
                    className="flex max-w-full items-center gap-2 rounded-sm border border-primary/60 bg-panel/95 py-1 pl-2.5 pr-1 text-xs shadow-lg"
                  >
                    <MapPin className="size-3.5 shrink-0 text-primary" aria-hidden />
                    <span className="min-w-0 truncate font-semibold">{søkenål.navn}</span>
                    <span className="shrink-0 text-muted-foreground">
                      {søkenål.kilde === "stedsnavn" ? "Stedsnavn" : "Adresse"} · Kartverket
                    </span>
                    <button
                      type="button"
                      onClick={() => setSøkenål(null)}
                      className="shrink-0 rounded-sm border border-border px-2 py-0.5 font-semibold text-foreground hover:border-primary focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      Fjern nål
                    </button>
                  </p>
                )}
                {plassering && (
                  <Plasseringsbanner
                    plassering={plassering}
                    onFullfør={registrering.fullførLinje}
                    onAvbryt={registrering.avbryt}
                  />
                )}
                <div className="grid max-w-full !pointer-events-none">
                  <div
                    inert={!showMapControls}
                    data-skjult={showMapControls ? undefined : ""}
                    className="gh-kartverktoy flex min-w-0 flex-col items-start gap-2 [grid-area:1/1] *:pointer-events-auto"
                  >
                    {!plassering && (
                      <div className="flex flex-wrap items-start gap-2">
                        {modelViewMode === "split" && (
                          <button
                            type="button"
                            onClick={() => setListerISplit((vis) => !vis)}
                            aria-pressed={listerISplit}
                            className={kartknapp}
                          >
                            {listerISplit ? (
                              <PanelLeftClose className="size-4" aria-hidden />
                            ) : (
                              <PanelLeftOpen className="size-4" aria-hidden />
                            )}
                            {listerISplit ? "Skjul lister" : "Vis lister"}
                          </button>
                        )}
                        <div
                          role="radiogroup"
                          aria-label="Bakgrunnskart"
                          className="flex overflow-hidden rounded-sm border border-border bg-panel shadow-lg"
                        >
                          {BAKGRUNNSKART.map((kart) => (
                            <button
                              key={kart.id}
                              type="button"
                              role="radio"
                              aria-checked={kart.id === bakgrunn}
                              onClick={() => setBakgrunn(kart.id)}
                              className={`border-r border-border px-3 py-1.5 text-xs font-semibold last:border-r-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring ${
                                kart.id === bakgrunn
                                  ? "bg-primary text-primary-foreground"
                                  : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                              }`}
                            >
                              {kart.navn}
                            </button>
                          ))}
                        </div>
                        <Tegnforklaring
                          scenario={scenario}
                          aktivtScenario={sett.id}
                          onSymbolAdmin={åpneSymbolAdmin}
                          onHopp={hoppTilSymbol}
                        />
                        <Skjemamerknader
                          åpen={merknader.åpen}
                          fokusNummer={merknader.nummer}
                          onÅpen={(åpen) => setMerknader({ åpen, nummer: null })}
                        />

                        <button
                          type="button"
                          onClick={() => setShowMapControls(false)}
                          aria-keyshortcuts="H"
                          title="Skjul verktøy (H)"
                          className={kartknapp}
                        >
                          <EyeOff className="size-4" aria-hidden />
                          <span className="@max-[1100px]:sr-only">Skjul verktøy</span>
                          <kbd className="rounded-sm border border-border px-1 font-mono text-[10px] font-bold leading-4 text-muted-foreground">
                            H
                          </kbd>
                        </button>
                        <button
                          type="button"
                          onClick={startRenModus}
                          title="Ren operativ modus: skjuler kartverktøyene og prototypeknappene i toppfeltet"
                          className={kartknapp}
                        >
                          <Focus className="size-4" aria-hidden />
                          <span className="@max-[1100px]:sr-only">Ren operativ modus</span>
                        </button>
                      </div>
                    )}
                    <Zoomstatus
                      zoom={zoom}
                      auto={autoGeneralisering}
                      onAuto={setAutoGeneralisering}
                      labelMode={labelMode}
                      onLabelMode={setLabelMode}
                    />
                  </div>
                  <div
                    inert={showMapControls}
                    data-skjult={showMapControls ? "" : undefined}
                    role="group"
                    aria-label="Skjulte kartverktøy"
                    className="gh-verktoypille flex w-fit items-center self-start rounded-full border border-border bg-panel/80 text-[11px] font-semibold text-foreground shadow-lg backdrop-blur-sm [grid-area:1/1] pointer-events-auto"
                  >
                    <button
                      type="button"
                      onClick={() => setShowMapControls(true)}
                      aria-keyshortcuts="H"
                      className="flex items-center gap-1.5 rounded-l-full py-1 pl-2.5 pr-2 hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      <Settings className="size-3.5" aria-hidden />
                      Vis kartverktøy (H)
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowTimeline((vis) => !vis)}
                      aria-pressed={showTimeline}
                      title={showTimeline ? "Skjul tidslinjen" : "Vis tidslinjen"}
                      className={`flex items-center gap-1 border-l border-border px-2 py-1 hover:text-primary focus-visible:outline-2 focus-visible:outline-ring ${showTimeline ? "" : "text-muted-foreground"}`}
                    >
                      <Timer className="size-3.5" aria-hidden />
                      Tidslinje
                      <span className="font-mono text-[10px] uppercase">
                        {showTimeline ? "på" : "av"}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => (renModus ? setRenModus(false) : startRenModus())}
                      aria-pressed={renModus}
                      title="Skjuler også prototypeknappene i toppfeltet (Datamodell, Skjema-røntgen, Admin)"
                      className={`flex items-center gap-1 rounded-r-full border-l border-border py-1 pl-2 pr-2.5 hover:text-primary focus-visible:outline-2 focus-visible:outline-ring ${renModus ? "text-primary" : "text-muted-foreground"}`}
                    >
                      <Focus className="size-3.5" aria-hidden />
                      Ren operativ modus
                    </button>
                  </div>
                </div>
              </div>
              {(vær.panelÅpent || !panelÅpent) && (
                <div className="flex max-h-full min-h-0 flex-col items-end gap-2 @max-[860px]:items-start">
                  {!panelÅpent && (
                    <button
                      type="button"
                      onClick={() => setPanelÅpent(true)}
                      className={`pointer-events-auto shrink-0 ${kartknapp}`}
                    >
                      <PanelRightOpen className="size-4" aria-hidden />
                      Vis inspeksjonspanel
                    </button>
                  )}
                  {vær.panelÅpent && (
                    <Værpanel
                      vær={vær}
                      tidssteg={tidssteg}
                      iLe={sårbareILe}
                      hendelsesnavn={viftehendelse?.betegnelse ?? null}
                      luftressurser={luftressurser}
                      onRessurs={visRessurs}
                      onVelg={velgOgFokuser}
                    />
                  )}
                </div>
              )}
            </div>

            {visLinse ? (
              <Nabolagslinse
                scenario={scenario}
                register={register}
                onVelg={velgOgFokuser}
                onMinimer={() => setLinseMinimert(true)}
                onHøyde={setLinsehøyde}
              />
            ) : (
              <Tidslinje
                tidssteg={tidssteg}
                spiller={spiller}
                framskrivningPå={lag.framskrivning}
                onTidssteg={velgTidssteg}
                onSpill={spill}
                sammenlagt={!showTimeline}
                onSammenlagt={(sammenlagt) => setShowTimeline(!sammenlagt)}
              />
            )}
            {linseMulig && linseMinimert && (
              <button
                type="button"
                onClick={() => setLinseMinimert(false)}
                title="Vis Nabolags-linsen i stedet for tidslinjen"
                className="gh-linse-flik absolute bottom-[70px] left-1/2 z-[1000] flex -translate-x-1/2 items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-ring"
              >
                <ChevronUp className="size-3.5 text-(--spot)" aria-hidden />
                Nabolags-linse
              </button>
            )}
          </main>

          {panelÅpent && (
            <Inspeksjonspanel
              oppføring={valgtId ? (register.get(valgtId) ?? null) : null}
              register={register}
              scenario={scenario}
              perspektiv={perspektiv}
              aktivHendelseId={aktivHendelseId}
              onVelg={velgOgFokuser}
              onAktørPerspektiv={endreAktørPerspektiv}
              arkiv={arkiv}
              livssyklus={livssyklus}
              ressurshandlinger={{
                onTilgjengelighet: (id, endring) =>
                  endreRessurs(id, (r) => medTilgjengelighet(r, endring)),
                onTilordne: tilordneRessurs,
                onFrigi: (id) => endreRessurs(id, frigittRessurs),
                onSynsfelt: (id) => {
                  setLag((forrige) => ({ ...forrige, synsfelt: true }));
                  velgOgFokuser(id);
                },
              }}
              onLukk={() => setPanelÅpent(false)}
            />
          )}
        </div>

        <SchemaModelExplorer scenario={scenario} register={register} />
      </div>

      {modelViewMode === "closed" && !renModus && (
        <button
          type="button"
          onClick={() => setModelViewMode("split")}
          title="Åpne datamodellen ved siden av kartet"
          className="gh-datamodellflik fixed right-0 top-1/2 z-40 flex -translate-y-1/2 items-center gap-2 px-1.5 py-3 text-xs font-semibold tracking-wide text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          <Workflow className="size-4 rotate-90 text-(--spot)" aria-hidden />
          Datamodell
        </button>
      )}
    </div>
  );
}
