import { useEffect, useRef } from "react";
import type * as GeoJSON from "geojson";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

import { FARGEKODE_BYGG, KOMPLEKSITET, PRIORITET_HENDELSE, etikett, finnKodeverdi } from "@/data/codelists";
import { SCENARIOTID } from "@/data/ringerikeScenario";
import {
  AKTØRFARGE,
  BYGGFARGE,
  PRIORITETSFARGE,
  TILGJENGELIGHETSFARGE,
  VURDERINGSNAVN,
  alleKoordinater,
  fokusgeometrier,
  hendelsestype,
  vurderingFor,
  type BakgrunnId,
  type Lagvalg,
  type Perspektiv,
  type Register,
} from "@/lib/situasjonsbilde";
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
  Tiltakslokasjon,
  TypeFaresone,
  TypeTiltakslokasjon,
} from "@/types/geografiskeHendelser";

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

const SENTRUM: L.LatLngTuple = [60.189, 10.295];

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

const esc = (tekst: string) =>
  tekst.replace(/[&<>"']/g, (tegn) => `&#${tegn.charCodeAt(0)};`);

const TILTAKSKODE: Partial<Record<TypeTiltakslokasjon, string>> = {
  innsatsledersKO: "KO",
  kommandoplass: "KP",
  helikopterlandingsplass: "H",
  triage: "TRI",
  helsehjelp: "✚",
  leveringssted: "LEV",
  oppmøtested: "OPP",
  evakueringspunkt: "EVP",
  møtepunkt: "MP",
  kontrollpunkt: "KTR",
  samleplass: "SAM",
  depot: "DEP",
  avsperring: "✕",
};

const SONEFARGE: Record<TypeFaresone, string> = {
  rødSone: "--sone-rod",
  gulSone: "--sone-gul",
  grønnSone: "--sone-gronn",
};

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
function etikettsted(geometri: GeoJSON.Geometry, timer: number | null | "nå"): { posisjon: L.LatLngTuple; anker: Anker } {
  const koordinater = alleKoordinater(geometri);
  const ytterst = (verdi: (c: GeoJSON.Position) => number) =>
    tilLatLng(koordinater.reduce((beste, c) => (verdi(c) > verdi(beste) ? c : beste), koordinater[0] ?? [0, 0]));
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

interface KartProps {
  scenario: Scenario;
  register: Register;
  lag: Lagvalg;
  perspektiv: Perspektiv;
  bakgrunn: BakgrunnId;
  tidssteg: Tidssteg;
  fremhevEgenEtat: boolean;
  valgtId: string | null;
  fokus: { id: string; n: number } | null;
  onVelg: (id: string) => void;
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
  onVelg,
}: KartProps) {
  const beholder = useRef<HTMLDivElement>(null);
  const kart = useRef<L.Map | null>(null);
  const tegnelag = useRef<L.LayerGroup | null>(null);
  const zoomer = useRef(false);
  const velg = useRef(onVelg);
  velg.current = onVelg;

  useEffect(() => {
    const element = beholder.current;
    if (!element) return;
    const map = L.map(element, { center: SENTRUM, zoom: 12, zoomControl: false, minZoom: 8, maxZoom: 18 });
    L.control.zoom({ position: "bottomright", zoomInTitle: "Zoom inn", zoomOutTitle: "Zoom ut" }).addTo(map);
    L.control.scale({ imperial: false, position: "bottomleft" }).addTo(map);
    tegnelag.current = L.layerGroup().addTo(map);
    kart.current = map;

    const oppdaterZoomklasser = () => {
      const zoom = map.getZoom();
      element.classList.toggle("gh-z13", zoom >= 13);
      element.classList.toggle("gh-z16", zoom >= 16);
    };
    oppdaterZoomklasser();
    map.on("zoomanim", () => {
      zoomer.current = true;
    });
    map.on("zoomend", () => {
      zoomer.current = false;
      oppdaterZoomklasser();
    });

    const størrelse = new ResizeObserver(() => map.invalidateSize());
    størrelse.observe(element);

    return () => {
      størrelse.disconnect();
      map.remove();
      kart.current = null;
      tegnelag.current = null;
    };
  }, []);

  useEffect(() => {
    const map = kart.current;
    if (!map) return;
    const fliser = lagBakgrunn(bakgrunn).addTo(map);
    return () => {
      fliser.remove();
    };
  }, [bakgrunn]);

  useEffect(() => {
    const map = kart.current;
    if (!map || !fokus) return;
    const koordinater = fokusgeometrier(register, fokus.id).flatMap(alleKoordinater).map(tilLatLng);
    if (koordinater.length === 0) return;
    const tilpass = () =>
      map.fitBounds(L.latLngBounds(koordinater), { padding: [70, 70], maxZoom: koordinater.length === 1 ? 16 : 18 });
    /* Leaflet forkaster nye utsnitt mens en zoomanimasjon pågår, så vi venter til den er ferdig. */
    if (zoomer.current) map.once("zoomend", tilpass);
    else tilpass();
    return () => {
      map.off("zoomend", tilpass);
    };
  }, [fokus, register]);

  useEffect(() => {
    const gruppe = tegnelag.current;
    if (!gruppe) return;
    gruppe.clearLayers();

    const stiler = getComputedStyle(document.documentElement);
    const farge = (variabel: string) => stiler.getPropertyValue(variabel).trim();
    const fremhever = fremhevEgenEtat && perspektiv !== "felles";
    const dempet = (aktør: Aktør) => fremhever && aktør !== perspektiv;
    const egen = (aktør: Aktør) => fremhever && aktør === perspektiv;
    const etatvalg = (aktør: Aktør) => ({ styrke: dempet(aktør) ? 0.35 : 1, fremhevet: egen(aktør) });

    const koble = (lag: L.Layer, id: string, tittel: string) => {
      lag.bindTooltip(tittel, { sticky: true, className: "gh-tooltip", direction: "top", offset: [0, -8] });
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
        }).addTo(gruppe);
      }
      const styrke = valg.styrke ?? 1;
      const form = lagForm({
        bubblingMouseEvents: false,
        ...stil,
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
      valg: { dempet?: boolean; egen?: boolean; z?: number; dx?: number } = {},
    ) => {
      const klasser = [
        "gh-m",
        id === valgtId ? "gh-valgt" : "",
        valg.dempet ? "gh-dempet" : "",
        valg.egen ? "gh-egen" : "",
      ].join(" ");
      const markør = L.marker(posisjon, {
        icon: L.divIcon({
          className: "gh-ikon",
          iconSize: [0, 0],
          html: `<div class="${klasser}" style="--dx:${valg.dx ?? 0}px">${html}</div>`,
        }),
        zIndexOffset: (valg.z ?? 0) + (id === valgtId ? 5000 : 0),
        bubblingMouseEvents: false,
        keyboard: false,
      }).addTo(gruppe);
      koble(markør, id, tittel);
    };

    const merke = (
      posisjon: L.LatLngTuple,
      tekst: string,
      zoomklasse: "" | "gh-merke-z13" | "gh-merke-z16" | "gh-tid",
      anker: Anker = "midt",
      kantfarge = "",
    ) => {
      L.marker(posisjon, {
        icon: L.divIcon({
          className: "gh-ikon",
          iconSize: [0, 0],
          html: `<div class="gh-m gh-anker-${anker}"><div class="gh-merke ${zoomklasse}" style="${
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
      return oppføring.undertittel ? `${oppføring.tittel} – ${oppføring.undertittel}` : oppføring.tittel;
    };

    const nåStyrke = nåsituasjonDempet(tidssteg) ? 0.45 : 1;
    const visNåEtiketter = tidssteg === "alle" && lag.framskrivning;

    const prognose = (estimertTidspunkt: string | undefined) => {
      const timer = timerFram(estimertTidspunkt, SCENARIOTID);
      const synlighet: Synlighet = lag.framskrivning ? framskrivningssynlighet(timer, tidssteg) : "skjult";
      return { timer, synlighet, etikett: tidsetikett(timer) };
    };

    const prognosestil = (synlighet: Synlighet, linjefarge: string, vekt: number): L.PathOptions =>
      synlighet === "tydelig"
        ? { color: linjefarge, weight: vekt, dashArray: "12 8", fillOpacity: 0.07 }
        : { color: linjefarge, weight: Math.max(1.5, vekt - 2), dashArray: "3 9", opacity: 0.65, fillOpacity: 0.02 };

    const tidsmerke = (geometri: GeoJSON.Geometry, timer: number | null | "nå", tekst: string, kantfarge: string) => {
      const sted = etikettsted(geometri, timer);
      merke(sted.posisjon, tekst, "gh-tid", sted.anker, kantfarge);
    };

    /* Flater tegnes fra størst til minst, slik at de minste alltid kan klikkes. */

    const tegnOmråder = (
      områder: readonly (Hendelsesområde | Innsatsområde)[],
      navn: string,
      variabel: string,
      vekt: number,
      fyll: number,
      visNå: boolean,
    ) => {
      const linjefarge = farge(variabel);
      for (const område of områder) {
        const framskrivninger = område.scenario
          .map((f) => ({ f, ...prognose(f.estimertTidspunkt) }))
          .filter((p) => p.synlighet !== "skjult")
          .sort((a, b) => (b.timer ?? 0) - (a.timer ?? 0));
        for (const { f, timer, synlighet, etikett: tid } of framskrivninger) {
          const id = f.identifikasjon.lokalId;
          flateEllerLinje(id, f.flate, prognosestil(synlighet, linjefarge, vekt + 0.5), `${tittelFor(id)} (${tid})`);
          tidsmerke(f.flate, timer, `${navn} ${tid}`, linjefarge);
        }
        if (!visNå) continue;
        const id = område.identifikasjon.lokalId;
        flateEllerLinje(id, område.flate, { color: linjefarge, weight: vekt, fillOpacity: fyll }, tittelFor(id), {
          styrke: nåStyrke,
        });
        if (visNåEtiketter && område.scenario.length > 0) tidsmerke(område.flate, "nå", `${navn} · Nå`, linjefarge);
      }
    };

    tegnOmråder(scenario.hendelsesområder, "Hendelsesområde", "--kart-hendelsesomrade", 2.5, 0.08, lag.hendelsesområde);
    tegnOmråder(scenario.innsatsområder, "Innsatsområde", "--kart-innsatsomrade", 3, 0.07, lag.innsatsområde);

    const tiltaksstil = (tiltak: Tiltakslokasjon): L.PathOptions => {
      switch (tiltak.type) {
        case "faresone":
          return {
            color: farge(SONEFARGE[tiltak.typeFaresone ?? "rødSone"]),
            weight: 3,
            fillOpacity: tiltak.typeFaresone === "gulSone" ? 0.16 : 0.2,
          };
        case "begrensningslinjeVåt":
          return { color: farge("--kart-vann"), weight: 6 };
        case "begrensningslinjeTørr":
          return { color: farge("--kart-brent"), weight: 6, dashArray: "14 8" };
        case "vannbombing":
          return { color: farge("--kart-vann"), weight: 2.5, dashArray: "6 6", fillOpacity: 0.28 };
        case "sikkerRute":
          return { color: farge("--kart-rute"), weight: 6 };
        case "kjørerute":
          return {
            color: farge("--kart-kjorerute"),
            weight: 6,
            ...(tiltak.typeRute === "enveis" ? { dashArray: "16 9" } : {}),
          };
        case "avsperring":
          return { color: farge("--sone-rod"), weight: 8, dashArray: "5 7", lineCap: "butt" };
        case "søketeigsone":
          return { color: farge("--kart-sok"), weight: 3, dashArray: "9 6", fillOpacity: 0.12 };
        default:
          return { color: farge(AKTØRFARGE[tiltak.aktør]), weight: 3, fillOpacity: 0.15 };
      }
    };

    const tiltakEtterStørrelse = [...scenario.tiltakslokasjoner].sort(
      (a, b) => (a.typeFaresone === "gulSone" ? 0 : 1) - (b.typeFaresone === "gulSone" ? 0 : 1),
    );

    if (lag.tiltak) {
      for (const tiltak of tiltakEtterStørrelse) {
        if (tiltak.posisjon.type !== "Polygon") continue;
        flateEllerLinje(
          tiltak.identifikasjon.lokalId,
          tiltak.posisjon,
          tiltaksstil(tiltak),
          tittelFor(tiltak.identifikasjon.lokalId),
          etatvalg(tiltak.aktør),
        );
      }
    }

    if (lag.skadested) {
      for (const skadested of scenario.skadesteder) {
        const id = skadested.identifikasjon.lokalId;
        const stil: L.PathOptions =
          skadested.typeSkadested === "brentOmråde"
            ? { color: farge("--kart-brent"), weight: 2, fillOpacity: 0.6 }
            : skadested.typeSkadested === "brannfront"
              ? { color: farge("--kart-brannfront"), weight: 7 }
              : skadested.typeSkadested === "aktivtBrannområde"
                ? { color: farge("--kart-brann"), weight: 2, fillOpacity: 0.5 }
                : { color: farge("--prio-hoy"), weight: 3, fillOpacity: 0.3 };
        flateEllerLinje(id, skadested.sted, stil, tittelFor(id), { styrke: nåStyrke });
        if (visNåEtiketter && skadested.framskriving.length > 0) {
          tidsmerke(skadested.sted, "nå", `${register.get(id)?.tittel ?? "Skadested"} · Nå`, stil.color ?? "");
        }
      }
    }

    for (const skadested of scenario.skadesteder) {
      const navn = register.get(skadested.identifikasjon.lokalId)?.tittel ?? "Skadested";
      for (const f of skadested.framskriving) {
        const { timer, synlighet, etikett: tid } = prognose(f.estimertTidspunkt);
        if (synlighet === "skjult") continue;
        const id = f.identifikasjon.lokalId;
        const linjefarge = farge(timer !== null && timer <= 1 ? "--kart-prognose-1t" : "--kart-prognose-3t");
        const stil = prognosestil(synlighet, linjefarge, 5);
        if (f.sted.type === "LineString") {
          L.polyline(f.sted.coordinates.map(tilLatLng), {
            color: farge("--kart-kontur"),
            weight: (stil.weight ?? 3) + 3,
            opacity: synlighet === "tydelig" ? 0.85 : 0.45,
            interactive: false,
          }).addTo(gruppe);
        }
        flateEllerLinje(id, f.sted, stil, `${tittelFor(id)} (${tid})`);
        tidsmerke(f.sted, timer, `${navn} ${tid}`, linjefarge);
      }
    }

    if (lag.synsfelt) {
      for (const ressurs of scenario.ressurser) {
        if (ressurs.ressursType !== "Drone" || !ressurs.synsfelt) continue;
        flateEllerLinje(
          ressurs.identifikasjon.lokalId,
          ressurs.synsfelt,
          { color: farge("--kart-drone"), weight: 2, fillOpacity: 0.32 },
          `Synsfelt ${ressurs.ressursID}`,
          etatvalg(ressurs.aktør),
        );
      }
    }

    if (lag.referansesystem) {
      for (const system of scenario.lokaleReferansesystemer) {
        const id = system.identifikasjon.lokalId;
        if (system.typeReferansesystem === "rutenett") {
          system.referanseruter.forEach((rute, indeks) => {
            const kolonne = Math.floor(indeks / 3);
            const rad = indeks % 3;
            flateEllerLinje(
              id,
              rute.posisjon,
              {
                color: farge("--kart-rutenett"),
                weight: 1.5,
                fillOpacity: (kolonne + rad) % 2 === 0 ? 0.26 : 0.04,
              },
              `${system.navn} · rute ${rute.referanse}`,
            );
            merke(midtpunkt(rute.posisjon), rute.referanse, "gh-merke-z13");
          });
        } else {
          for (const side of system.fargekodeBygg) {
            const farger = BYGGFARGE[side.bygningsSide];
            const sidenavn = `${etikett(FARGEKODE_BYGG, side.bygningsSide).toUpperCase()} · ${
              finnKodeverdi(FARGEKODE_BYGG, side.bygningsSide)?.definisjon.replace(".", "") ?? ""
            }`;
            flateEllerLinje(id, side.posisjon, { color: farge(farger.kant), weight: 10, lineCap: "butt" }, sidenavn);
            flateEllerLinje(id, side.posisjon, { color: farge(farger.farge), weight: 6, lineCap: "butt" }, sidenavn);
            merke(midtpunkt(side.posisjon), sidenavn, "gh-merke-z16", BYGGANKER[side.bygningsSide]);
          }
          const midt = midtpunkt({
            type: "MultiPoint",
            coordinates: system.fargekodeBygg.flatMap((side) => side.posisjon.coordinates),
          });
          symbol(id, midt, `<div class="gh-merke gh-merke-z13 gh-skjul-z16">▦ Fargekode bygg</div>`, system.navn, { z: -50 });
        }
      }
    }

    if (lag.tiltak) {
      for (const tiltak of tiltakEtterStørrelse) {
        const id = tiltak.identifikasjon.lokalId;
        if (tiltak.posisjon.type === "LineString") {
          flateEllerLinje(id, tiltak.posisjon, tiltaksstil(tiltak), tittelFor(id), etatvalg(tiltak.aktør));
        }
      }
    }

    if (lag.kontekst) {
      for (const kontekst of scenario.kontekster) {
        const id = kontekst.identifikasjon.lokalId;
        if (kontekst.posisjon.type === "Point") continue;
        flateEllerLinje(
          id,
          kontekst.posisjon,
          { color: farge("--kart-kontekst"), weight: 5, dashArray: "2 9", fillOpacity: 0.15 },
          tittelFor(id),
          etatvalg(kontekst.aktør),
        );
        symbol(id, midtpunkt(kontekst.posisjon), `<div class="gh-kontekst"><span>ϟ</span></div>`, tittelFor(id), {
          dempet: dempet(kontekst.aktør),
          egen: egen(kontekst.aktør),
        });
      }
    }

    if (lag.objekter) {
      for (const observasjon of scenario.observasjoner) {
        const id = observasjon.identifikasjon.lokalId;
        const fra = midtpunkt(observasjon.observertFraPosisjon);
        if (observasjon.objektPosisjon) {
          L.polyline([fra, midtpunkt(observasjon.objektPosisjon)], {
            color: farge("--kart-objekt"),
            weight: id === valgtId ? 4 : 2,
            dashArray: "3 6",
            interactive: false,
          }).addTo(gruppe);
        }
        symbol(id, fra, `<div class="gh-observasjon"></div>`, tittelFor(id), { z: 100 });
      }
    }

    if (lag.kontekst) {
      for (const kontekst of scenario.kontekster) {
        if (kontekst.posisjon.type !== "Point") continue;
        const id = kontekst.identifikasjon.lokalId;
        symbol(id, tilLatLng(kontekst.posisjon.coordinates), `<div class="gh-kontekst"><span>!</span></div>`, tittelFor(id), {
          dempet: dempet(kontekst.aktør),
          egen: egen(kontekst.aktør),
          z: 200,
        });
      }
    }

    if (lag.tiltak) {
      for (const tiltak of scenario.tiltakslokasjoner) {
        if (tiltak.posisjon.type !== "Point") continue;
        const id = tiltak.identifikasjon.lokalId;
        const kode = TILTAKSKODE[tiltak.type] ?? tiltak.type.slice(0, 3).toUpperCase();
        symbol(
          id,
          tilLatLng(tiltak.posisjon.coordinates),
          `<div class="gh-tiltak" style="--f:var(${AKTØRFARGE[tiltak.aktør]})">${esc(kode)}</div>`,
          tittelFor(id),
          { dempet: dempet(tiltak.aktør), egen: egen(tiltak.aktør), z: 300 },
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
        const bokstav = objekt.typeObjekt.slice(0, 1).toUpperCase();
        symbol(id, tilLatLng(objekt.posisjon.coordinates), `<div class="gh-objekt">${esc(bokstav)}</div>`, tittelFor(id), {
          z: 400,
          dx: nummer * 26,
        });
      }
    }

    if (lag.ressurser) {
      for (const ressurs of scenario.ressurser) {
        const id = ressurs.identifikasjon.lokalId;
        const fri = ressurs.hendelseId === null;
        symbol(
          id,
          tilLatLng(ressurs.posisjon.coordinates),
          `<div class="gh-ressurs ${fri ? "gh-fri" : ""}" style="--f:var(${AKTØRFARGE[ressurs.aktør]})">` +
            `<i class="gh-prikk" style="--p:var(${TILGJENGELIGHETSFARGE[ressurs.tilgjengelighetOps]})"></i>` +
            `<i class="gh-prikk" style="--p:var(${TILGJENGELIGHETSFARGE[ressurs.tilgjengelighetHendelse]})"></i>` +
            `<b>${esc(ressurs.ressursID)}</b></div>`,
          `${tittelFor(id)}${fri ? " (fri ressurs)" : ""}`,
          { dempet: dempet(ressurs.aktør), egen: egen(ressurs.aktør), z: 500 },
        );
      }
    }

    for (const hendelse of scenario.hendelser) {
      const id = hendelse.identifikasjon.lokalId;
      const vurdering = vurderingFor(hendelse, perspektiv);
      const prioritetsfarge = PRIORITETSFARGE[vurdering?.prioritet ?? "ikkeSatt"];
      const øvelse = hendelse.øvelse ? "gh-ovelse" : "";
      const vurderingstekst = !vurdering
        ? `${VURDERINGSNAVN[perspektiv]}: ikke vurdert`
        : perspektiv === "felles"
          ? `/prioritet: ${etikett(PRIORITET_HENDELSE, vurdering.prioritet).toLowerCase()} · /kompleksitet: ${etikett(KOMPLEKSITET, vurdering.kompleksitet).toLowerCase()}`
          : `${VURDERINGSNAVN[perspektiv]}: prioritet ${etikett(PRIORITET_HENDELSE, vurdering.prioritet).toLowerCase()}, ${etikett(KOMPLEKSITET, vurdering.kompleksitet).toLowerCase()}`;
      symbol(
        id,
        tilLatLng(hendelse.punkt.coordinates),
        `<div class="gh-hendelse ${øvelse}" style="--f:var(${prioritetsfarge})"><span>${hendelsestype(hendelse).bokstav}</span></div>` +
          `<div class="gh-etikett ${øvelse}">${esc(hendelse.betegnelse ?? "")}</div>`,
        `${tittelFor(id)} · ${vurderingstekst}`,
        { z: 1000 },
      );
    }
  }, [scenario, register, lag, perspektiv, tidssteg, fremhevEgenEtat, valgtId]);

  return <div ref={beholder} className="h-full w-full" role="application" aria-label="Kart over Ringerike" />;
}
