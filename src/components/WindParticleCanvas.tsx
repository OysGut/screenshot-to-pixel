import { useEffect, useRef } from "react";
import type { Map as Leafletkart } from "leaflet";

import { nedstrøms } from "@/services/weatherService";

interface WindParticleCanvasProps {
  /** Kartet partiklene følger ved panorering og zoom. null til kartet er lastet. */
  map: Leafletkart | null;
  /** Meteorologisk vindretning: retningen vinden blåser fra, i grader. */
  vindretning: number;
  /** Vindhastighet i m/s. */
  vindhastighet: number;
  /** Mørkt bakgrunnskart gir lyse partikler, lyst kart gir mørke. */
  mørktKart: boolean;
}

interface Partikkel {
  x: number;
  y: number;
  alder: number;
  levetid: number;
  fart: number;
}

const MAKS_PARTIKLER = 180;
const MIN_PARTIKLER = 70;
const AREAL_PER_PARTIKKEL = 4400;
const HALEFADING = 0.05;
const STILLBILDE_STEG = 46;

const rad = (grader: number) => (grader * Math.PI) / 180;

/**
 * Monokrome vindstrømmer oppå kartet. Partiklene beveger seg dit vinden blåser, med fart etter
 * vindhastigheten og lett turbulens. Lerretet tar ikke imot klikk, så kartet under virker som før.
 */
export function WindParticleCanvas({
  map,
  vindretning,
  vindhastighet,
  mørktKart,
}: WindParticleCanvasProps) {
  const lerret = useRef<HTMLCanvasElement>(null);
  const vind = useRef({ retning: vindretning, hastighet: vindhastighet });
  vind.current = { retning: vindretning, hastighet: vindhastighet };
  const stillbilde = useRef<(() => void) | null>(null);

  useEffect(() => {
    const canvas = lerret.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const farge = getComputedStyle(document.documentElement)
      .getPropertyValue(mørktKart ? "--vaer-vind-mork" : "--vaer-vind-lys")
      .trim();
    const rolig = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let bredde = 0;
    let høyde = 0;
    const partikler: Partikkel[] = [];

    const såPå = (p: Partikkel) => {
      p.x = Math.random() * bredde;
      p.y = Math.random() * høyde;
      p.alder = 0;
      p.levetid = 70 + Math.random() * 90;
      p.fart = 0.75 + Math.random() * 0.5;
    };

    const tøm = () => ctx.clearRect(0, 0, bredde, høyde);

    const flytt = (dt: number, tid: number) => {
      const mot = rad(nedstrøms(vind.current.retning));
      const fart = (0.45 + vind.current.hastighet * 0.15) * dt;
      ctx.beginPath();
      for (const p of partikler) {
        const turbulens =
          Math.sin(p.x * 0.006 + tid * 0.0004) * Math.cos(p.y * 0.007 - tid * 0.0003) * 0.28;
        const retning = mot + turbulens;
        ctx.moveTo(p.x, p.y);
        p.x += Math.sin(retning) * fart * p.fart;
        p.y -= Math.cos(retning) * fart * p.fart;
        ctx.lineTo(p.x, p.y);
        p.alder += dt;
        if (p.alder > p.levetid || p.x < -8 || p.y < -8 || p.x > bredde + 8 || p.y > høyde + 8)
          såPå(p);
      }
      ctx.stroke();
    };

    const tegnStille = () => {
      tøm();
      for (const p of partikler) såPå(p);
      /* Uten animasjon tegnes korte strøk én gang. Levetiden forlenges så ingen starter på nytt. */
      for (const p of partikler) p.levetid = STILLBILDE_STEG + 1;
      for (let steg = 0; steg < STILLBILDE_STEG; steg += 1) flytt(1, 0);
    };

    const tilpass = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      bredde = canvas.clientWidth;
      høyde = canvas.clientHeight;
      canvas.width = Math.max(1, Math.round(bredde * dpr));
      canvas.height = Math.max(1, Math.round(høyde * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.strokeStyle = farge;
      ctx.lineWidth = 1.3;
      ctx.lineCap = "round";
      const antall = Math.round(
        Math.min(MAKS_PARTIKLER, Math.max(MIN_PARTIKLER, (bredde * høyde) / AREAL_PER_PARTIKKEL)),
      );
      partikler.length = 0;
      for (let i = 0; i < antall; i += 1) {
        const p: Partikkel = { x: 0, y: 0, alder: 0, levetid: 0, fart: 1 };
        såPå(p);
        p.alder = Math.random() * p.levetid;
        partikler.push(p);
      }
      if (rolig) tegnStille();
    };
    tilpass();
    const størrelse = new ResizeObserver(tilpass);
    størrelse.observe(canvas);

    /* Panorering flytter partiklene med kartet; halene tømmes så de ikke smøres utover. */
    let anker = map?.getCenter() ?? null;
    const vedFlytting = () => {
      if (!map || !anker) return;
      const punkt = map.latLngToContainerPoint(anker);
      const dx = punkt.x - bredde / 2;
      const dy = punkt.y - høyde / 2;
      anker = map.getCenter();
      if (rolig) return;
      tøm();
      for (const p of partikler) {
        p.x += dx;
        p.y += dy;
      }
    };
    const vedZoom = () => {
      anker = map?.getCenter() ?? null;
      tøm();
      if (rolig) tegnStille();
      else for (const p of partikler) såPå(p);
    };
    map?.on("move", vedFlytting);
    map?.on("zoomend", vedZoom);
    if (rolig) map?.on("moveend", tegnStille);

    stillbilde.current = rolig ? tegnStille : null;
    let ramme = 0;
    if (!rolig) {
      let forrige = performance.now();
      const tegn = (nå: number) => {
        ramme = requestAnimationFrame(tegn);
        const dt = Math.min((nå - forrige) / 16.7, 3);
        forrige = nå;
        ctx.globalCompositeOperation = "destination-out";
        ctx.fillStyle = `rgba(0, 0, 0, ${HALEFADING})`;
        ctx.fillRect(0, 0, bredde, høyde);
        ctx.globalCompositeOperation = "source-over";
        flytt(dt, nå);
      };
      ramme = requestAnimationFrame(tegn);
    }

    return () => {
      cancelAnimationFrame(ramme);
      størrelse.disconnect();
      map?.off("move", vedFlytting);
      map?.off("zoomend", vedZoom);
      map?.off("moveend", tegnStille);
      stillbilde.current = null;
    };
  }, [map, mørktKart]);

  useEffect(() => {
    stillbilde.current?.();
  }, [vindretning, vindhastighet]);

  return <canvas ref={lerret} aria-hidden className="gh-vindlerret" />;
}
