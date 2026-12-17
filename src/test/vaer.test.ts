import { describe, expect, it } from "vitest";

import { ringerikeScenario } from "@/data/scenarios/ringerikeScenario";
import {
  dronestatus,
  hendelsesrisiko,
  helikopterstatus,
  iLe,
  isohyeter,
  isohyetnivåer,
  knappesammendrag,
  nedbørsforløp,
  peiling,
  vindsektorer,
} from "@/lib/vaerlag";
import {
  HISTORIKK_TIMER,
  PROGNOSE_TIMER,
  akkumulertVed,
  himmelretning,
  nedstrøms,
  styrtregnserie,
  tolkÅpenMeteo,
  tørkeserie,
  værVed,
} from "@/services/weatherService";

const tørke = tørkeserie();
const styrtregn = styrtregnserie();

describe("Scenariovær: Tørke & skogbrann", () => {
  it("har 72 timer historikk og 24 timer prognose", () => {
    expect(tørke.timer).toHaveLength(HISTORIKK_TIMER + PROGNOSE_TIMER + 1);
    expect(tørke.nåIndeks).toBe(72);
  });

  it("gir verdiene for T+0", () => {
    expect(værVed(tørke, "nå")).toMatchObject({
      temperatur: 26,
      luftfuktighet: 28,
      vind: 7.5,
      vindkast: 11.2,
      vindretning: 30,
      nedbør: 0,
    });
  });

  it("gir verdiene for +1t", () => {
    expect(værVed(tørke, "+1t")).toMatchObject({
      temperatur: 27,
      luftfuktighet: 24,
      vind: 9.2,
      vindkast: 13.8,
      vindretning: 38,
    });
  });

  it("gir verdiene for +3t", () => {
    expect(værVed(tørke, "+3t")).toMatchObject({
      temperatur: 25,
      luftfuktighet: 22,
      vind: 10.8,
      vindkast: 16.2,
      vindretning: 45,
    });
  });

  it("har ingen nedbør i noen periode", () => {
    for (const periode of [1, 6, 24, 72] as const)
      expect(akkumulertVed(tørke, periode, "nå")).toBe(0);
  });
});

describe("Scenariovær: Styrtregn & flomfare", () => {
  it("akkumulerer 14, 34, 58 og 86 mm på 1, 6, 24 og 72 timer", () => {
    expect(akkumulertVed(styrtregn, 1, "nå")).toBe(14);
    expect(akkumulertVed(styrtregn, 6, "nå")).toBe(34);
    expect(akkumulertVed(styrtregn, 24, "nå")).toBe(58);
    expect(akkumulertVed(styrtregn, 72, "nå")).toBe(86);
  });

  it("har vind 8,5 m/s med kast 13,0 fra sørøst, 94 % RF og fullt skydekke", () => {
    expect(værVed(styrtregn, "nå")).toMatchObject({
      vind: 8.5,
      vindkast: 13,
      vindretning: 135,
      luftfuktighet: 94,
      skydekke: 100,
    });
  });

  it("gir en løpende sum som ender på totalen", () => {
    const forløp = nedbørsforløp(styrtregn, 24, styrtregn.nåIndeks);
    expect(forløp).toHaveLength(24);
    expect(forløp.at(-1)?.sum).toBe(58);
  });
});

describe("vindretning", () => {
  it("snur meteorologisk retning til retningen vinden blåser mot", () => {
    expect(nedstrøms(30)).toBe(210);
    expect(nedstrøms(270)).toBe(90);
  });

  it("navngir himmelretningene", () => {
    expect(himmelretning(30)).toBe("NNØ");
    expect(himmelretning(45)).toBe("NØ");
    expect(himmelretning(135)).toBe("SØ");
  });
});

describe("vind- og spredningsvifte", () => {
  const brann = ringerikeScenario.hendelser[0]!;
  const origo = brann.punkt.coordinates;
  const omsorgssenter = ringerikeScenario.kontekster.find((k) => k.type === "sårbartObjekt")!;
  const mål = (omsorgssenter.posisjon as { coordinates: number[] }).coordinates;

  it("viser bare kjernen på ±12° ved T+0", () => {
    const sektorer = vindsektorer(origo, tørke, "nå");
    expect(sektorer.map((s) => [s.kjerne, s.halvvinkel])).toEqual([[true, 12]]);
    expect(sektorer[0]?.retning).toBe(210);
    expect(sektorer[0]?.etikett).toBe("Vindsektor T+0 (±12° usikkerhet)");
  });

  it("viser kjerne og ytre vifte på ±20° ved +1t og ±28° ved +3t", () => {
    const en = vindsektorer(origo, tørke, "+1t");
    expect(en.map((s) => s.halvvinkel)).toEqual([20, 12]);
    const tre = vindsektorer(origo, tørke, "+3t");
    expect(tre.map((s) => s.halvvinkel)).toEqual([28, 12]);
    expect(tre[0]?.retning).toBe(225);
    expect(tre[0]?.etikett).toBe("Vindsektor +3t (±28° usikkerhet)");
  });

  it("peker sektoren dit vinden blåser", () => {
    const [sektor] = vindsektorer(origo, tørke, "nå");
    const ytterst = sektor!.ring[Math.floor(sektor!.ring.length / 2)]!;
    expect(peiling(origo, ytterst).retning).toBeCloseTo(210, 0);
  });

  it("synliggjør at Hønefoss omsorgssenter ligger i le ved +3t, men ikke ved T+0", () => {
    expect(vindsektorer(origo, tørke, "+3t").some((s) => iLe(s, mål))).toBe(true);
    expect(vindsektorer(origo, tørke, "nå").some((s) => iLe(s, mål))).toBe(false);
  });
});

describe("akkumulert nedbør som isohyeter", () => {
  it("gir konturene 25, 45 og 60 mm over terskel for 58 mm på 24 timer", () => {
    expect(isohyetnivåer(58, 24, true)).toEqual([25, 45, 60]);
  });

  it("viser også lave mengder når terskelfilteret er av", () => {
    expect(isohyetnivåer(58, 24, false)).toEqual([10, 25, 45, 60]);
    expect(isohyetnivåer(14, 1, false)).toEqual([2, 6, 10, 15]);
    expect(isohyetnivåer(14, 1, true)).toEqual([6, 10, 15]);
  });

  it("gir ingen konturer uten nedbør", () => {
    expect(isohyeter(0, 24, false)).toEqual([]);
    expect(isohyeter(0, 24, true)).toEqual([]);
  });

  it("legger høyere mengder innenfor lavere", () => {
    const radier = isohyeter(58, 24, false).map(
      (sone) => peiling([10.305, 60.186], sone.ring[0]!).meter,
    );
    expect([...radier].sort((a, b) => b - a)).toEqual(radier);
  });
});

describe("operative terskler", () => {
  it("setter dronen til grønn under 10 m/s, gul 10–14 og rød over 14", () => {
    expect(dronestatus(9.9).status).toBe("grønn");
    expect(dronestatus(10).status).toBe("gul");
    expect(dronestatus(13.8)).toEqual({ status: "gul", tekst: "Grense" });
    expect(dronestatus(14).status).toBe("gul");
    expect(dronestatus(16.2)).toEqual({ status: "rød", tekst: "Flyforbud" });
  });

  it("vurderer helikopteret etter vindkast, skydekke og nedbør", () => {
    expect(helikopterstatus(værVed(tørke, "nå")).status).toBe("grønn");
    expect(helikopterstatus(værVed(tørke, "+3t")).status).toBe("gul");
    expect(helikopterstatus(værVed(styrtregn, "nå")).status).toBe("rød");
  });

  it("velger brannspredning i tørke og overvann ved nedbør over terskel", () => {
    expect(hendelsesrisiko(værVed(tørke, "+1t"), 0)).toEqual({
      status: "rød",
      tekst: "Brannspredning (vind + lav luftfuktighet)",
    });
    expect(hendelsesrisiko(værVed(styrtregn, "nå"), 58)).toEqual({
      status: "rød",
      tekst: "Overvann / skredfare (akkumulert nedbør over terskel)",
    });
  });

  it("oppsummerer vind eller nedbør på Vær-knappen", () => {
    const tid = værVed(tørke, "+1t");
    expect(knappesammendrag(tid, { på: false, mm: 0, periode: 24 })).toEqual({
      type: "vind",
      tekst: "9,2 m/s · 27°",
    });
    expect(knappesammendrag(værVed(styrtregn, "nå"), { på: true, mm: 58, periode: 24 })).toEqual({
      type: "nedbør",
      tekst: "58 mm/24t",
    });
  });
});

describe("live vær fra Open-Meteo", () => {
  const timer = 96;
  const tid = (i: number) =>
    `2026-12-${String(11 + Math.floor(i / 24)).padStart(2, "0")}T${String(i % 24).padStart(2, "0")}:00`;
  const kolonne = (verdi: (i: number) => number) => Array.from({ length: timer }, (_, i) => verdi(i));
  const svar = {
    current: {
      time: "2026-12-14T03:30",
      temperature_2m: -5.4,
      relative_humidity_2m: 93,
      precipitation: 0.1,
      wind_speed_10m: 0.9,
      wind_direction_10m: 230,
      wind_gusts_10m: 1.5,
      cloud_cover: 100,
    },
    hourly: {
      time: Array.from({ length: timer }, (_, i) => tid(i)),
      temperature_2m: kolonne(() => -4),
      relative_humidity_2m: kolonne(() => 90),
      precipitation: kolonne(() => 0.5),
      wind_speed_10m: kolonne(() => 2),
      wind_direction_10m: kolonne(() => 200),
      wind_gusts_10m: kolonne(() => 4),
      cloud_cover: kolonne(() => 80),
    },
  };

  it("legger T+0 på inneværende time og beregner akkumulert nedbør fra timeserien", () => {
    const serie = tolkÅpenMeteo(svar);
    expect(serie.nåIndeks).toBe(72);
    expect(serie.timer).toHaveLength(72 + 20 + 1);
    expect(værVed(serie, "nå")).toMatchObject({ temperatur: -5.4, vind: 0.9, vindretning: 230 });
    expect(værVed(serie, "+3t")).toMatchObject({ temperatur: -4, vindretning: 200 });
    expect(akkumulertVed(serie, 1, "nå")).toBe(0.5);
    expect(akkumulertVed(serie, 6, "nå")).toBe(3);
    expect(akkumulertVed(serie, 24, "nå")).toBe(12);
    expect(akkumulertVed(serie, 72, "nå")).toBe(36);
  });

  it("avviser et svar uten timeserie", () => {
    expect(() => tolkÅpenMeteo({ current: {} })).toThrow();
    expect(() => tolkÅpenMeteo(null)).toThrow();
  });
});

describe("hovedbryter for værvisningen", () => {
  it("fjerner alle værlag fra kartet når været er av", async () => {
    const { synligeVærlag } = await import("@/lib/vaerlag");
    const valg = { vind: true, vifte: true, nedbør: true };
    expect(synligeVærlag(false, valg)).toEqual({ vind: false, vifte: false, nedbør: false });
    expect(synligeVærlag(true, valg)).toEqual(valg);
  });

  it("husker underlagene ved påslag, og bruker vindstrømmer og vifte når ingen var valgt", async () => {
    const { værlagVedPåslag } = await import("@/lib/vaerlag");
    const bareNedbør = { vind: false, vifte: false, nedbør: true };
    expect(værlagVedPåslag(bareNedbør)).toEqual(bareNedbør);
    expect(værlagVedPåslag({ vind: false, vifte: false, nedbør: false })).toEqual({
      vind: true,
      vifte: true,
      nedbør: false,
    });
  });
});
