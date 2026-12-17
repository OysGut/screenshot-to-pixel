import { DUMMYFORKLARING } from "@/lib/dummy";
import { Kodetekst } from "./Skjemamerknader";
import { Dekningsbar, Scenariobrikker, type Symbolhopp } from "./Symboldekning";
import { useMemo, useState } from "react";
import { BookOpen, Brush } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { ScenarioId } from "@/data/scenarios";
import type { Kartstil } from "@/lib/kartstiler";
import { symboldekning } from "@/lib/symboldekning";
import { aktivTegnforklaring } from "@/lib/tegnforklaring";
import type { Scenario } from "@/types/geografiskeHendelser";
import {
  SYMBOLKATEGORIER,
  SYMBOLOPPFØRINGER,
  SYMBOLSTATISTIKK,
  SchemaSymbol,
  codeKeyFor,
  type Symbolkategori,
  type Symboloppføring,
} from "@/utils/symbolMapper";

const KATEGORINAVN: Record<Symbolkategori, string> = {
  Hendelser: "Hendelser",
  Tiltak: "Tiltak",
  Ressurser: "Ressurser",
  Kontekst: "Kontekst",
  Hendelsesrelatert: "Hendelsesrelatert",
  Aktør: "Aktør",
};

const symbolnøkkel = (o: Symboloppføring) => ({ category: o.kategori, codelist: o.kodeliste, code: o.kode });

function Stilprøve({ stil, flate }: { stil: Kartstil; flate: boolean }) {
  const felles = {
    stroke: `var(${stil.variabel})`,
    strokeWidth: Math.min(stil.vekt, 6),
    strokeOpacity: stil.styrke ?? 1,
    strokeLinecap: stil.butt ? ("butt" as const) : ("round" as const),
    ...(stil.strek ? { strokeDasharray: stil.strek } : {}),
  };
  return (
    <svg width="52" height="22" viewBox="0 0 52 22" aria-hidden className="shrink-0 rounded-sm bg-kartprove">
      {flate ? (
        <rect x="5" y="4" width="42" height="14" {...felles} fill={`var(${stil.variabel})`} fillOpacity={stil.fyll ?? 0.2} />
      ) : (
        <line x1="6" y1="11" x2="46" y2="11" {...felles} />
      )}
    </svg>
  );
}

const Gruppetittel = ({ children }: { children: string }) => (
  <h3 className="mb-2 border-b border-border pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
    {children}
  </h3>
);

function Merkelapp({ children, tittel }: { children: string; tittel?: string }) {
  return (
    <span title={tittel} className="rounded-sm border border-border px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
      {children}
    </span>
  );
}

function Filliste({ tittel, filer, åpen = false }: { tittel: string; filer: readonly string[]; åpen?: boolean }) {
  return (
    <details open={åpen} className="rounded-sm border border-border bg-card">
      <summary className="cursor-pointer px-3 py-2 text-xs font-semibold text-foreground">
        {tittel} ({filer.length})
      </summary>
      {filer.length === 0 ? (
        <p className="px-3 pb-3 text-xs text-muted-foreground">Ingen.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-x-4 gap-y-1 px-3 pb-3">
          {filer.map((fil) => (
            <li key={fil} className="break-all font-mono text-[11px] text-muted-foreground">
              {fil}
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}

export function Tegnforklaring({
  scenario,
  aktivtScenario,
  onSymbolAdmin,
  onHopp,
}: {
  scenario: Scenario;
  aktivtScenario: ScenarioId;
  /** Scenario-hopp: lukker tegnforklaringen og viser et objekt med symbolet i kartet. */
  onHopp: Symbolhopp;
  /** Snarvei: lukker tegnforklaringen og åpner Symbol-admin. */
  onSymbolAdmin: () => void;
}) {
  const [åpen, setÅpen] = useState(false);
  const aktive = useMemo(() => aktivTegnforklaring(scenario), [scenario]);
  const dekning = symboldekning();
  const hopp: Symbolhopp = (scenarioId, objectId) => {
    setÅpen(false);
    onHopp(scenarioId, objectId);
  };
  const { antallFiler, antallValgt, forkastet, koblet, ukoblet } = SYMBOLSTATISTIKK;

  return (
    <Dialog open={åpen} onOpenChange={setÅpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-2 rounded-sm border border-border bg-panel px-3 py-1.5 text-xs font-semibold text-foreground shadow-lg hover:border-primary focus-visible:outline-2 focus-visible:outline-ring"
        >
          <BookOpen className="size-4" aria-hidden />
          Tegnforklaring
        </button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[88vh] flex-col gap-3 rounded-sm border-border bg-panel sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Tegnforklaring</DialogTitle>
          <DialogDescription>
            Kartsymbolene for «Geografiske hendelser», hentet fra SVG-filene i symbolmappen.{" "}
            <button
              type="button"
              onClick={() => {
                setÅpen(false);
                onSymbolAdmin();
              }}
              className="inline-flex items-center gap-1 font-semibold text-foreground underline decoration-dotted underline-offset-2 hover:decoration-solid focus-visible:outline-2 focus-visible:outline-ring"
            >
              <Brush className="size-3.5" aria-hidden />
              Bytt symboler i Symbol-admin
            </button>
          </DialogDescription>
        </DialogHeader>
        <p
          data-testid="dummyforklaring"
          className="rounded-sm border border-border bg-card px-3 py-2 text-xs leading-relaxed text-muted-foreground"
        >
          <Kodetekst tekst={DUMMYFORKLARING} />
        </p>

        <Tabs defaultValue="aktive" className="flex min-h-0 flex-1 flex-col gap-0">
          <TabsList className="grid h-9 grid-cols-2 rounded-sm bg-secondary">
            <TabsTrigger value="aktive" className="rounded-sm text-xs">
              Aktive i kartet
            </TabsTrigger>
            <TabsTrigger value="bibliotek" className="rounded-sm text-xs">
              Komplett symbolbibliotek
            </TabsTrigger>
          </TabsList>

          <TabsContent value="aktive" className="min-h-0 flex-1 space-y-5 overflow-y-auto pr-1 pt-4">
            {aktive.symboler.map((gruppe) => (
              <section key={gruppe.kategori}>
                <Gruppetittel>{KATEGORINAVN[gruppe.kategori]}</Gruppetittel>
                <ul className="grid grid-cols-3 gap-x-4 gap-y-2">
                  {gruppe.oppføringer.map((o) => (
                    <li key={`${o.kodeliste}/${o.kode}`} className="flex min-w-0 items-center gap-2.5">
                      <SchemaSymbol {...symbolnøkkel(o)} size={30} />
                      <span className="min-w-0 text-[13px] leading-snug text-foreground">{o.etikett}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            {aktive.stiler.map((gruppe) => (
              <section key={gruppe.gruppe}>
                <Gruppetittel>{gruppe.gruppe}</Gruppetittel>
                <ul className="grid grid-cols-3 gap-x-4 gap-y-2">
                  {gruppe.stiler.map((stil) => (
                    <li key={stil.navn} className="flex min-w-0 items-center gap-2.5">
                      <Stilprøve stil={stil.stil} flate={stil.flate} />
                      <span className="min-w-0 text-[13px] leading-snug text-foreground">{stil.navn}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            <p className="text-xs text-muted-foreground">
              Bakgrunnsfargen på symbolene for tiltak, ressurser og kontekst i kartet viser etaten. Konturen rundt en
              hendelse viser prioriteten.
            </p>
          </TabsContent>

          <TabsContent value="bibliotek" className="min-h-0 flex-1 space-y-5 overflow-y-auto pr-1 pt-4">
            <Dekningsbar dekning={dekning} />
            <p className="rounded-sm border border-border bg-card px-3 py-2 text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">{antallFiler} SVG-filer</span> i symbolmappen. Høyeste
              nummerering er valgt for hvert symbol, som gir{" "}
              <span className="font-semibold text-foreground">{antallValgt} symboler</span>:{" "}
              <span className="font-semibold text-foreground">{koblet.length} er koblet</span> til kodelistene og{" "}
              <span className="font-semibold text-foreground">{ukoblet.length} er ikke koblet</span> ennå.
            </p>

            {SYMBOLKATEGORIER.map((kategori) => (
              <section key={kategori}>
                <Gruppetittel>{KATEGORINAVN[kategori]}</Gruppetittel>
                <ul className="grid grid-cols-2 gap-x-5 gap-y-2.5">
                  {SYMBOLOPPFØRINGER.filter((o) => o.kategori === kategori).map((o) => (
                    <li key={`${o.kodeliste}/${o.kode}`} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3">
                      <SchemaSymbol {...symbolnøkkel(o)} size={36} className="mt-0.5" />
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="font-mono text-xs font-semibold text-foreground">{o.kode}</span>
                          <span className="text-[11px] text-muted-foreground">{o.kodeliste}</span>
                          {o.nærmeste && (
                            <Merkelapp tittel="Symbolsettet har ikke et eget symbol for verdien. Nærmeste beslektede symbol er brukt.">
                              nærmeste symbol
                            </Merkelapp>
                          )}
                          {o.fil === null && (
                            <Merkelapp tittel="Ingen SVG-fil passer til verdien. Et reserveikon vises i stedet.">reserveikon</Merkelapp>
                          )}
                          {o.forkastet.length > 0 && (
                            <Merkelapp tittel={`Valgt foran: ${o.forkastet.join(", ")}`}>
                              {`valgt foran ${o.forkastet.length} eldre`}
                            </Merkelapp>
                          )}
                        </p>
                        <p className="text-xs text-muted-foreground">{o.etikett}</p>
                        <p className="break-all font-mono text-[11px] text-json-tekst">{o.fil ?? "ingen fil"}</p>
                        {o.linjefil && <p className="break-all font-mono text-[11px] text-json-tekst">linje: {o.linjefil}</p>}
                        <div className="mt-1" data-testid={`dekning-${codeKeyFor(o)}`}>
                          <Scenariobrikker
                            treff={dekning.bySymbol.get(codeKeyFor(o))}
                            aktivtScenario={aktivtScenario}
                            onHopp={hopp}
                          />
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ))}

            <section className="space-y-2">
              <Gruppetittel>Filer utenfor koblingen</Gruppetittel>
              <Filliste tittel="SVG-filer som ikke er koblet til noen kodeliste ennå" filer={ukoblet} åpen />
              <Filliste tittel="Eldre varianter som er valgt bort av versjonsregelen" filer={forkastet} />
            </section>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
