import type * as GeoJSON from "geojson";
import type {
  AktørPerspektiv,
  Fellesegenskaper,
  Hendelse,
  LokaltReferansesystem,
  Objekt,
  Observasjon,
  Referanserute,
  Scenario,
} from "@/types/geografiskeHendelser";
import { utledKompleksitet, utledObjektposisjon, utledPrioritet } from "@/utils/schemaValidation";

export const NAVNEROM = "https://data.geonorge.no/geografiske-hendelser/ringerike";

/** Scenariets «nå»: torsdag 18. juni 2026 kl. 15.40 norsk tid. */
export const SCENARIOTID = "2026-06-18T13:40:00.000Z";

const ID = {
  sammensatt: "9d2c10fd-9b35-43cc-9c0b-023248869284",
  h1: "8122bd83-54cd-4935-8270-4f3436f39a0e",
  h2: "57dfabb9-e6b5-491f-ae87-7830dcec8fa5",
  h3: "f69c9ed1-4dcf-4995-842d-eca26969e1f1",
  h1Brent: "f6400a57-04a7-408c-9dd9-42228bb689e0",
  h1Aktivt: "e1d40b97-6ebf-4eff-a790-232080eb518e",
  h1Front: "d031504a-531e-41e4-ad63-ab7c76de8972",
  h1Front1t: "49a828eb-5304-4346-9729-092bf996ac71",
  h1Front3t: "82c7e7d4-4aa3-4efd-9a19-fcc52393f9e0",
  h1Område: "afc19197-928e-49d0-8e01-e26b8982b28d",
  h1OmrådeFram1t: "d845da95-3145-40d2-9963-356295d9d182",
  h1InnsatsFram1t: "17978109-ffa3-41a5-8009-c4c44376055e",
  h2InnsatsFram1t: "c579da22-5ec4-417b-b1b5-3e0dee3540f0",
  h1OmrådeFram: "c87e74d5-b7bd-4b15-9a72-266ad684678b",
  h1Innsats: "e73b7edd-7ad7-4ac2-b567-7862508deeec",
  h1InnsatsFram: "00ec028e-9f61-45da-b26c-976d266e8453",
  h1KO: "be8fe855-3888-43de-9db2-f169df05a45e",
  h1Heli: "70f3e7e5-5ad4-446c-a665-9041a6ab30a6",
  h1FørsteOppmøte: "3f0b7c1e-52a9-4d6b-8e47-1c9a5d2f6b83",
  h1Rød: "25038d47-5c46-4bf6-8086-52d214953f79",
  h1Gul: "f8a717a4-9151-4c78-9ed3-cb9482cf3f3f",
  h1Våt: "708589cd-33ce-455d-83b5-36e53b4aaa70",
  h1Vannbombing: "6f9ca988-ebc9-44c0-8e33-aeb6b9cec5dc",
  h1SikkerRute: "1d6636c9-fdfa-46e0-8379-d822aade1615",
  h1Avsperring: "0ccadcb5-9ca2-42ec-b3c3-5182634a85c3",
  h1KtxPark: "3dd8e66c-3957-4735-b891-fc6750d1691c",
  h1KtxDrivstoff: "a94d7507-b928-4464-b9cd-903545297d40",
  h1KtxSykehjem: "ff7c76b9-671b-49b4-b010-8133251713a9",
  h1Rutenett: "93cda72c-39fb-4c57-8705-f01a0680d777",
  h1Fargekode: "6b11ba10-57ae-4d83-846c-382141982ba8",
  h2Skadested: "01e5e4a2-3d0f-41ea-9ee4-a220ed11db97",
  h2Område: "1977563f-d031-4d60-902a-4788ebb25ae5",
  h2Innsats: "e13dfee0-48dc-4f90-9423-4b998960b9b0",
  h2Triage: "7a74c311-e378-4edb-9ab3-6f934a355150",
  h2Helsehjelp: "994fc591-b88c-45e4-84be-5917d33516fa",
  h2Levering: "76936a16-0721-470d-87ab-3b0616f6394d",
  h2Kjørerute: "4432a8cf-6329-4f9f-94b8-47d9894468dd",
  h2Søketeig: "efc51a67-b0b7-4528-97ed-a3aefd67bd29",
  h2KtxKraft: "a240c66b-32f1-40bf-9454-142e4d1eac87",
  h2KtxHinder: "818b4904-bb12-4995-a211-4cf535b9c1d3",
  h2Gruppe: "53f92116-8193-48c2-b927-cb43828f30a9",
  objPerson1: "f9ceb2db-656b-483b-a26f-fb0b9da73cd6",
  objPerson2: "33818277-d6ed-430a-8b9d-c0e4dd24cb74",
  objLast: "fea900bd-b51a-41a6-8b07-0bd4b3e07adb",
  objSavnet: "35c9d2a8-eb7c-400f-8005-f555e99eb0cd",
  obsVogn: "92b2ec82-0a58-41ff-b6e4-85a53b9731ff",
  obsPublikum: "4fe1de84-772d-476d-bbd4-b641e024618f",
  obsDrone: "fe19ec29-2faa-4204-9239-1c8229be94df",
  obsvPublikum: "bd72d89f-69ec-4057-86ce-7ecee537a160",
  obsvKonduktør: "17c9e645-8d8a-416f-a4ba-926f13d73e5c",
  obsvOps: "2851ffce-09a0-4a7c-9ef4-f5123197b44a",
  obsvSensor: "f85320e7-6691-4844-86dd-b9a77db8de42",
  h3Innsats: "90fefd11-d17c-4fa2-896e-ee4319261410",
  h3Oppmøte: "e8860f02-c315-46c1-8d85-009cbfb0bd59",
  h3Evakuering: "f9b4a3d4-fd13-42dc-8370-3d1e15febddd",
  h3Rød: "f2624a9c-0ee7-4d71-bbb1-74993246e1b6",
  h3Fargekode: "f4bc3038-6986-4c85-9db6-84e6666463e1",
  rP01: "d8131ef7-85df-484b-b891-b42c203bc353",
  rB11: "75ef9483-8974-4464-88a3-e9188b5bc928",
  rA04: "1487e9ca-b3bc-4502-b66e-b088bad7cb78",
  rLNOHE: "9ba3d718-f115-4065-a1c9-ed4b40660624",
  rInnsatsleder: "fbaa814d-58a9-414f-a882-08c46292641f",
  rFagleder: "20a4517d-5bd7-4824-8aa9-33deb7990931",
  rLege: "3793b3d6-6d81-4e87-bcf6-8f413e0c525d",
  rDroneoperatør: "af8c29fd-ad9d-4e75-aee4-20b37e8b1b1d",
  rDrone: "01990bd3-f5d7-4f70-ac49-d9dfe3895386",
  rDepot: "b7c9ec98-83bb-46fe-ab84-b57b682ab6bd",
  rHund: "e7f75b93-34ff-44eb-982f-4f4a792cde6a",
  rA09: "f3fa3dd0-0a7d-49f8-bf65-9d59ae8fe35e",
  rP14: "7be11bd8-80ee-488d-b809-e5993189698c",
  rP22: "56f4df2e-483a-429b-81ed-b70089603004",
} as const;

/* ───────────── Hjelpere ───────────── */

const T0 = Date.parse("2026-06-18T11:40:00.000Z");
const NÅ = 120;

/** Tidspunkt i minutter etter første melding (kl. 13.40 norsk tid). */
const t = (minutter: number) => new Date(T0 + minutter * 60_000).toISOString();

function felles(lokalId: string, registrertMinutt: number, kommentar?: string): Fellesegenskaper {
  return {
    identifikasjon: { lokalId, navnerom: NAVNEROM, versjonId: "1" },
    registreringstidspunkt: t(registrertMinutt),
    oppdateringstidspunkt: t(Math.min(NÅ, registrertMinutt + 10)),
    gyldigFra: t(registrertMinutt),
    ...(kommentar ? { kommentar } : {}),
  };
}

type Koordinat = [lng: number, lat: number];

const punkt = (lng: number, lat: number): GeoJSON.Point => ({ type: "Point", coordinates: [lng, lat] });

const linje = (koordinater: Koordinat[]): GeoJSON.LineString => ({
  type: "LineString",
  coordinates: koordinater,
});

function flate(koordinater: Koordinat[]): GeoJSON.Polygon {
  const første = koordinater[0];
  return { type: "Polygon", coordinates: [første ? [...koordinater, første] : koordinater] };
}

function rektangel(vest: number, sør: number, øst: number, nord: number): GeoJSON.Polygon {
  return flate([
    [vest, sør],
    [øst, sør],
    [øst, nord],
    [vest, nord],
  ]);
}

function perspektiver(...rader: AktørPerspektiv[]) {
  return {
    aktørPerspektiv: rader,
    prioritet: utledPrioritet(rader),
    kompleksitet: utledKompleksitet(rader),
  };
}

/** Fire vegglinjer rundt et rektangulært bygg der framsiden vender mot sør. */
function byggsider(lng: number, lat: number, halvBredde: number, halvDybde: number) {
  const vest = lng - halvBredde;
  const øst = lng + halvBredde;
  const sør = lat - halvDybde;
  const nord = lat + halvDybde;
  return [
    { bygningsSide: "hvit" as const, posisjon: linje([[vest, sør], [øst, sør]]) },
    { bygningsSide: "sort" as const, posisjon: linje([[vest, nord], [øst, nord]]) },
    { bygningsSide: "grønn" as const, posisjon: linje([[vest, sør], [vest, nord]]) },
    { bygningsSide: "rød" as const, posisjon: linje([[øst, sør], [øst, nord]]) },
  ];
}

/** 3 x 3 rutenett: kolonne A–C fra vest mot øst, rad 1–3 fra nord mot sør. */
function rutenett(vest: number, nord: number, bredde: number, høyde: number): Referanserute[] {
  const ruter: Referanserute[] = [];
  ["A", "B", "C"].forEach((kolonne, k) => {
    [1, 2, 3].forEach((rad, r) => {
      const ruteVest = vest + k * bredde;
      const ruteNord = nord - r * høyde;
      ruter.push({
        referanse: `${kolonne}${rad}`,
        posisjon: rektangel(ruteVest, ruteNord - høyde, ruteVest + bredde, ruteNord),
      });
    });
  });
  return ruter;
}

/* ───────────── Hendelser ───────────── */

const hendelser: Hendelse[] = [
  {
    ...felles(ID.h1, 0, "Meldt av publikum via 110. Ekstrem tørke, skogbrannfare-indeks «meget stor». (dummy)"),
    hendelsesType: "Naturhendelse",
    naturhendelseType: "skogGressMarkbrann",
    punkt: punkt(10.312, 60.205),
    betegnelse: "Skogbrann Eggemoen sør (dummy)",
    opphavsaktør: "brann",
    beskrivelse:
      "Skogbrann i furumo sør for Eggemoen flyplass. Frisk bris fra nordøst, spredning mot sør og sørvest. (dummy)",
    ...perspektiver(
      { aktør: "brann", prioritet: "høy", kompleksitet: "komplisert" },
      { aktør: "politi", prioritet: "middels", kompleksitet: "komplisert" },
      { aktør: "helse", prioritet: "lav", kompleksitet: "rutine" },
      { aktør: "HRS", prioritet: "ingen", kompleksitet: "ikkeSatt" },
    ),
    lokalitetstype: "skog (dummy)",
    øvelse: false,
    sammensattHendelseIds: [ID.sammensatt],
    innmelderIds: [ID.obsvPublikum, ID.obsvSensor],
  },
  {
    ...felles(ID.h2, 60, "Meldt av konduktør via 112. Om lag 40 passasjerer om bord. (dummy)"),
    hendelsesType: "Ulykke",
    ulykkeType: "jernbaneulykke",
    punkt: punkt(10.315, 60.1786),
    betegnelse: "Avsporing persontog ved Hval (Roa–Hønefossbanen) (dummy)",
    opphavsaktør: "politi",
    beskrivelse: "Persontog har sporet av ved Hval. Vogn 2 ligger på siden. Flere skadde, én passasjer savnet. (dummy)",
    ...perspektiver(
      { aktør: "helse", prioritet: "høy", kompleksitet: "komplisert" },
      { aktør: "brann", prioritet: "høy", kompleksitet: "komplisert" },
      { aktør: "politi", prioritet: "høy", kompleksitet: "komplisert" },
      { aktør: "HRS", prioritet: "lav", kompleksitet: "rutine" },
    ),
    lokalitetstype: "jernbane (dummy)",
    øvelse: false,
    sammensattHendelseIds: [ID.sammensatt],
    innmelderIds: [ID.obsvKonduktør],
  },
  {
    ...felles(ID.h3, 90, "Planlagt samvirkeøvelse. All trafikk merkes ØVELSE. (dummy)"),
    hendelsesType: "Sikkerhetshendelse",
    sikkerhetshendelseType: "PLIVO",
    punkt: punkt(10.3003, 60.1893),
    betegnelse: "ØVELSE: Samvirke PLIVO Hvalsmoen leir (dummy)",
    opphavsaktør: "politi",
    beskrivelse: "Samvirkeøvelse med markører i stabsbrakka i Hvalsmoen leir. (dummy)",
    ...perspektiver(
      { aktør: "politi", prioritet: "høy", kompleksitet: "komplisert" },
      { aktør: "helse", prioritet: "middels", kompleksitet: "komplisert" },
      { aktør: "brann", prioritet: "lav", kompleksitet: "rutine" },
    ),
    lokalitetstype: "militærtOmråde (dummy)",
    øvelse: true,
    sammensattHendelseIds: [],
    innmelderIds: [ID.obsvOps],
  },
];

/* ───────────── Observasjoner og objekter (Hendelsesrelatert) ───────────── */

const observasjoner: Observasjon[] = [
  {
    ...felles(ID.obsVogn, 62, "Konduktøren beskriver situasjonen i vogn 2 fra utsiden. (dummy)"),
    observasjonsmåte: "sett",
    observasjonskvalitet: "høy",
    observasjonFraTid: t(60),
    observasjonTilTid: t(62),
    objektPosisjon: punkt(10.3152, 60.1787),
    observertFraPosisjon: punkt(10.3146, 60.1784),
    posisjonskvalitet: "eiendomAdresseKjentPunkt",
    objektIds: [ID.objPerson1, ID.objPerson2, ID.objLast],
    observatørId: ID.obsvKonduktør,
  },
  {
    ...felles(ID.obsPublikum, 71, "Turgåer så en person gå fra toget og inn i skogen mot Randselva. (dummy)"),
    observasjonsmåte: "sett",
    observasjonskvalitet: "middels",
    observasjonFraTid: t(66),
    observasjonTilTid: t(68),
    objektPosisjon: punkt(10.319, 60.181),
    observertFraPosisjon: punkt(10.3168, 60.1794),
    posisjonskvalitet: "nabolagKvartal",
    objektIds: [ID.objSavnet],
    observatørId: ID.obsvPublikum,
  },
  {
    ...felles(ID.obsDrone, 112, "Varmesignatur og visuell bekreftelse fra politidronen. (dummy)"),
    observasjonsmåte: "sett",
    observasjonskvalitet: "høy",
    observasjonFraTid: t(110),
    observasjonTilTid: t(112),
    objektPosisjon: punkt(10.3208, 60.1829),
    observertFraPosisjon: punkt(10.3195, 60.1815),
    posisjonskvalitet: "eksakt",
    objektIds: [ID.objSavnet],
    observertAvRessursId: ID.rDrone,
  },
];

function objekt(
  lokalId: string,
  registrert: number,
  kommentar: string,
  typeObjekt: Objekt["typeObjekt"],
  observasjonIds: string[],
): Objekt {
  const egne = observasjoner.filter((o) => observasjonIds.includes(o.identifikasjon.lokalId));
  const utledet = utledObjektposisjon(egne) ?? {
    posisjon: punkt(10.315, 60.1786),
    posisjonskvalitet: "ikkeSatt" as const,
  };
  return {
    ...felles(lokalId, registrert, kommentar),
    hendelseId: ID.h2,
    typeObjekt,
    posisjon: utledet.posisjon,
    posisjonskvalitet: utledet.posisjonskvalitet,
    observasjonIds,
  };
}

const objekter: Objekt[] = [
  objekt(ID.objPerson1, 62, "Skadd passasjer, fastklemt i vogn 2. Våken. (dummy)", "person", [ID.obsVogn]),
  objekt(ID.objPerson2, 62, "Skadd passasjer i vogn 2. Mulig bruddskade. (dummy)", "person", [ID.obsVogn]),
  objekt(ID.objLast, 62, "Løs bagasje og sykler sperrer midtgangen i vogn 2. (dummy)", "last", [ID.obsVogn]),
  objekt(ID.objSavnet, 71, "Savnet passasjer i sjokk (dummy)", "person", [ID.obsPublikum, ID.obsDrone]),
];

/* ───────────── Lokale referansesystemer ───────────── */

const lokaleReferansesystemer: LokaltReferansesystem[] = [
  {
    ...felles(ID.h1Rutenett, 35, "Rutenett for stedsangivelse i skogbrannområdet. (dummy)"),
    hendelseId: ID.h1,
    navn: "Rutenett Eggemoen sør (dummy)",
    typeReferansesystem: "rutenett",
    referanseruter: rutenett(10.3, 60.21, 0.008, 0.004),
  },
  {
    ...felles(ID.h1Fargekode, 40, "Hangar 2 prioriteres ved eventuell objektsikring. (dummy)"),
    hendelseId: ID.h1,
    navn: "Fargekode Hangar 2 Eggemoen (dummy)",
    typeReferansesystem: "fargekodeBygg",
    fargekodeBygg: byggsider(10.3135, 60.2128, 0.0005, 0.00018),
  },
  {
    ...felles(ID.h3Fargekode, 92, "ØVELSE. Stabsbrakka i Hvalsmoen leir. (dummy)"),
    hendelseId: ID.h3,
    navn: "Fargekode Stabsbrakka Hvalsmoen (dummy)",
    typeReferansesystem: "fargekodeBygg",
    fargekodeBygg: byggsider(10.3012, 60.1897, 0.0005, 0.00018),
  },
];

/* ───────────── Scenario ───────────── */

export const ringerikeScenario: Scenario = {
  sammensatteHendelser: [
    {
      ...felles(ID.sammensatt, 65, "Ekstrem tørke og samtidige hendelser i Ringerike (dummy)"),
      hendelseIds: [ID.h1, ID.h2],
    },
  ],

  hendelser,

  hendelsesområder: [
    {
      ...felles(ID.h1Område, 20),
      hendelseId: ID.h1,
      flate: flate([
        [10.29, 60.218],
        [10.335, 60.22],
        [10.345, 60.2],
        [10.335, 60.188],
        [10.295, 60.19],
        [10.285, 60.204],
      ]),
      beskrivelse: "Røykpåvirket område. Befolkningen bes holde vinduer lukket. (dummy)",
      scenario: [
        {
          ...felles(ID.h1OmrådeFram1t, 100),
          flate: flate([
            [10.289, 60.2185],
            [10.336, 60.2205],
            [10.352, 60.2],
            [10.345, 60.184],
            [10.31, 60.182],
            [10.293, 60.186],
            [10.2835, 60.203],
          ]),
          beskrivelse: "Forventet røykpåvirkning om én time. Røyken når Eggemoen næringspark og Viul. (dummy)",
          estimertTidspunkt: t(NÅ + 60),
        },
        {
          ...felles(ID.h1OmrådeFram, 100),
          flate: flate([
            [10.288, 60.219],
            [10.338, 60.221],
            [10.362, 60.2],
            [10.36, 60.178],
            [10.325, 60.17],
            [10.292, 60.178],
            [10.282, 60.2],
          ]),
          beskrivelse: "Forventet røykpåvirkning om tre timer med vind fra nordøst. Røyk kan drive mot Hønefoss. (dummy)",
          estimertTidspunkt: t(NÅ + 180),
        },
      ],
    },
    {
      ...felles(ID.h2Område, 65),
      hendelseId: ID.h2,
      flate: flate([
        [10.306, 60.1765],
        [10.318, 60.1768],
        [10.3255, 60.1805],
        [10.325, 60.1845],
        [10.316, 60.1845],
        [10.308, 60.18],
      ]),
      beskrivelse: "Berørt strekning av Roa–Hønefossbanen og skogholtet mot Randselva. (dummy)",
      scenario: [],
    },
  ],

  innsatsområder: [
    {
      ...felles(ID.h1Innsats, 25),
      hendelseId: ID.h1,
      flate: flate([
        [10.298, 60.2125],
        [10.326, 60.2135],
        [10.33, 60.2],
        [10.318, 60.1965],
        [10.299, 60.198],
      ]),
      beskrivelse: "Innsatsområde skogbrann. Kun innsatspersonell. (dummy)",
      scenario: [
        {
          ...felles(ID.h1InnsatsFram1t, 100),
          flate: flate([
            [10.297, 60.213],
            [10.328, 60.214],
            [10.333, 60.1995],
            [10.3215, 60.1945],
            [10.2995, 60.1955],
            [10.296, 60.199],
          ]),
          beskrivelse: "Forventet innsatsområde om én time. Mannskaper flyttes sørover bak begrensningslinjen. (dummy)",
          estimertTidspunkt: t(NÅ + 60),
        },
        {
          ...felles(ID.h1InnsatsFram, 100),
          flate: flate([
            [10.296, 60.2135],
            [10.33, 60.2145],
            [10.336, 60.199],
            [10.325, 60.1925],
            [10.3, 60.193],
            [10.294, 60.2],
          ]),
          beskrivelse: "Forventet innsatsområde om tre timer dersom begrensningslinjen ikke holder. (dummy)",
          estimertTidspunkt: t(NÅ + 180),
        },
      ],
    },
    {
      ...felles(ID.h2Innsats, 66),
      hendelseId: ID.h2,
      flate: flate([
        [10.31, 60.1768],
        [10.3175, 60.1772],
        [10.3245, 60.181],
        [10.3242, 60.1842],
        [10.3165, 60.184],
        [10.3105, 60.1795],
      ]),
      beskrivelse: "Innsatsområde avsporing, inkludert søksområdet. (dummy)",
      scenario: [
        {
          ...felles(ID.h2InnsatsFram1t, 115),
          flate: flate([
            [10.309, 60.1765],
            [10.3185, 60.1768],
            [10.3275, 60.181],
            [10.3285, 60.187],
            [10.318, 60.1875],
            [10.3095, 60.1805],
          ]),
          beskrivelse: "Utvidet søksområde nordover langs Randselva om én time dersom savnet passasjer ikke er funnet. (dummy)",
          estimertTidspunkt: t(NÅ + 60),
        },
      ],
    },
    {
      ...felles(ID.h3Innsats, 92, "ØVELSE (dummy)"),
      hendelseId: ID.h3,
      flate: rektangel(10.2955, 60.1872, 10.305, 60.1912),
      beskrivelse: "ØVELSE: Innsatsområde Hvalsmoen leir. (dummy)",
      scenario: [],
    },
  ],

  skadesteder: [
    {
      ...felles(ID.h1Brent, 45),
      hendelseId: ID.h1,
      sted: flate([
        [10.304, 60.2085],
        [10.3095, 60.2092],
        [10.312, 60.2075],
        [10.3105, 60.2062],
        [10.305, 60.2063],
      ]),
      typeSkadested: "brentOmråde",
      beskrivelse: "Avbrent furumo. Fare for oppblussing i røtter og torv. (dummy)",
      framskriving: [],
    },
    {
      ...felles(ID.h1Aktivt, 45),
      hendelseId: ID.h1,
      sted: flate([
        [10.3075, 60.206],
        [10.315, 60.2068],
        [10.3192, 60.2048],
        [10.3175, 60.2028],
        [10.314, 60.2016],
        [10.31, 60.202],
        [10.3075, 60.2035],
      ]),
      typeSkadested: "aktivtBrannområde",
      beskrivelse: "Aktiv brann i bunnvegetasjon, stedvis toppbrann. (dummy)",
      framskriving: [],
    },
    {
      ...felles(ID.h1Front, 100),
      hendelseId: ID.h1,
      sted: linje([
        [10.3075, 60.2035],
        [10.31, 60.202],
        [10.314, 60.2016],
        [10.3175, 60.2028],
        [10.3192, 60.2048],
      ]),
      typeSkadested: "brannfront",
      beskrivelse: "Brannfront mot sør og øst. (dummy)",
      framskriving: [
        {
          ...felles(ID.h1Front1t, 105),
          sted: linje([
            [10.306, 60.202],
            [10.3095, 60.2],
            [10.3145, 60.1995],
            [10.3195, 60.2012],
            [10.322, 60.2045],
          ]),
          typeSkadested: "brannfront",
          beskrivelse: "Forventet brannfront om én time. (dummy)",
          estimertTidspunkt: t(NÅ + 60),
        },
        {
          ...felles(ID.h1Front3t, 105),
          sted: linje([
            [10.303, 60.199],
            [10.3085, 60.196],
            [10.316, 60.1955],
            [10.324, 60.1985],
            [10.3275, 60.206],
            [10.3265, 60.211],
          ]),
          typeSkadested: "brannfront",
          beskrivelse: "Forventet brannfront om tre timer. Truer bebyggelse i sør og flyplassområdet i øst. (dummy)",
          estimertTidspunkt: t(NÅ + 180),
        },
      ],
    },
    {
      ...felles(ID.h2Skadested, 64),
      hendelseId: ID.h2,
      sted: flate([
        [10.3138, 60.1782],
        [10.3162, 60.1786],
        [10.3161, 60.1791],
        [10.3137, 60.1787],
      ]),
      beskrivelse: "Avsporet togsett. Vogn 2 ligger på siden nord for sporet. (dummy)",
      framskriving: [],
    },
  ],

  observatører: [
    {
      ...felles(ID.obsvPublikum, 0, "Turgåer bosatt på Hval. Har meldt både røyk fra Eggemoen og person ved Randselva. (dummy)"),
      kontaktinformasjon: "Mobil 400 00 112 (dummy)",
      OPSoperatør: false,
      sensor: false,
    },
    {
      ...felles(ID.obsvKonduktør, 60, "Konduktør om bord i toget. (dummy)"),
      kontaktinformasjon: "Nødnett talegruppe SAMVIRKE-1, via togleder Bane NOR (dummy)",
      OPSoperatør: false,
      sensor: false,
      virksomhet: "Vy (dummy)",
    },
    {
      ...felles(ID.obsvOps, 90, "Øvingsleder ved operasjonssentralen. (dummy)"),
      kontaktinformasjon: "Operasjonssentralen, Sør-Øst politidistrikt (dummy)",
      OPSoperatør: true,
      sensor: false,
      virksomhet: "Sør-Øst politidistrikt (dummy)",
    },
    {
      ...felles(ID.obsvSensor, 2, "Automatisk røykdeteksjon fra skogbrannkamera. (dummy)"),
      kontaktinformasjon: "110 Sør-Øst (dummy)",
      OPSoperatør: false,
      sensor: true,
      virksomhet: "Ringerike brann- og redningstjeneste (dummy)",
    },
  ],

  observasjoner,
  objekter,

  objektgrupper: [
    {
      id: ID.h2Gruppe,
      hendelseId: ID.h2,
      navn: "Togvogn 2 (avsporet) (dummy)",
      objektIds: [ID.objPerson1, ID.objPerson2, ID.objLast],
    },
  ],

  ressurser: [
    {
      ...felles(ID.rP01, 12, "Innsatsleders kjøretøy, står ved KO. (dummy)"),
      ressursType: "Transportmiddel",
      type: "litenBil",
      posisjon: punkt(10.2819, 60.1844),
      aktør: "politi",
      ressursID: "P-01 (dummy)",
      tilgjengelighetOps: "opptatt",
      tilgjengelighetHendelse: "opptatt",
      utstyr: ["Nødnett (dummy)", "KO-utstyr (dummy)"],
      hendelseId: ID.h1,
      tiltakslokasjonIds: [ID.h1KO],
    },
    {
      ...felles(ID.rB11, 8, "Mannskapsbil med fire mannskaper ved begrensningslinjen. (dummy)"),
      ressursType: "Transportmiddel",
      type: "storBil",
      posisjon: punkt(10.311, 60.1976),
      aktør: "brann",
      ressursID: "B-11 (dummy)",
      tilgjengelighetOps: "opptatt",
      tilgjengelighetHendelse: "opptatt",
      utstyr: ["Skogbrannpumpe (dummy)", "1200 m slange (dummy)", "3000 l vanntank (dummy)"],
      hendelseId: ID.h1,
      tiltakslokasjonIds: [ID.h1Våt],
    },
    {
      ...felles(ID.rA04, 66, "Ambulanse ved triage. (dummy)"),
      ressursType: "Transportmiddel",
      type: "storBil",
      posisjon: punkt(10.3134, 60.1778),
      aktør: "helse",
      ressursID: "A-04 (dummy)",
      tilgjengelighetOps: "opptatt",
      tilgjengelighetHendelse: "opptatt",
      utstyr: ["Båre (dummy)", "Akuttmedisinsk utstyr (dummy)"],
      hendelseId: ID.h2,
      tiltakslokasjonIds: [ID.h2Triage],
    },
    {
      ...felles(
        ID.rLNOHE,
        50,
        "Skogbrannhelikopter stilt til disposisjon via HRS. Står på bakken og fyller drivstoff, klart for nytt oppdrag fra innsatsleder. (dummy)",
      ),
      ressursType: "Transportmiddel",
      type: "helikopterMedLift",
      posisjon: punkt(10.317, 60.2143),
      aktør: "HRS",
      ressursID: "LN-OHE (dummy)",
      tilgjengelighetOps: "opptatt",
      tilgjengelighetHendelse: "ledig",
      utstyr: ["Slukkebøtte 1000 l (dummy)", "Heis (dummy)"],
      hendelseId: ID.h1,
      tiltakslokasjonIds: [ID.h1Heli, ID.h1Vannbombing],
    },
    {
      ...felles(ID.rInnsatsleder, 12, "Innsatsleder politi. (dummy)"),
      ressursType: "Personell",
      rolle: "innsatsleder",
      transportmiddelId: ID.rP01,
      posisjon: punkt(10.2813, 60.184),
      aktør: "politi",
      ressursID: "IL-POLITI (dummy)",
      tilgjengelighetOps: "opptatt",
      tilgjengelighetHendelse: "opptatt",
      utstyr: ["Nødnett (dummy)"],
      hendelseId: ID.h1,
      tiltakslokasjonIds: [ID.h1KO],
    },
    {
      ...felles(ID.rFagleder, 8, "Fagleder brann. Leder slokkeinnsatsen i sektor sør. (dummy)"),
      ressursType: "Personell",
      rolle: "delleder",
      typeEkspert: "brannSkogbrann",
      transportmiddelId: ID.rB11,
      posisjon: punkt(10.3098, 60.1981),
      aktør: "brann",
      ressursID: "FL-BRANN (dummy)",
      tilgjengelighetOps: "opptatt",
      tilgjengelighetHendelse: "opptatt",
      utstyr: ["Nødnett (dummy)", "Kart og kompass (dummy)"],
      hendelseId: ID.h1,
      tiltakslokasjonIds: [ID.h1Våt],
    },
    {
      ...felles(ID.rLege, 70, "Lege fra Ringerike sykehus. Leder triage. (dummy)"),
      ressursType: "Personell",
      rolle: "lege",
      transportmiddelId: ID.rA04,
      posisjon: punkt(10.3141, 60.178),
      aktør: "helse",
      ressursID: "LEGE-1 (dummy)",
      tilgjengelighetOps: "opptatt",
      tilgjengelighetHendelse: "opptatt",
      utstyr: ["Akuttsekk (dummy)"],
      hendelseId: ID.h2,
      tiltakslokasjonIds: [ID.h2Triage, ID.h2Helsehjelp],
    },
    {
      ...felles(ID.rDroneoperatør, 95, "Droneoperatør politi. (dummy)"),
      ressursType: "Personell",
      posisjon: punkt(10.3176, 60.1803),
      aktør: "politi",
      ressursID: "P-DRONEOP-1 (dummy)",
      tilgjengelighetOps: "opptatt",
      tilgjengelighetHendelse: "opptatt",
      utstyr: ["Bakkestasjon (dummy)"],
      hendelseId: ID.h2,
      tiltakslokasjonIds: [ID.h2Søketeig],
    },
    {
      ...felles(ID.rDrone, 95, "Politidrone med varmesøkende kamera. (dummy)"),
      ressursType: "Drone",
      dronetype: "droneLuft",
      droneoperatørId: ID.rDroneoperatør,
      synsfelt: flate([
        [10.3195, 60.1815],
        [10.3186, 60.1834],
        [10.32, 60.1839],
        [10.3218, 60.1838],
        [10.3231, 60.1831],
      ]),
      posisjon: punkt(10.3195, 60.1815),
      aktør: "politi",
      ressursID: "P-DRONE-1 (dummy)",
      tilgjengelighetOps: "opptatt",
      tilgjengelighetHendelse: "opptatt",
      utstyr: ["Varmesøkende kamera (dummy)", "Zoomkamera (dummy)"],
      hendelseId: ID.h2,
      tiltakslokasjonIds: [ID.h2Søketeig],
    },
    {
      ...felles(ID.rDepot, 55, "Slange- og utstyrsdepot ved Hvalsmokrysset. (dummy)"),
      ressursType: "Depot",
      posisjon: punkt(10.2826, 60.1849),
      aktør: "sivilforsvar",
      ressursID: "SF-DEPOT-1 (dummy)",
      tilgjengelighetOps: "opptatt",
      tilgjengelighetHendelse: "delvisTilgjengelig",
      utstyr: ["2400 m slange (dummy)", "4 skogbrannpumper (dummy)", "Telt (dummy)", "Feltkjøkken (dummy)"],
      hendelseId: ID.h1,
      tiltakslokasjonIds: [],
    },
    {
      ...felles(ID.rHund, 98, "Ekvipasje fra Norske Redningshunder. Søker i teigen ved Randselva. (dummy)"),
      ressursType: "AnnenRessurs",
      type: "hund",
      posisjon: punkt(10.3192, 60.1822),
      aktør: "frivilligeOrganisasjoner",
      ressursID: "NRH-HUND-3 (dummy)",
      tilgjengelighetOps: "opptatt",
      tilgjengelighetHendelse: "opptatt",
      utstyr: ["GPS-sporing (dummy)"],
      hendelseId: ID.h2,
      tiltakslokasjonIds: [ID.h2Søketeig],
    },
    {
      ...felles(ID.rP22, 92, "ØVELSE. Patrulje ved oppmøtested. (dummy)"),
      ressursType: "Transportmiddel",
      type: "litenBil",
      posisjon: punkt(10.2964, 60.1881),
      aktør: "politi",
      ressursID: "P-22 (dummy)",
      tilgjengelighetOps: "delvisTilgjengelig",
      tilgjengelighetHendelse: "opptatt",
      utstyr: ["Nødnett (dummy)", "Vernesett (dummy)"],
      hendelseId: ID.h3,
      tiltakslokasjonIds: [ID.h3Oppmøte],
    },
    {
      ...felles(ID.rA09, 110, "Fri ressurs. Ledig ambulanse ved Hønefoss sentrum. (dummy)"),
      ressursType: "Transportmiddel",
      type: "storBil",
      posisjon: punkt(10.258, 60.168),
      aktør: "helse",
      ressursID: "A-09 (dummy)",
      tilgjengelighetOps: "ledig",
      tilgjengelighetHendelse: "ikkeSatt",
      utstyr: ["Båre (dummy)", "Akuttmedisinsk utstyr (dummy)"],
      hendelseId: null,
      tiltakslokasjonIds: [],
    },
    {
      ...felles(ID.rP14, 110, "Fri ressurs. Patrulje som avslutter et annet oppdrag. (dummy)"),
      ressursType: "Transportmiddel",
      type: "litenBil",
      posisjon: punkt(10.27, 60.172),
      aktør: "politi",
      ressursID: "P-14 (dummy)",
      tilgjengelighetOps: "delvisTilgjengelig",
      tilgjengelighetHendelse: "ikkeSatt",
      utstyr: ["Nødnett (dummy)"],
      hendelseId: null,
      tiltakslokasjonIds: [],
    },
  ],

  tiltakslokasjoner: [
    /* Utkvittert før nåsituasjonen, slik at arkivet har et ekte eksempel fra start. */
    {
      ...felles(
        ID.h1FørsteOppmøte,
        4,
        "Første oppmøte fullført – mannskap overført til Hvalsmokrysset IL-KO (dummy)",
      ),
      identifikasjon: { lokalId: ID.h1FørsteOppmøte, navnerom: NAVNEROM, versjonId: "1.1" },
      oppdateringstidspunkt: t(NÅ - 35),
      gyldigTil: t(NÅ - 35),
      hendelseId: ID.h1,
      posisjon: punkt(10.2553, 60.1672),
      type: "oppmøtested",
      aktør: "brann",
      status: "gjennomførtEllerAvsluttet",
      prioritetTiltak: 2,
    },
    {
      ...felles(ID.h1KO, 15, "Innsatsleders KO ved Hvalsmokrysset. (dummy)"),
      hendelseId: ID.h1,
      posisjon: punkt(10.2815, 60.1842),
      type: "innsatsledersKO",
      aktør: "politi",
      status: "pågåendeEllerAktivt",
      prioritetTiltak: 1,
    },
    {
      ...felles(ID.h1Heli, 48, "Landingsplass og fylling av drivstoff på Eggemoen flyplass (ENEG). (dummy)"),
      hendelseId: ID.h1,
      posisjon: punkt(10.3174, 60.2145),
      type: "helikopterlandingsplass",
      aktør: "brann",
      status: "pågåendeEllerAktivt",
      prioritetTiltak: 1,
    },
    {
      ...felles(ID.h1Gul, 30, "Ytre sone rundt brannen. (dummy)"),
      hendelseId: ID.h1,
      posisjon: flate([
        [10.3, 60.21],
        [10.3225, 60.211],
        [10.326, 60.203],
        [10.319, 60.198],
        [10.302, 60.199],
      ]),
      type: "faresone",
      aktør: "brann",
      status: "pågåendeEllerAktivt",
      prioritetTiltak: 2,
      typeFaresone: "gulSone",
    },
    {
      ...felles(ID.h1Rød, 30, "Rød sone rundt aktiv brann. (dummy)"),
      hendelseId: ID.h1,
      posisjon: flate([
        [10.3055, 60.207],
        [10.3155, 60.2078],
        [10.321, 60.205],
        [10.3185, 60.2015],
        [10.314, 60.2005],
        [10.309, 60.201],
        [10.3058, 60.203],
      ]),
      type: "faresone",
      aktør: "brann",
      status: "pågåendeEllerAktivt",
      prioritetTiltak: 1,
      typeFaresone: "rødSone",
    },
    {
      ...felles(ID.h1Våt, 60, "Våt begrensningslinje på sørkanten av moen. (dummy)"),
      hendelseId: ID.h1,
      posisjon: linje([
        [10.302, 60.1985],
        [10.31, 60.1972],
        [10.319, 60.1975],
        [10.325, 60.1992],
      ]),
      type: "begrensningslinjeVåt",
      aktør: "brann",
      status: "pågåendeEllerAktivt",
      prioritetTiltak: 1,
    },
    {
      ...felles(ID.h1Vannbombing, 55, "Slipp fra LN-OHE over brannfronten. (dummy)"),
      hendelseId: ID.h1,
      posisjon: flate([
        [10.3085, 60.2032],
        [10.317, 60.2034],
        [10.3188, 60.2014],
        [10.3092, 60.2008],
      ]),
      type: "vannbombing",
      aktør: "brann",
      status: "pågåendeEllerAktivt",
      prioritetTiltak: 2,
    },
    {
      ...felles(ID.h1SikkerRute, 28, "Sikker rute langs E16 fra Hønefoss til Hvalsmokrysset. (dummy)"),
      hendelseId: ID.h1,
      posisjon: linje([
        [10.262, 60.17],
        [10.268, 60.1745],
        [10.274, 60.179],
        [10.279, 60.1825],
        [10.2815, 60.1842],
      ]),
      type: "sikkerRute",
      aktør: "politi",
      status: "pågåendeEllerAktivt",
      prioritetTiltak: 2,
      typeRute: "toveis",
    },
    {
      ...felles(ID.h1Avsperring, 32, "Eggemoveien stengt nord for brannstedet. Mulig arnested ved rasteplass. (dummy)"),
      hendelseId: ID.h1,
      posisjon: linje([
        [10.3068, 60.2118],
        [10.3082, 60.2122],
      ]),
      type: "avsperring",
      aktør: "politi",
      status: "pågåendeEllerAktivt",
      prioritetTiltak: 3,
      bevarÅsted: true,
    },
    {
      ...felles(ID.h2Triage, 68, "Triage på jordet sør for sporet. (dummy)"),
      hendelseId: ID.h2,
      posisjon: punkt(10.3138, 60.1779),
      type: "triage",
      aktør: "helse",
      status: "pågåendeEllerAktivt",
      prioritetTiltak: 1,
    },
    {
      ...felles(ID.h2Helsehjelp, 70, "Behandlingsplass for lettere skadde. (dummy)"),
      hendelseId: ID.h2,
      posisjon: punkt(10.3126, 60.1775),
      type: "helsehjelp",
      aktør: "helse",
      status: "pågåendeEllerAktivt",
      prioritetTiltak: 2,
    },
    {
      ...felles(ID.h2Levering, 72, "Akuttmottaket ved Ringerike sykehus. (dummy)"),
      hendelseId: ID.h2,
      posisjon: punkt(10.255, 60.1481),
      type: "leveringssted",
      aktør: "helse",
      status: "pågåendeEllerAktivt",
      prioritetTiltak: 2,
    },
    {
      ...felles(ID.h2Kjørerute, 72, "Enveis ambulanserute langs E16 fra Hval til Ringerike sykehus. (dummy)"),
      hendelseId: ID.h2,
      posisjon: linje([
        [10.3128, 60.1772],
        [10.304, 60.176],
        [10.292, 60.174],
        [10.28, 60.17],
        [10.27, 60.164],
        [10.262, 60.156],
        [10.255, 60.1481],
      ]),
      type: "kjørerute",
      aktør: "helse",
      status: "pågåendeEllerAktivt",
      prioritetTiltak: 2,
      typeRute: "enveis",
    },
    {
      ...felles(ID.h2Søketeig, 96, "Søk etter savnet passasjer i skogholtet ved Randselva. (dummy)"),
      hendelseId: ID.h2,
      posisjon: flate([
        [10.317, 60.1802],
        [10.3225, 60.1812],
        [10.3238, 60.184],
        [10.3185, 60.1838],
      ]),
      type: "søketeigsone",
      aktør: "politi",
      status: "pågåendeEllerAktivt",
      prioritetTiltak: 1,
      bevarÅsted: true,
    },
    {
      ...felles(ID.h3Oppmøte, 92, "ØVELSE. Oppmøtested ved leirporten. (dummy)"),
      hendelseId: ID.h3,
      posisjon: punkt(10.2962, 60.188),
      type: "oppmøtested",
      aktør: "politi",
      status: "pågåendeEllerAktivt",
      prioritetTiltak: 1,
    },
    {
      ...felles(ID.h3Evakuering, 94, "ØVELSE. Evakueringspunkt for markører. (dummy)"),
      hendelseId: ID.h3,
      posisjon: punkt(10.3035, 60.1878),
      type: "evakueringspunkt",
      aktør: "helse",
      status: "planlagt",
      prioritetTiltak: 2,
    },
    {
      ...felles(ID.h3Rød, 93, "ØVELSE. Rød sone rundt stabsbrakka. (dummy)"),
      hendelseId: ID.h3,
      posisjon: rektangel(10.2985, 60.1885, 10.3021, 60.1901),
      type: "faresone",
      aktør: "politi",
      status: "pågåendeEllerAktivt",
      prioritetTiltak: 1,
      typeFaresone: "rødSone",
    },
  ],

  lokaleReferansesystemer,

  kontekster: [
    {
      ...felles(ID.h1KtxPark, 22, "Eggemoen Aviation & Technology Park (dummy)"),
      hendelseId: ID.h1,
      type: "beskyttelsesverdigInfrastruktur",
      aktør: "offentligeAktører",
      posisjon: punkt(10.3125, 60.213),
    },
    {
      ...felles(ID.h1KtxDrivstoff, 22, "Drivstoffdepot Jet-A1 ved ENEG (dummy)"),
      hendelseId: ID.h1,
      type: "farekilder",
      aktør: "industrivern",
      posisjon: punkt(10.3205, 60.2155),
    },
    {
      ...felles(ID.h1KtxSykehjem, 40, "Hønefoss omsorgssenter / sykehjem. Sårbart for røyk. (dummy)"),
      hendelseId: ID.h1,
      type: "sårbartObjekt",
      aktør: "helse",
      posisjon: punkt(10.264, 60.1688),
    },
    {
      ...felles(ID.h2KtxKraft, 75, "15 kV kontaktledning frakoblet og jordet av Bane NOR (dummy)"),
      hendelseId: ID.h2,
      type: "spenningsløsKraftledning",
      aktør: "offentligeAktører",
      posisjon: linje([
        [10.305, 60.1772],
        [10.311, 60.178],
        [10.315, 60.1786],
        [10.32, 60.1795],
        [10.326, 60.1808],
      ]),
    },
    {
      ...felles(ID.h2KtxHinder, 67, "Stengt planovergang Hvalsveien (dummy)"),
      hendelseId: ID.h2,
      type: "hinderSperring",
      aktør: "politi",
      posisjon: punkt(10.3112, 60.1781),
    },
  ],
};
