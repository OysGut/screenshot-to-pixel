import { describe, expect, it } from "vitest";

import { SCENARIOTID, ringerikeScenario } from "@/data/scenarios/ringerikeScenario";
import { finnAttributt, finnEntitet } from "@/data/schemaGraph";
import { SKJEMAMERKNADER } from "@/data/skjemamerknader";
import { endringslogg } from "@/lib/endringslogg";
import type { Scenario } from "@/types/geografiskeHendelser";
import {
  aktivtScenario,
  arkivFor,
  bumpVersionId,
  isArchived,
  medArkivert,
  medAvsluttetHendelse,
  medGjenåpnet,
  medTiltaksstatus,
} from "@/utils/lifecycle";

const NÅ = new Date(SCENARIOTID);
const SENERE = "2026-06-18T14:00:00.000Z";
const kopi = (): Scenario => structuredClone(ringerikeScenario);
const tiltak = (s: Scenario, id: string) =>
  s.tiltakslokasjoner.find((t) => t.identifikasjon.lokalId === id)!;

describe("bumpVersionId", () => {
  it("øker versjonen slik brukeren har bestemt", () => {
    expect(bumpVersionId(undefined)).toBe("1.1");
    expect(bumpVersionId("1.0")).toBe("1.1");
    expect(bumpVersionId("1.1")).toBe("1.2");
    expect(bumpVersionId("1.9")).toBe("1.10");
    expect(bumpVersionId("1")).toBe("1.1");
  });
});

describe("isArchived", () => {
  it("regner et tiltak som arkivert ved avsluttet status eller passert gyldigTil", () => {
    expect(isArchived({ status: "gjennomførtEllerAvsluttet" }, NÅ)).toBe(true);
    expect(isArchived({ status: "pågåendeEllerAktivt" }, NÅ)).toBe(false);
    expect(isArchived({ status: "planlagt", gyldigTil: SCENARIOTID }, NÅ)).toBe(true);
  });

  it("regner øvrige objekter som arkivert bare når gyldigTil er satt og passert", () => {
    expect(isArchived({}, NÅ)).toBe(false);
    expect(isArchived({ gyldigTil: "2026-06-18T13:05:00.000Z" }, NÅ)).toBe(true);
    expect(isArchived({ gyldigTil: SENERE }, NÅ)).toBe(false);
  });
});

describe("Ringerike-scenariet", () => {
  it("har ett forhåndsarkivert oppmøtested, kvittert ut 35 minutter før nåsituasjonen", () => {
    const arkiv = arkivFor(ringerikeScenario, NÅ);
    expect(arkiv.egne.size).toBe(1);
    const [id] = [...arkiv.egne];
    expect(tiltak(ringerikeScenario, id!)).toMatchObject({
      type: "oppmøtested",
      status: "gjennomførtEllerAvsluttet",
      gyldigTil: "2026-06-18T13:05:00.000Z",
      kommentar: "Første oppmøte fullført – mannskap overført til Hvalsmokrysset IL-KO (dummy)",
      identifikasjon: { versjonId: "1.1" },
    });
    expect(aktivtScenario(ringerikeScenario, arkiv).tiltakslokasjoner).toHaveLength(
      ringerikeScenario.tiltakslokasjoner.length - 1,
    );
  });
});

describe("utkvittering og gjenåpning", () => {
  const aktivtTiltak = ringerikeScenario.tiltakslokasjoner.find(
    (t) => t.status === "pågåendeEllerAktivt",
  )!;
  const id = aktivtTiltak.identifikasjon.lokalId;

  it("kvitterer ut et tiltak med status, gyldigTil, oppdateringstidspunkt og ny versjon", () => {
    const s = medTiltaksstatus(kopi(), id, "gjennomførtEllerAvsluttet", SENERE);
    expect(tiltak(s, id)).toMatchObject({
      status: "gjennomførtEllerAvsluttet",
      gyldigTil: SENERE,
      oppdateringstidspunkt: SENERE,
      identifikasjon: { versjonId: "1.1" },
    });
    expect(arkivFor(s, new Date(SENERE)).egne.has(id)).toBe(true);
  });

  it("gjenåpner et tiltak: gyldigTil fjernes, status blir pågåendeEllerAktivt og versjonen øker", () => {
    const kvittert = medTiltaksstatus(kopi(), id, "gjennomførtEllerAvsluttet", SENERE);
    const åpnet = tiltak(medGjenåpnet(kvittert, id, SENERE), id);
    expect("gyldigTil" in åpnet).toBe(false);
    expect(åpnet.status).toBe("pågåendeEllerAktivt");
    expect(åpnet.identifikasjon.versjonId).toBe("1.2");
  });

  it("arkiverer en kontekst med gyldigTil alene", () => {
    const kontekstId = ringerikeScenario.kontekster[0]!.identifikasjon.lokalId;
    const s = medArkivert(kopi(), kontekstId, SENERE);
    const kontekst = s.kontekster.find((k) => k.identifikasjon.lokalId === kontekstId)!;
    expect(kontekst).toMatchObject({ gyldigTil: SENERE, oppdateringstidspunkt: SENERE });
    expect(kontekst.identifikasjon.versjonId).toBe("1.1");
    expect("status" in kontekst).toBe(false);
  });
});

describe("avslutning av hendelse", () => {
  const hendelseId = ringerikeScenario.hendelser[0]!.identifikasjon.lokalId;
  const etter = new Date(SENERE);

  it("kvitterer ut aktive tiltak og frigir ressurser i samme endring", () => {
    const s = medAvsluttetHendelse(kopi(), hendelseId, SENERE, {
      kvitterTiltak: true,
      frigiRessurser: true,
    });
    expect(s.hendelser[0]).toMatchObject({ gyldigTil: SENERE, identifikasjon: { versjonId: "1.1" } });
    expect(
      s.tiltakslokasjoner
        .filter((t) => t.hendelseId === hendelseId)
        .every((t) => t.status === "gjennomførtEllerAvsluttet" && t.gyldigTil !== undefined),
    ).toBe(true);
    expect(s.ressurser.some((r) => r.hendelseId === hendelseId)).toBe(false);
    const frigitt = s.ressurser.find(
      (r, i) => ringerikeScenario.ressurser[i]!.hendelseId === hendelseId,
    )!;
    expect(frigitt).toMatchObject({
      hendelseId: null,
      tilgjengelighetOps: "ledig",
      tilgjengelighetHendelse: "ikkeSatt",
    });
    /* Det allerede utkvitterte oppmøtestedet beholder sitt opprinnelige tidsstempel. */
    expect(s.tiltakslokasjoner[0]!.gyldigTil).toBe("2026-06-18T13:05:00.000Z");
  });

  it("lar tiltak og ressurser stå når valgene er slått av, men tar dem ut av det aktive bildet", () => {
    const s = medAvsluttetHendelse(kopi(), hendelseId, SENERE, {
      kvitterTiltak: false,
      frigiRessurser: false,
    });
    expect(s.tiltakslokasjoner).toEqual(ringerikeScenario.tiltakslokasjoner);
    expect(s.ressurser).toEqual(ringerikeScenario.ressurser);
    const aktivt = aktivtScenario(s, arkivFor(s, etter));
    expect(aktivt.hendelser.some((h) => h.identifikasjon.lokalId === hendelseId)).toBe(false);
    for (const liste of [
      aktivt.tiltakslokasjoner,
      aktivt.kontekster,
      aktivt.skadesteder,
      aktivt.hendelsesområder,
      aktivt.innsatsområder,
      aktivt.objekter,
      aktivt.ressurser,
    ])
      expect(liste.some((o) => o.hendelseId === hendelseId)).toBe(false);
  });

  it("tar arkiverte objekter med i øktens endringslogg, men ikke det forhåndsarkiverte", () => {
    expect(endringslogg(ringerikeScenario, kopi(), etter).arkiverte).toBe(0);
    const s = medAvsluttetHendelse(kopi(), hendelseId, SENERE, {
      kvitterTiltak: false,
      frigiRessurser: false,
    });
    expect(endringslogg(ringerikeScenario, s, etter).arkiverte).toBe(1);
  });
});

describe("Merknad #10 og koblingen til datamodellen", () => {
  it("finnes som høy merknad og er merket på Hendelse og AktørPerspektiv", () => {
    const merknad = SKJEMAMERKNADER.find((m) => m.nummer === 10);
    expect(merknad).toMatchObject({ alvorlighet: "Høy", pakke: "Pakke: Hendelser" });
    expect(finnEntitet("Hendelse")?.schemaNoteId).toBe(10);
    expect(finnEntitet("AktørPerspektiv")?.schemaNoteId).toBe(10);
  });

  it("lar gyldigTil og status lyse opp livssyklusseksjonen", () => {
    const anker = (entitet: string, attributt: string) =>
      finnAttributt(finnEntitet(entitet)!, attributt)?.uiAnchor.split(" ")[0];
    expect(anker("Fellesegenskaper", "gyldigTil")).toBe("livssyklus");
    expect(anker("Tiltakslokasjon", "status")).toBe("livssyklus");
  });
});
