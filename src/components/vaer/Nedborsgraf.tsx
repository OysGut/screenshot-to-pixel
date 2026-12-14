import { FLOMTERSKEL_MM, GULT_VARSEL_MM, type Grafpunkt } from "@/lib/vaerlag";

const BREDDE = 272;
const HØYDE = 104;
const MARG = { topp: 8, bunn: 14, venstre: 4, høyre: 4 };

const mm = (tall: number) => tall.toLocaleString("nb-NO", { maximumFractionDigits: 1 });

interface NedbørsgrafProps {
  punkter: readonly Grafpunkt[];
  timer: number;
  stegnavn: string;
}

/** Timesnedbør som søyler og akkumulert nedbør som kurve, med de to operative tersklene. */
export function Nedbørsgraf({ punkter, timer, stegnavn }: NedbørsgrafProps) {
  const total = punkter.at(-1)?.sum ?? 0;
  const topp = Math.max(total, FLOMTERSKEL_MM) * 1.12;
  const flate = { b: BREDDE - MARG.venstre - MARG.høyre, h: HØYDE - MARG.topp - MARG.bunn };
  const y = (verdi: number) => MARG.topp + flate.h * (1 - verdi / topp);
  const plass = flate.b / Math.max(punkter.length, 1);
  const x = (i: number) => MARG.venstre + plass * (i + 0.5);
  const kurve = punkter.map(
    (p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)} ${y(p.sum).toFixed(1)}`,
  );
  const terskler = [
    { mm: GULT_VARSEL_MM, navn: `Gult varsel (${GULT_VARSEL_MM} mm)` },
    { mm: FLOMTERSKEL_MM, navn: `Flom-/skredterskel (${FLOMTERSKEL_MM} mm)` },
  ];
  return (
    <figure className="m-0">
      <svg
        viewBox={`0 0 ${BREDDE} ${HØYDE}`}
        role="img"
        aria-label={`Akkumulert nedbør siste ${timer} timer til ${stegnavn}: ${mm(total)} mm`}
        className="block w-full"
      >
        <line
          x1={MARG.venstre}
          x2={BREDDE - MARG.høyre}
          y1={y(0)}
          y2={y(0)}
          className="stroke-foreground/25"
          strokeWidth={1}
        />
        {terskler.map((t) => (
          <g key={t.mm}>
            <line
              x1={MARG.venstre}
              x2={BREDDE - MARG.høyre}
              y1={y(t.mm)}
              y2={y(t.mm)}
              className="stroke-foreground/45"
              strokeWidth={0.8}
              strokeDasharray="4 3"
            />
            <text
              x={MARG.venstre + 2}
              y={y(t.mm) - 2.5}
              className="fill-foreground/70 text-[8.5px]"
            >
              {t.navn}
            </text>
          </g>
        ))}
        {punkter.map((p, i) =>
          p.nedbør > 0 ? (
            <rect
              key={p.tid}
              x={x(i) - Math.max(plass * 0.3, 0.6)}
              width={Math.max(plass * 0.6, 1.2)}
              y={y(p.nedbør)}
              height={y(0) - y(p.nedbør)}
              fill="var(--vaer-nedbor-soyle)"
              opacity={0.75}
            />
          ) : null,
        )}
        {punkter.length > 1 && (
          <path
            d={kurve.join(" ")}
            fill="none"
            stroke="var(--vaer-nedbor-kurve)"
            strokeWidth={1.8}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}
        <text x={MARG.venstre} y={HØYDE - 3} className="fill-foreground/60 text-[8.5px]">
          −{timer} t
        </text>
        <text
          x={BREDDE - MARG.høyre}
          y={HØYDE - 3}
          textAnchor="end"
          className="fill-foreground/60 text-[8.5px]"
        >
          {stegnavn}
        </text>
      </svg>
      <figcaption className="mt-1 flex items-center justify-between text-[10.5px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-1 bg-(--vaer-nedbor-soyle)" aria-hidden /> mm per time
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-3 bg-(--vaer-nedbor-kurve)" aria-hidden /> Akkumulert:{" "}
          <strong className="font-mono text-foreground">{mm(total)} mm</strong>
        </span>
      </figcaption>
    </figure>
  );
}
