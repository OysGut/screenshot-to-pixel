import { describe, expect, it } from "vitest";
import { SCENARIOTID, ringerikeScenario } from "@/data/scenarios/ringerikeScenario";
import {
  framskrivningssynlighet,
  nesteAvspillingssteg,
  nåsituasjonDempet,
  timerFram,
  type Tidssteg,
} from "@/lib/tidslinje";

const synlighet = (timer: number, steg: Tidssteg) => framskrivningssynlighet(timer, steg);

describe("tidslinje for framskrivning", () => {
  it("viser bare nåsituasjonen på T+0", () => {
    expect(synlighet(1, "nå")).toBe("skjult");
    expect(synlighet(3, "nå")).toBe("skjult");
    expect(nåsituasjonDempet("nå")).toBe(false);
  });

  it("viser framskrivninger rundt +1 time og demper nåsituasjonen på +1t", () => {
    expect(synlighet(1, "+1t")).toBe("tydelig");
    expect(synlighet(3, "+1t")).toBe("skjult");
    expect(nåsituasjonDempet("+1t")).toBe(true);
  });

  it("viser utviklingen til +1t svakt og +3t tydelig på +3t", () => {
    expect(synlighet(1, "+3t")).toBe("svak");
    expect(synlighet(3, "+3t")).toBe("tydelig");
    expect(nåsituasjonDempet("+3t")).toBe(true);
  });

  it("viser alle tidssteg uten demping ved sammenligning", () => {
    expect(synlighet(1, "alle")).toBe("tydelig");
    expect(synlighet(3, "alle")).toBe("tydelig");
    expect(nåsituasjonDempet("alle")).toBe(false);
  });

  it("spiller av T+0, +1t og +3t i løkke", () => {
    expect(nesteAvspillingssteg("nå")).toBe("+1t");
    expect(nesteAvspillingssteg("+1t")).toBe("+3t");
    expect(nesteAvspillingssteg("+3t")).toBe("nå");
    expect(nesteAvspillingssteg("alle")).toBe("nå");
  });

  it("har framskrivninger for både +1t og +3t for skogbrannen og +1t for jernbaneulykken", () => {
    const timerFor = (navn: string) => {
      const id = ringerikeScenario.hendelser.find((h) => h.betegnelse?.includes(navn))?.identifikasjon.lokalId;
      const tider = [
        ...ringerikeScenario.hendelsesområder.filter((o) => o.hendelseId === id).flatMap((o) => o.scenario),
        ...ringerikeScenario.innsatsområder.filter((o) => o.hendelseId === id).flatMap((o) => o.scenario),
        ...ringerikeScenario.skadesteder.filter((s) => s.hendelseId === id).flatMap((s) => s.framskriving),
      ].map((f) => timerFram(f.estimertTidspunkt, SCENARIOTID));
      return tider.sort();
    };
    expect(timerFor("Skogbrann")).toEqual([1, 1, 1, 3, 3, 3]);
    expect(timerFor("Avsporing")).toContain(1);
  });
});
