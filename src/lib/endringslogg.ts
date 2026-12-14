import type { Scenario } from "@/types/geografiskeHendelser";
import { arkivFor } from "@/utils/lifecycle";

/** Hva gjeldende økt har lagt til eller endret, sammenlignet med utgangsscenariet. */
export interface Endringslogg {
  nyeHendelser: number;
  nyeTiltakslokasjoner: number;
  nyeObservasjoner: number;
  endredeAktørPerspektiv: number;
  endredeRessurstilordninger: number;
  endredeTilgjengeligheter: number;
  /** Objekter som er kvittert ut eller arkivert i økten, utover dem som var det fra start. */
  arkiverte: number;
  totalt: number;
}

interface MedId {
  identifikasjon: { lokalId: string };
}

const perId = <T extends MedId>(liste: readonly T[]) =>
  new Map(liste.map((element) => [element.identifikasjon.lokalId, element]));

const antallNye = (opprinnelig: readonly MedId[], gjeldende: readonly MedId[]) => {
  const kjente = perId(opprinnelig);
  return gjeldende.filter((element) => !kjente.has(element.identifikasjon.lokalId)).length;
};

export function endringslogg(
  opprinnelig: Scenario,
  gjeldende: Scenario,
  nå: Date = new Date(),
): Endringslogg {
  const arkivertFraStart = arkivFor(opprinnelig, nå).egne;
  const arkiverte = [...arkivFor(gjeldende, nå).egne].filter(
    (id) => !arkivertFraStart.has(id),
  ).length;
  const hendelser = perId(opprinnelig.hendelser);
  const ressurser = perId(opprinnelig.ressurser);

  let endredeAktørPerspektiv = 0;
  for (const hendelse of gjeldende.hendelser) {
    const før = hendelses(hendelser, hendelse);
    if (!før) continue;
    const aktører = new Set([...før.keys(), ...hendelse.aktørPerspektiv.map((p) => p.aktør)]);
    for (const aktør of aktører) {
      const nå = hendelse.aktørPerspektiv.find((p) => p.aktør === aktør);
      const da = før.get(aktør);
      if (nå?.prioritet !== da?.prioritet || nå?.kompleksitet !== da?.kompleksitet)
        endredeAktørPerspektiv += 1;
    }
  }

  let endredeRessurstilordninger = 0;
  let endredeTilgjengeligheter = 0;
  for (const ressurs of gjeldende.ressurser) {
    const før = ressurser.get(ressurs.identifikasjon.lokalId);
    if (!før) continue;
    if (før.hendelseId !== ressurs.hendelseId) endredeRessurstilordninger += 1;
    if (
      før.tilgjengelighetOps !== ressurs.tilgjengelighetOps ||
      før.tilgjengelighetHendelse !== ressurs.tilgjengelighetHendelse
    )
      endredeTilgjengeligheter += 1;
  }

  const nyeHendelser = antallNye(opprinnelig.hendelser, gjeldende.hendelser);
  const nyeTiltakslokasjoner = antallNye(opprinnelig.tiltakslokasjoner, gjeldende.tiltakslokasjoner);
  const nyeObservasjoner = antallNye(opprinnelig.observasjoner, gjeldende.observasjoner);
  return {
    nyeHendelser,
    nyeTiltakslokasjoner,
    nyeObservasjoner,
    endredeAktørPerspektiv,
    endredeRessurstilordninger,
    endredeTilgjengeligheter,
    arkiverte,
    totalt:
      arkiverte +
      nyeHendelser +
      nyeTiltakslokasjoner +
      nyeObservasjoner +
      endredeAktørPerspektiv +
      endredeRessurstilordninger +
      endredeTilgjengeligheter,
  };
}

/** Perspektivene den opprinnelige hendelsen hadde, per aktør. Null når hendelsen er ny. */
function hendelses(
  opprinnelige: ReadonlyMap<string, Scenario["hendelser"][number]>,
  hendelse: Scenario["hendelser"][number],
) {
  const før = opprinnelige.get(hendelse.identifikasjon.lokalId);
  return før ? new Map(før.aktørPerspektiv.map((p) => [p.aktør, p])) : null;
}
