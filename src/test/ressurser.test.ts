import { describe, expect, it } from "vitest";
import { TILGJENGELIGHET_HENDELSE, TILGJENGELIGHET_OPS, finnKodeverdi } from "@/data/codelists";
import { ringerikeScenario } from "@/data/scenarios/ringerikeScenario";
import { fremhevedeSynsfelt, relasjonslinjer, ressursrelasjoner } from "@/lib/ressursrelasjoner";
import type { Ressurs } from "@/types/geografiskeHendelser";
import {
  frigittRessurs,
  harUlikTilgjengelighet,
  medTilgjengelighet,
  tilordnetHendelse,
} from "@/utils/schemaValidation";

const finn = (ressursID: string): Ressurs => {
  const ressurs = ringerikeScenario.ressurser.find((r) => r.ressursID === ressursID);
  if (!ressurs) throw new Error(`Fant ikke ressurs ${ressursID}`);
  return ressurs;
};
const id = (ressursID: string) => finn(ressursID).identifikasjon.lokalId;

describe("hendelsestilordning (0..1)", () => {
  it("har A-09 og P-14 som frie ressurser", () => {
    const frie = ringerikeScenario.ressurser
      .filter((r) => r.hendelseId === null)
      .map((r) => r.ressursID);
    expect(frie).toEqual(["A-09 (dummy)", "P-14 (dummy)"]);
  });

  it("tilordning setter hendelsen, OPS opptatt og innsatsleder ledig", () => {
    const tilordnet = tilordnetHendelse(finn("A-09 (dummy)"), "hendelse-x");
    expect(tilordnet.hendelseId).toBe("hendelse-x");
    expect(tilordnet.tilgjengelighetOps).toBe("opptatt");
    expect(tilordnet.tilgjengelighetHendelse).toBe("ledig");
  });

  it("frigivelse fjerner hendelsen og setter OPS ledig og innsatsleder ikkeSatt", () => {
    const frigitt = frigittRessurs(finn("B-11 (dummy)"));
    expect(frigitt.hendelseId).toBeNull();
    expect(frigitt.tilgjengelighetOps).toBe("ledig");
    expect(frigitt.tilgjengelighetHendelse).toBe("ikkeSatt");
    expect(frigitt.tiltakslokasjonIds).toEqual([]);
  });

  it("dropper tiltakslokasjoner fra forrige hendelse når ressursen flyttes til en annen hendelse", () => {
    const b11 = finn("B-11 (dummy)");
    expect(tilordnetHendelse(b11, "annen-hendelse").tiltakslokasjonIds).toEqual([]);
    expect(tilordnetHendelse(b11, b11.hendelseId ?? "").tiltakslokasjonIds).toEqual(
      b11.tiltakslokasjonIds,
    );
  });
});

describe("dobbel tilgjengelighet", () => {
  it("har identiske kodenavn i de to kodelistene, men ulike definisjoner", () => {
    expect(TILGJENGELIGHET_OPS.verdier.map((v) => v.kode)).toEqual(
      TILGJENGELIGHET_HENDELSE.verdier.map((v) => v.kode),
    );
    expect(finnKodeverdi(TILGJENGELIGHET_OPS, "opptatt")?.definisjon).toBe(
      "Ressurs er tildelt hendelse.",
    );
    expect(finnKodeverdi(TILGJENGELIGHET_HENDELSE, "ledig")?.definisjon).toBe(
      "Ressurs er tilgjengelig for nye tiltak i hendelsen.",
    );
  });

  it("fremhever bare ressurser der begge har vurdert og er uenige", () => {
    expect(harUlikTilgjengelighet(finn("LN-OHE (dummy)"))).toBe(true);
    expect(harUlikTilgjengelighet(finn("P-01 (dummy)"))).toBe(false);
    expect(harUlikTilgjengelighet(finn("A-09 (dummy)"))).toBe(false);
    expect(
      harUlikTilgjengelighet(
        medTilgjengelighet(finn("P-01 (dummy)"), { tilgjengelighetHendelse: "ledig" }),
      ),
    ).toBe(true);
  });
});

describe("relasjoner mellom ressurser", () => {
  it("finner personell om bord, transportmiddel, droneoperatør og drone i begge retninger", () => {
    const s = ringerikeScenario;
    expect(ressursrelasjoner(s, finn("P-01 (dummy)")).personellOmBord.map((p) => p.ressursID)).toEqual([
      "IL-POLITI (dummy)",
    ]);
    expect(ressursrelasjoner(s, finn("IL-POLITI (dummy)")).transportmiddel?.ressursID).toBe("P-01 (dummy)");
    expect(ressursrelasjoner(s, finn("P-DRONE-1 (dummy)")).droneoperatør?.ressursID).toBe("P-DRONEOP-1 (dummy)");
    expect(ressursrelasjoner(s, finn("P-DRONEOP-1 (dummy)")).droner.map((d) => d.ressursID)).toEqual([
      "P-DRONE-1 (dummy)",
    ]);
  });

  it("tegner linjer bare for valgt ressurs, og fremhever synsfeltet for drone og droneoperatør", () => {
    const s = ringerikeScenario;
    expect(relasjonslinjer(s, null)).toEqual([]);
    expect(relasjonslinjer(s, s.hendelser[0]?.identifikasjon.lokalId ?? null)).toEqual([]);
    expect(relasjonslinjer(s, id("LN-OHE (dummy)")).map((l) => l.navn)).toEqual([
      "tiltakslokasjon",
      "tiltakslokasjon",
    ]);
    expect(relasjonslinjer(s, id("P-DRONE-1 (dummy)")).map((l) => l.navn)).toEqual([
      "droneoperatør",
      "tiltakslokasjon",
    ]);
    expect(fremhevedeSynsfelt(s, id("P-DRONE-1 (dummy)"))).toEqual([id("P-DRONE-1 (dummy)")]);
    expect(fremhevedeSynsfelt(s, id("P-DRONEOP-1 (dummy)"))).toEqual([id("P-DRONE-1 (dummy)")]);
    expect(fremhevedeSynsfelt(s, id("A-04 (dummy)"))).toEqual([]);
  });
});
