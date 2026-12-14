import {
  FARGEKODE_BYGG,
  TYPE_FARESONE,
  TYPE_RUTE,
  TYPE_SKADESTED,
  TYPE_TILTAKSLOKASJON,
  etikett,
} from "@/data/codelists";
import {
  HENDELSESOMRÅDESTIL,
  INNSATSOMRÅDESTIL,
  KONTEKSTSTIL,
  OBSERVASJONSLINJESTIL,
  RELASJONSLINJESTIL,
  USIKKERHETSSTIL,
  RUTENETTSTIL,
  SYNSFELTSTIL,
  prognosestil,
  skadestedstil,
  tiltaksstil,
  type Kartstil,
} from "@/lib/kartstiler";
import { BYGGFARGE } from "@/lib/situasjonsbilde";
import type { Scenario, Tiltakslokasjon } from "@/types/geografiskeHendelser";
import {
  OBSERVASJONSNØKKEL,
  SYMBOLKATEGORIER,
  finnSymbol,
  hendelsesnøkkel,
  kontekstnøkkel,
  objektnøkkel,
  ressursnøkkel,
  tiltaksnøkkel,
  type Symbolkategori,
  type Symbolnøkkel,
  type Symboloppføring,
} from "@/utils/symbolMapper";

export interface Stilforklaring {
  navn: string;
  stil: Kartstil;
  flate: boolean;
}

export interface AktivTegnforklaring {
  symboler: { kategori: Symbolkategori; oppføringer: Symboloppføring[] }[];
  stiler: { gruppe: string; stiler: Stilforklaring[] }[];
}

/** Et tiltak får symbol i kartet når det er et punkt, eller når flaten/linjen har et eget symbol i symbolsettet. */
export const tiltakHarKartsymbol = (tiltak: Pick<Tiltakslokasjon, "type" | "posisjon">) =>
  tiltak.posisjon.type === "Point" || finnSymbol(tiltaksnøkkel(tiltak)).fil !== null;

const tiltaksnavn = (tiltak: Tiltakslokasjon) => {
  const type = etikett(TYPE_TILTAKSLOKASJON, tiltak.type);
  if (tiltak.type === "faresone" && tiltak.typeFaresone)
    return `${type} · ${etikett(TYPE_FARESONE, tiltak.typeFaresone).toLowerCase()}`;
  if (tiltak.type === "kjørerute" && tiltak.typeRute)
    return `${type} · ${etikett(TYPE_RUTE, tiltak.typeRute).toLowerCase()}`;
  return type;
};

/** Symbolene og flate-/linjestilene som faktisk er i bruk i scenarioet. */
export function aktivTegnforklaring(s: Scenario): AktivTegnforklaring {
  const nøkler: Symbolnøkkel[] = [
    ...s.hendelser.map(hendelsesnøkkel),
    ...s.tiltakslokasjoner.filter(tiltakHarKartsymbol).map(tiltaksnøkkel),
    ...s.ressurser.map(ressursnøkkel),
    ...s.kontekster.map(kontekstnøkkel),
    ...s.objekter.map(objektnøkkel),
    ...(s.observasjoner.length > 0 ? [OBSERVASJONSNØKKEL] : []),
  ];
  const brukt = new Set(nøkler.map(finnSymbol));
  const symboler = SYMBOLKATEGORIER.map((kategori) => ({
    kategori,
    oppføringer: [...brukt].filter((o) => o.kategori === kategori),
  })).filter((gruppe) => gruppe.oppføringer.length > 0);

  const unike = (stiler: Stilforklaring[]) => [
    ...new Map(stiler.map((stil) => [stil.navn, stil])).values(),
  ];
  const erFlate = (type: string) => type === "Polygon";

  const framskrivninger = [
    ...s.hendelsesområder.flatMap((o) => o.scenario.map(() => HENDELSESOMRÅDESTIL)),
    ...s.innsatsområder.flatMap((o) => o.scenario.map(() => INNSATSOMRÅDESTIL)),
  ];
  const harFramskrivning =
    framskrivninger.length > 0 || s.skadesteder.some((sk) => sk.framskriving.length > 0);

  const områder: Stilforklaring[] = [
    ...(s.hendelsesområder.length > 0
      ? [{ navn: "Hendelsesområde", stil: HENDELSESOMRÅDESTIL, flate: true }]
      : []),
    ...(s.innsatsområder.length > 0
      ? [{ navn: "Innsatsområde", stil: INNSATSOMRÅDESTIL, flate: true }]
      : []),
    ...s.skadesteder.map((sk) => ({
      navn: sk.typeSkadested ? etikett(TYPE_SKADESTED, sk.typeSkadested) : "Skadested",
      stil: skadestedstil(sk.typeSkadested),
      flate: erFlate(sk.sted.type),
    })),
    ...(harFramskrivning
      ? [
          {
            navn: "Framskrivning for valgt tidssteg",
            stil: prognosestil("tydelig", "--kart-prognose-1t", 5),
            flate: false,
          },
          {
            navn: "Framskrivning for tidligere tidssteg",
            stil: prognosestil("svak", "--kart-prognose-1t", 5),
            flate: false,
          },
        ]
      : []),
  ];

  const tiltak: Stilforklaring[] = s.tiltakslokasjoner
    .filter((t) => t.posisjon.type !== "Point")
    .map((t) => ({ navn: tiltaksnavn(t), stil: tiltaksstil(t), flate: erFlate(t.posisjon.type) }));

  const annet: Stilforklaring[] = [
    ...(s.ressurser.some((r) => r.ressursType === "Drone" && r.synsfelt)
      ? [{ navn: "Drone-synsfelt", stil: SYNSFELTSTIL, flate: true }]
      : []),
    ...s.kontekster
      .filter((k) => k.posisjon.type !== "Point")
      .map((k) => ({
        navn: `Kontekst · ${finnSymbol(kontekstnøkkel(k)).etikett.toLowerCase()}`,
        stil: KONTEKSTSTIL,
        flate: erFlate(k.posisjon.type),
      })),
    ...(s.observasjoner.some((o) => o.objektPosisjon)
      ? [
          {
            navn: "Siktlinje fra observasjon til objekt",
            stil: OBSERVASJONSLINJESTIL,
            flate: false,
          },
          {
            navn: "Usikkerhetsområde for observasjon (valgt objekt)",
            stil: USIKKERHETSSTIL,
            flate: true,
          },
        ]
      : []),
    ...(s.ressurser.length > 0
      ? [{ navn: "Relasjonslinje fra valgt ressurs", stil: RELASJONSLINJESTIL, flate: false }]
      : []),
  ];

  const referanse = s.lokaleReferansesystemer.flatMap((system): Stilforklaring[] =>
    system.typeReferansesystem === "rutenett"
      ? [{ navn: "Rutenett", stil: RUTENETTSTIL, flate: true }]
      : system.fargekodeBygg.map((side) => ({
          navn: `Fargekode bygg · ${etikett(FARGEKODE_BYGG, side.bygningsSide).toLowerCase()} side`,
          stil: { variabel: BYGGFARGE[side.bygningsSide].farge, vekt: 6, butt: true as const },
          flate: false,
        })),
  );

  return {
    symboler,
    stiler: [
      { gruppe: "Områder, skadested og framskrivning", stiler: unike(områder) },
      { gruppe: "Tiltak som flate eller linje", stiler: unike(tiltak) },
      { gruppe: "Ressurser, kontekst og observasjoner", stiler: unike(annet) },
      { gruppe: "Lokalt referansesystem", stiler: unike(referanse) },
    ].filter((gruppe) => gruppe.stiler.length > 0),
  };
}
