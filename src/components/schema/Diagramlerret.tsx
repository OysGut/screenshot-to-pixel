import { Maximize2, Minus, Plus } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Klassekort } from "./Klassekort";
import { useSchemaExplorer } from "@/context/SchemaExplorerContext";
import {
  HODEHØYDE,
  RADHØYDE,
  finnEntitet,
  synligeNoder,
  type Multiplisitet,
  type SchemaDiagram,
} from "@/data/schemaGraph";
import {
  begrensZoom,
  brikkested,
  diagramrektangler,
  koblingslinje,
  omriss,
  relasjonslinjer,
  sentrertMed,
  sentrertPå,
  startutsnitt,
  tilpasset,
  zoomRundt,
  type Linjeende,
  type Utsnitt,
} from "@/lib/skjemadiagram";
import { arvekjede, liveverdier } from "@/lib/nabolag";
import { antallInstanser } from "@/lib/skjemautforsker";
import type { Scenario } from "@/types/geografiskeHendelser";

const MULTIPLISITET_FAG: Record<Multiplisitet, string> = {
  "1": "én",
  "0..1": "høyst én",
  "0..*": "flere",
  "1..*": "minst én",
};

const SYMBOLSTI = {
  trekant: "M0,0 L14,-8 L14,8 Z",
  rombe: "M0,0 L9,-5.5 L18,0 L9,5.5 Z",
  pil: "M11,-6 L0,0 L11,6",
} as const;

function Endesymbol({ ende, fylt }: { ende: Linjeende; fylt: boolean }) {
  if (ende.symbol === "ingen") return null;
  return (
    <path
      d={SYMBOLSTI[ende.symbol]}
      transform={`translate(${ende.x} ${ende.y}) rotate(${ende.vinkel})`}
      className={`gh-uml-symbol ${ende.symbol === "pil" ? "gh-uml-apen" : fylt ? "gh-uml-fylt" : "gh-uml-hul"}`}
    />
  );
}

interface DiagramlerretProps {
  diagram: SchemaDiagram;
  scenario: Scenario;
}

export function Diagramlerret({ diagram, scenario }: DiagramlerretProps) {
  const {
    schemaFocus,
    notationMode,
    showFellesegenskaper,
    liveObject,
    panTarget,
    focusFromModel,
    setActivePackage,
  } = useSchemaExplorer();
  const lerret = useRef<HTMLDivElement>(null);
  const [størrelse, setStørrelse] = useState({ b: 0, h: 0 });
  const [utsnitt, setUtsnitt] = useState<Utsnitt>({ x: 0, y: 0, z: 1 });
  const [animer, setAnimer] = useState(false);
  /** Sant til brukeren selv flytter eller zoomer; da følger utsnittet med når panelet endrer størrelse. */
  const automatisk = useRef(true);
  const drag = useRef<{
    x: number;
    y: number;
    fraX: number;
    fraY: number;
    flyttet: boolean;
  } | null>(null);
  const svelgKlikk = useRef(false);

  const noder = useMemo(
    () => synligeNoder(diagram, showFellesegenskaper),
    [diagram, showFellesegenskaper],
  );
  const rektangler = useMemo(
    () => diagramrektangler(diagram, showFellesegenskaper),
    [diagram, showFellesegenskaper],
  );
  const linjer = useMemo(
    () => relasjonslinjer(diagram, showFellesegenskaper),
    [diagram, showFellesegenskaper],
  );

  useEffect(() => {
    const element = lerret.current;
    if (!element) return;
    const observatør = new ResizeObserver(() => {
      sistEndret.current = performance.now();
      setStørrelse({ b: element.clientWidth, h: element.clientHeight });
    });
    observatør.observe(element);
    return () => observatør.disconnect();
  }, []);

  /* Nytt diagram, eller Fellesegenskaper av eller på, gir et nytt startutsnitt. */
  useEffect(() => {
    automatisk.current = true;
  }, [diagram, showFellesegenskaper]);

  useEffect(() => {
    if (!automatisk.current || størrelse.b === 0) return;
    setUtsnitt(startutsnitt(rektangler, diagram.hovednode, størrelse.b, størrelse.h));
  }, [rektangler, diagram.hovednode, størrelse]);

  /* Vei 1: modellen panorerer mykt til klassen som ble valgt i kart eller grensesnitt. */
  const sistePan = useRef(0);
  const sistEndret = useRef(0);
  useEffect(() => {
    if (!panTarget || panTarget.n === sistePan.current || størrelse.b === 0) return;
    const klasse = rektangler.get(panTarget.entityId);
    if (!klasse) return;
    const medArv = panTarget.medSuperklasser
      ? arvekjede(panTarget.entityId).flatMap((e) =>
          e.id === "Fellesegenskaper" ? [] : (rektangler.get(e.id) ?? []),
        )
      : [];
    const mål = medArv.length > 1 ? omriss(medArv) : klasse;
    const naboer = panTarget.også.flatMap((id) => rektangler.get(id) ?? []);
    /* Panelet glir inn når modellen åpnes; utsnittet beregnes først når bredden har satt seg. */
    const ro = Math.max(0, 340 - (performance.now() - sistEndret.current));
    let ferdig = 0;
    const start = window.setTimeout(() => {
      sistePan.current = panTarget.n;
      automatisk.current = false;
      setAnimer(true);
      setUtsnitt((forrige) =>
        naboer.length > 0
          ? sentrertMed(mål, naboer, størrelse.b, størrelse.h, forrige.z)
          : sentrertPå(mål, størrelse.b, størrelse.h, forrige.z),
      );
      ferdig = window.setTimeout(() => setAnimer(false), 420);
    }, ro);
    return () => {
      window.clearTimeout(start);
      window.clearTimeout(ferdig);
    };
  }, [panTarget, rektangler, størrelse]);

  const mykt = useCallback((neste: (forrige: Utsnitt) => Utsnitt) => {
    automatisk.current = false;
    setAnimer(true);
    setUtsnitt(neste);
    window.setTimeout(() => setAnimer(false), 320);
  }, []);

  const zoomKnapp = (faktor: number) =>
    mykt((forrige) =>
      zoomRundt(forrige, { x: størrelse.b / 2, y: størrelse.h / 2 }, forrige.z * faktor),
    );

  const tilpassSkjerm = () => {
    mykt(() => tilpasset(omriss(rektangler.values()), størrelse.b, størrelse.h));
    automatisk.current = true;
  };

  /* Hjulet må lyttes på uten passive, ellers ruller siden bak lerretet. */
  useEffect(() => {
    const element = lerret.current;
    if (!element) return;
    const vedHjul = (hendelse: WheelEvent) => {
      const liste = (hendelse.target as HTMLElement).closest<HTMLElement>("[data-rull]");
      if (liste && liste.scrollHeight > liste.clientHeight && !hendelse.ctrlKey) return;
      hendelse.preventDefault();
      const rekt = element.getBoundingClientRect();
      const punkt = { x: hendelse.clientX - rekt.left, y: hendelse.clientY - rekt.top };
      const dy =
        hendelse.deltaY * (hendelse.deltaMode === 1 ? 16 : hendelse.deltaMode === 2 ? 100 : 1);
      automatisk.current = false;
      setUtsnitt((forrige) =>
        zoomRundt(forrige, punkt, begrensZoom(forrige.z * Math.exp(-dy * 0.0015))),
      );
    };
    element.addEventListener("wheel", vedHjul, { passive: false });
    return () => element.removeEventListener("wheel", vedHjul);
  }, []);

  const vedNed = (hendelse: React.PointerEvent<HTMLDivElement>) => {
    if (hendelse.button !== 0) return;
    if ((hendelse.target as HTMLElement).closest("[data-ingen-pan], [data-rull]")) return;
    drag.current = {
      x: hendelse.clientX,
      y: hendelse.clientY,
      fraX: utsnitt.x,
      fraY: utsnitt.y,
      flyttet: false,
    };
  };

  const vedFlytt = (hendelse: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const dx = hendelse.clientX - d.x;
    const dy = hendelse.clientY - d.y;
    if (!d.flyttet) {
      if (Math.hypot(dx, dy) < 4) return;
      d.flyttet = true;
      automatisk.current = false;
      hendelse.currentTarget.setPointerCapture(hendelse.pointerId);
    }
    setUtsnitt((forrige) => ({ ...forrige, x: d.fraX + dx, y: d.fraY + dy }));
  };

  const vedOpp = () => {
    if (drag.current?.flyttet) {
      /* Et drag skal ikke velge elementet pekeren tilfeldigvis slippes over. */
      svelgKlikk.current = true;
      window.setTimeout(() => {
        svelgKlikk.current = false;
      }, 0);
    }
    drag.current = null;
  };

  const rute = 26 * utsnitt.z;

  /* Buen fra attributtraden i fokus til kodelisten eller datatypen den henter verdier fra. */
  const kobling = useMemo(() => {
    if (!schemaFocus?.attributeName) return null;
    const entitet = finnEntitet(schemaFocus.entityId);
    const indeks = entitet?.attributter.findIndex((x) => x.umlName === schemaFocus.attributeName);
    const attributt = indeks === undefined ? undefined : entitet?.attributter[indeks];
    const fra = rektangler.get(schemaFocus.entityId);
    const til = attributt ? rektangler.get(attributt.type) : undefined;
    const node = noder.find((x) => x.id === schemaFocus.entityId);
    if (!attributt || indeks === undefined || !fra || !til || !node) return null;
    const fraY = node.kompakt
      ? fra.y + fra.h / 2
      : fra.y + HODEHØYDE + 1 + indeks * RADHØYDE + RADHØYDE / 2;
    return { sti: koblingslinje(fra, fraY, til, til.y + HODEHØYDE / 2), type: attributt.type };
  }, [schemaFocus, rektangler, noder]);
  const relasjonsfokus = schemaFocus?.relasjon ?? null;

  return (
    <div
      ref={lerret}
      role="application"
      aria-label={`UML-diagram: ${diagram.navn}. Dra for å flytte, rull for å zoome.`}
      onPointerDown={vedNed}
      onPointerMove={vedFlytt}
      onPointerUp={vedOpp}
      onPointerCancel={vedOpp}
      onClickCapture={(hendelse) => {
        if (!svelgKlikk.current) return;
        hendelse.stopPropagation();
        hendelse.preventDefault();
      }}
      style={{
        backgroundSize: `${rute}px ${rute}px`,
        backgroundPosition: `${utsnitt.x}px ${utsnitt.y}px`,
      }}
      className="gh-blueprint relative min-h-0 flex-1 cursor-grab touch-none select-none overflow-hidden active:cursor-grabbing"
    >
      <div className="gh-blueprint-lys pointer-events-none absolute inset-0" aria-hidden />
      <div
        style={{
          transform: `translate(${utsnitt.x}px, ${utsnitt.y}px) scale(${utsnitt.z})`,
          transformOrigin: "0 0",
        }}
        className={`absolute left-0 top-0 ${animer ? "transition-transform duration-[400ms] ease-out" : ""}`}
      >
        <svg
          className="pointer-events-none absolute left-0 top-0 size-px overflow-visible"
          aria-hidden
        >
          {linjer.map((linje) => {
            const ender = [linje.relasjon.fra, linje.relasjon.til];
            const eksakt =
              relasjonsfokus !== null &&
              linje.relasjon.fra === relasjonsfokus.fra &&
              linje.relasjon.til === relasjonsfokus.til;
            const aktiv = relasjonsfokus
              ? eksakt
              : (schemaFocus !== null && ender.includes(schemaFocus.entityId)) ||
                (liveObject !== null && ender.includes(liveObject.entityId));
            return (
              <g
                key={linje.nøkkel}
                data-relasjon={linje.nøkkel}
                data-aktiv={aktiv ? "" : undefined}
                data-fokus={eksakt ? "" : undefined}
              >
                <path
                  d={linje.sti}
                  className={`gh-uml-linje ${linje.relasjon.stiplet ? "gh-uml-stiplet" : ""}`}
                />
                {aktiv && <path d={linje.sti} className="gh-uml-puls" />}
                <Endesymbol ende={linje.fra} fylt={linje.relasjon.type === "komposisjon"} />
                <Endesymbol ende={linje.til} fylt={false} />
              </g>
            );
          })}
          {kobling && (
            <g data-kobling={kobling.type}>
              <path d={kobling.sti} className="gh-uml-kobling" />
              <path d={kobling.sti} className="gh-uml-puls" />
            </g>
          )}
        </svg>

        {linjer.flatMap((linje) => {
          const { relasjon } = linje;
          const uml = notationMode === "uml";
          const til = [
            uml ? relasjon.rolle : relasjon.fagRolle,
            relasjon.tilMult
              ? uml
                ? relasjon.tilMult
                : MULTIPLISITET_FAG[relasjon.tilMult]
              : null,
          ]
            .filter(Boolean)
            .join(uml ? " " : " · ");
          const fra = relasjon.fraMult
            ? uml
              ? relasjon.fraMult
              : MULTIPLISITET_FAG[relasjon.fraMult]
            : "";
          return (["til", "fra"] as const).flatMap((ende) => {
            const tekst = ende === "til" ? til : fra;
            if (!tekst) return [];
            const sted = brikkested(linje, ende, tekst);
            return [
              <span
                key={`${linje.nøkkel}-${ende}`}
                style={{ left: sted.x, top: sted.y }}
                className="gh-uml-brikke"
              >
                {tekst}
              </span>,
            ];
          });
        })}

        {diagram.merknader.map((merknad) => (
          <p
            key={merknad.tekst}
            style={{ left: merknad.x, top: merknad.y, width: merknad.bredde }}
            className="gh-uml-merknad"
          >
            {merknad.tekst}
          </p>
        ))}

        {noder.map((node) => {
          const entitet = finnEntitet(node.id);
          if (!entitet) return null;
          return (
            <Klassekort
              key={node.id}
              node={node}
              entitet={entitet}
              diagram={diagram.navn}
              notasjon={notationMode}
              antall={antallInstanser(scenario, entitet)}
              fokus={schemaFocus}
              live={liveverdier(entitet, liveObject)}
              onFokus={focusFromModel}
              onPakke={setActivePackage}
            />
          );
        })}
      </div>

      <div
        data-ingen-pan
        role="group"
        aria-label="Zoom i diagrammet"
        className="absolute bottom-3 right-3 flex items-center overflow-hidden rounded-md border border-foreground/15 bg-panel/85 text-xs shadow-xl backdrop-blur-md"
      >
        <button
          type="button"
          onClick={() => zoomKnapp(1 / 1.25)}
          aria-label="Zoom ut"
          className="gh-zoomknapp"
        >
          <Minus className="size-3.5" aria-hidden />
        </button>
        <button
          type="button"
          onClick={() =>
            mykt((forrige) => zoomRundt(forrige, { x: størrelse.b / 2, y: størrelse.h / 2 }, 1))
          }
          aria-label="Zoom til 100 %"
          className="gh-zoomknapp w-14 border-x border-foreground/10 font-mono font-semibold"
        >
          {Math.round(utsnitt.z * 100)}%
        </button>
        <button
          type="button"
          onClick={() => zoomKnapp(1.25)}
          aria-label="Zoom inn"
          className="gh-zoomknapp"
        >
          <Plus className="size-3.5" aria-hidden />
        </button>
        <button
          type="button"
          onClick={tilpassSkjerm}
          className="gh-zoomknapp gap-1.5 border-l border-foreground/10 px-2.5 font-semibold"
        >
          <Maximize2 className="size-3.5" aria-hidden />
          Tilpass skjerm
        </button>
      </div>
    </div>
  );
}
