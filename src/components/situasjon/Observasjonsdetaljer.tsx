import { DummyText } from "@/components/DummyText";
import { SchemaSpotlight } from "@/components/SchemaSpotlight";
import {
  OBSERVASJONSKVALITET,
  OBSERVASJONSMÅTE,
  POSISJONSKVALITET,
  etikett,
  finnKodeverdi,
} from "@/data/codelists";
import { avstandMeter, observasjonerFor, observasjonskilde } from "@/lib/observasjonskjede";
import { alleKoordinater, formaterKlokke, type Register } from "@/lib/situasjonsbilde";
import type { Objekt, Objektgruppe, Observasjon, Scenario } from "@/types/geografiskeHendelser";
import { styrendeObservasjon } from "@/utils/schemaValidation";
import { SchemaSymbol, objektnøkkel, tonetBakgrunn } from "@/utils/symbolMapper";
import { Lenke, Merknad, Tilleggstittel } from "./Paneldeler";

const JaNei = ({ verdi }: { verdi: boolean }) => (
  <span className="font-semibold text-foreground">{verdi ? "Ja" : "Nei"}</span>
);

function posisjonstekst(objekt: Objekt): string {
  const [lng, lat] = alleKoordinater(objekt.posisjon)[0] ?? [];
  if (lng === undefined || lat === undefined) return objekt.posisjon.type;
  return `${lat.toFixed(5)}° N, ${lng.toFixed(5)}° Ø`;
}

/** Kilden til en observasjon, med XOR-restriksjonen synlig: enten Observatør eller Ressurs. */
function Kildeboks({
  scenario,
  observasjon,
  register,
  onVelg,
}: {
  scenario: Scenario;
  observasjon: Observasjon;
  register: Register;
  onVelg: (id: string) => void;
}) {
  const kilde = observasjonskilde(scenario, observasjon);
  return (
    <SchemaSpotlight
      anchorId="xor-kilde"
      label="Kilden til observasjonen"
      xray={{
        tekst: "Observasjon {XOR}",
        mål: { entityId: "Observasjon", constraintName: "Enten Ressurs eller Observatør" },
      }}
    >
    <div className="rounded-sm border border-border bg-background px-2 py-1.5">
      <p className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <span className="text-xs font-semibold text-foreground">
          Kilde: {kilde.type}
          {kilde.type === "Ressurs" && (
            <span className="font-mono font-normal text-muted-foreground"> (observertAv)</span>
          )}
        </span>
        <span className="rounded-sm border border-varsel px-1 font-mono text-[10px] text-varsel">
          {"{Enten Ressurs eller Observatør}"}
        </span>
      </p>
      {kilde.type === "Ressurs" ? (
        <div className="mt-1.5">
          {kilde.ressurs ? (
            <Lenke id={kilde.ressurs.identifikasjon.lokalId} register={register} onVelg={onVelg} />
          ) : (
            <span className="text-xs text-muted-foreground">Ukjent ressurs</span>
          )}
        </div>
      ) : (
        kilde.observatør && (
          <dl className="mt-1.5 grid grid-cols-[132px_minmax(0,1fr)] gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
            <dt className="font-mono">kontaktinformasjon</dt>
            <dd className="text-foreground">
              <DummyText text={kilde.observatør.kontaktinformasjon} />
            </dd>
            <dt className="font-mono">virksomhet</dt>
            <dd className="text-foreground">
              <DummyText text={kilde.observatør.virksomhet ?? "Ikke angitt (publikum)"} />
            </dd>
            <dt className="font-mono">OPSoperatør</dt>
            <dd>
              <JaNei verdi={kilde.observatør.OPSoperatør} />
            </dd>
            <dt className="font-mono">sensor</dt>
            <dd>
              <JaNei verdi={kilde.observatør.sensor} />
            </dd>
          </dl>
        )
      )}
    </div>
    </SchemaSpotlight>
  );
}

function Observasjonskort({
  scenario,
  observasjon,
  objekt,
  styrende,
  register,
  onVelg,
}: {
  scenario: Scenario;
  observasjon: Observasjon;
  objekt: Objekt;
  styrende: boolean;
  register: Register;
  onVelg: (id: string) => void;
}) {
  const kvalitet = observasjon.posisjonskvalitet ?? "ikkeSatt";
  const observert = observasjon.objektPosisjon
    ? alleKoordinater(observasjon.objektPosisjon)[0]
    : undefined;
  const utledet = alleKoordinater(objekt.posisjon)[0];
  const avvik = observert && utledet ? Math.round(avstandMeter(observert, utledet)) : null;
  return (
    <li
      data-testid="observasjonskort"
      className={`rounded-sm border bg-card px-2.5 py-2 ${styrende ? "border-primary" : "border-border"}`}
    >
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">
          Observasjon
        </span>
        {styrende && (
          <span className="rounded-sm bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">
            Styrer /posisjon
          </span>
        )}
      </div>
      <Kildeboks
        scenario={scenario}
        observasjon={observasjon}
        register={register}
        onVelg={onVelg}
      />
      <dl className="mt-2 grid grid-cols-[142px_minmax(0,1fr)] gap-x-2 gap-y-1 text-xs">
        <dt className="font-mono text-[11px] text-muted-foreground">observasjonsmåte</dt>
        <dd className="text-foreground">
          {etikett(OBSERVASJONSMÅTE, observasjon.observasjonsmåte)}{" "}
          <code className="font-mono text-[11px] text-json-tekst">
            {observasjon.observasjonsmåte}
          </code>
        </dd>
        <dt className="font-mono text-[11px] text-muted-foreground">observasjonskvalitet</dt>
        <dd className="text-foreground">
          {etikett(OBSERVASJONSKVALITET, observasjon.observasjonskvalitet ?? "ikkeSatt")}{" "}
          <code className="font-mono text-[11px] text-json-tekst">
            {observasjon.observasjonskvalitet ?? "ikkeSatt"}
          </code>
        </dd>
        <dt className="font-mono text-[11px] text-muted-foreground">posisjonskvalitet</dt>
        <dd className="text-foreground">
          {etikett(POSISJONSKVALITET, kvalitet)}{" "}
          <code className="font-mono text-[11px] text-json-tekst">{kvalitet}</code>
          <span className="block text-[11px] leading-snug text-muted-foreground">
            {finnKodeverdi(POSISJONSKVALITET, kvalitet)?.definisjon}
          </span>
        </dd>
        <dt className="font-mono text-[11px] text-muted-foreground">tidsrom</dt>
        <dd className="text-foreground">
          kl. {formaterKlokke(observasjon.observasjonFraTid)}–
          {formaterKlokke(observasjon.observasjonTilTid)}
        </dd>
        {avvik !== null && (
          <>
            <dt className="font-mono text-[11px] text-muted-foreground">objektPosisjon</dt>
            <dd className="text-foreground">
              {avvik === 0 ? "Sammenfaller med /posisjon" : `ca. ${avvik} m fra /posisjon`}
            </dd>
          </>
        )}
      </dl>
      {observasjon.kommentar && (
        <p className="mt-1.5 text-[11px] italic leading-snug text-muted-foreground">
          <DummyText text={observasjon.kommentar} />
        </p>
      )}
      <button
        type="button"
        onClick={() => onVelg(observasjon.identifikasjon.lokalId)}
        className="mt-2 rounded-sm border border-border px-2 py-1 text-[11px] font-semibold text-foreground hover:border-primary hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
      >
        Inspiser observasjonen (Røntgenvisning)
      </button>
    </li>
  );
}

interface Fellesprops {
  scenario: Scenario;
  register: Register;
  onVelg: (id: string) => void;
}

export function Objekttillegg({
  objekt,
  scenario,
  register,
  onVelg,
}: Fellesprops & { objekt: Objekt }) {
  const observasjoner = observasjonerFor(scenario, objekt);
  const styrende = styrendeObservasjon(observasjoner);
  const styrendeKilde = styrende ? observasjonskilde(scenario, styrende) : null;
  return (
    <div className="mb-5 space-y-5">
      <SchemaSpotlight
        anchorId="utledet-posisjon"
        label="Utledet posisjon"
        xray={{
          tekst: "Objekt./posisjon · /posisjonskvalitet",
          mål: { entityId: "Objekt", attributeName: "/posisjonskvalitet" },
        }}
      >
      <section
        aria-label="Utledet posisjon og kvalitet"
        data-testid="utledet-posisjon"
        className="rounded-sm border border-border border-l-4 border-l-primary bg-card px-3 py-2.5"
      >
        <Tilleggstittel>Utledet posisjon og kvalitet</Tilleggstittel>
        <dl className="space-y-1.5">
          <div>
            <dt className="inline font-mono text-xs font-semibold text-primary">/posisjon </dt>
            <dd className="inline font-mono text-xs text-foreground">{posisjonstekst(objekt)}</dd>
          </div>
          <div>
            <dt className="inline font-mono text-xs font-semibold text-primary">
              /posisjonskvalitet{" "}
            </dt>
            <dd className="inline text-sm font-semibold text-foreground">
              {etikett(POSISJONSKVALITET, objekt.posisjonskvalitet)}{" "}
              <code className="font-mono text-[11px] font-normal text-json-tekst">
                {objekt.posisjonskvalitet}
              </code>
            </dd>
          </div>
        </dl>
        <p className="mt-1.5 text-xs leading-snug text-muted-foreground">
          <DummyText
            text={
              styrende && styrendeKilde
                ? `Styres av observasjonen fra ${styrendeKilde.etikett} kl. ${formaterKlokke(styrende.observasjonTilTid)}, som har best posisjonskvalitet av ${observasjoner.length} ${observasjoner.length === 1 ? "observasjon" : "observasjoner"}. Ved lik kvalitet vinner den nyeste.`
                : "Ingen observasjon har angitt objektets posisjon."
            }
          />
        </p>
      </section>
      </SchemaSpotlight>

      <section aria-label="Observasjonskjede">
        <Tilleggstittel>
          Observasjonskjede{" "}
          <span className="font-mono normal-case tracking-normal">({observasjoner.length})</span>
        </Tilleggstittel>
        <ul className="space-y-2">
          {observasjoner.map((observasjon) => (
            <Observasjonskort
              key={observasjon.identifikasjon.lokalId}
              scenario={scenario}
              observasjon={observasjon}
              objekt={objekt}
              styrende={observasjon === styrende}
              register={register}
              onVelg={onVelg}
            />
          ))}
        </ul>
      </section>
    </div>
  );
}

export function Objektgruppetillegg({
  gruppe,
  scenario,
  register,
  onVelg,
}: Fellesprops & { gruppe: Objektgruppe }) {
  const medlemmer = scenario.objekter.filter((o) =>
    gruppe.objektIds.includes(o.identifikasjon.lokalId),
  );
  return (
    <SchemaSpotlight
      anchorId="objektgruppe-kort"
      label="Objektgruppen"
      className="mb-5"
      xray={{ tekst: "Objektgruppe ◇─ Objekt", mål: { entityId: "Objektgruppe" } }}
    >
      <Merknad>
        Grupperingsmekanisme: «Et objekt kan inngå i flere objektgrupper samtidig», og en
        objektgruppe samler objekter som hører sammen i hendelsen.
      </Merknad>
      <Tilleggstittel>Tilknyttet hendelse</Tilleggstittel>
      <Lenke id={gruppe.hendelseId} register={register} onVelg={onVelg} />
      <div className="mt-4">
        <Tilleggstittel>
          Objekter i gruppen{" "}
          <span className="font-mono normal-case tracking-normal">({medlemmer.length})</span>
        </Tilleggstittel>
        <ul className="space-y-1.5">
          {medlemmer.map((objekt) => (
            <li key={objekt.identifikasjon.lokalId}>
              <button
                type="button"
                onClick={() => onVelg(objekt.identifikasjon.lokalId)}
                className="grid w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-2.5 rounded-sm border border-border bg-card px-2.5 py-1.5 text-left hover:border-primary hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
              >
                <SchemaSymbol
                  {...objektnøkkel(objekt)}
                  size={26}
                  bakgrunn={tonetBakgrunn("--kart-objekt")}
                  kant="var(--kart-objekt)"
                />
                <span className="min-w-0">
                  <span className="block text-xs font-semibold leading-snug text-foreground">
                    <DummyText
                      text={
                        objekt.kommentar ?? register.get(objekt.identifikasjon.lokalId)?.tittel ?? ""
                      }
                    />
                  </span>
                  <span className="block font-mono text-[10px] text-muted-foreground">
                    typeObjekt: {objekt.typeObjekt} · /posisjonskvalitet: {objekt.posisjonskvalitet}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </SchemaSpotlight>
  );
}

export function Observasjonstillegg({
  observasjon,
  scenario,
  register,
  onVelg,
}: Fellesprops & { observasjon: Observasjon }) {
  return (
    <div className="mb-5">
      <Tilleggstittel>Kilde</Tilleggstittel>
      <Kildeboks
        scenario={scenario}
        observasjon={observasjon}
        register={register}
        onVelg={onVelg}
      />
    </div>
  );
}
