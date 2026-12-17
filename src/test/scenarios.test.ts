import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import {
  SCENARIOSETT,
  SCENARIOTID,
  STANDARD_SCENARIO,
  ferskKopi,
  nabosett,
  nedbørssentrumFor,
  scenariosett,
  settstørrelse,
} from "@/data/scenarios";
import { DUMMYMERKE, erDummy } from "@/lib/dummy";
import { AKTØRFARGE, byggRegister } from "@/lib/situasjonsbilde";
import { timerFram } from "@/lib/tidslinje";
import { isohyeter } from "@/lib/vaerlag";
import { åpenMeteoUrl } from "@/services/weatherService";
import type { Hendelse, Scenario } from "@/types/geografiskeHendelser";
import { validerScenario } from "@/utils/schemaValidation";

const sett = (id: "ringerike" | "drammen" | "drobak" | "oslo") => scenariosett(id);
const drammen = sett("drammen").data;
const drobak = sett("drobak").data;
const oslo = sett("oslo").data;

/** Feltene som bare har konstruert innhold og derfor skal merkes med (dummy). */
const KONSTRUERTE = new Set([
  "betegnelse",
  "beskrivelse",
  "kommentar",
  "navn",
  "ressursID",
  "kontaktinformasjon",
  "virksomhet",
  "lokalitetstype",
  "utstyr",
]);

function tekster(verdi: unknown, felt = "", funn: [string, string][] = []): [string, string][] {
  if (typeof verdi === "string") funn.push([felt, verdi]);
  else if (Array.isArray(verdi)) for (const element of verdi) tekster(element, felt, funn);
  else if (typeof verdi === "object" && verdi !== null)
    for (const [nøkkel, innhold] of Object.entries(verdi)) tekster(innhold, nøkkel, funn);
  return funn;
}

const fram = (estimert: string | undefined) => timerFram(estimert, SCENARIOTID);
/** Kodeverdien fra hendelsens egen typekodeliste; AnnenHendelse har ingen. */
const typekode = (h: Hendelse): string => {
  switch (h.hendelsesType) {
    case "Naturhendelse":
      return h.naturhendelseType;
    case "Ulykke":
      return h.ulykkeType;
    case "Sikkerhetshendelse":
      return h.sikkerhetshendelseType;
    case "PlanlagtHendelse":
      return h.planlagtHendelsesType;
    case "Helsesamvirke":
      return h.samvirkeType;
    case "AnnenHendelse":
      return h.hendelsesType;
  }
};
const typer = (s: Scenario) => s.hendelser.map(typekode);

describe("scenarioregisteret", () => {
  it("har de fire settene med senter, zoom og anbefalt vær", () => {
    expect(SCENARIOSETT.map((s) => s.id)).toEqual(["ringerike", "drammen", "drobak", "oslo"]);
    expect(STANDARD_SCENARIO).toBe("ringerike");
    expect(sett("ringerike")).toMatchObject({ defaultZoom: 12, defaultWeatherMode: "tørke" });
    expect(sett("drammen")).toMatchObject({
      center: [59.744, 10.22],
      defaultZoom: 13,
      defaultWeatherMode: "styrtregn",
    });
    expect(sett("drobak")).toMatchObject({
      center: [59.67, 10.614],
      defaultZoom: 13,
      defaultWeatherMode: "styrtregn",
    });
    expect(sett("oslo")).toMatchObject({
      center: [59.914, 10.745],
      defaultZoom: 13,
      defaultWeatherMode: "tørke",
      chipLabel: "Oslo",
    });
  });

  it("teller hendelser og ressurser per sett for velgeren", () => {
    expect(settstørrelse(sett("ringerike"))).toEqual({ hendelser: 3, ressurser: 14 });
    expect(settstørrelse(sett("drammen")).hendelser).toBe(10);
    expect(settstørrelse(sett("drobak")).hendelser).toBe(7);
  });

  it("blar i ring mellom settene", () => {
    expect(nabosett("ringerike", 1).id).toBe("drammen");
    expect(nabosett("drobak", 1).id).toBe("oslo");
    expect(nabosett("oslo", 1).id).toBe("ringerike");
    expect(nabosett("ringerike", -1).id).toBe("oslo");
  });

  it("gir en fersk kopi som kan endres uten å røre utgangspunktet", () => {
    const kopi = ferskKopi("drammen");
    expect(kopi).toEqual(drammen);
    expect(kopi).not.toBe(drammen);
    kopi.hendelser.pop();
    kopi.ressurser[0]!.utstyr.push("Ekstra (dummy)");
    expect(ferskKopi("drammen")).toEqual(drammen);
    expect(drammen.hendelser).toHaveLength(10);
  });

  it("henter live vær og tegner nedbørscellen for scenariets eget sted", () => {
    const url = åpenMeteoUrl(sett("drammen").weatherPlace);
    expect(url).toContain("latitude=59.744&longitude=10.22&");
    expect(åpenMeteoUrl(sett("ringerike").weatherPlace)).toContain("latitude=60.189&longitude=10.295&");
    const sentrum = nedbørssentrumFor(sett("drobak"));
    expect(sentrum).toEqual([10.614, 59.67]);
    const ring = isohyeter(58, 24, false, sentrum)[0]!.ring;
    const lengder = ring.map((p) => p[0]!);
    expect(Math.min(...lengder)).toBeLessThan(10.614);
    expect(Math.max(...lengder)).toBeGreaterThan(10.614);
  });
});

describe.each(SCENARIOSETT.map((s) => [s.id, s.data] as const))("scenariosettet %s", (_id, data) => {
  it("oppfyller alle skjemarestriksjonene", () => {
    expect(validerScenario(data)).toEqual([]);
  });

  it("merker hver konstruerte tekst med nøyaktig ett (dummy) på slutten, og aldri koder eller id-er", () => {
    for (const [felt, tekst] of tekster(data)) {
      if (KONSTRUERTE.has(felt)) {
        expect(erDummy(tekst), `${felt}: ${tekst}`).toBe(true);
        expect(tekst.split(DUMMYMERKE).length - 1, `${felt}: ${tekst}`).toBe(1);
      } else expect(tekst.includes(DUMMYMERKE), `${felt}: ${tekst}`).toBe(false);
    }
  });

  it("har bare relasjoner som peker på objekter i samme sett", () => {
    const register = byggRegister(data);
    const finnes = (id: string | null | undefined, hva: string) => {
      if (id) expect(register.has(id), `${hva}: ${id}`).toBe(true);
    };
    const unike = [...register.keys()];
    expect(new Set(unike).size).toBe(unike.length);
    for (const s of data.sammensatteHendelser) s.hendelseIds.forEach((id) => finnes(id, "sammensatt"));
    for (const h of data.hendelser) {
      h.innmelderIds.forEach((id) => finnes(id, "innmelder"));
      h.sammensattHendelseIds.forEach((id) => finnes(id, "sammensattHendelse"));
    }
    for (const r of data.ressurser) {
      finnes(r.hendelseId, "ressurs.hendelse");
      r.tiltakslokasjonIds.forEach((id) => finnes(id, "ressurs.tiltak"));
      if (r.ressursType === "Personell") finnes(r.transportmiddelId, "transportmiddel");
      if (r.ressursType === "Drone") finnes(r.droneoperatørId, "droneoperatør");
      /* En ressurs arbeider bare på tiltak i hendelsen den er tilordnet. */
      for (const id of r.tiltakslokasjonIds)
        expect(
          data.tiltakslokasjoner.find((t) => t.identifikasjon.lokalId === id)?.hendelseId,
          r.ressursID,
        ).toBe(r.hendelseId);
    }
    for (const o of data.observasjoner) {
      finnes(o.observatørId, "observatør");
      finnes(o.observertAvRessursId, "observertAv");
      o.objektIds.forEach((id) => finnes(id, "observasjon.objekt"));
    }
    for (const o of data.objekter) {
      finnes(o.hendelseId, "objekt.hendelse");
      o.observasjonIds.forEach((id) => finnes(id, "objekt.observasjon"));
    }
    for (const liste of [
      data.tiltakslokasjoner,
      data.kontekster,
      data.skadesteder,
      data.hendelsesområder,
      data.innsatsområder,
      data.lokaleReferansesystemer,
      data.objektgrupper,
    ])
      for (const o of liste) finnes(o.hendelseId, "hendelse");
  });

  it("har to frie ressurser uten hendelse", () => {
    const frie = data.ressurser.filter((r) => r.hendelseId === null);
    expect(frie).toHaveLength(2);
    for (const r of frie) expect(r.tilgjengelighetHendelse).toBe("ikkeSatt");
  });
});

describe("Drammen & Lier", () => {
  const hendelse = (navn: string) => drammen.hendelser.find((h) => h.betegnelse?.includes(navn))!;
  const flom = hendelse("Storflom");
  const skred = hendelse("Kvikkleireskred");
  const tiltak = (id: string) => drammen.tiltakslokasjoner.filter((t) => t.hendelseId === id);

  it("har én sammensatt hendelse og ti hendelser med ulike symboler", () => {
    expect(drammen.sammensatteHendelser).toHaveLength(1);
    expect(typer(drammen)).toEqual([
      "flom",
      "skred",
      "brann",
      "bygningsulykke",
      "brannABA",
      "trafikkulykke",
      "personskade",
      "firstResponder",
      "ekstremvær",
      "AnnenHendelse",
    ]);
    expect(flom.punkt.coordinates).toEqual([10.2045, 59.744]);
    expect(skred.punkt.coordinates).toEqual([10.242, 59.7495]);
  });

  it("gir flommen de fire aktørperspektivene", () => {
    expect(flom.opphavsaktør).toBe("brann");
    expect(flom.aktørPerspektiv).toEqual([
      { aktør: "brann", prioritet: "høy", kompleksitet: "komplisert" },
      { aktør: "politi", prioritet: "høy", kompleksitet: "komplisert" },
      { aktør: "helse", prioritet: "middels", kompleksitet: "komplisert" },
      { aktør: "HRS", prioritet: "lav", kompleksitet: "rutine" },
    ]);
  });

  it("framskriver flomområdet og skredområdet til +1t og +3t", () => {
    for (const [id, type] of [
      [flom.identifikasjon.lokalId, "flomområde"],
      [skred.identifikasjon.lokalId, "skredområde"],
    ] as const) {
      const sted = drammen.skadesteder.find((s) => s.hendelseId === id)!;
      expect(sted.typeSkadested).toBe(type);
      expect(sted.framskriving.map((f) => [f.typeSkadested, fram(f.estimertTidspunkt)])).toEqual([
        [type, 1],
        [type, 3],
      ]);
    }
    const flomId = flom.identifikasjon.lokalId;
    for (const områder of [drammen.hendelsesområder, drammen.innsatsområder])
      expect(
        områder.find((o) => o.hendelseId === flomId)!.scenario.map((f) => fram(f.estimertTidspunkt)),
      ).toEqual([1, 3]);
  });

  it("viser samvirket mellom Brann og Sivilforsvaret i flomtiltakene", () => {
    const etter = Object.fromEntries(
      tiltak(flom.identifikasjon.lokalId).map((t) => [t.type, t] as const),
    );
    expect(
      Object.fromEntries(Object.entries(etter).map(([type, t]) => [type, t.aktør])),
    ).toEqual({
      vannpumpe: "sivilforsvar",
      vannslange: "sivilforsvar",
      sikring: "sivilforsvar",
      arbeidsområde: "sivilforsvar",
      sektorgrense: "brann",
      depot: "sivilforsvar",
      sambandsinstallasjon: "sivilforsvar",
      kommandoplass: "brann",
      evakueringssone: "politi",
      evakuerteOgPårørendesenter: "offentligeAktører",
      parkeringsplass: "sivilforsvar",
    });
    expect(etter["sikring"]?.bevarÅsted).toBe(false);
    expect(etter["vannslange"]?.posisjon.type).toBe("LineString");
    expect(etter["sektorgrense"]?.posisjon.type).toBe("LineString");
    expect(etter["evakueringssone"]?.posisjon.type).toBe("Polygon");
  });

  it("har alle tre faresonefargene og leveringssted ved skredet", () => {
    const egne = tiltak(skred.identifikasjon.lokalId);
    expect(egne.filter((t) => t.type === "faresone").map((t) => t.typeFaresone).sort()).toEqual([
      "grønnSone",
      "gulSone",
      "rødSone",
    ]);
    expect(egne.find((t) => t.type === "leveringssted")).toMatchObject({
      aktør: "helse",
      posisjon: { coordinates: [10.2358, 59.7428] },
    });
  });

  it("har fargekode bygg på Holmen og rutenett A1–B2 over skredet", () => {
    const systemer = drammen.lokaleReferansesystemer;
    const rutenett = systemer.find((s) => s.typeReferansesystem === "rutenett");
    expect(rutenett?.typeReferansesystem === "rutenett" && rutenett.referanseruter.map((r) => r.referanse)).toEqual(
      ["A1", "A2", "B1", "B2"],
    );
    const fargekode = systemer.find((s) => s.typeReferansesystem === "fargekodeBygg");
    expect(
      fargekode?.typeReferansesystem === "fargekodeBygg" && fargekode.fargekodeBygg.map((s) => s.bygningsSide),
    ).toEqual(["hvit", "sort", "grønn", "rød"]);
  });

  it("har ressursene med de nye symboltypene", () => {
    const r = (id: string) => drammen.ressurser.find((x) => x.ressursID === `${id} (dummy)`)!;
    expect(r("SF-PUMPE-1")).toMatchObject({ ressursType: "AnnenRessurs", type: "aggregat", aktør: "sivilforsvar" });
    expect(r("SF-LENSE-1")).toMatchObject({ ressursType: "AnnenRessurs", type: "annenRessurs" });
    expect(r("SF-LAGLEDER")).toMatchObject({
      rolle: "delleder",
      transportmiddelId: r("SF-FIG-1").identifikasjon.lokalId,
    });
    expect(r("SF-DEPOT-2").ressursType).toBe("Depot");
    expect(r("BR-LEDER")).toMatchObject({ rolle: "innsatsleder", typeEkspert: "flom", aktør: "brann" });
    expect(r("BR-UGV-1")).toMatchObject({ ressursType: "Drone", dronetype: "droneLand" });
    expect(r("HV-BV206")).toMatchObject({ type: "annetTransportmiddel", aktør: "forsvar" });
    expect(r("FORSVAR-GEO")).toMatchObject({ typeEkspert: "geotekniskRiskoOgNaturfare" });
    expect(r("EVAK-BUSS-1")).toMatchObject({ type: "buss", aktør: "helse" });
    expect(r("H-LEGE-2")).toMatchObject({ rolle: "lege" });
    expect(r("BEREDSKAP-TOG")).toMatchObject({ type: "tog", aktør: "offentligeAktører" });
    expect(r("MET-EKSPERT")).toMatchObject({ typeEkspert: "værKlimarisiko" });
    expect(r("INFRA-EKSPERT")).toMatchObject({ typeEkspert: "transportInfrastruktursikkerhet" });
  });

  it("har kontekst og objekter av alle de etterspurte typene", () => {
    expect(new Set(drammen.kontekster.map((k) => k.type))).toEqual(
      new Set([
        "ødelagtInfrastruktur",
        "beskyttelsesverdigInfrastruktur",
        "sårbartObjekt",
        "hinderSperring",
        "annenKontekst",
        "farekilder",
      ]),
    );
    expect(drammen.objekter.map((o) => o.typeObjekt)).toEqual(["bygg", "dyr", "annet"]);
  });
});

describe("Oslofjorden & Drøbak", () => {
  const r = (id: string) => drobak.ressurser.find((x) => x.ressursID === `${id} (dummy)`)!;

  it("har én sammensatt hendelse og de sju sjø-, luft- og CBRNE-hendelsene", () => {
    expect(drobak.sammensatteHendelser).toHaveLength(1);
    expect(typer(drobak)).toEqual([
      "sjøhendelse",
      "personIVann",
      "dykkerulykke",
      "CBRNE",
      "lufthendelse",
      "personIFare",
      "sabotasje",
    ]);
    expect(drobak.hendelser.map((h) => h.opphavsaktør)).toEqual([
      "HRS",
      "HRS",
      "HRS",
      "brann",
      "HRS",
      "HRS",
      "politi",
    ]);
    expect(drobak.hendelser[0]!.aktørPerspektiv).toEqual([
      { aktør: "HRS", prioritet: "høy", kompleksitet: "komplisert" },
      { aktør: "politi", prioritet: "høy", kompleksitet: "komplisert" },
      { aktør: "helse", prioritet: "høy", kompleksitet: "komplisert" },
      { aktør: "brann", prioritet: "middels", kompleksitet: "komplisert" },
    ]);
  });

  it("har de maritime tiltakene med riktig aktør", () => {
    const aktør = (type: string) => drobak.tiltakslokasjoner.find((t) => t.type === type)?.aktør;
    expect({
      mottakssenter: aktør("mottakssenter"),
      samleplass: aktør("samleplass"),
      dekontaminering: aktør("dekontaminering"),
      møtepunkt: aktør("møtepunkt"),
      observasjonspost: aktør("observasjonspost"),
      søketeigsone: aktør("søketeigsone"),
      helikopterlandingsplass: aktør("helikopterlandingsplass"),
      triage: aktør("triage"),
      sikkerRute: aktør("sikkerRute"),
    }).toEqual({
      mottakssenter: "politi",
      samleplass: "helse",
      dekontaminering: "brann",
      møtepunkt: "politi",
      observasjonspost: "forsvar",
      søketeigsone: "HRS",
      helikopterlandingsplass: "helse",
      triage: "helse",
      sikkerRute: "politi",
    });
    const soner = drobak.tiltakslokasjoner.filter((t) => t.type === "faresone");
    expect(soner.map((t) => t.typeFaresone).sort()).toEqual(["grønnSone", "gulSone", "rødSone"]);
    expect(soner.every((t) => t.aktør === "brann")).toBe(true);
    expect(drobak.tiltakslokasjoner.find((t) => t.type === "sikkerRute")?.typeRute).toBe("toveis");
  });

  it("har rutenett A1–C2 over søkeområdet", () => {
    const rutenett = drobak.lokaleReferansesystemer[0]!;
    expect(rutenett.typeReferansesystem === "rutenett" && rutenett.referanseruter.map((x) => x.referanse)).toEqual([
      "A1",
      "A2",
      "B1",
      "B2",
      "C1",
      "C2",
    ]);
  });

  it("har ressurser for sjø, luft og under vann", () => {
    for (const id of ["RS-154", "P-BÅT-1", "BR-BÅT-1", "H-BÅT-1"])
      expect(r(id)).toMatchObject({ ressursType: "Transportmiddel", type: "båt" });
    expect([r("RS-154").aktør, r("P-BÅT-1").aktør, r("BR-BÅT-1").aktør, r("H-BÅT-1").aktør]).toEqual([
      "frivilligeOrganisasjoner",
      "politi",
      "brann",
      "helse",
    ]);
    expect(r("RS-JET-1")).toMatchObject({ type: "vannscooter", aktør: "frivilligeOrganisasjoner" });
    expect(r("SAR-QUEEN-1")).toMatchObject({ type: "helikopterMedLift", aktør: "forsvar" });
    expect(r("LA-11")).toMatchObject({ type: "helikopterUtenLift", aktør: "helse" });
    expect(r("LN-SAR")).toMatchObject({ type: "fly", aktør: "frivilligeOrganisasjoner" });
    const rov = r("UUV-ROV-1");
    expect(rov).toMatchObject({ ressursType: "Drone", dronetype: "droneVann" });
    expect(rov.ressursType === "Drone" && rov.synsfelt?.type).toBe("Polygon");
    expect(r("AMFI-DRONE-1")).toMatchObject({ dronetype: "droneAnnen" });
    expect(r("HRS-KUST")).toMatchObject({ aktør: "HRS", typeEkspert: "sjøKystfare" });
    expect(r("FORSVAR-CBRNE")).toMatchObject({ aktør: "forsvar", typeEkspert: "CBRNE" });
    expect(r("HRS-SAR")).toMatchObject({ aktør: "HRS", typeEkspert: "søkRedning" });
    const dekon = drobak.tiltakslokasjoner.find((t) => t.type === "dekontaminering")!;
    expect(r("SF-DEKON")).toMatchObject({
      aktør: "sivilforsvar",
      tiltakslokasjonIds: [dekon.identifikasjon.lokalId],
    });
  });

  it("har objekter, observasjonsmåter og begge XOR-kildene", () => {
    expect(drobak.objekter.map((o) => o.typeObjekt)).toEqual([
      "nødsignal",
      "funn",
      "transportmiddel",
      "last",
    ]);
    const måter = new Set(drobak.observasjoner.map((o) => o.observasjonsmåte));
    for (const måte of ["luktet", "hørt", "berørt", "sett"] as const) expect(måter.has(måte)).toBe(true);
    expect(drobak.observasjoner.some((o) => o.observatørId)).toBe(true);
    expect(drobak.observasjoner.some((o) => o.observertAvRessursId)).toBe(true);
    expect(new Set(drobak.observasjoner.map((o) => o.posisjonskvalitet)).size).toBeGreaterThanOrEqual(4);
    /* Nødsignalet er observert av en automatisk sensor. */
    const nødsignal = drobak.objekter.find((o) => o.typeObjekt === "nødsignal")!;
    const observasjon = drobak.observasjoner.find(
      (o) => o.identifikasjon.lokalId === nødsignal.observasjonIds[0],
    )!;
    expect(
      drobak.observatører.find((o) => o.identifikasjon.lokalId === observasjon.observatørId)?.sensor,
    ).toBe(true);
    expect(new Set(drobak.kontekster.map((k) => k.type))).toEqual(
      new Set(["farekilder", "folkeansamling", "beskyttelsesverdigInfrastruktur"]),
    );
  });
});

describe("Oslo sentrum & Holmenkollen", () => {
  const tiltak = (type: string) => oslo.tiltakslokasjoner.filter((t) => t.type === type);
  const ressurs = (ressursID: string) => {
    const funnet = oslo.ressurser.find((r) => r.ressursID === ressursID);
    if (!funnet) throw new Error(`Mangler ${ressursID}`);
    return funnet;
  };

  it("har én sammensatt hendelse og de 19 hendelsene med hver sin type", () => {
    expect(oslo.sammensatteHendelser).toHaveLength(1);
    expect(oslo.sammensatteHendelser[0]?.kommentar).toBe(
      "Statsbesøk, stordemo og samtidige tunnelhendelser Oslo (dummy)",
    );
    expect(typer(oslo)).toEqual([
      "VIP",
      "demonstrasjon",
      "arrangement",
      "annenPlanlagtHendelse",
      "tunnelulykkeVei",
      "tunnelbrannVei",
      "tunnelulykkeJernbane",
      "tunnelbrannJernbane",
      "savnetPerson",
      "annenUlykke",
      "terror",
      "bombetrussel",
      "vold",
      "orden",
      "helserelatertSikkerhetssituasjon",
      "annenSikkerhetshendelse",
      "tvang",
      "snøskred",
      "annenNaturhendelse",
    ]);
  });

  it("står på koordinatene og med opphavsaktøren fra bestillingen", () => {
    const sted = (betegnelse: string) => {
      const h = oslo.hendelser.find((x) => x.betegnelse === betegnelse);
      return [h?.punkt.coordinates, h?.opphavsaktør];
    };
    expect(sted("Statsbesøk – VIP-kortesje Slottsparken (dummy)")).toEqual([[10.7283, 59.9169], "politi"]);
    expect(sted("Kjøretøybrann i Festningstunnelen (dummy)")).toEqual([[10.736, 59.9082], "brann"]);
    expect(sted("Bistandsoppdrag helse/politi ved St. Hanshaugen (dummy)")).toEqual([[10.7415, 59.926], "helse"]);
    expect(sted("Skred i heng ved Holmenkollen / Voksenkollen (dummy)")).toEqual([[10.6673, 59.9583], "politi"]);
  });

  it("har bare kontraterror som øvelse", () => {
    expect(oslo.hendelser.filter((h) => h.øvelse).map((h) => h.betegnelse)).toEqual([
      "ØVELSE: Kontraterror Regjeringskvartalet (dummy)",
    ]);
  });

  it("har skredområde med framskriving én time fram", () => {
    const [skadested] = oslo.skadesteder;
    expect(skadested?.typeSkadested).toBe("skredområde");
    expect(skadested?.framskriving.map((f) => [f.typeSkadested, fram(f.estimertTidspunkt)])).toEqual([
      ["skredområde", 1],
    ]);
  });

  it("har de fire siste tiltakstypene og støttetiltakene", () => {
    expect(tiltak("bevarÅsted").map((t) => t.aktør)).toEqual(["politi"]);
    expect(tiltak("kontrollpunkt").map((t) => t.posisjon)).toEqual([
      { type: "Point", coordinates: [10.7305, 59.916] },
    ]);
    expect(tiltak("presseOgMedia").map((t) => t.posisjon)).toEqual([
      { type: "Point", coordinates: [10.7325, 59.9152] },
    ]);
    expect(tiltak("annetTiltak").map((t) => t.aktør)).toEqual(["forsvar"]);
    expect(tiltak("faresone")).toMatchObject([{ typeFaresone: "rødSone", bevarÅsted: true }]);
    expect(tiltak("sikkerRute")).toMatchObject([{ typeRute: "enveis" }]);
    expect(tiltak("avsperring")).toMatchObject([{ bevarÅsted: true }]);
    for (const type of ["evakueringssone", "søketeigsone", "kommandoplass"])
      expect(tiltak(type), type).toHaveLength(1);
  });

  it("har fargekode bygg på Oslo S og rutenett A1–B2 ved Holmenkollen", () => {
    const [bygg, nett] = oslo.lokaleReferansesystemer;
    expect(bygg?.navn).toBe("Fargekode Oslo S Sentralhallen (dummy)");
    expect(
      bygg?.typeReferansesystem === "fargekodeBygg" && bygg.fargekodeBygg.map((s) => s.bygningsSide),
    ).toEqual(["hvit", "sort", "grønn", "rød"]);
    expect(nett?.navn).toBe("Rutenett Holmenkollen skredområde (dummy)");
    expect(
      nett?.typeReferansesystem === "rutenett" && nett.referanseruter.map((r) => r.referanse).sort(),
    ).toEqual(["A1", "A2", "B1", "B2"]);
  });

  it("har de siste transportmidlene, bakkedronen, hunden og ekspertene", () => {
    expect(ressurs("P-MC-1 (dummy)")).toMatchObject({ type: "motorsykkel", aktør: "politi" });
    expect(ressurs("P-HEST-1 (dummy)")).toMatchObject({ type: "hest", aktør: "politi" });
    expect(ressurs("RK-SYKKEL-1 (dummy)")).toMatchObject({
      type: "sykkel",
      aktør: "frivilligeOrganisasjoner",
    });
    expect(ressurs("RK-SCOOTER-1 (dummy)")).toMatchObject({
      type: "snøscooter",
      aktør: "frivilligeOrganisasjoner",
    });
    expect(ressurs("P-BOMBEROBOT (dummy)")).toMatchObject({ dronetype: "droneLand", aktør: "politi" });
    expect(ressurs("P-HUND-EOD (dummy)")).toMatchObject({ type: "hund", aktør: "politi" });
    expect(ressurs("FHI-SMITTE-1 (dummy)")).toMatchObject({
      typeEkspert: "epidemiologiSmittevern",
      aktør: "helse",
    });
    expect(ressurs("EOD-EKSPERT-1 (dummy)")).toMatchObject({
      typeEkspert: "annenEkspertise",
      aktør: "forsvar",
    });
  });

  it("har objektene spor og ikkeSatt med observasjonsmåtene annet og ikkeSatt", () => {
    expect(oslo.objekter.map((o) => o.typeObjekt)).toEqual(["spor", "ikkeSatt"]);
    const [spor, gjenstand] = oslo.objekter;
    expect(spor?.observasjonIds).toHaveLength(2);
    const måter = oslo.observasjoner
      .filter((o) => gjenstand?.observasjonIds.includes(o.identifikasjon.lokalId))
      .map((o) => o.observasjonsmåte);
    expect(måter).toEqual(["annet", "ikkeSatt"]);
  });

  it("har kontekst for folkeansamling, beskyttelsesverdig infrastruktur og sårbart objekt", () => {
    expect(oslo.kontekster.map((k) => k.type)).toEqual([
      "folkeansamling",
      "folkeansamling",
      "beskyttelsesverdigInfrastruktur",
      "beskyttelsesverdigInfrastruktur",
      "sårbartObjekt",
    ]);
  });
});

describe("etatsfarger", () => {
  const css = readFileSync("src/styles.css", "utf8");
  const verdi = (variabel: string) =>
    new RegExp(`${variabel}:\\s*([^;]+);`).exec(css)?.[1]?.trim().toLowerCase();

  it("følger fargeguiden for de seks hovedfargene og HRS", () => {
    expect(verdi(AKTØRFARGE.politi)).toBe("#75aed2");
    expect(verdi(AKTØRFARGE.helse)).toBe("#f9c63f");
    expect(verdi(AKTØRFARGE.forsvar)).toBe("#8fad61");
    expect(verdi(AKTØRFARGE.brann)).toBe("#df545f");
    expect(verdi(AKTØRFARGE.sivilforsvar)).toBe("#f5a352");
    expect(verdi(AKTØRFARGE.andreAktører)).toBe("#000000");
    expect(verdi(AKTØRFARGE.HRS)).toBe("#0ea5e9");
    expect(verdi("--etat-tekst")).toBe("#0f172a");
  });

  it("gir alle aktørene under «Andre» sort med lys ytterkant", () => {
    for (const aktør of [
      "andreAktører",
      "offentligeAktører",
      "industrivern",
      "frivilligeOrganisasjoner",
    ] as const) {
      expect(verdi(AKTØRFARGE[aktør])).toBe("#000000");
      expect(verdi(`${AKTØRFARGE[aktør]}-kant`)).toBe("#94a3b8");
    }
  });
});
