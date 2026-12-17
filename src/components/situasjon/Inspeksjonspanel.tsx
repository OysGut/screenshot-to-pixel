import { DummyText } from "@/components/DummyText";
import { ÅPNE_KODELISTER } from "@/lib/dummy";
import { Kodetekst } from "./Skjemamerknader";
import type * as GeoJSON from "geojson";
import { useEffect, useState, type ReactNode } from "react";
import { Check, Copy, MousePointerClick, PanelRightClose } from "lucide-react";
import { Modellfelt } from "@/components/ModelLinkedField";
import { SchemaSpotlight, type Røntgenmerke } from "@/components/SchemaSpotlight";
import { feltkobling, klassekobling, relasjonskobling } from "@/lib/modellkobling";
import { finnEntitet } from "@/data/schemaGraph";
import { egenskapsmål } from "@/lib/nabolag";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSchemaExplorer } from "@/context/SchemaExplorerContext";
import {
  FARGEKODE_BYGG,
  HOVEDAKTØR,
  KOMPLEKSITET,
  PRIORITET_HENDELSE,
  etikett,
  finnKodeverdi,
} from "@/data/codelists";
import {
  AKTØRFARGE,
  BYGGFARGE,
  PRIORITETSFARGE,
  alleKoordinater,
  formaterTid,
  kodelisteFor,
  referertAv,
  type Oppføring,
  type Perspektiv,
  type Register,
} from "@/lib/situasjonsbilde";
import { RESTRIKSJON_FRAMSKREVET_SKADESTED } from "@/lib/tidslinje";
import type {
  Aktør,
  FargekodeBygg,
  Hendelse,
  Hovedaktør,
  LokaltReferansesystem,
  Objekt,
  Objektgruppe,
  Observasjon,
  Ressurs,
  Scenario,
} from "@/types/geografiskeHendelser";
import {
  aktørerSomStyrerKompleksitet,
  aktørerSomStyrerPrioritet,
  type Perspektivendring,
} from "@/utils/schemaValidation";
import type { Arkiv } from "@/utils/lifecycle";
import { SchemaSymbol, nøkkelForObjekt } from "@/utils/symbolMapper";
import { fargevariabel } from "./Merker";
import { Objektgruppetillegg, Objekttillegg, Observasjonstillegg } from "./Observasjonsdetaljer";
import { Livssyklus, type Livssyklushandlinger } from "./Livssyklus";
import { Lenke, Merknad, type Ressurshandlinger } from "./Paneldeler";
import { Ressurstillegg } from "./Ressursdetaljer";

const FELLES_NØKLER = [
  "identifikasjon",
  "registreringstidspunkt",
  "oppdateringstidspunkt",
  "gyldigFra",
  "gyldigTil",
  "kommentar",
  "geometriobjekt",
];

const UTLEDET: Record<string, readonly string[]> = {
  Objekt: ["posisjon", "posisjonskvalitet"],
  Hendelse: ["prioritet", "kompleksitet"],
};

const RØNTGENANKER = "rontgen-identifikasjon";

const IDENTIFIKASJONSMERKE: Røntgenmerke = {
  tekst: "Fellesegenskaper.identifikasjon",
  mål: { entityId: "Fellesegenskaper", attributeName: "identifikasjon" },
};

/** Betingede tiltaksfelt peker på restriksjonen som styrer dem; øvrige rader på egenskapen selv. */
const TILTAKSRESTRIKSJON: Record<string, string> = {
  typeFaresone: "Type faresone",
  typeRute: "Type rute",
  bevarÅsted: "Bevar åsted",
};

function feltmerke(klasse: string, nøkkel: string): Røntgenmerke | null {
  const restriksjon = klasse === "Tiltakslokasjon" ? TILTAKSRESTRIKSJON[nøkkel] : undefined;
  if (restriksjon)
    return {
      tekst: `Tiltakslokasjon {${restriksjon}}`,
      mål: { entityId: "Tiltakslokasjon", constraintName: restriksjon },
    };
  const mål = egenskapsmål(klasse, nøkkel);
  return mål ? { tekst: `${mål.entityId}.${mål.attributeName ?? nøkkel}`, mål, diskret: true } : null;
}

const RESSURSKLASSER = ["Transportmiddel", "Personell", "Drone", "Depot", "AnnenRessurs"];
const HENDELSESKLASSER = [
  "Naturhendelse",
  "Ulykke",
  "Sikkerhetshendelse",
  "PlanlagtHendelse",
  "Helsesamvirke",
  "AnnenHendelse",
];

type Post = Record<string, unknown>;

const erPost = (verdi: unknown): verdi is Post =>
  typeof verdi === "object" && verdi !== null && !Array.isArray(verdi);
const erGeometri = (verdi: unknown): verdi is GeoJSON.Geometry =>
  erPost(verdi) &&
  typeof verdi["type"] === "string" &&
  ("coordinates" in verdi || "geometries" in verdi);
const erTidspunkt = (verdi: unknown): verdi is string =>
  typeof verdi === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(verdi);
const erRelasjon = (nøkkel: string) => /Ids?$/.test(nøkkel);

function geometritekst(geometri: GeoJSON.Geometry): string {
  const koordinater = alleKoordinater(geometri);
  if (geometri.type === "Point") {
    const [lng = 0, lat = 0] = geometri.coordinates;
    return `Point · ${lat.toFixed(5)}° N, ${lng.toFixed(5)}° Ø`;
  }
  return `${geometri.type} · ${koordinater.length} koordinater`;
}

interface Detaljprops {
  register: Register;
  scenario: Scenario;
  perspektiv: Perspektiv;
  aktivHendelseId: string | null;
  onVelg: (id: string) => void;
  onAktørPerspektiv: (hendelseId: string, aktør: Hovedaktør, endring: Perspektivendring) => void;
  ressurshandlinger: Ressurshandlinger;
  arkiv: Arkiv;
  livssyklus: Livssyklushandlinger;
}

interface PanelProps extends Detaljprops {
  oppføring: Oppføring | null;
  onLukk: () => void;
}

export function Inspeksjonspanel({ oppføring, onLukk, ...detaljprops }: PanelProps) {
  const symbol = oppføring ? nøkkelForObjekt(oppføring.klasse, oppføring.data) : null;
  const { schemaFocus, spotlightActive } = useSchemaExplorer();
  const entitet = oppføring ? finnEntitet(oppføring.klasse) : undefined;
  const [fane, setFane] = useState("detaljer");
  /* Et fokus fra datamodellen åpner fanen der elementet vises. */
  useEffect(() => {
    if (!schemaFocus || !spotlightActive) return;
    setFane(schemaFocus.uiAnchor?.includes(RØNTGENANKER) ? "json" : "detaljer");
  }, [schemaFocus, spotlightActive]);
  return (
    <aside
      className="flex w-[380px] shrink-0 flex-col border-l border-border bg-panel"
      aria-label="Inspeksjon av valgt objekt"
    >
      <SchemaSpotlight
        anchorId="inspeksjon-hode"
        label="Valgt objekt"
        className="gh-spotlight-inni"
        xray={
          entitet
            ? { tekst: `${entitet.pakke}::${entitet.umlName}`, mål: { entityId: entitet.id } }
            : null
        }
      >
      <div className="flex items-start gap-3 border-b border-border px-4 py-3">
        {symbol && <SchemaSymbol {...symbol} size={44} className="mt-1" />}
        <div className="min-w-0 flex-1">
          {oppføring ? (
            <>
              <Modellfelt kobling={klassekobling(oppføring.klasse)} className="w-fit pr-7">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">
                  {oppføring.klasse}
                </p>
              </Modellfelt>
              <h2 className="text-base font-semibold leading-snug text-foreground">
                <DummyText text={oppføring.tittel} />
              </h2>
              {oppføring.undertittel && (
                <p className="mt-0.5 text-xs text-muted-foreground">
                  <DummyText text={oppføring.undertittel} />
                </p>
              )}
            </>
          ) : (
            <h2 className="text-base font-semibold text-foreground">Inspeksjon</h2>
          )}
        </div>
        <button
          type="button"
          onClick={onLukk}
          aria-label="Skjul inspeksjonspanel"
          className="rounded-sm p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          <PanelRightClose className="size-4" aria-hidden />
        </button>
      </div>
      </SchemaSpotlight>

      {oppføring ? (
        <Tabs value={fane} onValueChange={setFane} className="flex min-h-0 flex-1 flex-col gap-0">
          <TabsList className="mx-4 mt-3 grid h-9 grid-cols-2 rounded-sm bg-secondary">
            <TabsTrigger value="detaljer" className="rounded-sm text-xs">
              Detaljer
            </TabsTrigger>
            <TabsTrigger value="json" className="rounded-sm text-xs">
              Røntgenvisning (JSON)
            </TabsTrigger>
          </TabsList>
          <TabsContent value="detaljer" className="min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-3">
            <Detaljer oppføring={oppføring} {...detaljprops} />
          </TabsContent>
          <TabsContent value="json" className="flex min-h-0 flex-1 flex-col px-4 pb-4 pt-3">
            <Røntgenvisning key={oppføring.id} oppføring={oppføring} />
          </TabsContent>
        </Tabs>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-8 text-center">
          <MousePointerClick className="size-8 text-muted-foreground" aria-hidden />
          <p className="text-sm text-muted-foreground">
            Klikk på en hendelse i listen eller på et objekt i kartet for å se detaljer og
            Røntgenvisning.
          </p>
        </div>
      )}
    </aside>
  );
}

/* ───────────── Detaljer ───────────── */

function Seksjon({ tittel, children }: { tittel: string; children: ReactNode }) {
  return (
    <section className="mt-5 first:mt-0">
      <h3 className="mb-2 border-b border-border pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        {tittel}
      </h3>
      <dl className="space-y-2.5">{children}</dl>
    </section>
  );
}

function Rad({
  navn,
  utledet,
  children,
}: {
  navn: string;
  utledet?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[148px_minmax(0,1fr)] gap-3">
      <dt className="break-words font-mono text-[11px] leading-5 text-muted-foreground">
        {utledet ? "/" : ""}
        {navn}
        {utledet && (
          <span className="ml-1 rounded-sm bg-secondary px-1 font-sans text-[10px] text-foreground">
            utledet
          </span>
        )}
      </dt>
      <dd className="min-w-0 text-[13px] leading-5 text-foreground">{children}</dd>
    </div>
  );
}

/** Diskré merknad ved verdier fra en kodeliste standarden ikke har fylt ut. */
function Åpenkodeliste({ liste }: { liste: keyof typeof ÅPNE_KODELISTER }) {
  return (
    <p
      data-testid={`apen-kodeliste-${liste}`}
      className="mt-1 text-[11px] leading-snug text-muted-foreground"
    >
      <Kodetekst tekst={ÅPNE_KODELISTER[liste]} />
    </p>
  );
}

function Kodevisning({ klasse, nøkkel, kode }: { klasse: string; nøkkel: string; kode: string }) {
  const liste = kodelisteFor(klasse, nøkkel);
  const verdi = liste ? finnKodeverdi(liste, kode) : undefined;
  if (!liste || !verdi) return <span>{kode}</span>;
  const aktørfarge =
    liste.navn === "Aktør" || liste.navn === "Hovedaktør" ? AKTØRFARGE[kode as Aktør] : undefined;
  const byggfarge = liste.navn === "FargekodeBygg" ? BYGGFARGE[kode as FargekodeBygg] : undefined;
  return (
    <div>
      <p className="flex flex-wrap items-center gap-x-2">
        {aktørfarge && (
          <span style={fargevariabel(aktørfarge)} className="size-2.5 rounded-full bg-(--f) gh-fargekant" />
        )}
        {byggfarge && (
          <span
            style={{ background: `var(${byggfarge.farge})`, borderColor: `var(${byggfarge.kant})` }}
            className="h-2.5 w-5 rounded-[1px] border-2"
          />
        )}
        <span className="font-semibold">{verdi.etikett}</span>
        <code className="rounded-sm bg-secondary px-1 font-mono text-[11px] text-json-tekst">
          {verdi.kode}
        </code>
      </p>
      <p className="text-xs leading-snug text-muted-foreground">
        <span className="font-mono text-[10px]">{liste.navn}: </span>
        {verdi.definisjon}
      </p>
    </div>
  );
}

function Detaljer({
  oppføring,
  register,
  scenario,
  perspektiv,
  aktivHendelseId,
  onVelg,
  onAktørPerspektiv,
  ressurshandlinger,
  arkiv,
  livssyklus,
}: Detaljprops & { oppføring: Oppføring }) {
  const data = oppføring.data as Post;
  const klasse = oppføring.klasse;
  const erHendelse = HENDELSESKLASSER.includes(klasse);
  const utledede = UTLEDET[erHendelse ? "Hendelse" : klasse] ?? [];
  const egne = Object.entries(data).filter(
    ([nøkkel]) =>
      !FELLES_NØKLER.includes(nøkkel) &&
      !erRelasjon(nøkkel) &&
      !(erHendelse && nøkkel === "aktørPerspektiv"),
  );
  const relasjoner = Object.entries(data).filter(([nøkkel]) => erRelasjon(nøkkel));
  const innkommende = referertAv(register, oppføring.id);
  const grupper = new Map<string, Oppføring[]>();
  for (const referanse of innkommende) {
    grupper.set(referanse.klasse, [...(grupper.get(referanse.klasse) ?? []), referanse]);
  }
  const identifikasjon = erPost(data["identifikasjon"]) ? data["identifikasjon"] : null;

  const verdi = (nøkkel: string, innhold: unknown): ReactNode => {
    if (innhold === null) return <span className="text-muted-foreground">Ingen</span>;
    if (typeof innhold === "boolean") {
      return (
        <span className="font-semibold">
          {innhold ? "Ja" : "Nei"}{" "}
          <code className="font-mono text-[11px] font-normal text-json-logisk">
            {String(innhold)}
          </code>
        </span>
      );
    }
    if (typeof innhold === "number") return <span className="font-mono">{innhold}</span>;
    if (erGeometri(innhold))
      return <span className="font-mono text-xs">{geometritekst(innhold)}</span>;
    if (erTidspunkt(innhold)) return formaterTid(innhold);
    if (typeof innhold === "string") {
      if (!kodelisteFor(klasse, nøkkel))
        return (
          <>
            <DummyText text={innhold} />
            {nøkkel === "lokalitetstype" && <Åpenkodeliste liste="Lokalitetstype" />}
          </>
        );
      return (
        <>
          <Kodevisning klasse={klasse} nøkkel={nøkkel} kode={innhold} />
          {nøkkel === "opphavsaktør" && (
            <p className="mt-1 rounded-sm border border-border bg-card px-2 py-1 text-[11px] leading-snug text-muted-foreground">
              Opphavsaktør kan bare være en{" "}
              <code className="font-mono text-foreground">Hovedaktør</code> (4 verdier), i
              motsetning til den utvidede kodelisten{" "}
              <code className="font-mono text-foreground">Aktør</code> med 10 verdier.
            </p>
          )}
        </>
      );
    }
    if (Array.isArray(innhold)) {
      if (innhold.length === 0) return <span className="text-muted-foreground">Ingen</span>;
      if (nøkkel === "referanseruter") {
        return (
          <p className="flex flex-wrap gap-1">
            {innhold.filter(erPost).map((rute) => (
              <code
                key={String(rute["referanse"])}
                className="rounded-sm bg-secondary px-1.5 py-0.5 font-mono text-xs"
              >
                {String(rute["referanse"])}
              </code>
            ))}
          </p>
        );
      }
      if (nøkkel === "fargekodeBygg") {
        return (
          <ul className="space-y-1.5">
            {innhold.filter(erPost).map((side) => (
              <li key={String(side["bygningsSide"])}>
                <Kodevisning
                  klasse={klasse}
                  nøkkel="bygningsSide"
                  kode={String(side["bygningsSide"])}
                />
              </li>
            ))}
          </ul>
        );
      }
      if (innhold.every((element) => typeof element === "string")) {
        return (
          <>
            <ul className="list-inside list-disc">
              {innhold.map((element) => (
                <li key={String(element)}>
                  <DummyText text={String(element)} />
                </li>
              ))}
            </ul>
            {nøkkel === "utstyr" && <Åpenkodeliste liste="TypeUtstyr" />}
          </>
        );
      }
      return (
        <ul className="space-y-1">
          {innhold.filter(erPost).map((element, indeks) => {
            const id = erPost(element["identifikasjon"])
              ? String(element["identifikasjon"]["lokalId"])
              : String(indeks);
            return (
              <li key={id}>
                <Lenke id={id} register={register} onVelg={onVelg} />
              </li>
            );
          })}
        </ul>
      );
    }
    return <code className="font-mono text-xs">{JSON.stringify(innhold)}</code>;
  };

  return (
    <div>
      <Livssyklus
        oppføring={oppføring}
        scenario={scenario}
        register={register}
        arkiv={arkiv}
        handlinger={livssyklus}
        onVelg={onVelg}
      />
      {erHendelse && (
        <AktørPerspektivMatrise
          hendelse={oppføring.data as Hendelse}
          perspektiv={perspektiv}
          onEndre={(aktør, endring) => onAktørPerspektiv(oppføring.id, aktør, endring)}
        />
      )}
      {klasse === "FramskrevetSkadested" && <Merknad>{RESTRIKSJON_FRAMSKREVET_SKADESTED}</Merknad>}
      {klasse === "LokaltReferansesystem" && (
        <Referansesystemtillegg system={oppføring.data as LokaltReferansesystem} />
      )}
      {RESSURSKLASSER.includes(klasse) && (
        <Ressurstillegg
          ressurs={oppføring.data as Ressurs}
          scenario={scenario}
          register={register}
          aktivHendelseId={aktivHendelseId}
          onVelg={onVelg}
          handlinger={ressurshandlinger}
        />
      )}
      {klasse === "Objekt" && (
        <Objekttillegg
          objekt={oppføring.data as Objekt}
          scenario={scenario}
          register={register}
          onVelg={onVelg}
        />
      )}
      {klasse === "Objektgruppe" && (
        <Objektgruppetillegg
          gruppe={oppføring.data as Objektgruppe}
          scenario={scenario}
          register={register}
          onVelg={onVelg}
        />
      )}
      {klasse === "Observasjon" && (
        <Observasjonstillegg
          observasjon={oppføring.data as Observasjon}
          scenario={scenario}
          register={register}
          onVelg={onVelg}
        />
      )}

      <Seksjon tittel="Egenskaper">
        {egne.map(([nøkkel, innhold]) => (
          <SchemaSpotlight
            key={nøkkel}
            anchorId={`felt-${nøkkel}`}
            label={`Egenskapen ${nøkkel}`}
            xray={feltmerke(klasse, nøkkel)}
          >
            <Modellfelt className="gh-modellfelt-rad" kobling={feltkobling(klasse, nøkkel, innhold)}>
              <Rad navn={nøkkel} utledet={utledede.includes(nøkkel)}>
                {verdi(nøkkel, innhold)}
              </Rad>
            </Modellfelt>
          </SchemaSpotlight>
        ))}
      </Seksjon>

      {(relasjoner.length > 0 || grupper.size > 0) && (
        <Seksjon tittel="Relasjoner">
          {relasjoner.map(([nøkkel, innhold]) => {
            const ider = Array.isArray(innhold)
              ? innhold.map(String)
              : typeof innhold === "string"
                ? [innhold]
                : [];
            const første = ider[0] ? register.get(ider[0]) : undefined;
            const live =
              ider.length === 0 ? "ingen" : ider.length === 1 ? (første?.tittel ?? ider[0]) : `${ider.length} stk.`;
            return (
              <Modellfelt
                key={nøkkel}
                className="gh-modellfelt-rad"
                kobling={relasjonskobling(klasse, nøkkel, første?.klasse, live)}
              >
              <Rad navn={nøkkel}>
                {ider.length === 0 ? (
                  <span className="text-muted-foreground">
                    {nøkkel === "hendelseId" ? "Ingen – fri ressurs" : "Ingen"}
                  </span>
                ) : (
                  <ul className="space-y-1">
                    {ider.map((id) => (
                      <li key={id}>
                        <Lenke id={id} register={register} onVelg={onVelg} />
                      </li>
                    ))}
                  </ul>
                )}
              </Rad>
              </Modellfelt>
            );
          })}
          {[...grupper.entries()].map(([gruppeklasse, medlemmer]) => (
            <Modellfelt
              key={gruppeklasse}
              className="gh-modellfelt-rad"
              kobling={relasjonskobling(
                klasse,
                `← ${gruppeklasse}`,
                gruppeklasse,
                medlemmer.length === 1 ? medlemmer[0]?.tittel : `${medlemmer.length} stk.`,
              )}
            >
            <Rad navn={`← ${gruppeklasse}`}>
              <ul className="space-y-1">
                {medlemmer.map((medlem) => (
                  <li key={medlem.id}>
                    <Lenke id={medlem.id} register={register} onVelg={onVelg} />
                  </li>
                ))}
              </ul>
            </Rad>
            </Modellfelt>
          ))}
        </Seksjon>
      )}

      {identifikasjon ? (
        <SchemaSpotlight
          anchorId="fellesegenskaper"
          label="Fellesegenskaper"
          className="mt-5"
          xray={IDENTIFIKASJONSMERKE}
        >
        <Seksjon tittel="Fellesegenskaper">
          {(["lokalId", "navnerom", "versjonId"] as const).map((felt) =>
            typeof identifikasjon[felt] === "string" ? (
              <Modellfelt
                key={felt}
                className="gh-modellfelt-rad"
                kobling={feltkobling("Identifikasjon", felt, identifikasjon[felt], klasse)}
              >
                <Rad navn={felt}>
                  <code className="break-all font-mono text-xs">{String(identifikasjon[felt])}</code>
                </Rad>
              </Modellfelt>
            ) : null,
          )}
          {FELLES_NØKLER.slice(1).map((nøkkel) => {
            const innhold = data[nøkkel];
            if (typeof innhold !== "string") return null;
            return (
              <Modellfelt key={nøkkel} className="gh-modellfelt-rad" kobling={feltkobling(klasse, nøkkel, innhold)}>
                <Rad navn={nøkkel}>
                  {erTidspunkt(innhold) ? formaterTid(innhold) : <DummyText text={innhold} />}
                </Rad>
              </Modellfelt>
            );
          })}
        </Seksjon>
        </SchemaSpotlight>
      ) : (
        <p className="mt-5 rounded-sm border border-border bg-card px-3 py-2 text-xs text-muted-foreground">
          {klasse} arver ikke Fellesegenskaper i applikasjonsskjemaet.
        </p>
      )}
    </div>
  );
}

/* ───────────── Tillegg for enkelte klasser ───────────── */

const navneliste = (aktører: readonly Hovedaktør[]) =>
  new Intl.ListFormat("nb-NO", { type: "conjunction" }).format(
    aktører.map((a) => etikett(HOVEDAKTØR, a)),
  );

function AktørPerspektivMatrise({
  hendelse,
  perspektiv,
  onEndre,
}: {
  hendelse: Hendelse;
  perspektiv: Perspektiv;
  onEndre: (aktør: Hovedaktør, endring: Perspektivendring) => void;
}) {
  const styrerPrioritet = aktørerSomStyrerPrioritet(hendelse.aktørPerspektiv);
  const styrerKompleksitet = aktørerSomStyrerKompleksitet(hendelse.aktørPerspektiv);
  const felt =
    "w-full rounded-sm border border-input bg-background px-1.5 py-1 text-xs text-foreground focus-visible:outline-2 focus-visible:outline-ring";

  return (
    <section className="mb-5" aria-label="AktørPerspektiv">
      <SchemaSpotlight
        anchorId="utledet-status"
        label="Utledet status"
        xray={{
          tekst: "Hendelse./prioritet · /kompleksitet",
          mål: { entityId: "Hendelse", attributeName: "/prioritet" },
        }}
      >
      <div
        data-testid="utledet-status"
        style={fargevariabel(PRIORITETSFARGE[hendelse.prioritet])}
        className="rounded-sm border border-border border-l-4 border-l-(--fb) bg-card px-3 py-2.5"
      >
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Utledet status
        </h3>
        <dl className="mt-1.5 space-y-1.5">
          <Modellfelt kobling={feltkobling(hendelse.hendelsesType, "prioritet", hendelse.prioritet)}>
            <dt className="inline font-mono text-xs font-semibold text-primary">/prioritet </dt>
            <dd className="inline text-sm font-semibold text-foreground">
              {etikett(PRIORITET_HENDELSE, hendelse.prioritet)}
            </dd>
            <dd className="text-xs text-muted-foreground">
              {styrerPrioritet.length > 0
                ? `Styres av ${navneliste(styrerPrioritet)}, som har satt høyeste prioritet.`
                : "Ingen etat har satt prioritet."}
            </dd>
          </Modellfelt>
          <Modellfelt
            kobling={feltkobling(hendelse.hendelsesType, "kompleksitet", hendelse.kompleksitet)}
          >
            <dt className="inline font-mono text-xs font-semibold text-primary">/kompleksitet </dt>
            <dd className="inline text-sm font-semibold text-foreground">
              {etikett(KOMPLEKSITET, hendelse.kompleksitet)}
            </dd>
            <dd className="text-xs text-muted-foreground">
              {styrerKompleksitet.length > 0
                ? `Styres av ${navneliste(styrerKompleksitet)}, som har satt høyeste kompleksitet.`
                : "Ingen etat har satt kompleksitet."}
            </dd>
          </Modellfelt>
        </dl>
      </div>
      </SchemaSpotlight>

      <SchemaSpotlight
        anchorId="aktørperspektiv-matrise"
        label="AktørPerspektiv-matrisen"
        className="mt-4"
        xray={{
          tekst: "Hendelse.aktørPerspektiv [0..*]",
          mål: { entityId: "Hendelse", attributeName: "aktørPerspektiv" },
        }}
      >
      <table className="w-full border-collapse text-left">
        <caption className="pb-1 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          <span className="font-mono normal-case tracking-normal">aktørPerspektiv</span> · endre for
          å se utledningen
        </caption>
        <thead>
          <tr className="font-mono text-[11px] text-muted-foreground">
            <th scope="col" className="w-[76px] py-1 font-normal">
              aktør
            </th>
            <th scope="col" className="px-1 py-1 font-normal">
              prioritet
            </th>
            <th scope="col" className="py-1 font-normal">
              kompleksitet
            </th>
          </tr>
        </thead>
        <tbody>
          {HOVEDAKTØR.verdier.map(({ kode, etikett: navn }) => {
            const rad = hendelse.aktørPerspektiv.find((p) => p.aktør === kode);
            return (
              <tr
                key={kode}
                className={`border-t border-border ${kode === perspektiv ? "bg-secondary" : ""}`}
              >
                <th scope="row" className="py-1.5 pl-1 text-xs font-semibold text-foreground">
                  <Modellfelt
                    kobling={feltkobling("AktørPerspektiv", "aktør", kode, hendelse.hendelsesType)}
                  >
                    <span className="flex items-center gap-1.5">
                      <span
                        style={fargevariabel(AKTØRFARGE[kode])}
                        className="size-2.5 shrink-0 rounded-full bg-(--f) gh-fargekant"
                      />
                      {navn}
                    </span>
                  </Modellfelt>
                </th>
                <td className="px-1 py-1.5">
                  <select
                    aria-label={`prioritet for ${navn}`}
                    className={felt}
                    value={rad?.prioritet ?? ""}
                    onChange={(e) =>
                      onEndre(kode, { prioritet: e.target.value as Hendelse["prioritet"] })
                    }
                  >
                    {!rad && (
                      <option value="" disabled>
                        Ikke vurdert
                      </option>
                    )}
                    {PRIORITET_HENDELSE.verdier.map((verdi) => (
                      <option key={verdi.kode} value={verdi.kode}>
                        {verdi.kode}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="py-1.5 pr-1">
                  <select
                    aria-label={`kompleksitet for ${navn}`}
                    className={felt}
                    value={rad?.kompleksitet ?? ""}
                    onChange={(e) =>
                      onEndre(kode, { kompleksitet: e.target.value as Hendelse["kompleksitet"] })
                    }
                  >
                    {!rad?.kompleksitet && (
                      <option value="" disabled>
                        {rad ? "Ikke angitt" : "Ikke vurdert"}
                      </option>
                    )}
                    {KOMPLEKSITET.verdier.map((verdi) => (
                      <option key={verdi.kode} value={verdi.kode}>
                        {verdi.kode}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      </SchemaSpotlight>
    </section>
  );
}

function Referansesystemtillegg({ system }: { system: LokaltReferansesystem }) {
  const side = (kode: FargekodeBygg) => `var(${BYGGFARGE[kode].farge})`;
  return (
    <>
      <SchemaSpotlight
        anchorId="referansesystem"
        label="Lokalt referansesystem"
        xray={{
          tekst: "LokaltReferansesystem {XOR}",
          mål: {
            entityId: "LokaltReferansesystem",
            constraintName: "Akkurat én av (rutenett, fargekodebygg)",
          },
        }}
      >
      <Merknad>
        Restriksjon i skjemaet: Akkurat én av{" "}
        <code className="font-mono text-foreground">rutenett</code> eller{" "}
        <code className="font-mono text-foreground">fargekodeBygg</code> per instans. Denne
        instansen er <code className="font-mono text-json-tekst">{system.typeReferansesystem}</code>
        .
      </Merknad>
      </SchemaSpotlight>
      {system.typeReferansesystem === "fargekodeBygg" && (
        <>
          <SchemaSpotlight
            anchorId="fargekode-tegnforklaring"
            label="Tegnforklaring for fargekode bygg"
            className="mb-4"
            xray={{ tekst: "«CodeList» FargekodeBygg", mål: { entityId: "FargekodeBygg" } }}
          >
          <div className="flex items-center gap-4 rounded-sm border border-border bg-card px-3 py-3">
            <div
              aria-hidden
              style={{
                borderTopColor: side("sort"),
                borderBottomColor: side("hvit"),
                borderLeftColor: side("grønn"),
                borderRightColor: side("rød"),
              }}
              className="grid h-16 w-24 shrink-0 place-items-center border-[6px] bg-secondary text-[10px] font-semibold uppercase tracking-wider text-muted-foreground outline outline-1 outline-border"
            >
              Bygg
            </div>
            <ul className="space-y-1 text-xs text-foreground">
              {FARGEKODE_BYGG.verdier.map((verdi) => (
                <li key={verdi.kode} className="flex items-center gap-2">
                  <span
                    style={{
                      background: `var(${BYGGFARGE[verdi.kode].farge})`,
                      borderColor: `var(${BYGGFARGE[verdi.kode].kant})`,
                    }}
                    className="h-2.5 w-5 shrink-0 rounded-[1px] border-2"
                  />
                  <span>
                    <span className="font-semibold">{verdi.etikett}</span> ={" "}
                    {verdi.definisjon.replace(".", "")}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          </SchemaSpotlight>
          <Merknad fagmerknad>
            Skjema-merknad (utkast): I UML-modellen har både datatypen og kodelisten fått navnet{" "}
            <code className="font-mono">FargekodeBygg</code>. I prototypen er datatypen skilt ut som{" "}
            <code className="font-mono">FargekodeByggSide</code> for å unngå navnekollisjon.
          </Merknad>
        </>
      )}
    </>
  );
}

/* ───────────── Røntgenvisning ───────────── */

const JSON_MØNSTER =
  /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g;

function fargeleggJson(tekst: string): ReactNode[] {
  const deler: ReactNode[] = [];
  let forrige = 0;
  for (const treff of tekst.matchAll(JSON_MØNSTER)) {
    const start = treff.index;
    if (start > forrige) deler.push(tekst.slice(forrige, start));
    const [hele, streng, kolon, logisk, tall] = treff;
    if (streng && kolon) {
      deler.push(
        <span key={start} className="text-json-nokkel">
          {streng}
        </span>,
        kolon,
      );
    } else if (streng) {
      deler.push(
        <span key={start} className="text-json-tekst">
          {streng}
        </span>,
      );
    } else if (logisk) {
      deler.push(
        <span key={start} className="text-json-logisk">
          {logisk}
        </span>,
      );
    } else if (tall) {
      deler.push(
        <span key={start} className="text-json-tall">
          {tall}
        </span>,
      );
    }
    forrige = start + hele.length;
  }
  deler.push(tekst.slice(forrige));
  return deler;
}

/** Deler JSON-teksten rundt identifikasjon-blokken, slik at den kan utheves. */
function rundtIdentifikasjon(json: string): [string, string, string] | null {
  const treff = /^ {2}"identifikasjon": \{[\s\S]*?^ {2}\},?$/m.exec(json);
  if (!treff) return null;
  const slutt = treff.index + treff[0].length;
  return [json.slice(0, treff.index), treff[0], json.slice(slutt).replace(/^\n/, "")];
}

function Røntgenvisning({ oppføring }: { oppføring: Oppføring }) {
  const [kopiert, setKopiert] = useState(false);
  const { schemaFocus, spotlightActive } = useSchemaExplorer();
  const json = JSON.stringify(oppføring.data, null, 2);
  const deler =
    spotlightActive && schemaFocus?.uiAnchor?.includes(RØNTGENANKER)
      ? rundtIdentifikasjon(json)
      : null;

  const kopier = async () => {
    try {
      await navigator.clipboard.writeText(json);
      setKopiert(true);
      window.setTimeout(() => setKopiert(false), 2000);
    } catch {
      setKopiert(false);
    }
  };

  return (
    <>
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="min-w-0 text-xs text-muted-foreground">
          Objektet slik det er lagret, i samsvar med klassen{" "}
          <code className="font-mono text-foreground">{oppføring.klasse}</code>.
        </p>
        <button
          type="button"
          onClick={kopier}
          className="flex shrink-0 items-center gap-1.5 rounded-sm border border-border bg-card px-2.5 py-1.5 text-xs font-semibold text-foreground hover:border-primary focus-visible:outline-2 focus-visible:outline-ring"
        >
          {kopiert ? (
            <Check className="size-3.5" aria-hidden />
          ) : (
            <Copy className="size-3.5" aria-hidden />
          )}
          {kopiert ? "Kopiert" : "Kopier JSON"}
        </button>
      </div>
      <SchemaSpotlight
        anchorId={RØNTGENANKER}
        label="Identifikasjon i Røntgenvisning"
        className="flex min-h-0 flex-1 flex-col"
        xray={IDENTIFIKASJONSMERKE}
      >
        <pre
          data-testid="rontgen-json"
          className="min-h-0 flex-1 overflow-auto rounded-sm border border-border bg-background p-3 font-mono text-[11.5px] leading-relaxed text-foreground"
        >
          {deler ? (
            <>
              <span>{fargeleggJson(deler[0])}</span>
              <span className="gh-json-fokus">{fargeleggJson(deler[1])}</span>
              <span>{fargeleggJson(deler[2])}</span>
            </>
          ) : (
            fargeleggJson(json)
          )}
        </pre>
      </SchemaSpotlight>
    </>
  );
}
