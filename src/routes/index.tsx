import { Suspense, lazy, useMemo, useState } from "react";
import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { PanelRightOpen } from "lucide-react";

import { Inspeksjonspanel } from "@/components/situasjon/Inspeksjonspanel";
import { Toppfelt } from "@/components/situasjon/Toppfelt";
import { Venstrepanel } from "@/components/situasjon/Venstrepanel";
import { ringerikeScenario } from "@/data/ringerikeScenario";
import {
  ALLE_LAG_PÅ,
  BAKGRUNNSKART,
  byggRegister,
  type BakgrunnId,
  type Lagvalg,
  type Perspektiv,
} from "@/lib/situasjonsbilde";
import { validerScenario } from "@/utils/schemaValidation";

const Kart = lazy(() => import("@/components/situasjon/Kart"));

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Geografiske hendelser – Felles situasjonsbilde" },
      {
        name: "description",
        content:
          "Interaktivt kart over hendelser, tiltak, ressurser og kontekst i Ringerike, bygget på applikasjonsskjemaet Geografiske hendelser.",
      },
      { property: "og:title", content: "Geografiske hendelser – Felles situasjonsbilde" },
      {
        property: "og:description",
        content:
          "Interaktivt kart over hendelser, tiltak, ressurser og kontekst i Ringerike, bygget på applikasjonsskjemaet Geografiske hendelser.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Situasjonsbilde,
});

const Kartlaster = () => (
  <div className="grid h-full place-items-center text-sm text-muted-foreground">Laster kart …</div>
);

function Situasjonsbilde() {
  const scenario = ringerikeScenario;
  const register = useMemo(() => byggRegister(scenario), [scenario]);
  const antallAvvik = useMemo(() => validerScenario(scenario).length, [scenario]);

  const [perspektiv, setPerspektiv] = useState<Perspektiv>("felles");
  const [lag, setLag] = useState<Lagvalg>(ALLE_LAG_PÅ);
  const [bakgrunn, setBakgrunn] = useState<BakgrunnId>("graatone");
  const [valgtId, setValgtId] = useState<string | null>(null);
  const [aktivHendelseId, setAktivHendelseId] = useState<string | null>(null);
  const [fokus, setFokus] = useState<{ id: string; n: number } | null>(null);
  const [panelÅpent, setPanelÅpent] = useState(true);

  const erHendelse = (id: string) => scenario.hendelser.some((h) => h.identifikasjon.lokalId === id);

  const velg = (id: string) => {
    const oppføring = register.get(id);
    if (!oppføring) return;
    setValgtId(id);
    setPanelÅpent(true);
    if (erHendelse(id)) setAktivHendelseId(id);
    else if (oppføring.klasse === "SammensattHendelse") setAktivHendelseId(null);
    else if (oppføring.hendelseId) setAktivHendelseId(oppføring.hendelseId);
  };

  const velgOgFokuser = (id: string) => {
    velg(id);
    setFokus((forrige) => ({ id, n: (forrige?.n ?? 0) + 1 }));
  };

  const aktivHendelse = scenario.hendelser.find((h) => h.identifikasjon.lokalId === aktivHendelseId);
  const øvelse = aktivHendelse?.øvelse ? (aktivHendelse.betegnelse ?? "Øvelse") : null;

  return (
    <div className="flex h-screen min-w-[1100px] flex-col overflow-hidden bg-background text-foreground">
      <Toppfelt perspektiv={perspektiv} onPerspektiv={setPerspektiv} øvelse={øvelse} />
      <div className="flex min-h-0 flex-1">
        <Venstrepanel
          scenario={scenario}
          perspektiv={perspektiv}
          aktivHendelseId={aktivHendelseId}
          valgtId={valgtId}
          lag={lag}
          antallAvvik={antallAvvik}
          onFokus={velgOgFokuser}
          onLag={(id, på) => setLag((forrige) => ({ ...forrige, [id]: på }))}
        />

        <main className="relative min-w-0 flex-1">
          <ClientOnly fallback={<Kartlaster />}>
            <Suspense fallback={<Kartlaster />}>
              <Kart
                scenario={scenario}
                register={register}
                lag={lag}
                perspektiv={perspektiv}
                bakgrunn={bakgrunn}
                valgtId={valgtId}
                fokus={fokus}
                onVelg={velg}
              />
            </Suspense>
          </ClientOnly>

          <div
            role="radiogroup"
            aria-label="Bakgrunnskart"
            className="absolute left-3 top-3 z-[1000] flex overflow-hidden rounded-sm border border-border bg-panel shadow-lg"
          >
            {BAKGRUNNSKART.map((kart) => (
              <button
                key={kart.id}
                type="button"
                role="radio"
                aria-checked={kart.id === bakgrunn}
                onClick={() => setBakgrunn(kart.id)}
                className={`border-r border-border px-3 py-1.5 text-xs font-semibold last:border-r-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring ${
                  kart.id === bakgrunn
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
              >
                {kart.navn}
              </button>
            ))}
          </div>

          {!panelÅpent && (
            <button
              type="button"
              onClick={() => setPanelÅpent(true)}
              className="absolute right-3 top-3 z-[1000] flex items-center gap-2 rounded-sm border border-border bg-panel px-3 py-1.5 text-xs font-semibold text-foreground shadow-lg hover:border-primary focus-visible:outline-2 focus-visible:outline-ring"
            >
              <PanelRightOpen className="size-4" aria-hidden />
              Vis inspeksjonspanel
            </button>
          )}
        </main>

        {panelÅpent && (
          <Inspeksjonspanel
            oppføring={valgtId ? (register.get(valgtId) ?? null) : null}
            register={register}
            perspektiv={perspektiv}
            onVelg={velgOgFokuser}
            onLukk={() => setPanelÅpent(false)}
          />
        )}
      </div>
    </div>
  );
}
