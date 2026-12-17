import { describe, expect, it } from "vitest";
import { ringerikeScenario } from "@/data/scenarios/ringerikeScenario";
import { finnEntitet } from "@/data/schemaGraph";
import {
  aktivRestriksjon,
  arvekjede,
  avstamning,
  brikkeverdi,
  egenskapsmål,
  liveobjekt,
  liveverdier,
  nabolag,
  nøkkelverdier,
  røntgenetikett,
} from "@/lib/nabolag";
import { sentrertPå } from "@/lib/skjemadiagram";
import { byggRegister } from "@/lib/situasjonsbilde";
import { medAktørPerspektiv, medTilgjengelighet } from "@/utils/schemaValidation";

const s = ringerikeScenario;
const register = byggRegister(s);
const drone = s.ressurser.find((r) => r.ressursID === "P-DRONE-1 (dummy)")!;
const droneId = drone.identifikasjon.lokalId;
const skogbrann = s.hendelser.find((h) => h.betegnelse === "Skogbrann Eggemoen sør (dummy)")!;
const savnet = s.objekter.find((o) => o.kommentar?.startsWith("Savnet passasjer"))!;
const live = (id: string) => liveobjekt(register.get(id))!;
const entitet = (id: string) => finnEntitet(id)!;

describe("live verdier i UML-boksene", () => {
  it("viser arvekjeden fra Fellesegenskaper og ned", () => {
    expect(arvekjede("Drone").map((e) => e.id)).toEqual(["Fellesegenskaper", "Ressurs", "Drone"]);
    expect(arvekjede("Naturhendelse").map((e) => e.id)).toEqual([
      "Fellesegenskaper",
      "Hendelse",
      "Naturhendelse",
    ]);
    expect(arvekjede("Objektgruppe").map((e) => e.id)).toEqual(["Objektgruppe"]);
  });

  it("gir P-DRONE-1 verdier i Drone og i superklassen Ressurs, men ikke i andre klasser", () => {
    const dronen = live(droneId);
    expect(brikkeverdi(liveverdier(entitet("Drone"), dronen)?.["dronetype"])).toBe("droneLuft");
    expect(brikkeverdi(liveverdier(entitet("Drone"), dronen)?.["synsfelt"])).toBe("Polygon ✓");
    const ressurs = liveverdier(entitet("Ressurs"), dronen);
    expect(brikkeverdi(ressurs?.["ressursID"])).toBe("P-DRONE-1 (dummy)");
    expect(brikkeverdi(ressurs?.["tilgjengelighetOps"])).toBe(drone.tilgjengelighetOps);
    expect(brikkeverdi(ressurs?.["tilgjengelighetHendelse"])).toBe(drone.tilgjengelighetHendelse);
    expect(liveverdier(entitet("Personell"), dronen)).toBeNull();
    expect(liveverdier(entitet("Hendelse"), dronen)).toBeNull();
    expect(liveverdier(entitet("Identifikasjon"), dronen)?.["lokalId"]).toBe(droneId);
  });

  it("gir skogbrannen verdier i Naturhendelse og Hendelse", () => {
    const hendelse = live(skogbrann.identifikasjon.lokalId);
    expect(liveverdier(entitet("Naturhendelse"), hendelse)?.["naturhendelseType"]).toBe(
      "skogGressMarkbrann",
    );
    const felles = liveverdier(entitet("Hendelse"), hendelse);
    expect(felles?.["opphavsaktør"]).toBe("brann");
    expect(felles?.["prioritet"]).toBe("høy");
    expect(felles?.["kompleksitet"]).toBe("komplisert");
    expect(brikkeverdi(felles?.["øvelse"])).toBe("false");
  });

  it("følger endringer i scenarioet", () => {
    const endret = {
      ...s,
      ressurser: s.ressurser.map((r) =>
        r === drone ? medTilgjengelighet(r, { tilgjengelighetHendelse: "ledig" }) : r,
      ),
    };
    const dronen = liveobjekt(byggRegister(endret).get(droneId));
    expect(liveverdier(entitet("Ressurs"), dronen)?.["tilgjengelighetHendelse"]).toBe("ledig");
  });

  it("finner egenskapen på superklassen når den er arvet", () => {
    expect(egenskapsmål("Drone", "aktør")).toEqual({ entityId: "Ressurs", attributeName: "aktør" });
    expect(egenskapsmål("Naturhendelse", "prioritet")).toEqual({
      entityId: "Hendelse",
      attributeName: "/prioritet",
    });
    expect(egenskapsmål("Drone", "finnesIkke")).toBeNull();
  });

  it("legger en høy klasse med toppen synlig", () => {
    expect(sentrertPå({ x: 100, y: 200, b: 248, h: 300 }, 800, 600, 0.5).z).toBe(0.8);
    const utsnitt = sentrertPå({ x: 100, y: 200, b: 248, h: 2000 }, 800, 600, 0.5);
    expect(utsnitt.z).toBe(0.55);
    expect(200 * utsnitt.z + utsnitt.y).toBe(24);
  });
});

describe("røntgen-etiketter i kartet", () => {
  it("viser pakke, klasse og kodeverdier", () => {
    expect(røntgenetikett(register.get(droneId))).toMatch(
      /^Ressurser::Drone · dronetype=droneLuft · synsfelt=Polygon/,
    );
    const rød = s.tiltakslokasjoner.find((t) => t.typeFaresone === "rødSone")!;
    expect(røntgenetikett(register.get(rød.identifikasjon.lokalId))).toMatch(
      /^Tiltak::Tiltakslokasjon · type=faresone · typeFaresone=rødSone/,
    );
    const ledning = s.kontekster.find((k) => k.type === "spenningsløsKraftledning")!;
    expect(røntgenetikett(register.get(ledning.identifikasjon.lokalId))).toMatch(
      /^Kontekst::Kontekst · type=spenningsløsKraftledning/,
    );
  });

  it("viser restriksjonen som gjelder for objektet", () => {
    const rød = s.tiltakslokasjoner.find((t) => t.typeFaresone === "rødSone")!;
    expect(aktivRestriksjon("Tiltakslokasjon", rød as never)?.tekst).toBe(
      "{Type faresone: rødSone}",
    );
    const fraDrone = s.observasjoner.find((o) => o.observertAvRessursId === droneId)!;
    expect(aktivRestriksjon("Observasjon", fraDrone as never)?.tekst).toBe(
      "{Enten Ressurs eller Observatør: Ressurs}",
    );
    expect(nøkkelverdier("Drone", drone as never).map((v) => v.navn)).toContain("dronetype");
  });
});

describe("Live Nabolags-linse", () => {
  it("P-DRONE-1: hendelsen som eier, droneoperatøren og observasjonen videre til objektet", () => {
    const { eiere, naboer } = nabolag(s, register, droneId);
    expect(eiere.map((n) => n.id)).toEqual([drone.hendelseId]);
    const operatør = naboer.find((n) => n.rolle === "droneoperatør");
    expect(operatør).toMatchObject({ klasse: "Personell", multiplisitet: "0..1" });
    const observasjon = naboer.find((n) => n.rolle === "observertAv");
    expect(observasjon).toMatchObject({ klasse: "Observasjon", tittel: "eksakt" });
    expect(observasjon?.videre).toContain("Savnet passasjer");
  });

  it("Savnet passasjer: begge observasjonene med kilde og posisjonskvalitet", () => {
    const { eiere, naboer } = nabolag(s, register, savnet.identifikasjon.lokalId);
    expect(eiere.map((n) => n.klasse)).toContain("Ulykke");
    const observasjoner = naboer.filter((n) => n.rolle === "observasjon");
    expect(observasjoner).toHaveLength(2);
    expect(observasjoner.map((n) => n.tittel).join(" | ")).toMatch(/nabolagKvartal/);
    expect(observasjoner.map((n) => n.tittel).join(" | ")).toMatch(/P-DRONE-1 \(dummy\), eksakt/);
  });

  it("alle naboer finnes i registeret, slik at de kan velges", () => {
    for (const id of register.keys()) {
      const { eiere, naboer } = nabolag(s, register, id);
      for (const nabo of [...eiere, ...naboer]) expect(register.has(nabo.id), nabo.id).toBe(true);
    }
  });

  it("en fri ressurs har ingen eier", () => {
    const fri = s.ressurser.find((r) => r.hendelseId === null)!;
    expect(nabolag(s, register, fri.identifikasjon.lokalId).eiere).toEqual([]);
  });

  it("utleder /prioritet fra aktørperspektivene, og følger endringer", () => {
    const id = skogbrann.identifikasjon.lokalId;
    const kjede = avstamning(s, id)!;
    expect(kjede.regel).toBe("Utledet (max)");
    expect(kjede.resultat).toBe("/prioritet = høy");
    expect(kjede.kilder).toHaveLength(4);
    expect(kjede.kilder.filter((k) => k.styrer).every((k) => k.tekst.endsWith("høy"))).toBe(true);
    expect(avstamning(s, id, "/kompleksitet")?.resultat).toBe("/kompleksitet = komplisert");
    const senket = {
      ...s,
      hendelser: s.hendelser.map((h) =>
        h === skogbrann
          ? h.aktørPerspektiv.reduce(
              (hendelse, p) => medAktørPerspektiv(hendelse, p.aktør, { prioritet: "lav" }),
              h,
            )
          : h,
      ),
    };
    expect(avstamning(senket, id)?.resultat).toBe("/prioritet = lav");
  });

  it("utleder /posisjonskvalitet fra observasjonen med høyest presisjon", () => {
    const kjede = avstamning(s, savnet.identifikasjon.lokalId)!;
    expect(kjede.regel).toBe("{XOR ✓} · Høyeste presisjon");
    expect(kjede.resultat).toBe("/posisjonskvalitet = eksakt");
    expect(kjede.kilder.map((k) => k.tekst)).toEqual([
      "Observatør: nabolagKvartal",
      "Ressurs P-DRONE-1 (dummy): eksakt",
    ]);
    expect(kjede.kilder.find((k) => k.styrer)?.tekst).toBe("Ressurs P-DRONE-1 (dummy): eksakt");
    expect(avstamning(s, droneId)).toBeNull();
  });
});
