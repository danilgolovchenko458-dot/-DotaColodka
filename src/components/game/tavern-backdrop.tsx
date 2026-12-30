"use client";

import { useEffect, useRef, type CSSProperties } from "react";

type Flame = {
  id: string;
  x: number;
  y: number;
  xm: number;
  ym: number;
  size: number;
  dur: number;
  delay: number;
};

type Glint = {
  id: string;
  x: number;
  y: number;
  xm: number;
  size: number;
  dur: number;
  delay: number;
};

type Smoke = {
  id: string;
  x: number;
  y: number;
  xm: number;
  w: number;
  ar: number;
  dur: number;
  delay: number;
  rot: number;
  dx: number;
  dy: number;
  op: number;
};

type Rim = {
  id: string;
  x: number;
  y: number;
  xm: number;
  w: number;
  h: number;
  dur: number;
  delay: number;
  op: number;
};

/*
 * Координаты даны в процентах кадра 16:9 (исходник 2048×1152),
 * а `xm` — в процентах мобильного кропа 4:5 (x 590..1512).
 * Так пламя, дым и блики монет остаются на своих местах при любом кадре.
 */
const FLAMES: readonly Flame[] = [
  {
    id: "left",
    x: 43.0,
    y: 8.1,
    xm: 31.45,
    ym: 8.25,
    size: 1.2,
    dur: 2.3,
    delay: 0,
  },
  {
    id: "mid",
    x: 49.95,
    y: 2.55,
    xm: 46.96,
    ym: 2.43,
    size: 1.25,
    dur: 2.75,
    delay: -0.9,
  },
  {
    id: "right",
    x: 56.35,
    y: 8.7,
    xm: 61.17,
    ym: 8.68,
    size: 1.15,
    dur: 2.5,
    delay: -1.6,
  },
  {
    id: "bottle",
    x: 95.0,
    y: 42.3,
    xm: 146.9,
    ym: 42.4,
    size: 0.85,
    dur: 3.2,
    delay: -0.4,
  },
];

const GLINTS: readonly Glint[] = [
  { id: "g1", x: 57.0, y: 88.2, xm: 62.6, size: 1.6, dur: 4.6, delay: -0.4 },
  { id: "g2", x: 61.8, y: 92.0, xm: 73.3, size: 1.9, dur: 5.7, delay: -2.1 },
  { id: "g3", x: 66.4, y: 88.6, xm: 83.5, size: 1.35, dur: 4.2, delay: -3.3 },
  { id: "g4", x: 59.6, y: 95.5, xm: 68.4, size: 1.1, dur: 6.1, delay: -1.2 },
  { id: "g5", x: 68.6, y: 93.0, xm: 88.4, size: 1.45, dur: 5.2, delay: -4.4 },
  { id: "g6", x: 54.2, y: 86.6, xm: 56.4, size: 1.05, dur: 5.9, delay: -3.0 },
  { id: "g7", x: 63.6, y: 86.0, xm: 77.3, size: 1.2, dur: 4.9, delay: -0.9 },
];

const SMOKE: readonly Smoke[] = [
  {
    id: "s1",
    x: 44,
    y: 58,
    xm: 33.7,
    w: 16,
    ar: 1.25,
    dur: 21,
    delay: -3,
    rot: -12,
    dx: 2.5,
    dy: -3.5,
    op: 0.72,
  },
  {
    id: "s2",
    x: 49,
    y: 72,
    xm: 44.8,
    w: 20,
    ar: 1.1,
    dur: 26,
    delay: -11,
    rot: 8,
    dx: -2,
    dy: -4,
    op: 0.78,
  },
  {
    id: "s3",
    x: 41,
    y: 42,
    xm: 27.1,
    w: 13,
    ar: 1.4,
    dur: 23,
    delay: -7,
    rot: 18,
    dx: 2,
    dy: 3,
    op: 0.52,
  },
  {
    id: "s4",
    x: 52,
    y: 50,
    xm: 51.5,
    w: 14,
    ar: 1.0,
    dur: 19,
    delay: -15,
    rot: -6,
    dx: -1.5,
    dy: 2.5,
    op: 0.58,
  },
  {
    id: "s5",
    x: 36,
    y: 86,
    xm: 16.0,
    w: 22,
    ar: 0.6,
    dur: 24,
    delay: -5,
    rot: 0,
    dx: 1.5,
    dy: -1.5,
    op: 0.72,
  },
  {
    id: "s6",
    x: 46,
    y: 30,
    xm: 38.2,
    w: 11,
    ar: 1.3,
    dur: 27,
    delay: -19,
    rot: -20,
    dx: 1.5,
    dy: 3,
    op: 0.45,
  },
];

const RIMS: readonly Rim[] = [
  {
    id: "druid",
    x: 30,
    y: 52,
    xm: 2.7,
    w: 34,
    h: 70,
    dur: 8.5,
    delay: 0,
    op: 0.55,
  },
  {
    id: "vampire",
    x: 67,
    y: 45,
    xm: 84.8,
    w: 34,
    h: 70,
    dur: 9.5,
    delay: -3.5,
    op: 0.48,
  },
  {
    id: "table",
    x: 37,
    y: 88,
    xm: 18.2,
    w: 36,
    h: 26,
    dur: 7.5,
    delay: -1.5,
    op: 0.6,
  },
];

function cssVars(vars: Record<string, string | number>): CSSProperties {
  return vars as CSSProperties;
}

export function TavernBackdrop() {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (typeof window.matchMedia !== "function") return;
    const fine = window.matchMedia("(pointer: fine)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!fine.matches || reduced.matches) return;

    let frame = 0;
    const apply = (nx: number, ny: number) => {
      root.style.setProperty("--tx", nx.toFixed(3));
      root.style.setProperty("--ty", ny.toFixed(3));
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        const nx = (event.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
        const ny = (event.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
        apply(nx, ny);
      });
    };
    const onLeave = () => apply(0, 0);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("blur", onLeave);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("blur", onLeave);
    };
  }, []);

  return (
    <div
      ref={rootRef}
      className="tavern-backdrop"
      aria-hidden="true"
      data-testid="tavern-backdrop"
    >
      <div className="tavern-frame">
        <picture className="tavern-picture">
          <source
            media="(max-width: 760px) and (orientation: portrait)"
            srcSet="/menu/tavern-crop.jpg"
          />
          <img
            className="tavern-art"
            src="/menu/tavern.jpg"
            alt=""
            draggable={false}
          />
        </picture>

        {RIMS.map((rim) => (
          <span
            key={rim.id}
            className={`tavern-rim tavern-rim--${rim.id}`}
            style={cssVars({
              "--x": rim.x,
              "--y": rim.y,
              "--xm": rim.xm,
              "--w": rim.w,
              "--h": rim.h,
              "--dur": `${rim.dur}s`,
              "--delay": `${rim.delay}s`,
              "--op": rim.op,
            })}
          />
        ))}

        {SMOKE.map((smoke) => (
          <span
            key={smoke.id}
            className="tavern-smoke"
            style={cssVars({
              "--x": smoke.x,
              "--y": smoke.y,
              "--xm": smoke.xm,
              "--w": smoke.w,
              "--ar": smoke.ar,
              "--dur": `${smoke.dur}s`,
              "--delay": `${smoke.delay}s`,
              "--rot": `${smoke.rot}deg`,
              "--dx": `${smoke.dx}%`,
              "--dy": `${smoke.dy}%`,
              "--op": smoke.op,
            })}
          />
        ))}

        {FLAMES.map((flame) => (
          <span
            key={flame.id}
            className={`tavern-flame tavern-flame--${flame.id}`}
            style={cssVars({
              "--x": flame.x,
              "--y": flame.y,
              "--xm": flame.xm,
              "--ym": flame.ym,
              "--s": flame.size,
              "--dur": `${flame.dur}s`,
              "--delay": `${flame.delay}s`,
            })}
          >
            <span className="tavern-flame__glow" />
            <span className="tavern-flame__body" />
          </span>
        ))}

        <span className="tavern-coin-sheen" />

        {GLINTS.map((glint) => (
          <span
            key={glint.id}
            className="tavern-glint"
            style={cssVars({
              "--x": glint.x,
              "--y": glint.y,
              "--xm": glint.xm,
              "--s": glint.size,
              "--dur": `${glint.dur}s`,
              "--delay": `${glint.delay}s`,
            })}
          />
        ))}
      </div>

      <div className="tavern-vignette" />
    </div>
  );
}
