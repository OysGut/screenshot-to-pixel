import { useEffect, useState } from "react";
import type * as GeoJSON from "geojson";
import { SCENARIOTID } from "@/data/scenarios";
import type { Aktør, Hovedaktør, Scenario } from "@/types/geografiskeHendelser";
import {
  byggHendelse,
  byggObservasjon,
  byggTiltakslokasjon,
  geometriFraKlikk,
  geometritypeFor,
  nyeFellesegenskaper,
  tomtHendelsesutkast,
  tomtObservasjonsutkast,
  tomtTiltaksutkast,
  type Geometritype,
  type Hendelsesutkast,
  type Observasjonsutkast,
  type Tiltaksutkast,
} from "@/utils/registrering";
import { medHendelse, medObservasjon, medTiltakslokasjon } from "@/utils/schemaValidation";

export type Registreringsfane = "tiltak" | "observasjon" | "hendelse";

/** Feltet kartklikkene skal fylle ut. */
export type Plasseringsmål = "tiltak" | "objektPosisjon" | "observertFraPosisjon" | "punkt";

export interface Plassering {
  mål: Plasseringsmål;
  geometritype: Geometritype;
  punkter: GeoJSON.Position[];
}

interface Valg {
  scenario: Scenario;
  aktivHendelseId: string | null;
  aktør: Hovedaktør | null;
  /** Navnerommet til det aktive scenariosettet; nye objekter får det i identifikasjonen. */
  navnerom: string;
  /** Lagrer endringen i scenarioet og velger det nye objektet når det finnes i kartet. */
  onLagret: (oppdater: (s: Scenario) => Scenario, velgId: string, kvittering: string) => void;
}

const nyId = () => crypto.randomUUID();

/**
 * Tilstanden for registreringsflyten: de tre utkastene, hvilken fane som vises, og plasseringsmodus.
 * Utkastene lever her, slik at de overlever at skjemaet skjules mens brukeren klikker i kartet.
 */
export function useRegistrering({ scenario, aktivHendelseId, aktør, navnerom, onLagret }: Valg) {
  const førsteHendelse = scenario.hendelser[0]?.identifikasjon.lokalId ?? "";
  const standardaktør: Aktør = aktør ?? "politi";
  const nyttTiltak = () => tomtTiltaksutkast(aktivHendelseId ?? førsteHendelse, standardaktør);
  const nyObservasjon = () =>
    tomtObservasjonsutkast(
      scenario.objekter[0]?.identifikasjon.lokalId ?? "",
      aktivHendelseId ?? førsteHendelse,
      SCENARIOTID,
    );
  const nyHendelse = () => tomtHendelsesutkast(aktør ?? "politi");

  const [åpen, setÅpen] = useState(false);
  const [fane, setFane] = useState<Registreringsfane>("tiltak");
  const [tiltak, setTiltak] = useState<Tiltaksutkast>(nyttTiltak);
  const [observasjon, setObservasjon] = useState<Observasjonsutkast>(nyObservasjon);
  const [hendelse, setHendelse] = useState<Hendelsesutkast>(nyHendelse);
  const [plassering, setPlassering] = useState<Plassering | null>(null);

  const åpne = () => {
    /* Et urørt tiltaksutkast følger hendelsen som er aktiv når skjemaet åpnes. */
    if (aktivHendelseId && tiltak.type === "" && tiltak.posisjon === null)
      setTiltak((forrige) => ({ ...forrige, hendelseId: aktivHendelseId }));
    setÅpen(true);
  };

  const startPlassering = (mål: Plasseringsmål) => {
    setPlassering({
      mål,
      geometritype: mål === "tiltak" ? geometritypeFor(tiltak.type) : "punkt",
      punkter: [],
    });
    setÅpen(false);
  };

  const avbryt = () => {
    setPlassering(null);
    setÅpen(true);
  };

  /* Tømmer utkastene og lukker alt; utkast kan vise til objekter som ikke finnes etter nullstilling. */
  const nullstill = () => {
    setPlassering(null);
    setÅpen(false);
    setFane("tiltak");
    setTiltak(nyttTiltak);
    setObservasjon(nyObservasjon);
    setHendelse(nyHendelse);
  };

  /* Utkastene viser til hendelser og objekter i ett scenariosett og tømmes når settet byttes. */
  useEffect(() => {
    nullstill();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navnerom]);

  const fullfør = (ferdig: Plassering) => {
    const geometri = geometriFraKlikk(ferdig.geometritype, ferdig.punkter);
    if (!geometri) return;
    if (ferdig.mål === "tiltak") setTiltak((forrige) => ({ ...forrige, posisjon: geometri }));
    else if (geometri.type === "Point") {
      if (ferdig.mål === "punkt") setHendelse((forrige) => ({ ...forrige, punkt: geometri }));
      else setObservasjon((forrige) => ({ ...forrige, [ferdig.mål]: geometri }));
    }
    setPlassering(null);
    setÅpen(true);
  };

  const kartklikk = (posisjon: GeoJSON.Position) => {
    if (!plassering) return;
    const neste = { ...plassering, punkter: [...plassering.punkter, posisjon] };
    if (neste.geometritype === "linje") setPlassering(neste);
    else fullfør(neste);
  };

  useEffect(() => {
    if (!plassering) return;
    const vedTast = (hendelse: KeyboardEvent) => {
      if (hendelse.key !== "Escape") return;
      setPlassering(null);
      setÅpen(true);
    };
    window.addEventListener("keydown", vedTast);
    return () => window.removeEventListener("keydown", vedTast);
  }, [plassering]);

  const lagreTiltak = () => {
    const ny = byggTiltakslokasjon(
      tiltak,
      nyeFellesegenskaper(nyId(), navnerom, SCENARIOTID, tiltak.kommentar),
    );
    if (!ny) return;
    onLagret(
      (s) => medTiltakslokasjon(s, ny),
      ny.identifikasjon.lokalId,
      "Tiltakslokasjon registrert",
    );
    setTiltak(nyttTiltak());
    setÅpen(false);
  };

  const lagreObservasjon = () => {
    const ny = byggObservasjon(
      observasjon,
      { observasjon: nyId(), objekt: nyId(), observatør: nyId() },
      navnerom,
      SCENARIOTID,
    );
    if (!ny) return;
    onLagret(
      (s) =>
        medObservasjon(s, ny.observasjon, {
          ...(ny.objekt ? { objekt: ny.objekt } : {}),
          ...(ny.observatør ? { observatør: ny.observatør } : {}),
        }),
      ny.objektId,
      "Observasjon registrert – /posisjon og /posisjonskvalitet er utledet på nytt",
    );
    setObservasjon(nyObservasjon());
    setÅpen(false);
  };

  const lagreHendelse = () => {
    const ny = byggHendelse(hendelse, nyeFellesegenskaper(nyId(), navnerom, SCENARIOTID));
    if (!ny) return;
    onLagret((s) => medHendelse(s, ny), ny.identifikasjon.lokalId, "Hendelse registrert");
    setHendelse(nyHendelse());
    setÅpen(false);
  };

  return {
    åpen,
    åpne,
    lukk: () => setÅpen(false),
    fane,
    setFane,
    tiltak,
    setTiltak,
    observasjon,
    setObservasjon,
    hendelse,
    setHendelse,
    plassering,
    startPlassering,
    kartklikk,
    fullførLinje: () => plassering && fullfør(plassering),
    avbryt,
    nullstill,
    lagreTiltak,
    lagreObservasjon,
    lagreHendelse,
  };
}

export type Registrering = ReturnType<typeof useRegistrering>;
