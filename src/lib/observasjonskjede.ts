import type * as GeoJSON from "geojson";
import type {
  Objekt,
  Observasjon,
  Observatør,
  Posisjonskvalitet,
  Ressurs,
  Scenario,
} from "@/types/geografiskeHendelser";
import { styrendeObservasjon } from "@/utils/schemaValidation";

/**
 * Radius i meter på usikkerhetsområdet kartet tegner for hver posisjonskvalitet.
 * 0 betyr eksakt posisjon (trådkors), null at kvaliteten ikke er angitt.
 */
export const USIKKERHETSRADIUS_M: Record<Posisjonskvalitet, number | null> = {
  eksakt: 0,
  eiendomAdresseKjentPunkt: 40,
  nabolagKvartal: 220,
  byTettsted: 1500,
  kommune: 10000,
  ikkeSatt: null,
};

const JORDRADIUS_M = 6_371_000;
const radianer = (grader: number) => (grader * Math.PI) / 180;

/** Avstand i meter mellom to posisjoner (lengdegrad, breddegrad). */
export function avstandMeter(a: GeoJSON.Position, b: GeoJSON.Position): number {
  const [lngA = 0, latA = 0] = a;
  const [lngB = 0, latB = 0] = b;
  const dLat = radianer(latB - latA);
  const dLng = radianer(lngB - lngA);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radianer(latA)) * Math.cos(radianer(latB)) * Math.sin(dLng / 2) ** 2;
  return 2 * JORDRADIUS_M * Math.asin(Math.sqrt(h));
}

/** Restriksjon XOR: kilden til en observasjon er enten en Observatør eller en Ressurs. */
export type Observasjonskilde =
  | { type: "Observatør"; etikett: string; observatør: Observatør | undefined }
  | { type: "Ressurs"; etikett: string; ressurs: Ressurs | undefined };

export function observasjonskilde(s: Scenario, observasjon: Observasjon): Observasjonskilde {
  if (observasjon.observertAvRessursId !== undefined) {
    const ressurs = s.ressurser.find(
      (r) => r.identifikasjon.lokalId === observasjon.observertAvRessursId,
    );
    return { type: "Ressurs", etikett: ressurs?.ressursID ?? "Ressurs", ressurs };
  }
  const observatør = s.observatører.find(
    (o) => o.identifikasjon.lokalId === observasjon.observatørId,
  );
  const rolle = observatør?.sensor
    ? "Sensor"
    : observatør?.OPSoperatør
      ? "OPS-operatør"
      : "Observatør";
  return {
    type: "Observatør",
    etikett: `${rolle} · ${observatør?.virksomhet ?? "publikum"}`,
    observatør,
  };
}

export const observasjonerFor = (s: Scenario, objekt: Objekt): Observasjon[] =>
  s.observasjoner.filter((o) => objekt.observasjonIds.includes(o.identifikasjon.lokalId));

export interface Kjedeledd {
  observasjon: Observasjon;
  kilde: Observasjonskilde;
  /** Observasjonen som styrer /posisjon og /posisjonskvalitet for minst ett av objektene. */
  styrende: boolean;
  radius: number | null;
}

function objekterFor(s: Scenario, valgtId: string): Objekt[] {
  const objekt = s.objekter.find((o) => o.identifikasjon.lokalId === valgtId);
  if (objekt) return [objekt];
  const gruppe = s.objektgrupper.find((g) => g.id === valgtId);
  if (gruppe) return s.objekter.filter((o) => gruppe.objektIds.includes(o.identifikasjon.lokalId));
  const observasjon = s.observasjoner.find((o) => o.identifikasjon.lokalId === valgtId);
  if (observasjon)
    return s.objekter.filter((o) => observasjon.objektIds.includes(o.identifikasjon.lokalId));
  return [];
}

/**
 * Observasjonskjeden kartet tegner for valgt Objekt, Objektgruppe eller Observasjon:
 * alle observasjoner av de aktuelle objektene, med kilde og usikkerhetsradius.
 */
export function kjedeFor(s: Scenario, valgtId: string | null): Kjedeledd[] {
  if (!valgtId) return [];
  const ledd = new Map<string, Kjedeledd>();
  for (const objekt of objekterFor(s, valgtId)) {
    const egne = observasjonerFor(s, objekt);
    const styrende = styrendeObservasjon(egne);
    for (const observasjon of egne) {
      const id = observasjon.identifikasjon.lokalId;
      const erStyrende = observasjon === styrende;
      const eksisterende = ledd.get(id);
      if (eksisterende) {
        eksisterende.styrende ||= erStyrende;
        continue;
      }
      ledd.set(id, {
        observasjon,
        kilde: observasjonskilde(s, observasjon),
        styrende: erStyrende,
        radius: USIKKERHETSRADIUS_M[observasjon.posisjonskvalitet ?? "ikkeSatt"],
      });
    }
  }
  return [...ledd.values()];
}
