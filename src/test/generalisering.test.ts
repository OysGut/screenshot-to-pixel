import { describe, expect, it } from "vitest";
import { ringerikeScenario } from "@/data/scenarios/ringerikeScenario";
import {
  detaljnivå,
  hendelsesoppsummering,
  klynger,
  klyngetekst,
  lagmerknad,
  minsteZoomFor,
  personellOmBord,
  spredning,
  unnaHendelser,
  zoomstatus,
  type Klyngepunkt,
} from "@/lib/generalisering";

const punkt = (
  id: string,
  x: number,
  y: number,
  kategori: Klyngepunkt["kategori"] = "ressurs",
) => ({
  id,
  x,
  y,
  kategori,
});

describe("målestokksnivåer", () => {
  it("gir oversiktsnivå til og med zoom 11, operativt nivå på 12 og 13 og taktisk fra 14", () => {
    expect(detaljnivå(8)).toBe("oversikt");
    expect(detaljnivå(11)).toBe("oversikt");
    expect(detaljnivå(12)).toBe("operativt");
    expect(detaljnivå(13)).toBe("operativt");
    expect(detaljnivå(14)).toBe("taktisk");
    expect(detaljnivå(18)).toBe("taktisk");
  });

  it("viser zoom og nivå i statusbrikken", () => {
    expect(zoomstatus(11, true)).toBe("Zoom 11 · Oversiktsnivå (Kun hendelser)");
    expect(zoomstatus(13, true)).toBe("Zoom 13 · Operativt nivå (Klustret)");
    expect(zoomstatus(15, true)).toBe("Zoom 15 · Taktisk detaljnivå (Alle symboler)");
  });

  it("forklarer hvorfor et påslått kartlag ikke vises", () => {
    expect(lagmerknad("referansesystem", 11, true)).toContain("fargekode bygg fra zoom 15");
    expect(lagmerknad("referansesystem", 14, true)).toBe("fargekode bygg synlig fra zoom 15");
    expect(lagmerknad("referansesystem", 15, true)).toBeNull();
    expect(lagmerknad("skadested", 11, true)).toContain("skjult på oversiktsnivå");
    expect(lagmerknad("skadested", 12, true)).toBeNull();
    expect(lagmerknad("skadested", 11, false)).toBeNull();
  });

  it("krever minst zoom 14 for ressurser, objekter og tiltak og zoom 16 for fargekode bygg", () => {
    expect(minsteZoomFor({ klasse: "Personell", data: {} })).toBe(14);
    expect(minsteZoomFor({ klasse: "Objekt", data: {} })).toBe(14);
    expect(minsteZoomFor({ klasse: "Tiltakslokasjon", data: {} })).toBe(14);
    expect(
      minsteZoomFor({
        klasse: "LokaltReferansesystem",
        data: { typeReferansesystem: "fargekodeBygg" },
      }),
    ).toBe(16);
    expect(minsteZoomFor({ klasse: "Ulykke", data: {} })).toBe(0);
  });
});

describe("klustring", () => {
  it("slår sammen punkter som ligger nærmere enn 38 piksler", () => {
    const resultat = klynger([punkt("a", 0, 0), punkt("b", 37, 0), punkt("c", 100, 0)]);
    expect(resultat.map((k) => k.medlemmer.map((p) => p.id))).toEqual([["a", "b"], ["c"]]);
  });

  it("holder punkter som ligger 38 piksler eller mer fra hverandre, adskilt", () => {
    expect(klynger([punkt("a", 0, 0), punkt("b", 38, 0)])).toHaveLength(2);
  });

  it("lister innholdet i klyngen", () => {
    const [klynge] = klynger([
      punkt("a", 0, 0),
      punkt("b", 5, 0),
      punkt("c", 0, 5),
      punkt("d", 5, 5, "tiltak"),
      punkt("e", 9, 9, "tiltak"),
    ]);
    expect(klynge && klyngetekst(klynge)).toBe(
      "3 ressurser, 2 tiltakslokasjoner – klikk for å zoome inn",
    );
  });
});

describe("mikro-spredning", () => {
  it("sprer to punkter på samme sted til hver sin side", () => {
    const resultat = spredning([punkt("a", 100, 100), punkt("b", 100, 100)]);
    expect(resultat.get("a")).toEqual({ dx: -20, dy: 0 });
    expect(resultat.get("b")).toEqual({ dx: 20, dy: 0 });
  });

  it("lar punkter som ligger 12 piksler eller mer fra hverandre, stå i fred", () => {
    expect(spredning([punkt("a", 0, 0), punkt("b", 12, 0)]).size).toBe(0);
    expect(spredning([punkt("a", 0, 0), punkt("b", 11, 0)]).size).toBe(2);
  });

  it("holder minst 34 piksler mellom tre symboler på samme sted", () => {
    const resultat = [
      ...spredning([punkt("a", 0, 0), punkt("b", 0, 0), punkt("c", 0, 0)]).values(),
    ];
    for (const a of resultat)
      for (const b of resultat)
        if (a !== b) expect(Math.hypot(a.dx - b.dx, a.dy - b.dy)).toBeGreaterThanOrEqual(33);
  });
});

describe("klaring til hendelsessymboler", () => {
  it("flytter et punkt som ligger oppå en hendelse, 48 piksler unna og aldri nedover", () => {
    const unna = unnaHendelser({ x: 100, y: 110 }, [{ x: 100, y: 100 }]);
    expect(Math.hypot(100 + unna.dx - 100, 110 + unna.dy - 100)).toBeCloseTo(48, 0);
    expect(unna.dy).toBeLessThan(0);
  });

  it("lar punkter utenfor hendelsessymbolet stå i fred", () => {
    expect(unnaHendelser({ x: 160, y: 100 }, [{ x: 100, y: 100 }])).toEqual({ dx: 0, dy: 0 });
  });
});

describe("sammendrag", () => {
  it("teller bare personell som sitter i et transportmiddel som finnes", () => {
    const ombord = personellOmBord(ringerikeScenario.ressurser);
    const forventet = ringerikeScenario.ressurser.filter(
      (r) => r.ressursType === "Personell" && r.transportmiddelId,
    ).length;
    expect([...ombord.values()].flat()).toHaveLength(forventet);
  });

  it("oppsummerer tiltak og ressurser per hendelse", () => {
    const hendelse = ringerikeScenario.hendelser[0];
    const id = hendelse?.identifikasjon.lokalId ?? "";
    const tiltak = ringerikeScenario.tiltakslokasjoner.filter((t) => t.hendelseId === id).length;
    const ressurser = ringerikeScenario.ressurser.filter((r) => r.hendelseId === id).length;
    expect(hendelsesoppsummering(ringerikeScenario, id)).toBe(
      `${tiltak} tiltak · ${ressurser} ress.`,
    );
  });
});

describe("hendelsessymbolet på taktisk detaljnivå", () => {
  it("skjules fra zoom 14 og vises igjen til og med zoom 13", async () => {
    const { hendelsessymbolSkjult } = await import("@/lib/generalisering");
    expect(hendelsessymbolSkjult(14, true, false)).toBe(true);
    expect(hendelsessymbolSkjult(17, true, false)).toBe(true);
    expect(hendelsessymbolSkjult(13, true, false)).toBe(false);
    expect(hendelsessymbolSkjult(9, true, false)).toBe(false);
  });

  it("vises uten auto-generalisering og for treff fra datamodellen", async () => {
    const { hendelsessymbolSkjult } = await import("@/lib/generalisering");
    expect(hendelsessymbolSkjult(15, false, false)).toBe(false);
    expect(hendelsessymbolSkjult(15, true, true)).toBe(false);
  });
});

describe("toppbanner for aktiv hendelse", () => {
  const finn = (navn: string) => {
    const hendelse = ringerikeScenario.hendelser.find((h) => h.betegnelse?.includes(navn));
    if (!hendelse) throw new Error(navn);
    return hendelse;
  };

  it("viser klasse, kodeverdi og felles utledet vurdering", async () => {
    const { hendelsesbanner } = await import("@/lib/hendelsesbanner");
    const skogbrann = finn("Skogbrann Eggemoen");
    const banner = hendelsesbanner(skogbrann, "felles");
    expect(banner.typetekst).toBe("Naturhendelse · skogGressMarkbrann");
    expect(banner.prioritet).toBe(skogbrann.prioritet);
    expect(banner.vurderingstekst).toMatch(/^Felles \/prioritet: .+ · \/kompleksitet: .+$/);
    expect(hendelsesbanner(finn("Avsporing"), "felles").typetekst).toBe("Ulykke · jernbaneulykke");
  });

  it("viser etatens egen vurdering, eller at den mangler", async () => {
    const { hendelsesbanner } = await import("@/lib/hendelsesbanner");
    const skogbrann = finn("Skogbrann Eggemoen");
    for (const aktør of ["politi", "brann", "helse", "HRS"] as const) {
      const egen = skogbrann.aktørPerspektiv.find((p) => p.aktør === aktør);
      const banner = hendelsesbanner(skogbrann, aktør);
      if (egen) {
        expect(banner.prioritet).toBe(egen.prioritet);
        expect(banner.vurderingstekst).not.toContain("ikke vurdert");
      } else {
        expect(banner.prioritet).toBe("ikkeSatt");
        expect(banner.vurderingstekst).toContain("ikke vurdert");
      }
    }
  });
});
