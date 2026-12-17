import { DUMMYMERKE, dummyHtml, erDummy, utenDummy } from "@/lib/dummy";
import { createElement, useEffect, useRef } from "react";
import { User } from "lucide-react";
import { renderToStaticMarkup } from "react-dom/server";
import type * as GeoJSON from "geojson";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

import {
  FARGEKODE_BYGG,
  KOMPLEKSITET,
  PRIORITET_HENDELSE,
  TILGJENGELIGHET_HENDELSE,
  TILGJENGELIGHET_OPS,
  etikett,
  finnKodeverdi,
} from "@/data/codelists";
import { SCENARIOTID } from "@/data/scenarios/hjelpere";
import { PAKKEFARGE, finnEntitet } from "@/data/schemaGraph";
import { røntgenetikett } from "@/lib/nabolag";
import {
  AKTØRFARGE,
  BYGGFARGE,
  PRIORITETSFARGE,
  TILGJENGELIGHETSFARGE,
  VURDERINGSNAVN,
  alleKoordinater,
  fokusgeometrier,
  vurderingFor,
  type BakgrunnId,
  type Lagvalg,
  type Perspektiv,
  type Register,
  RINGERIKE_OVERSIKT,
} from "@/lib/situasjonsbilde";
import {
  HENDELSESOMRÅDESTIL,
  INNSATSOMRÅDESTIL,
  KONTEKSTSTIL,
  OBSERVASJONSLINJESTIL,
  ARKIVSTIL,
  RELASJONSLINJESTIL,
  RUTENETTSTIL,
  SIKTELINJESTIL,
  SYNSFELTSTIL,
  USIKKERHETSSTIL,
  prognosefarge,
  prognosestil,
  skadestedstil,
  tiltaksstil,
  isohyetstil,
  vindkjernestil,
  vindviftestil,
  type Kartstil,
} from "@/lib/kartstiler";
import type { Værkartlag } from "@/lib/vaerlag";
import {
  FARGEKODE_MIN_ZOOM,
  HENDELSE_INNZOOM,
  RUTENETT_MIN_ZOOM,
  TAKTISK_MIN_ZOOM,
  detaljnivå,
  hendelserStårTett,
  hendelsesoppsummering,
  hendelsestall,
  hendelsessymbolSkjult,
  klynger,
  klyngering,
  klyngetekst,
  minsteZoomFor,
  personellOmBord,
  spredning,
  unnaHendelser,
  type Klyngekategori,
} from "@/lib/generalisering";
import { etikettSynlig, type LabelMode } from "@/lib/etiketter";
import { kjedeFor } from "@/lib/observasjonskjede";
import { fremhevedeSynsfelt, relasjonslinjer } from "@/lib/ressursrelasjoner";
import { tiltakHarKartsymbol } from "@/lib/tegnforklaring";
import {
  framskrivningssynlighet,
  nåsituasjonDempet,
  tidsetikett,
  timerFram,
  type Synlighet,
  type Tidssteg,
} from "@/lib/tidslinje";
import type {
  Aktør,
  FargekodeBygg,
  Hendelsesområde,
  Innsatsområde,
  Scenario,
} from "@/types/geografiskeHendelser";
import {
  OBSERVASJONSNØKKEL,
  SchemaSymbol,
  hendelsesnøkkel,
  kontekstnøkkel,
  objektnøkkel,
  ressursnøkkel,
  tiltaksnøkkel,
  tonetBakgrunn,
  type SchemaSymbolProps,
} from "@/utils/symbolMapper";

const KARTVERKET = "https://cache.kartverket.no/v1/wmts/1.0.0";
const KARTVERKET_KREDITT = '&copy; <a href="https://www.kartverket.no/">Kartverket</a>';

function lagBakgrunn(id: BakgrunnId): L.TileLayer {
  const lag = id === "topo" ? "topo" : "topograatone";
  return L.tileLayer(`${KARTVERKET}/${lag}/default/webmercator/{z}/{y}/{x}.png`, {
    attribution: KARTVERKET_KREDITT,
    maxZoom: 18,
    ...(id === "mork" ? { className: "gh-mork" } : {}),
  });
}

const VÆRRUTE = "vaer";

const tilLatLng = (c: GeoJSON.Position): L.LatLngTuple => [c[1] ?? 0, c[0] ?? 0];

function midtpunkt(geometri: GeoJSON.Geometry): L.LatLngTuple {
  let koordinater = alleKoordinater(geometri);
  if (geometri.type === "Polygon") koordinater = koordinater.slice(0, -1);
  if (geometri.type === "LineString" && koordinater.length > 2) {
    const midterste = koordinater[Math.floor(koordinater.length / 2)];
    if (midterste) return tilLatLng(midterste);
  }
  const antall = Math.max(koordinater.length, 1);
  const sum = koordinater.reduce<[number, number]>(
    (acc, c) => [acc[0] + (c[1] ?? 0), acc[1] + (c[0] ?? 0)],
    [0, 0],
  );
  return [sum[0] / antall, sum[1] / antall];
}

/* Escaper teksten og toner ned `(dummy)`-merket i etiketter og svevetekster. */
const esc = (tekst: string) =>
  dummyHtml(tekst.replace(/[&<>"']/g, (tegn) => `&#${tegn.charCodeAt(0)};`));

/** For etiketter som klippes: navnet forkortes, mens `(dummy)`-merket alltid står igjen. */
const klippHtml = (tekst: string) =>
  erDummy(tekst)
    ? `<span class="gh-klipp">${esc(utenDummy(tekst))}</span>${dummyHtml(DUMMYMERKE)}`
    : `<span class="gh-klipp">${esc(tekst)}</span>`;

/** Samme symbol som i React-grensesnittet, gjengitt til HTML for en Leaflet-markør. */
/* Pulsen følger alltid med i markøren; stilen viser den bare for valgt objekt og spotlight-treff. */
const symbolHtml = (props: SchemaSymbolProps) =>
  renderToStaticMarkup(createElement(SchemaSymbol, { ...props, puls: true }));

const PERSONIKON = renderToStaticMarkup(
  createElement(User, { size: 11, strokeWidth: 2.5, "aria-hidden": true }),
);

/** Etiketten legges utenfor veggen, slik at bygget ikke dekkes. Framsiden vender mot sør. */
const BYGGANKER: Record<FargekodeBygg, "over" | "under" | "venstre" | "hoyre"> = {
  hvit: "under",
  sort: "over",
  grønn: "venstre",
  rød: "hoyre",
};

type Anker = "midt" | "over" | "under" | "venstre" | "hoyre";

/**
 * Hvor tidsetiketten for en nåsituasjon eller framskrivning plasseres. Hvert tidspunkt får sitt eget
 * hjørne av geometrien, slik at «Nå», «+1t» og «+3t» ikke havner oppå hverandre.
 */
function etikettsted(
  geometri: GeoJSON.Geometry,
  timer: number | null | "nå",
): { posisjon: L.LatLngTuple; anker: Anker } {
  const koordinater = alleKoordinater(geometri);
  const ytterst = (verdi: (c: GeoJSON.Position) => number) =>
    tilLatLng(
      koordinater.reduce(
        (beste, c) => (verdi(c) > verdi(beste) ? c : beste),
        koordinater[0] ?? [0, 0],
      ),
    );
  const tidlig = timer !== "nå" && timer !== null && timer <= 1;
  if (geometri.type === "LineString") {
    if (timer === "nå") return { posisjon: tilLatLng(koordinater[0] ?? [0, 0]), anker: "venstre" };
    if (tidlig) return { posisjon: midtpunkt(geometri), anker: "under" };
    return { posisjon: tilLatLng(koordinater[koordinater.length - 2] ?? [0, 0]), anker: "hoyre" };
  }
  if (timer === "nå") return { posisjon: ytterst((c) => c[1] ?? 0), anker: "over" };
  if (tidlig) return { posisjon: ytterst((c) => -(c[1] ?? 0)), anker: "under" };
  return { posisjon: ytterst((c) => c[0] ?? 0), anker: "hoyre" };
}

interface Symbolvalg {
  dempet?: boolean;
  egen?: boolean;
  z?: number;
  dx?: number;
  dy?: number;
}

interface Punktsymbol {
  /** null = slås aldri sammen i en klynge. */
  kategori: Klyngekategori | null;
  id: string;
  posisjon: L.LatLngTuple;
  html: string;
  tittel: string;
  valg: Symbolvalg;
}

interface KartProps {
  scenario: Scenario;
  register: Register;
  lag: Lagvalg;
  perspektiv: Perspektiv;
  bakgrunn: BakgrunnId;
  tidssteg: Tidssteg;
  fremhevEgenEtat: boolean;
  valgtId: string | null;
  /** minZoom gjør at kartet zoomer minst så langt inn, f.eks. for å vise et nytt symbol tydelig. */
  /** zoom flyr til objektets egen posisjon på nøyaktig dette zoomnivået. */
  fokus: { id: string; n: number; minZoom?: number; zoom?: number } | null;
  /** Hendelsen et scenario-hopp landet på: symbolet vises også på taktisk nivå. */
  visHendelsessymbol: string | null;
  /** Hvilke faste etikettbokser som vises. Rutenett og fargekode bygg følger kartlaget sitt. */
  labelMode: LabelMode;
  /** Endres når et egendefinert symbol byttes, slik at markørene tegnes på nytt. */
  symbolversjon: unknown;
  /** Skalerer alle symbolene i kartet. 1 er standard størrelse. */
  symbolScale: number;
  zoom: number;
  autoGeneralisering: boolean;
  /** Plasseringsmodus: kartklikk gir posisjon til registreringsskjemaet i stedet for å velge objekter. */
  plassering: { linje: boolean; punkter: readonly GeoJSON.Position[] } | null;
  /** Spotlight fra datamodellen: treffene får en lysende ring, og resten av kartet dempes. */
  spotlight: {
    ider: readonly string[];
    beslektede: readonly string[];
    aktivId: string | null;
  } | null;
  /** Arkiverte objekter som er med i scenarioet: tegnes dempet, grått og stiplet som historikk. */
  arkiverte: ReadonlySet<string>;
  /** Skjema-røntgen: tekniske etiketter i svevetekstene og en UML-etikett ved valgt objekt. */
  xray: boolean;
  /** Værlagene: vindsektorer og nedbørskonturer, tegnet under de taktiske objektene. */
  vær: Værkartlag | null;
  /** Midlertidig nål for et sted funnet i søket (stedsnavn eller adresse). */
  søkenål: { navn: string; punkt: GeoJSON.Position } | null;
  onVelg: (id: string) => void;
  /** Gir vindanimasjonen tilgang til kartet, slik at partiklene følger panorering og zoom. */
  onKart: (kart: L.Map | null) => void;
  onZoom: (zoom: number) => void;
  onKartklikk: (posisjon: GeoJSON.Position) => void;
}

export default function Kart({
  scenario,
  register,
  lag,
  perspektiv,
  bakgrunn,
  tidssteg,
  fremhevEgenEtat,
  valgtId,
  fokus,
  visHendelsessymbol,
  labelMode,
  symbolversjon,
  symbolScale,
  zoom,
  autoGeneralisering,
  plassering,
  spotlight,
  arkiverte,
  xray,
  vær,
  søkenål,
  onVelg,
  onKart,
  onZoom,
  onKartklikk,
}: KartProps) {
  const beholder = useRef<HTMLDivElement>(null);
  const kart = useRef<L.Map | null>(null);
  const tegnelag = useRef<L.LayerGroup | null>(null);
  const zoomer = useRef(false);
  const velg = useRef(onVelg);
  velg.current = onVelg;
  const utkastlag = useRef<L.LayerGroup | null>(null);
  const kartklikk = useRef(onKartklikk);
  kartklikk.current = onKartklikk;
  const meldZoom = useRef(onZoom);
  meldZoom.current = onZoom;
  const auto = useRef(autoGeneralisering);
  auto.current = autoGeneralisering;
  const værgruppe = useRef<L.LayerGroup | null>(null);
  const meldKart = useRef(onKart);
  meldKart.current = onKart;

  useEffect(() => {
    const element = beholder.current;
    if (!element) return;
    const map = L.map(element, {
      center: RINGERIKE_OVERSIKT.senter,
      zoom: RINGERIKE_OVERSIKT.zoom,
      zoomControl: false,
      minZoom: 8,
      maxZoom: 18,
    });
    L.control
      .zoom({ position: "bottomright", zoomInTitle: "Zoom inn", zoomOutTitle: "Zoom ut" })
      .addTo(map);
    L.control.scale({ imperial: false, position: "bottomleft" }).addTo(map);
    /* Været ligger over bakgrunnskartet og under alle taktiske flater, linjer og symboler. */
    const værrute = map.createPane(VÆRRUTE);
    værrute.style.zIndex = "350";
    værrute.style.pointerEvents = "none";
    værgruppe.current = L.layerGroup().addTo(map);
    tegnelag.current = L.layerGroup().addTo(map);
    utkastlag.current = L.layerGroup().addTo(map);
    kart.current = map;
    meldKart.current(map);

    const oppdaterZoomklasser = () => {
      const zoom = map.getZoom();
      element.classList.toggle("gh-z13", zoom >= 13);
      element.classList.toggle("gh-z16", zoom >= 16);
    };
    oppdaterZoomklasser();
    /* Et avbrutt zoom-fly ender uten zoomend, så nivået meldes også når kartet har flyttet seg. */
    const meld = () => meldZoom.current(Math.round(map.getZoom()));
    meld();
    map.on("moveend", meld);
    map.on("zoomanim", () => {
      zoomer.current = true;
    });
    map.on("zoomend", () => {
      zoomer.current = false;
      oppdaterZoomklasser();
      meld();
    });

    /* Kartbredden endres når datamodellen åpnes ved siden av; uten animasjon blir det ingen grå felt. */
    const størrelse = new ResizeObserver(() => map.invalidateSize({ animate: false }));
    størrelse.observe(element);

    return () => {
      størrelse.disconnect();
      meldKart.current(null);
      map.remove();
      kart.current = null;
      værgruppe.current = null;
      tegnelag.current = null;
      utkastlag.current = null;
    };
  }, []);

  useEffect(() => {
    beholder.current?.style.setProperty("--symbolskala", String(symbolScale));
  }, [symbolScale]);

  useEffect(() => {
    beholder.current?.classList.toggle("gh-morkt-kart", bakgrunn === "mork");
  }, [bakgrunn]);

  const iSpotlight = spotlight !== null;
  useEffect(() => {
    beholder.current?.classList.toggle("gh-spot", iSpotlight);
  }, [iSpotlight]);

  const plasserer = plassering !== null;
  useEffect(() => {
    const map = kart.current;
    const element = beholder.current;
    if (!map || !element || !plasserer) return;
    /* Klassen gjør objektene i kartet gjennomklikkbare, slik at hvert klikk gir en posisjon. */
    element.classList.add("gh-plassering");
    const vedKlikk = (hendelse: L.LeafletMouseEvent) =>
      kartklikk.current([
        Number(hendelse.latlng.lng.toFixed(6)),
        Number(hendelse.latlng.lat.toFixed(6)),
      ]);
    map.on("click", vedKlikk);
    return () => {
      element.classList.remove("gh-plassering");
      map.off("click", vedKlikk);
    };
  }, [plasserer]);

  useEffect(() => {
    const gruppe = utkastlag.current;
    if (!gruppe) return;
    gruppe.clearLayers();
    if (!plassering?.linje) return;
    const farge = getComputedStyle(document.documentElement).getPropertyValue("--primary").trim();
    const punkter = plassering.punkter.map(tilLatLng);
    if (punkter.length > 1)
      L.polyline(punkter, { color: farge, weight: 4, dashArray: "8 6", interactive: false }).addTo(
        gruppe,
      );
    for (const punkt of punkter)
      L.circleMarker(punkt, {
        radius: 6,
        color: farge,
        weight: 2,
        fillColor: farge,
        fillOpacity: 0.5,
        interactive: false,
      }).addTo(gruppe);
  }, [plassering]);

  useEffect(() => {
    const map = kart.current;
    if (!map) return;
    const fliser = lagBakgrunn(bakgrunn).addTo(map);
    return () => {
      fliser.remove();
    };
  }, [bakgrunn]);

  const mørktKart = bakgrunn === "mork";
  useEffect(() => {
    const gruppe = værgruppe.current;
    if (!gruppe) return;
    gruppe.clearLayers();
    if (!vær) return;
    const stiler = getComputedStyle(document.documentElement);
    const flate = (ring: readonly GeoJSON.Position[], stil: Kartstil) =>
      L.polygon(ring.map(tilLatLng), {
        pane: VÆRRUTE,
        interactive: false,
        color: stiler.getPropertyValue(stil.variabel).trim(),
        weight: stil.vekt,
        ...(stil.strek ? { dashArray: stil.strek } : {}),
        ...(stil.fyll !== undefined ? { fillOpacity: stil.fyll } : {}),
        ...(stil.styrke !== undefined ? { opacity: stil.styrke } : {}),
      }).addTo(gruppe);
    const etikett = (punkt: GeoJSON.Position, klasse: string, linjer: readonly string[]) =>
      L.marker(tilLatLng(punkt), {
        pane: VÆRRUTE,
        interactive: false,
        keyboard: false,
        icon: L.divIcon({
          className: "gh-vaer-anker",
          iconSize: [0, 0],
          iconAnchor: [0, 0],
          html: `<span class="gh-vaer-etikett ${klasse}">${linjer.map(esc).join("<br>")}</span>`,
        }),
      }).addTo(gruppe);

    for (const sone of vær.isohyeter) flate(sone.ring, isohyetstil(vær.timer));
    for (const sone of vær.isohyeter)
      etikett(sone.etikettpunkt, `gh-vaer-nedbor gh-vaer-h${vær.timer}`, [`${sone.mm} mm`]);
    for (const s of vær.sektorer) {
      flate(s.ring, s.kjerne ? vindkjernestil(mørktKart) : vindviftestil(mørktKart, s.timer));
      if (s.etikett)
        etikett(s.etikettpunkt, "gh-vaer-vind", [
          s.etikett,
          ...(vær.sektormerknad ? [vær.sektormerknad] : []),
        ]);
    }
  }, [vær, mørktKart]);

  useEffect(() => {
    const map = kart.current;
    if (!map || !søkenål) return;
    const nål = L.marker(tilLatLng(søkenål.punkt), {
      interactive: false,
      keyboard: false,
      zIndexOffset: 5000,
      icon: L.divIcon({
        className: "gh-soknal-anker",
        iconSize: [0, 0],
          iconAnchor: [0, 0],
        html: `<span class="gh-soknal" aria-hidden="true"></span><span class="gh-soknal-navn">${esc(søkenål.navn)}</span>`,
      }),
    }).addTo(map);
    return () => {
      nål.remove();
    };
  }, [søkenål]);

  useEffect(() => {
    const map = kart.current;
    if (!map || !fokus) return;
    const koordinater = fokusgeometrier(register, fokus.id).flatMap(alleKoordinater).map(tilLatLng);
    if (koordinater.length === 0) return;
    const oppføring = register.get(fokus.id);
    const tilpass = () => {
      const egne = oppføring?.geometrier.flatMap(alleKoordinater).map(tilLatLng) ?? [];
      const senter = L.latLngBounds(egne.length > 0 ? egne : koordinater).getCenter();
      /* Et hopp fra et annet scenario kan gå over flere mil og får lengre tid på seg. */
      const duration = map.getCenter().distanceTo(senter) > 15_000 ? 1.8 : 0.8;
      if (fokus.zoom !== undefined) {
        map.flyTo(senter, fokus.zoom, { duration });
        return;
      }
      const grenser = L.latLngBounds(koordinater);
      /* Et punkt, eller flere objekter på samme sted, gir ingen utstrekning å tilpasse zoomen etter. */
      const utstrekning = grenser.getNorthEast().distanceTo(grenser.getSouthWest());
      const tak = utstrekning < 40 ? 16 : 18;
      const passer = Math.min(map.getBoundsZoom(grenser, false, L.point(140, 140)), tak);
      /* Valgt objekt skal vises som seg selv, ikke skjult eller i en klynge. */
      const minst = Math.max(
        auto.current && oppføring ? minsteZoomFor(oppføring) : 0,
        fokus.minZoom ?? 0,
      );
      if (passer >= minst) {
        map.flyToBounds(grenser, { padding: [70, 70], maxZoom: tak, duration });
        return;
      }
      map.flyTo(senter, minst, { duration });
    };
    /* Leaflet forkaster nye utsnitt mens en zoomanimasjon pågår, så vi venter til den er ferdig. */
    if (zoomer.current) map.once("zoomend", tilpass);
    else tilpass();
    return () => {
      map.off("zoomend", tilpass);
    };
  }, [fokus, register]);

  useEffect(() => {
    const gruppe = tegnelag.current;
    const map = kart.current;
    if (!gruppe || !map) return;
    gruppe.clearLayers();

    const z = Math.round(map.getZoom());
    const nivå = autoGeneralisering ? detaljnivå(z) : "taktisk";
    const oversikt = nivå === "oversikt";
    const operativt = nivå === "operativt";
    const tilSkjerm = (posisjon: L.LatLngTuple) => {
      const { x, y } = map.latLngToContainerPoint(posisjon);
      return { x, y };
    };

    const lyser = new Set(spotlight?.beslektede ?? []);
    /* Treffene fra datamodellen pulserer i symbolets egen form. */
    const spotpuls = new Set(spotlight?.ider ?? []);
    const treffklasse = (id: string) => (lyser.has(id) ? "gh-spot-treff" : "");

    /* Valgt objekt og det relasjons- og siktlinjene peker på, vises alltid som seg selv. */
    const alltid = new Set<string>([
      ...(valgtId ? [valgtId] : []),
      ...(lyser.size <= 12 ? lyser : []),
      ...relasjonslinjer(scenario, valgtId).map((r) => r.målId),
      ...kjedeFor(scenario, valgtId).flatMap((ledd) => [
        ledd.observasjon.identifikasjon.lokalId,
        ...ledd.observasjon.objektIds,
      ]),
    ]);
    const skjult = (id: string, skjulesPåNivået: boolean) => skjulesPåNivået && !alltid.has(id);

    /* Faste etikettbokser følger etikettmodusen; svevetekstene finnes uansett. */
    const visEtikett = (id: string) => etikettSynlig(labelMode, id === valgtId);

    const stiler = getComputedStyle(document.documentElement);
    /* Sorte etatsfarger har en lys kantfarge som brukes på mørkt kart, der sort ikke synes. */
    const farge = (variabel: string) =>
      (mørktKart && stiler.getPropertyValue(`${variabel}-kant`).trim()) ||
      stiler.getPropertyValue(variabel).trim();
    const fremhever = fremhevEgenEtat && perspektiv !== "felles";
    const dempet = (aktør: Aktør) => fremhever && aktør !== perspektiv;
    const egen = (aktør: Aktør) => fremhever && aktør === perspektiv;
    const etatvalg = (aktør: Aktør) => ({
      styrke: dempet(aktør) ? 0.35 : 1,
      fremhevet: egen(aktør),
    });
    const etatsymbol = (aktør: Aktør) => ({ dempet: dempet(aktør), egen: egen(aktør) });
    const etatbakgrunn = (aktør: Aktør) => tonetBakgrunn(AKTØRFARGE[aktør]);

    const tilLeaflet = (stil: Kartstil): L.PathOptions => ({
      color: farge(stil.variabel),
      weight: stil.vekt,
      ...(stil.strek ? { dashArray: stil.strek } : {}),
      ...(stil.fyll !== undefined ? { fillOpacity: stil.fyll } : {}),
      ...(stil.styrke !== undefined ? { opacity: stil.styrke } : {}),
      ...(stil.butt ? { lineCap: "butt" as const } : {}),
    });

    /* Objektene som er tegnet som egne symboler, i motsetning til skjult eller i en klynge. */
    const tegnet = new Set<string>();

    const koble = (lag: L.Layer, id: string, navn: string) => {
      const tittel = arkiverte.has(id) ? `[Arkivert] ${navn}` : navn;
      const teknisk = xray ? røntgenetikett(register.get(id)) : null;
      const innhold = teknisk
        ? `${esc(tittel)}<code class="gh-xray-tip">${esc(teknisk)}</code>`
        : tittel;
      lag.bindTooltip(innhold, {
        sticky: true,
        className: "gh-tooltip",
        direction: "top",
        offset: [0, -8],
      });
      lag.on("click", (hendelse) => {
        L.DomEvent.stopPropagation(hendelse);
        velg.current(id);
      });
    };

    const flateEllerLinje = (
      id: string,
      geometri: GeoJSON.Geometry,
      stil: L.PathOptions,
      tittel: string,
      valg: { styrke?: number; fremhevet?: boolean } = {},
    ) => {
      if (geometri.type !== "Polygon" && geometri.type !== "LineString") return;
      const punkter =
        geometri.type === "Polygon"
          ? (geometri.coordinates[0] ?? []).map(tilLatLng)
          : geometri.coordinates.map(tilLatLng);
      const lagForm = (valg: L.PathOptions) =>
        geometri.type === "Polygon" ? L.polygon(punkter, valg) : L.polyline(punkter, valg);
      if (id === valgtId) {
        lagForm({
          color: farge("--primary"),
          weight: (stil.weight ?? 3) + 7,
          opacity: 0.9,
          fill: false,
          interactive: false,
          className: treffklasse(id),
        }).addTo(gruppe);
      }
      const historisk = arkiverte.has(id);
      const styrke = historisk ? ARKIVSTIL.styrke : (valg.styrke ?? 1);
      const form = lagForm({
        bubblingMouseEvents: false,
        className: treffklasse(id),
        ...stil,
        ...(historisk ? { color: farge(ARKIVSTIL.variabel), dashArray: ARKIVSTIL.strek } : {}),
        weight: (stil.weight ?? 3) + (valg.fremhevet ? 2.5 : 0),
        opacity: (stil.opacity ?? 1) * styrke,
        fillOpacity: (stil.fillOpacity ?? 0.2) * styrke,
      }).addTo(gruppe);
      koble(form, id, tittel);
    };

    const symbol = (
      id: string,
      posisjon: L.LatLngTuple,
      html: string,
      tittel: string,
      valg: Symbolvalg = {},
    ) => {
      const klasser = [
        "gh-m",
        treffklasse(id),
        id === valgtId ? "gh-valgt" : "",
        spotpuls.has(id) ? "gh-puls" : "",
        id === spotlight?.aktivId ? "gh-puls-aktiv" : "",
        valg.dempet ? "gh-dempet" : "",
        valg.egen ? "gh-egen" : "",
        arkiverte.has(id) ? "gh-arkivert" : "",
      ].join(" ");
      tegnet.add(id);
      const markør = L.marker(posisjon, {
        icon: L.divIcon({
          className: "gh-ikon",
          iconSize: [0, 0],
          iconAnchor: [0, 0],
          html: `<div class="${klasser}" style="--dx:${valg.dx ?? 0}px;--dy:${valg.dy ?? 0}px">${html}</div>`,
        }),
        zIndexOffset: (valg.z ?? 0) + (id === valgtId ? 5000 : 0),
        bubblingMouseEvents: false,
        keyboard: false,
      }).addTo(gruppe);
      koble(markør, id, tittel);
      return markør;
    };

    /* Punktsymboler samles opp og tegnes til slutt, slik at de kan klustres eller spres etter nivå. */
    const kø: Punktsymbol[] = [];
    const punkt = (
      kategori: Klyngekategori | null,
      id: string,
      posisjon: L.LatLngTuple,
      html: string,
      tittel: string,
      valg: Symbolvalg = {},
    ) =>
      /* Historikk slås aldri sammen med aktive symboler i en klynge. */
      kø.push({ kategori: arkiverte.has(id) ? null : kategori, id, posisjon, html, tittel, valg });

    const merke = (
      posisjon: L.LatLngTuple,
      tekst: string,
      zoomklasse: "" | "gh-merke-z13" | "gh-merke-z16" | "gh-tid" | "gh-rel",
      anker: Anker = "midt",
      kantfarge = "",
    ) => {
      L.marker(posisjon, {
        icon: L.divIcon({
          className: "gh-ikon",
          iconSize: [0, 0],
          iconAnchor: [0, 0],
          html: `<div class="gh-m gh-anker-${anker} ${zoomklasse === "gh-rel" ? "gh-spot-treff" : ""}"><div class="gh-merke ${zoomklasse}" style="${
            kantfarge ? `--t:${kantfarge}` : ""
          }">${esc(tekst)}</div></div>`,
        }),
        interactive: false,
        keyboard: false,
        zIndexOffset: -100,
      }).addTo(gruppe);
    };

    const tittelFor = (id: string) => {
      const oppføring = register.get(id);
      if (!oppføring) return "";
      return oppføring.undertittel
        ? `${oppføring.tittel} – ${oppføring.undertittel}`
        : oppføring.tittel;
    };

    const nåStyrke = nåsituasjonDempet(tidssteg) ? 0.45 : 1;
    const visNåEtiketter = tidssteg === "alle" && lag.framskrivning;

    const prognose = (estimertTidspunkt: string | undefined) => {
      const timer = timerFram(estimertTidspunkt, SCENARIOTID);
      const synlighet: Synlighet = lag.framskrivning
        ? framskrivningssynlighet(timer, tidssteg)
        : "skjult";
      return { timer, synlighet, etikett: tidsetikett(timer) };
    };

    const tidsmerke = (
      id: string,
      geometri: GeoJSON.Geometry,
      timer: number | null | "nå",
      tekst: string,
      kantfarge: string,
    ) => {
      if (!visEtikett(id)) return;
      const sted = etikettsted(geometri, timer);
      merke(sted.posisjon, tekst, "gh-tid", sted.anker, kantfarge);
    };

    /* Flater tegnes fra størst til minst, slik at de minste alltid kan klikkes. */

    const tegnOmråder = (
      områder: readonly (Hendelsesområde | Innsatsområde)[],
      navn: string,
      stil: Kartstil,
      visNå: boolean,
      påOversikt: "forenklet" | "skjult",
    ) => {
      const linjefarge = farge(stil.variabel);
      for (const område of områder) {
        const framskrivninger = område.scenario
          .map((f) => ({ f, ...prognose(f.estimertTidspunkt) }))
          .filter((p) => p.synlighet !== "skjult")
          .sort((a, b) => (b.timer ?? 0) - (a.timer ?? 0));
        for (const { f, timer, synlighet, etikett: tid } of framskrivninger) {
          const id = f.identifikasjon.lokalId;
          if (skjult(id, oversikt)) continue;
          flateEllerLinje(
            id,
            f.flate,
            tilLeaflet(prognosestil(synlighet, stil.variabel, stil.vekt + 0.5)),
            `${tittelFor(id)} (${tid})`,
          );
          tidsmerke(id, f.flate, timer, `${navn} ${tid}`, linjefarge);
        }
        const id = område.identifikasjon.lokalId;
        const forenklet = skjult(id, oversikt);
        if (!visNå || (forenklet && påOversikt === "skjult")) continue;
        flateEllerLinje(
          id,
          område.flate,
          forenklet
            ? { ...tilLeaflet(stil), weight: 1.5, opacity: 0.6, fillOpacity: 0.04 }
            : tilLeaflet(stil),
          tittelFor(id),
          { styrke: nåStyrke },
        );
        if (visNåEtiketter && !forenklet && område.scenario.length > 0)
          tidsmerke(id, område.flate, "nå", `${navn} · Nå`, linjefarge);
      }
    };

    tegnOmråder(
      scenario.hendelsesområder,
      "Hendelsesområde",
      HENDELSESOMRÅDESTIL,
      lag.hendelsesområde,
      "forenklet",
    );
    tegnOmråder(
      scenario.innsatsområder,
      "Innsatsområde",
      INNSATSOMRÅDESTIL,
      lag.innsatsområde,
      "skjult",
    );

    const tiltakEtterStørrelse = [...scenario.tiltakslokasjoner].sort(
      (a, b) => (a.typeFaresone === "gulSone" ? 0 : 1) - (b.typeFaresone === "gulSone" ? 0 : 1),
    );

    if (lag.tiltak) {
      for (const tiltak of tiltakEtterStørrelse) {
        if (tiltak.posisjon.type !== "Polygon") continue;
        if (skjult(tiltak.identifikasjon.lokalId, oversikt)) continue;
        flateEllerLinje(
          tiltak.identifikasjon.lokalId,
          tiltak.posisjon,
          tilLeaflet(tiltaksstil(tiltak)),
          tittelFor(tiltak.identifikasjon.lokalId),
          etatvalg(tiltak.aktør),
        );
      }
    }

    if (lag.skadested) {
      for (const skadested of scenario.skadesteder) {
        const id = skadested.identifikasjon.lokalId;
        if (skjult(id, oversikt)) continue;
        const stil = tilLeaflet(skadestedstil(skadested.typeSkadested));
        flateEllerLinje(id, skadested.sted, stil, tittelFor(id), { styrke: nåStyrke });
        if (visNåEtiketter && skadested.framskriving.length > 0) {
          tidsmerke(
            id,
            skadested.sted,
            "nå",
            `${register.get(id)?.tittel ?? "Skadested"} · Nå`,
            stil.color ?? "",
          );
        }
      }
    }

    for (const skadested of scenario.skadesteder) {
      const navn = register.get(skadested.identifikasjon.lokalId)?.tittel ?? "Skadested";
      for (const f of skadested.framskriving) {
        const { timer, synlighet, etikett: tid } = prognose(f.estimertTidspunkt);
        if (synlighet === "skjult") continue;
        const id = f.identifikasjon.lokalId;
        if (skjult(id, oversikt)) continue;
        const variabel = prognosefarge(timer);
        const linjefarge = farge(variabel);
        const stil = tilLeaflet(prognosestil(synlighet, variabel, 5));
        if (f.sted.type === "LineString") {
          L.polyline(f.sted.coordinates.map(tilLatLng), {
            color: farge("--kart-kontur"),
            weight: (stil.weight ?? 3) + 3,
            opacity: synlighet === "tydelig" ? 0.85 : 0.45,
            interactive: false,
          }).addTo(gruppe);
        }
        flateEllerLinje(id, f.sted, stil, `${tittelFor(id)} (${tid})`);
        tidsmerke(id, f.sted, timer, `${navn} ${tid}`, linjefarge);
      }
    }

    /* Synsfeltet til valgt drone eller droneoperatør vises alltid, med sterkere kant. */
    const synsfeltFremhevet = fremhevedeSynsfelt(scenario, valgtId);
    for (const ressurs of scenario.ressurser) {
      if (ressurs.ressursType !== "Drone" || !ressurs.synsfelt) continue;
      const fremhevet = synsfeltFremhevet.includes(ressurs.identifikasjon.lokalId);
      if ((!lag.synsfelt || oversikt) && !fremhevet) continue;
      flateEllerLinje(
        ressurs.identifikasjon.lokalId,
        ressurs.synsfelt,
        { ...tilLeaflet(SYNSFELTSTIL), ...(fremhevet ? { weight: 5, fillOpacity: 0.45 } : {}) },
        `Synsfelt ${ressurs.ressursID}`,
        fremhevet ? {} : etatvalg(ressurs.aktør),
      );
    }

    if (lag.referansesystem) {
      for (const system of scenario.lokaleReferansesystemer) {
        const id = system.identifikasjon.lokalId;
        if (system.typeReferansesystem === "rutenett") {
          if (skjult(id, autoGeneralisering && z < RUTENETT_MIN_ZOOM)) continue;
          system.referanseruter.forEach((rute, indeks) => {
            const kolonne = Math.floor(indeks / 3);
            const rad = indeks % 3;
            flateEllerLinje(
              id,
              rute.posisjon,
              {
                ...tilLeaflet(RUTENETTSTIL),
                fillOpacity: (kolonne + rad) % 2 === 0 ? (RUTENETTSTIL.fyll ?? 0.26) : 0.04,
              },
              `${system.navn} · rute ${rute.referanse}`,
            );
            merke(midtpunkt(rute.posisjon), rute.referanse, "gh-merke-z13");
          });
        } else {
          const visSider = !skjult(id, autoGeneralisering && z < FARGEKODE_MIN_ZOOM);
          for (const side of visSider ? system.fargekodeBygg : []) {
            const farger = BYGGFARGE[side.bygningsSide];
            const sidenavn = `${etikett(FARGEKODE_BYGG, side.bygningsSide).toUpperCase()} · ${
              finnKodeverdi(FARGEKODE_BYGG, side.bygningsSide)?.definisjon.replace(".", "") ?? ""
            }`;
            flateEllerLinje(
              id,
              side.posisjon,
              { color: farge(farger.kant), weight: 10, lineCap: "butt" },
              sidenavn,
            );
            flateEllerLinje(
              id,
              side.posisjon,
              { color: farge(farger.farge), weight: 6, lineCap: "butt" },
              sidenavn,
            );
            merke(midtpunkt(side.posisjon), sidenavn, "gh-merke-z16", BYGGANKER[side.bygningsSide]);
          }
          const midt = midtpunkt({
            type: "MultiPoint",
            coordinates: system.fargekodeBygg.flatMap((side) => side.posisjon.coordinates),
          });
          if (skjult(id, autoGeneralisering && z < TAKTISK_MIN_ZOOM)) continue;
          symbol(
            id,
            midt,
            `<div class="gh-merke gh-merke-z13 gh-skjul-z16">▦ Fargekode bygg</div>`,
            system.navn,
            { z: -50 },
          );
        }
      }
    }

    if (lag.tiltak) {
      for (const tiltak of tiltakEtterStørrelse) {
        const id = tiltak.identifikasjon.lokalId;
        if (tiltak.posisjon.type === "LineString" && !skjult(id, oversikt)) {
          flateEllerLinje(
            id,
            tiltak.posisjon,
            tilLeaflet(tiltaksstil(tiltak)),
            tittelFor(id),
            etatvalg(tiltak.aktør),
          );
        }
      }
    }

    if (lag.kontekst) {
      for (const kontekst of scenario.kontekster) {
        const id = kontekst.identifikasjon.lokalId;
        if (kontekst.posisjon.type === "Point" || skjult(id, oversikt)) continue;
        flateEllerLinje(
          id,
          kontekst.posisjon,
          tilLeaflet(KONTEKSTSTIL),
          tittelFor(id),
          etatvalg(kontekst.aktør),
        );
        punkt(
          "kontekst",
          id,
          midtpunkt(kontekst.posisjon),
          symbolHtml({
            ...kontekstnøkkel(kontekst),
            size: 34,
            linje: kontekst.posisjon.type === "LineString",
            bakgrunn: etatbakgrunn(kontekst.aktør),
          }),
          tittelFor(id),
          etatsymbol(kontekst.aktør),
        );
      }
    }

    if (lag.objekter) {
      for (const observasjon of scenario.observasjoner) {
        const id = observasjon.identifikasjon.lokalId;
        if (skjult(id, autoGeneralisering && nivå !== "taktisk")) continue;
        const fra = midtpunkt(observasjon.observertFraPosisjon);
        if (observasjon.objektPosisjon) {
          L.polyline([fra, midtpunkt(observasjon.objektPosisjon)], {
            ...tilLeaflet(OBSERVASJONSLINJESTIL),
            weight: id === valgtId ? 4 : OBSERVASJONSLINJESTIL.vekt,
            interactive: false,
            className: treffklasse(id),
          }).addTo(gruppe);
        }
        punkt(
          null,
          id,
          fra,
          symbolHtml({ ...OBSERVASJONSNØKKEL, size: 26, kant: "var(--kart-objekt)" }),
          tittelFor(id),
          { z: 100 },
        );
      }
    }

    if (lag.kontekst) {
      for (const kontekst of scenario.kontekster) {
        if (kontekst.posisjon.type !== "Point") continue;
        const id = kontekst.identifikasjon.lokalId;
        punkt(
          "kontekst",
          id,
          tilLatLng(kontekst.posisjon.coordinates),
          symbolHtml({
            ...kontekstnøkkel(kontekst),
            size: 34,
            bakgrunn: etatbakgrunn(kontekst.aktør),
          }),
          tittelFor(id),
          { ...etatsymbol(kontekst.aktør), z: 200 },
        );
      }
    }

    if (lag.tiltak) {
      for (const tiltak of scenario.tiltakslokasjoner) {
        /* Flater og linjer beholder stilen sin og får i tillegg symbolet i midten når symbolsettet har et. */
        if (!tiltakHarKartsymbol(tiltak)) continue;
        const id = tiltak.identifikasjon.lokalId;
        punkt(
          "tiltak",
          id,
          midtpunkt(tiltak.posisjon),
          symbolHtml({ ...tiltaksnøkkel(tiltak), size: 32, bakgrunn: etatbakgrunn(tiltak.aktør) }),
          tittelFor(id),
          { ...etatsymbol(tiltak.aktør), z: 300 },
        );
      }
    }

    if (lag.objekter) {
      const sett = new Map<string, number>();
      for (const objekt of scenario.objekter) {
        if (objekt.posisjon.type !== "Point") continue;
        const id = objekt.identifikasjon.lokalId;
        const nøkkel = objekt.posisjon.coordinates.join(",");
        const nummer = sett.get(nøkkel) ?? 0;
        sett.set(nøkkel, nummer + 1);
        punkt(
          "objekt",
          id,
          tilLatLng(objekt.posisjon.coordinates),
          symbolHtml({
            ...objektnøkkel(objekt),
            size: 26,
            bakgrunn: tonetBakgrunn("--kart-objekt"),
            kant: "var(--kart-objekt)",
          }),
          tittelFor(id),
          { z: 400, dx: autoGeneralisering ? 0 : nummer * 34 },
        );
      }
    }

    if (lag.ressurser) {
      /* På operativt nivå vises personell i et transportmiddel som en teller på kjøretøyet. */
      const ombord = new Map(
        [...(operativt ? personellOmBord(scenario.ressurser) : [])].map(
          ([transportmiddelId, personell]): [string, string[]] => [
            transportmiddelId,
            personell.filter((personId) => !alltid.has(personId)),
          ],
        ),
      );
      const sitterISkjul = new Set([...ombord.values()].flat());
      for (const ressurs of scenario.ressurser) {
        const id = ressurs.identifikasjon.lokalId;
        const fri = ressurs.hendelseId === null;
        const posisjon = tilLatLng(ressurs.posisjon.coordinates);
        const tittel = `${tittelFor(id)}${fri ? " (fri ressurs)" : ""} · OPS: ${etikett(
          TILGJENGELIGHET_OPS,
          ressurs.tilgjengelighetOps,
        ).toLowerCase()} · IL: ${etikett(TILGJENGELIGHET_HENDELSE, ressurs.tilgjengelighetHendelse).toLowerCase()}`;
        if (skjult(id, oversikt)) {
          if (fri) symbol(id, posisjon, `<div class="gh-fripunkt"></div>`, tittel, { z: 50 });
          continue;
        }
        if (sitterISkjul.has(id)) continue;
        const antallOmBord = ombord.get(id)?.length ?? 0;
        punkt(
          "ressurs",
          id,
          posisjon,
          symbolHtml({
            ...ressursnøkkel(ressurs),
            size: 34,
            bakgrunn: etatbakgrunn(ressurs.aktør),
          }) +
            (visEtikett(id)
              ? `<div class="gh-under gh-ressurs ${fri ? "gh-fri" : ""}" style="--f:var(${AKTØRFARGE[ressurs.aktør]});--fb:var(${AKTØRFARGE[ressurs.aktør]}-kant, var(${AKTØRFARGE[ressurs.aktør]}))">` +
                `<i class="gh-prikk" style="--p:var(${TILGJENGELIGHETSFARGE[ressurs.tilgjengelighetOps]})"></i>` +
                `<i class="gh-prikk" style="--p:var(${TILGJENGELIGHETSFARGE[ressurs.tilgjengelighetHendelse]})"></i>` +
                `<b>${esc(ressurs.ressursID)}</b>` +
                (antallOmBord > 0
                  ? `<span class="gh-ombord">${PERSONIKON}${antallOmBord}</span>`
                  : "") +
                `</div>`
              : ""),
          antallOmBord > 0 ? `${tittel} · ${antallOmBord} personell om bord` : tittel,
          { ...etatsymbol(ressurs.aktør), z: 500 },
        );
      }
    }

    const tegnPunkt = (p: Punktsymbol, forskyvning?: { dx: number; dy: number }) =>
      symbol(p.id, p.posisjon, p.html, p.tittel, {
        ...p.valg,
        dx: (p.valg.dx ?? 0) + (forskyvning?.dx ?? 0),
        dy: forskyvning?.dy ?? 0,
      });

    if (!autoGeneralisering) {
      for (const p of kø) tegnPunkt(p);
    } else if (oversikt) {
      for (const p of kø) if (alltid.has(p.id)) tegnPunkt(p);
    } else if (operativt) {
      const kandidater = new Map<string, Punktsymbol>();
      for (const p of kø) {
        if (p.kategori === null || alltid.has(p.id)) tegnPunkt(p);
        else kandidater.set(p.id, p);
      }
      /* Hendelsessymbolene ligger øverst, så punktene flyttes ut av dem før de slås sammen. */
      const hendelsepunkter = scenario.hendelser.map((h) =>
        tilSkjerm(tilLatLng(h.punkt.coordinates)),
      );
      const flyttet = new Map<string, { dx: number; dy: number }>();
      const skjermpunkter = [...kandidater.values()].flatMap((p) => {
        if (!p.kategori) return [];
        const sted = tilSkjerm(p.posisjon);
        const unna = unnaHendelser(sted, hendelsepunkter);
        flyttet.set(p.id, unna);
        return [{ id: p.id, kategori: p.kategori, x: sted.x + unna.dx, y: sted.y + unna.dy }];
      });
      for (const klynge of klynger(skjermpunkter)) {
        const medlemmer = klynge.medlemmer.flatMap((m) => kandidater.get(m.id) ?? []);
        const unna = unnaHendelser(klynge, hendelsepunkter);
        const [eneste] = medlemmer;
        if (medlemmer.length === 1 && eneste) {
          tegnPunkt(eneste, flyttet.get(eneste.id));
          continue;
        }
        const brikke = L.marker(
          map.containerPointToLatLng([klynge.x + unna.dx, klynge.y + unna.dy]),
          {
            icon: L.divIcon({
              className: "gh-ikon",
              iconSize: [0, 0],
          iconAnchor: [0, 0],
              html: `<div class="gh-m"><div class="gh-klynge" style="--ring:${klyngering(klynge)}"><b>${medlemmer.length}</b></div></div>`,
            }),
            zIndexOffset: 600,
            bubblingMouseEvents: false,
            keyboard: false,
          },
        ).addTo(gruppe);
        brikke.bindTooltip(klyngetekst(klynge), {
          sticky: true,
          className: "gh-tooltip",
          direction: "top",
          offset: [0, -8],
        });
        brikke.on("click", (hendelse) => {
          L.DomEvent.stopPropagation(hendelse);
          const grenser = L.latLngBounds(medlemmer.map((m) => m.posisjon));
          const passer = map.getBoundsZoom(grenser, false, L.point(160, 160));
          map.flyTo(grenser.getCenter(), Math.max(TAKTISK_MIN_ZOOM, Math.min(passer, 16)), {
            duration: 0.8,
          });
        });
      }
    } else {
      const forskyvninger = spredning(kø.map((p) => ({ id: p.id, ...tilSkjerm(p.posisjon) })));
      for (const p of kø) tegnPunkt(p, forskyvninger.get(p.id));
    }

    /* Midlertidige linjer for valgt objekt: de tegnes på nytt, og forsvinner, hver gang valget endres. */

    const linjeMedKontur = (punkter: L.LatLngTuple[], stil: Kartstil, ekstra = 0) => {
      L.polyline(punkter, {
        color: farge("--kart-kontur"),
        weight: stil.vekt + ekstra + 3,
        opacity: 0.75,
        interactive: false,
        className: "gh-spot-treff",
      }).addTo(gruppe);
      L.polyline(punkter, {
        ...tilLeaflet(stil),
        weight: stil.vekt + ekstra,
        interactive: false,
        className: "gh-spot-treff",
      }).addTo(gruppe);
    };
    const mellom = (a: L.LatLngTuple, b: L.LatLngTuple): L.LatLngTuple => [
      (a[0] + b[0]) / 2,
      (a[1] + b[1]) / 2,
    ];

    const relasjonsfarge = farge(RELASJONSLINJESTIL.variabel);
    for (const relasjon of relasjonslinjer(scenario, valgtId)) {
      const fra = midtpunkt(relasjon.fra);
      const til = midtpunkt(relasjon.til);
      linjeMedKontur([fra, til], RELASJONSLINJESTIL);
      L.circleMarker(til, {
        radius: 7,
        color: farge("--kart-kontur"),
        weight: 2,
        fillColor: relasjonsfarge,
        fillOpacity: 1,
        interactive: false,
      }).addTo(gruppe);
      merke(mellom(fra, til), relasjon.navn, "gh-rel", "midt", relasjonsfarge);
    }

    const kjedefarge = farge(SIKTELINJESTIL.variabel);
    for (const ledd of kjedeFor(scenario, valgtId)) {
      const { observasjon } = ledd;
      const fra = midtpunkt(observasjon.observertFraPosisjon);
      merke(fra, ledd.kilde.etikett, "gh-rel", "over", kjedefarge);
      if (!observasjon.objektPosisjon) continue;
      const til = midtpunkt(observasjon.objektPosisjon);
      const kvalitet = observasjon.posisjonskvalitet ?? "ikkeSatt";
      const fremhevet = ledd.styrende || observasjon.identifikasjon.lokalId === valgtId;
      linjeMedKontur([fra, til], SIKTELINJESTIL, fremhevet ? 1.5 : 0);
      if (ledd.radius === 0) {
        L.marker(til, {
          icon: L.divIcon({
            className: "gh-ikon",
            iconSize: [0, 0],
          iconAnchor: [0, 0],
            html: `<div class="gh-m gh-spot-treff" style="--t:${kjedefarge}"><div class="gh-sikte"></div><div class="gh-under gh-merke gh-rel">${esc(
              kvalitet,
            )}</div></div>`,
          }),
          interactive: false,
          keyboard: false,
          zIndexOffset: 350,
        }).addTo(gruppe);
      } else if (ledd.radius !== null) {
        L.circle(til, {
          radius: ledd.radius,
          ...tilLeaflet(USIKKERHETSSTIL),
          interactive: false,
          className: "gh-spot-treff",
        }).addTo(gruppe);
        merke(
          [til[0] + ledd.radius / 111_320, til[1]],
          `${kvalitet} · ca. ${ledd.radius} m`,
          "gh-rel",
          "over",
          kjedefarge,
        );
      }
    }

    if (oversikt) {
      /* Svak ramme rundt delhendelsene i en sammensatt hendelse, utledet fra hendelsenes punkt. */
      for (const sammensatt of scenario.sammensatteHendelser) {
        const punkter = scenario.hendelser
          .filter((h) => sammensatt.hendelseIds.includes(h.identifikasjon.lokalId))
          .map((h) => tilSkjerm(tilLatLng(h.punkt.coordinates)));
        if (punkter.length < 2) continue;
        const kant = 58;
        const vest = Math.min(...punkter.map((p) => p.x)) - kant;
        const øst = Math.max(...punkter.map((p) => p.x)) + kant;
        const nord = Math.min(...punkter.map((p) => p.y)) - kant;
        const sør = Math.max(...punkter.map((p) => p.y)) + kant + 30;
        const valgt = sammensatt.identifikasjon.lokalId === valgtId;
        L.rectangle(
          L.latLngBounds(
            map.containerPointToLatLng([vest, sør]),
            map.containerPointToLatLng([øst, nord]),
          ),
          {
            color: farge("--primary"),
            weight: valgt ? 2.5 : 1.5,
            opacity: valgt ? 0.9 : 0.5,
            dashArray: "3 9",
            fill: false,
            interactive: false,
          },
        ).addTo(gruppe);
        const topp = map.containerPointToLatLng([(vest + øst) / 2, nord]);
        if (visEtikett(sammensatt.identifikasjon.lokalId))
          merke(
            [topp.lat, topp.lng],
            `Sammensatt hendelse · ${punkter.length} hendelser`,
            "",
            "over",
          );
      }
    }

    /* Hendelsessymbolene står alltid nøyaktig på `Hendelse.punkt`: de spres, klynges og forskyves aldri. */
    const hendelsesteder = scenario.hendelser.map((h) => ({
      id: h.identifikasjon.lokalId,
      ...tilSkjerm(tilLatLng(h.punkt.coordinates)),
    }));

    for (const hendelse of scenario.hendelser) {
      const id = hendelse.identifikasjon.lokalId;
      /* På taktisk nivå viker symbolet for skadested, bygg og tiltak; hendelsen står i toppbanneret. */
      const vises = spotpuls.has(id) || lyser.has(id) || id === visHendelsessymbol;
      if (hendelsessymbolSkjult(z, autoGeneralisering, vises)) continue;
      const posisjon = tilLatLng(hendelse.punkt.coordinates);
      const vurdering = vurderingFor(hendelse, perspektiv);
      const prioritetsfarge = PRIORITETSFARGE[vurdering?.prioritet ?? "ikkeSatt"];
      const øvelse = hendelse.øvelse ? "gh-ovelse" : "";
      const vurderingstekst = !vurdering
        ? `${VURDERINGSNAVN[perspektiv]}: ikke vurdert`
        : perspektiv === "felles"
          ? `/prioritet: ${etikett(PRIORITET_HENDELSE, vurdering.prioritet).toLowerCase()} · /kompleksitet: ${etikett(KOMPLEKSITET, vurdering.kompleksitet).toLowerCase()}`
          : `${VURDERINGSNAVN[perspektiv]}: prioritet ${etikett(PRIORITET_HENDELSE, vurdering.prioritet).toLowerCase()}, ${etikett(KOMPLEKSITET, vurdering.kompleksitet).toLowerCase()}`;
      /* Uten fast etikett beholder en øvelse det korte merket: øvelser skal alltid varsles tydelig. */
      const kortØvelse = hendelse.øvelse ? `<div class="gh-etikett gh-ovelse">ØVELSE</div>` : "";
      const navn = visEtikett(id)
        ? `<div class="gh-etikett ${øvelse}">${klippHtml(hendelse.betegnelse ?? "")}</div>`
        : kortØvelse;

      /* På oversiktsnivå får hendelsen en teller; står hendelsene tett, vises den kompakt uten navn. */
      let under = navn;
      let oppsummering = "";
      if (oversikt) {
        const sted = hendelsesteder.find((h) => h.id === id);
        const tett = sted ? hendelserStårTett(sted, hendelsesteder) : false;
        const tall = hendelsestall(scenario, id);
        oppsummering = hendelsesoppsummering(scenario, id);
        const teller = !oppsummering
          ? ""
          : tett
            ? `<div class="gh-teller"><i class="gh-form-firkant"></i>${tall.tiltak}<i class="gh-form-sirkel"></i>${tall.ressurser}</div>`
            : `<div class="gh-teller">${esc(oppsummering)}</div>`;
        under = `${tett ? kortØvelse : navn}${teller}`;
      }

      const tittel = `${tittelFor(id)} · ${vurderingstekst}${
        oversikt ? `${oppsummering ? ` · ${oppsummering}` : ""} – klikk for å zoome inn` : ""
      }`;
      /* På oversiktsnivå pakkes detaljene ut ved å fly inn til hendelsen. */
      const flyInn = () => {
        if (oversikt) map.flyTo(posisjon, HENDELSE_INNZOOM, { duration: 0.9 });
      };
      symbol(
        id,
        posisjon,
        symbolHtml({ ...hendelsesnøkkel(hendelse), size: 46, kant: `var(${prioritetsfarge})` }),
        tittel,
        { z: 1000 },
      ).on("click", flyInn);

      /* Navnet er en egen markør under alle symboler, slik at det aldri dekker en ressurs eller klynge. */
      const navnemarkør = L.marker(posisjon, {
        icon: L.divIcon({
          className: "gh-ikon",
          iconSize: [0, 0],
          iconAnchor: [0, 0],
          html: `<div class="gh-m gh-navn ${treffklasse(id)}"><div class="gh-navn-plass"></div><div class="gh-under gh-stabel">${under}</div></div>`,
        }),
        zIndexOffset: -3000,
        bubblingMouseEvents: false,
        keyboard: false,
      }).addTo(gruppe);
      koble(navnemarkør, id, tittel);
      navnemarkør.on("click", flyInn);
    }

    /* Skjema-røntgen: én UML-etikett ved det valgte objektet, ikke over hele kartet. */
    const valgt = xray && valgtId ? register.get(valgtId) : undefined;
    const valgtEntitet = valgt ? finnEntitet(valgt.klasse) : undefined;
    const [valgtGeometri] = valgt?.geometrier ?? [];
    if (valgt && valgtEntitet && valgtGeometri) {
      L.marker(midtpunkt(valgtGeometri), {
        icon: L.divIcon({
          className: "gh-ikon",
          iconSize: [0, 0],
          iconAnchor: [0, 0],
          html: `<div class="gh-m gh-spot-treff"><div class="gh-xray-etikett" style="--pk:var(${
            PAKKEFARGE[valgtEntitet.pakke]
          })">«${valgtEntitet.type}» ${esc(valgtEntitet.umlName)}</div></div>`,
        }),
        interactive: false,
        keyboard: false,
        zIndexOffset: 6000,
      }).addTo(gruppe);
    }

    /* Spotlight fra datamodellen: pulserende kontur rundt flater og linjer, ring rundt punkter. */
    for (const id of spotlight?.ider ?? []) {
      const oppføring = register.get(id);
      if (!oppføring) continue;
      const aktiv = id === spotlight?.aktivId;
      const spotfarge = farge(aktiv ? "--spot-aktiv" : "--spot");
      const erHendelse = oppføring.hendelseId === null && oppføring.lag === null;
      for (const geometri of oppføring.geometrier) {
        /* Punktsymboler pulserer i sin egen form; ringen brukes bare når symbolet ikke er tegnet. */
        if (geometri.type === "Point" && tegnet.has(id)) continue;
        if (geometri.type === "Point") {
          L.marker(tilLatLng(geometri.coordinates), {
            icon: L.divIcon({
              className: "gh-ikon",
              iconSize: [0, 0],
          iconAnchor: [0, 0],
              html: `<div class="gh-m gh-spot-treff"><div class="gh-spot-ring ${
                aktiv ? "gh-spot-aktiv" : ""
              }" style="--d:${erHendelse ? 78 : 62}px"></div></div>`,
            }),
            interactive: false,
            keyboard: false,
            zIndexOffset: 4000,
          }).addTo(gruppe);
        } else if (geometri.type === "Polygon" || geometri.type === "LineString") {
          const punkter =
            geometri.type === "Polygon"
              ? (geometri.coordinates[0] ?? []).map(tilLatLng)
              : geometri.coordinates.map(tilLatLng);
          const valg: L.PolylineOptions = {
            color: spotfarge,
            weight: aktiv ? 4.5 : 3.5,
            fill: false,
            interactive: false,
            className: "gh-spot-treff gh-spot-kontur",
          };
          (geometri.type === "Polygon" ? L.polygon(punkter, valg) : L.polyline(punkter, valg)).addTo(
            gruppe,
          );
        }
      }
    }
  }, [
    scenario,
    register,
    lag,
    perspektiv,
    tidssteg,
    fremhevEgenEtat,
    valgtId,
    zoom,
    autoGeneralisering,
    spotlight,
    visHendelsessymbol,
    arkiverte,
    xray,
    labelMode,
    symbolversjon,
    mørktKart,
  ]);

  return (
    <div
      ref={beholder}
      className="h-full w-full"
      role="application"
      aria-label="Kart over situasjonsbildet"
    />
  );
}
