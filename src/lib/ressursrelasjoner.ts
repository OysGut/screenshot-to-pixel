import type * as GeoJSON from "geojson";
import type {
  Drone,
  Personell,
  Ressurs,
  Scenario,
  Tiltakslokasjon,
  Transportmiddel,
} from "@/types/geografiskeHendelser";

export interface Ressursrelasjoner {
  /** Personell → Transportmiddel (0..1). */
  transportmiddel: Transportmiddel | null;
  /** Transportmiddel ← Personell (invers relasjon). */
  personellOmBord: Personell[];
  /** Drone → droneoperatør (0..1). */
  droneoperatør: Personell | null;
  /** Personell ← Drone, der personellet er droneoperatør (invers relasjon). */
  droner: Drone[];
  tiltakslokasjoner: Tiltakslokasjon[];
}

const erPersonell = (r: Ressurs): r is Personell => r.ressursType === "Personell";
const erDrone = (r: Ressurs): r is Drone => r.ressursType === "Drone";
const erTransportmiddel = (r: Ressurs): r is Transportmiddel => r.ressursType === "Transportmiddel";

/** Alle relasjoner en ressurs har til andre ressurser og til tiltakslokasjoner, i begge retninger. */
export function ressursrelasjoner(s: Scenario, ressurs: Ressurs): Ressursrelasjoner {
  const id = ressurs.identifikasjon.lokalId;
  const finn = (søktId: string | undefined) =>
    s.ressurser.find((r) => r.identifikasjon.lokalId === søktId);
  const transportmiddel = erPersonell(ressurs) ? finn(ressurs.transportmiddelId) : undefined;
  const droneoperatør = erDrone(ressurs) ? finn(ressurs.droneoperatørId) : undefined;
  return {
    transportmiddel: transportmiddel && erTransportmiddel(transportmiddel) ? transportmiddel : null,
    personellOmBord: erTransportmiddel(ressurs)
      ? s.ressurser.filter(erPersonell).filter((p) => p.transportmiddelId === id)
      : [],
    droneoperatør: droneoperatør && erPersonell(droneoperatør) ? droneoperatør : null,
    droner: erPersonell(ressurs)
      ? s.ressurser.filter(erDrone).filter((d) => d.droneoperatørId === id)
      : [],
    tiltakslokasjoner: s.tiltakslokasjoner.filter((t) =>
      ressurs.tiltakslokasjonIds.includes(t.identifikasjon.lokalId),
    ),
  };
}

export interface Relasjonslinje {
  målId: string;
  /** Rollenavnet på relasjonen, slik det står i applikasjonsskjemaet. */
  navn: string;
  fra: GeoJSON.Geometry;
  til: GeoJSON.Geometry;
}

const finnRessurs = (s: Scenario, id: string | null) =>
  id ? s.ressurser.find((r) => r.identifikasjon.lokalId === id) : undefined;

/** Linjene kartet tegner fra valgt ressurs til ressursene og tiltakslokasjonene den er knyttet til. */
export function relasjonslinjer(s: Scenario, valgtId: string | null): Relasjonslinje[] {
  const ressurs = finnRessurs(s, valgtId);
  if (!ressurs) return [];
  const r = ressursrelasjoner(s, ressurs);
  const tilRessurs = (mål: Ressurs, navn: string): Relasjonslinje => ({
    målId: mål.identifikasjon.lokalId,
    navn,
    fra: ressurs.posisjon,
    til: mål.posisjon,
  });
  return [
    ...(r.transportmiddel ? [tilRessurs(r.transportmiddel, "transportmiddel")] : []),
    ...r.personellOmBord.map((p) => tilRessurs(p, "personell")),
    ...(r.droneoperatør ? [tilRessurs(r.droneoperatør, "droneoperatør")] : []),
    ...r.droner.map((d) => tilRessurs(d, "drone")),
    ...r.tiltakslokasjoner.map((t) => ({
      målId: t.identifikasjon.lokalId,
      navn: "tiltakslokasjon",
      fra: ressurs.posisjon,
      til: t.posisjon,
    })),
  ];
}

/** Dronene som skal få synsfeltet fremhevet: valgt drone, eller dronene til valgt droneoperatør. */
export function fremhevedeSynsfelt(s: Scenario, valgtId: string | null): string[] {
  const ressurs = finnRessurs(s, valgtId);
  if (!ressurs) return [];
  if (erDrone(ressurs)) return ressurs.synsfelt ? [ressurs.identifikasjon.lokalId] : [];
  return ressursrelasjoner(s, ressurs)
    .droner.filter((d) => d.synsfelt)
    .map((d) => d.identifikasjon.lokalId);
}
