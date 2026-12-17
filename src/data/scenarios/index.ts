import type * as GeoJSON from "geojson";
import type { Værmodus } from "@/services/weatherService";
import type { Scenario } from "@/types/geografiskeHendelser";
import { DRAMMEN_NAVNEROM, drammenScenario } from "./drammenScenario";
import { DROBAK_NAVNEROM, drobakScenario } from "./drobakScenario";
import { OSLO_NAVNEROM, osloScenario } from "./osloScenario";
import { NAVNEROM as RINGERIKE_NAVNEROM, ringerikeScenario } from "./ringerikeScenario";

export { SCENARIOTID } from "./hjelpere";

export type ScenarioData = Scenario;

export type ScenarioId = "ringerike" | "drammen" | "drobak" | "oslo";

/** Et komplett, uavhengig scenariosett slik scenariovelgeren tilbyr det. */
export interface ScenarioSet {
  id: ScenarioId;
  name: string;
  shortLabel: string;
  /** Ett ord for scenario-brikkene i symboldekningen, f.eks. «Drøbak». */
  chipLabel: string;
  region: string;
  description: string;
  /** Kartets utgangspunkt: [breddegrad, lengdegrad]. */
  center: [lat: number, lng: number];
  defaultZoom: number;
  defaultWeatherMode: Værmodus;
  /** Stedet live vær hentes for og nedbørscellen tegnes rundt. */
  weatherPlace: { navn: string; breddegrad: number; lengdegrad: number };
  /** Navnerommet nye objekter i scenariet får i identifikasjonen. */
  navnerom: string;
  /** Utgangspunktet. Endres aldri; appen arbeider på en kopi fra `ferskKopi`. */
  data: ScenarioData;
}

export const SCENARIOSETT: readonly ScenarioSet[] = [
  {
    id: "ringerike",
    name: "Ringerike – Skogbrann, togavsporing & PLIVO-øvelse",
    shortLabel: "Ringerike · Skogbrann & tog",
    chipLabel: "Ringerike",
    region: "Ringerike",
    description: "Tørke og skogbrann på Eggemoen, togavsporing ved Hval og samvirkeøvelse i Hvalsmoen leir.",
    center: [60.189, 10.295],
    defaultZoom: 12,
    defaultWeatherMode: "tørke",
    weatherPlace: { navn: "Hønefoss", breddegrad: 60.189, lengdegrad: 10.295 },
    navnerom: RINGERIKE_NAVNEROM,
    data: ringerikeScenario,
  },
  {
    id: "drammen",
    name: "Drammen & Lier – Storflom, skred & Brann/Sivilforsvar-samvirke",
    shortLabel: "Drammen · Flom & skred",
    chipLabel: "Drammen",
    region: "Drammen og Lier",
    description: "Storflom i Drammenselva, kvikkleireskred ved Lierelva og industribrann på Holmen.",
    center: [59.744, 10.22],
    defaultZoom: 13,
    defaultWeatherMode: "styrtregn",
    weatherPlace: { navn: "Drammen", breddegrad: 59.744, lengdegrad: 10.22 },
    navnerom: DRAMMEN_NAVNEROM,
    data: drammenScenario,
  },
  {
    id: "drobak",
    name: "Oslofjorden & Drøbak – Sjøredning, vann, CBRNE & HRS",
    shortLabel: "Drøbak · Sjøredning & CBRNE",
    chipLabel: "Drøbak",
    region: "Drøbaksundet",
    description: "Skipskollisjon ved Oscarsborg med personer i vannet, kjemikalielekkasje og savnet dykker.",
    center: [59.67, 10.614],
    defaultZoom: 13,
    defaultWeatherMode: "styrtregn",
    weatherPlace: { navn: "Drøbak", breddegrad: 59.67, lengdegrad: 10.614 },
    navnerom: DROBAK_NAVNEROM,
    data: drobakScenario,
  },
  {
    id: "oslo",
    name: "Oslo sentrum & Holmenkollen – Tunnel, Sikkerhet, VIP & Planlagt hendelse",
    shortLabel: "Oslo · Tunnel, sikkerhet & VIP",
    chipLabel: "Oslo",
    region: "Oslo sentrum og Holmenkollen",
    description: "Statsbesøk og stordemonstrasjon, fire tunnelhendelser, bombetrussel på Oslo S og skred ved Holmenkollen.",
    center: [59.914, 10.745],
    defaultZoom: 13,
    defaultWeatherMode: "tørke",
    weatherPlace: { navn: "Oslo", breddegrad: 59.914, lengdegrad: 10.745 },
    navnerom: OSLO_NAVNEROM,
    data: osloScenario,
  },
];

export const STANDARD_SCENARIO: ScenarioId = "ringerike";

const FØRSTE = SCENARIOSETT[0]!;

export const scenariosett = (id: ScenarioId): ScenarioSet =>
  SCENARIOSETT.find((sett) => sett.id === id) ?? FØRSTE;

/** En fersk, uavhengig kopi av settets utgangspunkt. */
export const ferskKopi = (id: ScenarioId): ScenarioData => structuredClone(scenariosett(id).data);

/** Settet etter (retning 1) eller før (retning -1) dette i velgeren; listen går i ring. */
export function nabosett(id: ScenarioId, retning: 1 | -1): ScenarioSet {
  const indeks = SCENARIOSETT.findIndex((sett) => sett.id === id);
  const neste = (indeks + retning + SCENARIOSETT.length) % SCENARIOSETT.length;
  return SCENARIOSETT[neste] ?? FØRSTE;
}

/** Tallene velgeren viser for hvert sett. */
export const settstørrelse = (sett: ScenarioSet) => ({
  hendelser: sett.data.hendelser.length,
  ressurser: sett.data.ressurser.length,
});

/** Sentrum for nedbørscellen i kartet: [lengdegrad, breddegrad]. */
export const nedbørssentrumFor = (sett: ScenarioSet): GeoJSON.Position => [
  sett.weatherPlace.lengdegrad,
  sett.weatherPlace.breddegrad,
];
