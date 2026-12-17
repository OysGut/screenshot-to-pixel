import type * as GeoJSON from "geojson";
import type {
  Aktør,
  AktørPerspektiv,
  FargekodeByggSide,
  Fellesegenskaper,
  HendelseBase,
  Hovedaktør,
  Kontekst,
  Objekt,
  Observasjon,
  Referanserute,
  RessursBase,
  TilgjengelighetHendelse,
  TilgjengelighetOps,
  Tiltakslokasjon,
  TypeKontekst,
  TypeTiltakslokasjon,
} from "@/types/geografiskeHendelser";
import { utledKompleksitet, utledObjektposisjon, utledPrioritet } from "@/utils/schemaValidation";

/** Scenarienes felles «nå»: torsdag 18. juni 2026 kl. 15.40 norsk tid. */
export const SCENARIOTID = "2026-06-18T13:40:00.000Z";

/** Første melding kom to timer før nåsituasjonen. */
const T0 = Date.parse("2026-06-18T11:40:00.000Z");

/** Nåsituasjonen i minutter etter første melding. */
export const NÅ = 120;

/** Tidspunkt i minutter etter første melding (kl. 13.40 norsk tid). */
export const t = (minutter: number) => new Date(T0 + minutter * 60_000).toISOString();

/** Fellesegenskaper for et objekt i scenariet med dette navnerommet. */
export const fellesFor =
  (navnerom: string) =>
  (lokalId: string, registrertMinutt: number, kommentar?: string): Fellesegenskaper => ({
    identifikasjon: { lokalId, navnerom, versjonId: "1" },
    registreringstidspunkt: t(registrertMinutt),
    oppdateringstidspunkt: t(Math.min(NÅ, registrertMinutt + 10)),
    gyldigFra: t(registrertMinutt),
    ...(kommentar ? { kommentar } : {}),
  });

export type Koordinat = [lng: number, lat: number];

export const punkt = (lng: number, lat: number): GeoJSON.Point => ({
  type: "Point",
  coordinates: [lng, lat],
});

export const linje = (koordinater: Koordinat[]): GeoJSON.LineString => ({
  type: "LineString",
  coordinates: koordinater,
});

export function flate(koordinater: Koordinat[]): GeoJSON.Polygon {
  const første = koordinater[0];
  return { type: "Polygon", coordinates: [første ? [...koordinater, første] : koordinater] };
}

export function rektangel(vest: number, sør: number, øst: number, nord: number): GeoJSON.Polygon {
  return flate([
    [vest, sør],
    [øst, sør],
    [øst, nord],
    [vest, nord],
  ]);
}

/** Aktørenes vurderinger sammen med de utledede verdiene /prioritet og /kompleksitet. */
export function perspektiver(...rader: AktørPerspektiv[]) {
  return {
    aktørPerspektiv: rader,
    prioritet: utledPrioritet(rader),
    kompleksitet: utledKompleksitet(rader),
  };
}

/** Fire vegglinjer rundt et rektangulært bygg der framsiden vender mot sør. */
export function byggsider(
  lng: number,
  lat: number,
  halvBredde: number,
  halvDybde: number,
): FargekodeByggSide[] {
  const vest = lng - halvBredde;
  const øst = lng + halvBredde;
  const sør = lat - halvDybde;
  const nord = lat + halvDybde;
  return [
    { bygningsSide: "hvit", posisjon: linje([[vest, sør], [øst, sør]]) },
    { bygningsSide: "sort", posisjon: linje([[vest, nord], [øst, nord]]) },
    { bygningsSide: "grønn", posisjon: linje([[vest, sør], [vest, nord]]) },
    { bygningsSide: "rød", posisjon: linje([[øst, sør], [øst, nord]]) },
  ];
}

/** Rutenett: kolonnene navngis A, B, C … fra vest mot øst, radene 1, 2, 3 … fra nord mot sør. */
export function rutenett(
  vest: number,
  nord: number,
  bredde: number,
  høyde: number,
  kolonner = 3,
  rader = 3,
): Referanserute[] {
  const ruter: Referanserute[] = [];
  for (let k = 0; k < kolonner; k += 1)
    for (let r = 0; r < rader; r += 1) {
      const ruteVest = vest + k * bredde;
      const ruteNord = nord - r * høyde;
      ruter.push({
        referanse: `${String.fromCharCode(65 + k)}${r + 1}`,
        posisjon: rektangel(ruteVest, ruteNord - høyde, ruteVest + bredde, ruteNord),
      });
    }
  return ruter;
}

/** Bygger objekter der /posisjon og /posisjonskvalitet utledes fra observasjonene. */
export const objektFor =
  (felles: ReturnType<typeof fellesFor>, observasjoner: readonly Observasjon[]) =>
  (
    lokalId: string,
    registrert: number,
    kommentar: string,
    hendelseId: string,
    typeObjekt: Objekt["typeObjekt"],
    observasjonIds: string[],
  ): Objekt => {
    const egne = observasjoner.filter((o) => observasjonIds.includes(o.identifikasjon.lokalId));
    const utledet = utledObjektposisjon(egne) ?? {
      posisjon: punkt(0, 0),
      posisjonskvalitet: "ikkeSatt" as const,
    };
    return {
      ...felles(lokalId, registrert, kommentar),
      hendelseId,
      typeObjekt,
      posisjon: utledet.posisjon,
      posisjonskvalitet: utledet.posisjonskvalitet,
      observasjonIds,
    };
  };

type Tiltaksvalg = Partial<
  Pick<Tiltakslokasjon, "status" | "prioritetTiltak" | "typeFaresone" | "typeRute" | "bevarÅsted">
>;

interface Hendelsesfelt {
  betegnelse: string;
  beskrivelse: string;
  opphavsaktør: Hovedaktør;
  lokalitetstype: string;
  innmelderIds?: string[];
  sammensattHendelseIds?: string[];
  øvelse?: boolean;
}

interface Ressursfelt {
  aktør: Aktør;
  /** Null gir en fri ressurs: OPS ledig og ingen vurdering fra innsatsleder. */
  hendelseId: string | null;
  utstyr: string[];
  tiltakslokasjonIds?: string[];
  tilgjengelighetOps?: TilgjengelighetOps;
  tilgjengelighetHendelse?: TilgjengelighetHendelse;
}

/** Korte byggere for objektene i et scenariosett. Alle identifikatorer får settets navnerom. */
export function scenariobyggere(navnerom: string) {
  const felles = fellesFor(navnerom);
  return {
    felles,

    /** Egenskapene alle hendelser deler; subklassens diskriminator og type legges til av kalleren. */
    hendelse: (
      lokalId: string,
      minutt: number,
      kommentar: string,
      [lng, lat]: Koordinat,
      felt: Hendelsesfelt,
      ...rader: AktørPerspektiv[]
    ): HendelseBase => ({
      ...felles(lokalId, minutt, kommentar),
      punkt: punkt(lng, lat),
      betegnelse: felt.betegnelse,
      opphavsaktør: felt.opphavsaktør,
      beskrivelse: felt.beskrivelse,
      ...perspektiver(...rader),
      lokalitetstype: felt.lokalitetstype,
      øvelse: felt.øvelse ?? false,
      sammensattHendelseIds: felt.sammensattHendelseIds ?? [],
      innmelderIds: felt.innmelderIds ?? [],
    }),

    tiltak: (
      lokalId: string,
      minutt: number,
      kommentar: string,
      hendelseId: string,
      type: TypeTiltakslokasjon,
      aktør: Aktør,
      posisjon: GeoJSON.Geometry,
      valg: Tiltaksvalg = {},
    ): Tiltakslokasjon => ({
      ...felles(lokalId, minutt, kommentar),
      hendelseId,
      posisjon,
      type,
      aktør,
      status: "pågåendeEllerAktivt",
      prioritetTiltak: 2,
      ...valg,
    }),

    kontekst: (
      lokalId: string,
      minutt: number,
      kommentar: string,
      hendelseId: string,
      type: TypeKontekst,
      aktør: Aktør,
      posisjon: GeoJSON.Geometry,
    ): Kontekst => ({ ...felles(lokalId, minutt, kommentar), hendelseId, type, aktør, posisjon }),

    /** Egenskapene alle ressurser deler; subklassens diskriminator og type legges til av kalleren. */
    ressurs: (
      lokalId: string,
      minutt: number,
      kommentar: string,
      ressursID: string,
      [lng, lat]: Koordinat,
      felt: Ressursfelt,
    ): RessursBase => ({
      ...felles(lokalId, minutt, kommentar),
      posisjon: punkt(lng, lat),
      aktør: felt.aktør,
      ressursID,
      tilgjengelighetOps: felt.tilgjengelighetOps ?? (felt.hendelseId ? "opptatt" : "ledig"),
      tilgjengelighetHendelse:
        felt.tilgjengelighetHendelse ?? (felt.hendelseId ? "opptatt" : "ikkeSatt"),
      utstyr: felt.utstyr,
      hendelseId: felt.hendelseId,
      tiltakslokasjonIds: felt.tiltakslokasjonIds ?? [],
    }),
  };
}
