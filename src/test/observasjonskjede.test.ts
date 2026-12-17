import { describe, expect, it } from "vitest";
import { ringerikeScenario as s } from "@/data/scenarios/ringerikeScenario";
import {
  USIKKERHETSRADIUS_M,
  avstandMeter,
  kjedeFor,
  observasjonerFor,
} from "@/lib/observasjonskjede";
import { alleKoordinater } from "@/lib/situasjonsbilde";
import { styrendeObservasjon } from "@/utils/schemaValidation";

const savnet = s.objekter.find((o) => o.kommentar === "Savnet passasjer i sjokk (dummy)");
if (!savnet) throw new Error("Fant ikke savnet passasjer");
const jernbaneulykke = s.hendelser.find(
  (h) => h.hendelsesType === "Ulykke" && h.ulykkeType === "jernbaneulykke",
);
const drone = s.ressurser.find((r) => r.ressursID === "P-DRONE-1 (dummy)");

describe("observasjonskjeden for savnet passasjer", () => {
  const kjede = kjedeFor(s, savnet.identifikasjon.lokalId);
  const [publikum, fraDrone] = kjede;

  it("hører til jernbaneulykken og har to observasjoner", () => {
    expect(savnet.hendelseId).toBe(jernbaneulykke?.identifikasjon.lokalId);
    expect(kjede).toHaveLength(2);
  });

  it("har en publikumsobservasjon med middels kvalitet og posisjon på nabolagsnivå", () => {
    expect(publikum?.kilde.type).toBe("Observatør");
    if (publikum?.kilde.type !== "Observatør") return;
    expect(publikum.kilde.observatør).toMatchObject({ OPSoperatør: false, sensor: false });
    expect(publikum.observasjon).toMatchObject({
      observasjonsmåte: "sett",
      observasjonskvalitet: "middels",
      posisjonskvalitet: "nabolagKvartal",
    });
    expect(publikum.observasjon.observertAvRessursId).toBeUndefined();
    expect(publikum.radius).toBe(220);
    expect(publikum.styrende).toBe(false);
  });

  it("har en droneobservasjon uten observatør, med høy kvalitet og eksakt posisjon fra dronens posisjon", () => {
    expect(fraDrone?.kilde).toMatchObject({ type: "Ressurs", etikett: "P-DRONE-1 (dummy)" });
    expect(fraDrone?.observasjon).toMatchObject({
      observasjonsmåte: "sett",
      observasjonskvalitet: "høy",
      posisjonskvalitet: "eksakt",
      observertAvRessursId: drone?.identifikasjon.lokalId,
    });
    expect(fraDrone?.observasjon.observatørId).toBeUndefined();
    expect(fraDrone?.observasjon.observertFraPosisjon).toEqual(drone?.posisjon);
    expect(fraDrone?.radius).toBe(0);
    expect(fraDrone?.styrende).toBe(true);
  });

  it("lar den eksakte observasjonen styre /posisjon, 150–250 m fra publikums anslag", () => {
    const styrende = styrendeObservasjon(observasjonerFor(s, savnet));
    expect(styrende).toBe(fraDrone?.observasjon);
    expect(savnet.posisjon).toEqual(styrende?.objektPosisjon);
    const anslag = publikum?.observasjon.objektPosisjon;
    const avvik = avstandMeter(
      alleKoordinater(anslag ?? savnet.posisjon)[0] ?? [],
      alleKoordinater(savnet.posisjon)[0] ?? [],
    );
    expect(avvik).toBeGreaterThanOrEqual(150);
    expect(avvik).toBeLessThanOrEqual(250);
  });

  it("viser samme kjede når en av observasjonene er valgt, og ingen kjede for andre klasser", () => {
    expect(kjedeFor(s, fraDrone?.observasjon.identifikasjon.lokalId ?? null)).toHaveLength(2);
    expect(kjedeFor(s, drone?.identifikasjon.lokalId ?? null)).toEqual([]);
    expect(kjedeFor(s, null)).toEqual([]);
  });
});

describe("usikkerhetsområde", () => {
  it("bruker 220 m for nabolagKvartal, 40 m for eiendomAdresseKjentPunkt og trådkors for eksakt", () => {
    expect(USIKKERHETSRADIUS_M.nabolagKvartal).toBe(220);
    expect(USIKKERHETSRADIUS_M.eiendomAdresseKjentPunkt).toBe(40);
    expect(USIKKERHETSRADIUS_M.eksakt).toBe(0);
    expect(USIKKERHETSRADIUS_M.ikkeSatt).toBeNull();
  });

  it("samler togvogn 2 i én objektgruppe med én felles observasjon", () => {
    const gruppe = s.objektgrupper.find((g) => g.navn === "Togvogn 2 (avsporet) (dummy)");
    expect(gruppe?.objektIds).toHaveLength(3);
    expect(kjedeFor(s, gruppe?.id ?? null)).toHaveLength(1);
  });
});
