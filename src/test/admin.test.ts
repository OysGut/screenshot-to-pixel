import { describe, expect, it } from "vitest";

import { ringerikeScenario } from "@/data/scenarios/ringerikeScenario";
import { norskAuthFeil } from "@/lib/authfeil";
import { endringslogg } from "@/lib/endringslogg";
import { radFor, sammeSymboler, symbolerFraRader } from "@/lib/symbolregister";
import type { Scenario } from "@/types/geografiskeHendelser";
import { medAktørPerspektiv, medTilgjengelighet, tilordnetHendelse } from "@/utils/schemaValidation";

const kopi = (): Scenario => structuredClone(ringerikeScenario);

describe("endringslogg", () => {
  it("er tom for en fersk kopi av Ringerike-scenariet", () => {
    expect(endringslogg(ringerikeScenario, kopi()).totalt).toBe(0);
  });

  it("teller tillagte hendelser, tiltakslokasjoner og observasjoner", () => {
    const s = kopi();
    const ny = <T extends { identifikasjon: { lokalId: string } }>(mal: T, id: string): T => ({
      ...mal,
      identifikasjon: { ...mal.identifikasjon, lokalId: id },
    });
    s.hendelser.push(ny(s.hendelser[0]!, "ny-hendelse"));
    s.tiltakslokasjoner.push(ny(s.tiltakslokasjoner.at(-1)!, "nytt-tiltak-1"));
    s.tiltakslokasjoner.push(ny(s.tiltakslokasjoner.at(-1)!, "nytt-tiltak-2"));
    s.observasjoner.push(ny(s.observasjoner[0]!, "ny-observasjon"));
    expect(endringslogg(ringerikeScenario, s)).toMatchObject({
      nyeHendelser: 1,
      nyeTiltakslokasjoner: 2,
      nyeObservasjoner: 1,
      endredeAktørPerspektiv: 0,
      totalt: 4,
    });
  });

  it("teller endrede AktørPerspektiv, ressurstilordninger og tilgjengeligheter", () => {
    const s = kopi();
    const hendelse = s.hendelser[0]!;
    const perspektiv = hendelse.aktørPerspektiv[0]!;
    s.hendelser[0] = medAktørPerspektiv(hendelse, perspektiv.aktør, {
      prioritet: perspektiv.prioritet === "lav" ? "høy" : "lav",
    });
    const fri = s.ressurser.findIndex((r) => r.hendelseId === null);
    s.ressurser[fri] = tilordnetHendelse(s.ressurser[fri]!, hendelse.identifikasjon.lokalId);
    const annen = s.ressurser.findIndex((r, i) => i !== fri && r.tilgjengelighetOps !== "ikkeSatt");
    s.ressurser[annen] = medTilgjengelighet(s.ressurser[annen]!, { tilgjengelighetOps: "ikkeSatt" });
    const logg = endringslogg(ringerikeScenario, s);
    expect(logg.endredeAktørPerspektiv).toBe(1);
    expect(logg.endredeRessurstilordninger).toBe(1);
    /* Tilordningen setter også tilgjengelighetene, så begge ressursene teller. */
    expect(logg.endredeTilgjengeligheter).toBe(2);
  });
});

describe("globale symboler fra skyen", () => {
  const kjent = (nøkkel: string) => nøkkel === "Hendelser/TypeUlykke/jernbaneulykke";
  const rad = (svg: string, nøkkel = "Hendelser/TypeUlykke/jernbaneulykke") => ({
    code_key: nøkkel,
    file_name: "tog.svg",
    svg_content: svg,
    updated_at: "2026-12-14T17:00:00.000Z",
  });

  it("deler nøkkelen i kategori og kode", () => {
    expect(radFor("Hendelser/TypeUlykke/jernbaneulykke", "tog.svg", "<svg/>")).toMatchObject({
      code_key: "Hendelser/TypeUlykke/jernbaneulykke",
      category: "Hendelser",
      code: "jernbaneulykke",
    });
  });

  it("vasker SVG-en på nytt selv om den kommer fra databasen", () => {
    const symboler = symbolerFraRader(
      [rad('<svg xmlns="http://www.w3.org/2000/svg" onload="x()"><script>x()</script><rect/></svg>')],
      kjent,
    );
    const dataUrl = decodeURIComponent(symboler["Hendelser/TypeUlykke/jernbaneulykke"]!.dataUrl);
    expect(dataUrl).toContain("<rect");
    expect(dataUrl).not.toContain("script");
    expect(dataUrl).not.toContain("onload");
  });

  it("hopper over ukjente nøkler og ugyldig innhold, så standardsymbolet brukes", () => {
    const gyldig = '<svg xmlns="http://www.w3.org/2000/svg"><rect/></svg>';
    expect(symbolerFraRader([rad(gyldig, "Ukjent/Liste/kode"), rad("<p>ikke svg</p>")], kjent)).toEqual(
      {},
    );
  });

  it("ser at to hentinger med samme innhold er like", () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><rect/></svg>';
    const a = symbolerFraRader([rad(svg)], kjent);
    expect(sammeSymboler(a, symbolerFraRader([rad(svg)], kjent))).toBe(true);
    expect(sammeSymboler(a, {})).toBe(false);
  });
});

describe("norske feilmeldinger ved innlogging", () => {
  it("forklarer feil passord og ubekreftet e-post", () => {
    expect(norskAuthFeil({ code: "invalid_credentials" })).toBe("Feil e-postadresse eller passord.");
    expect(norskAuthFeil({ code: "email_not_confirmed" })).toContain("ikke bekreftet");
    expect(norskAuthFeil({ code: "user_already_exists" })).toContain("finnes allerede");
  });
});
