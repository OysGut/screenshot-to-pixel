import { describe, expect, it } from "vitest";
import { SCENARIOSETT } from "@/data/scenarios";
import { ringerikeScenario } from "@/data/scenarios/ringerikeScenario";
import { SCHEMA_DIAGRAMS, finnAttributt, finnEntitet, fokussti } from "@/data/schemaGraph";
import {
  diagramFor,
  feltkobling,
  fokusnaboer,
  klassekobling,
  koblingsnøkkel,
  relasjonskobling,
} from "@/lib/modellkobling";
import { koblingslinje, sentrertMed } from "@/lib/skjemadiagram";
import { byggRegister } from "@/lib/situasjonsbilde";

describe("feltkobling: datapunkt → klasse, attributtrad og kodeverdi", () => {
  it("finner egenskapen i superklassen med kodeliste og aktiv kodeverdi", () => {
    expect(feltkobling("Transportmiddel", "tilgjengelighetOps", "opptatt")).toEqual({
      entityId: "Ressurs",
      attributeName: "tilgjengelighetOps",
      codeListId: "TilgjengelighetOps",
      codeValue: "opptatt",
      packageName: "Ressurser",
      liveValue: "opptatt",
    });
  });

  it("kobler typeFaresone til TypeFaresone = rødSone i Tiltak", () => {
    expect(feltkobling("Tiltakslokasjon", "typeFaresone", "rødSone")).toMatchObject({
      entityId: "Tiltakslokasjon",
      attributeName: "typeFaresone",
      codeListId: "TypeFaresone",
      codeValue: "rødSone",
      packageName: "Tiltak",
    });
  });

  it("kobler øvelse til Hendelse.øvelse og utledede felt til UML-navnet med skråstrek", () => {
    expect(feltkobling("Naturhendelse", "øvelse", true)).toMatchObject({
      entityId: "Hendelse",
      attributeName: "øvelse",
      packageName: "Hendelser",
      liveValue: "true",
    });
    expect(feltkobling("Ulykke", "prioritet", "høy")).toMatchObject({
      entityId: "Hendelse",
      attributeName: "/prioritet",
      codeListId: "PrioritetHendelse",
    });
  });

  it("merker Fellesegenskaper og blir i fanen til objektets egen klasse", () => {
    const kobling = feltkobling("Drone", "gyldigTil", "2026-06-18T13:05:00.000Z");
    expect(kobling).toMatchObject({
      entityId: "Fellesegenskaper",
      attributeName: "gyldigTil",
      isFellesegenskap: true,
      packageName: "Ressurser",
    });
    expect(feltkobling("Identifikasjon", "versjonId", "1.1", "Tiltakslokasjon")).toMatchObject({
      entityId: "Identifikasjon",
      attributeName: "versjonId",
      packageName: "Tiltak",
      liveValue: "1.1",
    });
  });

  it("setter ikke kodeverdi for verdier som ikke står i kodelisten", () => {
    expect(feltkobling("Transportmiddel", "tilgjengelighetOps", "finnesIkke")?.codeValue).toBe(
      undefined,
    );
  });

  it("peker diskriminatoren på subklassen og nøstede prognoser på relasjonen", () => {
    expect(feltkobling("Drone", "ressursType", "Drone")).toMatchObject({
      entityId: "Drone",
      packageName: "Ressurser",
    });
    expect(feltkobling("Skadested", "framskriving", [])).toMatchObject({
      relasjon: { fra: "Skadested", til: "FramskrevetSkadested" },
      packageName: "Hendelser",
    });
  });
});

describe("relasjonskobling: relasjonskort → relasjonspil", () => {
  it("følger arv og velger diagrammet til objektets pakke", () => {
    expect(relasjonskobling("Drone", "hendelseId", "Naturhendelse")).toMatchObject({
      entityId: "Ressurs",
      relasjon: { fra: "Hendelse", til: "Ressurs" },
      packageName: "Ressurser",
    });
    expect(relasjonskobling("Tiltakslokasjon", "hendelseId", "Ulykke")).toMatchObject({
      relasjon: { fra: "Hendelse", til: "Tiltakslokasjon" },
      packageName: "Tiltak",
    });
  });

  it("velger den mest spesifikke relasjonen", () => {
    expect(relasjonskobling("Drone", "droneoperatørId", "Personell")).toMatchObject({
      entityId: "Drone",
      relasjon: { fra: "Drone", til: "Personell" },
    });
  });

  it("finner pilen også fra motsatt ende og uten objekt i registeret", () => {
    expect(relasjonskobling("Naturhendelse", "← Tiltakslokasjon", "Tiltakslokasjon")).toMatchObject(
      { entityId: "Hendelse", relasjon: { fra: "Hendelse", til: "Tiltakslokasjon" } },
    );
    expect(relasjonskobling("Observasjon", "observatørId")).toMatchObject({
      relasjon: { fra: "Observasjon", til: "Observatør" },
      packageName: "Hendelsesrelatert",
    });
  });

  it("gir en relasjon som faktisk er tegnet i diagrammet den velger", () => {
    const kobling = relasjonskobling("Objekt", "observasjonIds", "Observasjon");
    const diagram = SCHEMA_DIAGRAMS.find((d) => d.navn === kobling?.packageName);
    expect(
      diagram?.relasjoner.some(
        (r) => r.fra === kobling?.relasjon?.fra && r.til === kobling.relasjon.til,
      ),
    ).toBe(true);
  });
});

describe.each(SCENARIOSETT.map((sett) => [sett.id, sett.data] as const))(
  "hvert datapunkt i scenariosettet %s har et sted i datamodellen",
  (_id, data) => {
  const register = byggRegister(data);
  /* Objektgruppe arver ikke Fellesegenskaper og har en intern id som ikke står i skjemaet. */
  const UTENFOR_SKJEMA = new Set(["Objektgruppe.id"]);

  it("finner attributt, kodeliste eller relasjon for alle nøkler", () => {
    const mangler: string[] = [];
    for (const oppføring of register.values()) {
      for (const [nøkkel, innhold] of Object.entries(oppføring.data as Record<string, unknown>)) {
        const sti = `${oppføring.klasse}.${nøkkel}`;
        if (UTENFOR_SKJEMA.has(sti)) continue;
        const kobling = /Ids?$/.test(nøkkel)
          ? relasjonskobling(oppføring.klasse, nøkkel)
          : feltkobling(oppføring.klasse, nøkkel, innhold);
        if (!kobling) {
          mangler.push(sti);
          continue;
        }
        const entitet = finnEntitet(kobling.entityId);
        expect(entitet, sti).toBeDefined();
        if (kobling.attributeName && entitet)
          expect(finnAttributt(entitet, kobling.attributeName), sti).toBeDefined();
        if (kobling.codeListId) expect(finnEntitet(kobling.codeListId)?.type, sti).toBe("CodeList");
        /* Klassen må stå i fanen koblingen åpner. */
        const diagram = SCHEMA_DIAGRAMS.find((d) => d.navn === kobling.packageName);
        expect(
          diagram?.noder.some((node) => node.id === kobling.entityId),
          sti,
        ).toBe(true);
      }
    }
    expect(mangler).toEqual([]);
  });
});

describe("fokus og utsnitt", () => {
  it("skriver stien med kodeverdi og relasjon med rollenavn", () => {
    expect(
      fokussti({ entityId: "Ressurs", attributeName: "tilgjengelighetOps", codeValue: "opptatt" }),
    ).toBe("Ressurs.tilgjengelighetOps = opptatt");
    expect(
      fokussti({ entityId: "Hendelse", relasjon: { fra: "Hendelse", til: "Tiltakslokasjon" } }),
    ).toBe("Hendelse → Tiltakslokasjon (+tiltakslokasjon)");
  });

  it("lar samme datapunkt ha samme nøkkel uansett verdi", () => {
    const a = feltkobling("Transportmiddel", "tilgjengelighetOps", "opptatt");
    const b = feltkobling("Drone", "tilgjengelighetOps", "ledig");
    const c = feltkobling("Drone", "tilgjengelighetHendelse", "ledig");
    expect(a && b && koblingsnøkkel(a) === koblingsnøkkel(b)).toBe(true);
    expect(b && c && koblingsnøkkel(b) === koblingsnøkkel(c)).toBe(false);
  });

  it("tar med kodelisten og begge endene av relasjonen i utsnittet", () => {
    const felt = feltkobling("Transportmiddel", "tilgjengelighetOps", "opptatt");
    expect(felt && fokusnaboer(felt)).toEqual(["TilgjengelighetOps"]);
    const relasjon = relasjonskobling("Drone", "hendelseId");
    expect(relasjon && fokusnaboer(relasjon)).toEqual(["Hendelse"]);
    expect(klassekobling("Kontekst")).toEqual({ entityId: "Kontekst", packageName: "Kontekst" });
    expect(diagramFor("AktørPerspektiv", ["Hovedaktør"])).toBe("Hendelser");
  });

  it("viser klasse og kodeliste sammen når de får plass, ellers klassen alene", () => {
    const klasse = { x: 0, y: 0, b: 248, h: 300 };
    const nær = { x: 340, y: 0, b: 248, h: 200 };
    const fjern = { x: 4000, y: 3000, b: 248, h: 200 };
    const sammen = sentrertMed(klasse, [nær], 800, 600, 1);
    expect(sammen.x).toBeGreaterThanOrEqual(0);
    expect(sammen.x + (nær.x + nær.b) * sammen.z).toBeLessThanOrEqual(800);
    const alene = sentrertMed(klasse, [fjern], 800, 600, 1);
    expect(alene.x + (klasse.x + klasse.b / 2) * alene.z).toBeCloseTo(400);
  });

  it("tegner buen mellom kantene som vender mot hverandre", () => {
    const venstre = { x: 0, y: 0, b: 248, h: 100 };
    const høyre = { x: 400, y: 0, b: 248, h: 100 };
    expect(koblingslinje(venstre, 60, høyre, 27)).toMatch(/^M248,60 .* 400,27$/);
    expect(koblingslinje(høyre, 60, venstre, 27)).toMatch(/^M400,60 .* 248,27$/);
    const under = { x: 0, y: 300, b: 248, h: 100 };
    expect(koblingslinje(venstre, 60, under, 327)).toMatch(/^M248,60 C318,60 318,327 248,327$/);
  });
},
);
