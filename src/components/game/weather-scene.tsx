"use client";

import { useEffect, useRef } from "react";
import type { CardDef, Row, Side } from "../../game/cards";

type WeatherKind = "frost" | "fog" | "rain";

function kindForRow(row: Row): WeatherKind {
  if (row === "melee") return "frost";
  if (row === "ranged") return "fog";
  return "rain";
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeNoise(seed: number): (t: number) => number {
  const f1 = 0.11 + (seed % 7) * 0.019;
  const f2 = 0.27 + (seed % 11) * 0.015;
  const f3 = 0.53 + (seed % 5) * 0.027;
  const p1 = seed * 1.71;
  const p2 = seed * 2.33;
  const p3 = seed * 3.17;
  return (t) =>
    Math.sin(t * f1 + p1) * 0.5 +
    Math.sin(t * f2 + p2) * 0.3 +
    Math.sin(t * f3 + p3) * 0.2;
}

type Theme = {
  primary: string;
  secondary: string;
  glow: string;
  cloudLight: string;
  cloudDark: string;
  frostLight: string;
  frostDeep: string;
};

function themeFor(kind: WeatherKind, source?: Side | null): Theme {
  const dire = source === "dire";

  if (kind === "frost") {
    return dire
      ? {
          primary: "rgba(208, 228, 255, 0.95)",
          secondary: "rgba(135, 170, 255, 0.82)",
          glow: "rgba(115, 150, 255, 0.28)",
          cloudLight: "rgba(170, 198, 255, 0.14)",
          cloudDark: "rgba(12, 24, 52, 0.25)",
          frostLight: "rgba(225, 242, 255, 0.95)",
          frostDeep: "rgba(110, 150, 235, 0.65)",
        }
      : {
          primary: "rgba(238, 250, 255, 0.98)",
          secondary: "rgba(160, 222, 255, 0.84)",
          glow: "rgba(145, 215, 255, 0.26)",
          cloudLight: "rgba(205, 235, 255, 0.14)",
          cloudDark: "rgba(16, 34, 54, 0.24)",
          frostLight: "rgba(245, 253, 255, 0.98)",
          frostDeep: "rgba(130, 200, 240, 0.65)",
        };
  }

  if (kind === "fog") {
    return dire
      ? {
          primary: "rgba(192, 226, 218, 0.78)",
          secondary: "rgba(136, 188, 182, 0.55)",
          glow: "rgba(126, 196, 186, 0.14)",
          cloudLight: "rgba(188, 224, 216, 0.26)",
          cloudDark: "rgba(8, 22, 24, 0.4)",
          frostLight: "rgba(210, 235, 228, 0.9)",
          frostDeep: "rgba(100, 160, 150, 0.5)",
        }
      : {
          primary: "rgba(224, 232, 228, 0.78)",
          secondary: "rgba(178, 194, 188, 0.55)",
          glow: "rgba(196, 216, 210, 0.12)",
          cloudLight: "rgba(226, 234, 228, 0.26)",
          cloudDark: "rgba(18, 28, 30, 0.36)",
          frostLight: "rgba(238, 242, 238, 0.9)",
          frostDeep: "rgba(140, 155, 150, 0.5)",
        };
  }

  return dire
    ? {
        primary: "rgba(198, 178, 255, 0.86)",
        secondary: "rgba(146, 222, 182, 0.72)",
        glow: "rgba(160, 115, 255, 0.26)",
        cloudLight: "rgba(172, 148, 228, 0.15)",
        cloudDark: "rgba(12, 6, 24, 0.45)",
        frostLight: "rgba(220, 200, 255, 0.9)",
        frostDeep: "rgba(120, 80, 200, 0.5)",
      }
    : {
        primary: "rgba(194, 221, 255, 0.86)",
        secondary: "rgba(132, 178, 228, 0.72)",
        glow: "rgba(126, 180, 255, 0.24)",
        cloudLight: "rgba(178, 208, 244, 0.14)",
        cloudDark: "rgba(8, 16, 30, 0.44)",
        frostLight: "rgba(225, 242, 255, 0.9)",
        frostDeep: "rgba(110, 160, 220, 0.5)",
      };
}

function makeSoftDot(color: string, size = 64): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const g = c.getContext("2d");
  if (g) {
    const grd = g.createRadialGradient(
      size / 2,
      size / 2,
      0,
      size / 2,
      size / 2,
      size / 2,
    );
    grd.addColorStop(0, color);
    grd.addColorStop(0.4, color.replace(/[\d.]+\)$/, "0.3)"));
    grd.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, size, size);
  }
  return c;
}

/** Широкий мягкий клочок тумана естественных пропорций (без растяжения овалов). */
function makeCloudSprite(
  lightColor: string,
  darkColor: string,
  seed: number,
): HTMLCanvasElement {
  const w = 320;
  const h = 140;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  if (!g) return c;
  const rnd = mulberry32(seed);

  const blob = (x: number, y: number, r: number, col: string, a: number) => {
    const grd = g.createRadialGradient(x, y, r * 0.05, x, y, r);
    grd.addColorStop(0, col);
    grd.addColorStop(0.5, col.replace(/[\d.]+\)$/, `${a * 0.4})`));
    grd.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grd;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  };

  for (let i = 0; i < 10; i++) {
    blob(
      w * (0.12 + rnd() * 0.76),
      h * (0.58 + rnd() * 0.22),
      h * (0.22 + rnd() * 0.2),
      darkColor,
      0.5,
    );
  }
  for (let i = 0; i < 22; i++) {
    blob(
      w * (0.08 + rnd() * 0.84),
      h * (0.32 + rnd() * 0.34),
      h * (0.16 + rnd() * 0.2),
      lightColor,
      0.65,
    );
  }
  return c;
}

/** Органическая наледь для ближнего боя: кластеры кристаллов, углы и позёмка. */
function buildFrostOverlay(
  width: number,
  height: number,
  seed: number,
  theme: Theme,
): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(width));
  c.height = Math.max(1, Math.round(height));
  const g = c.getContext("2d");
  if (!g) return c;
  const rnd = mulberry32(seed);

  const drawShard = (
    cx: number,
    cy: number,
    len: number,
    halfW: number,
    angle: number,
    alpha: number,
  ) => {
    g.save();
    g.translate(cx, cy);
    g.rotate(angle);
    const grd = g.createLinearGradient(0, 0, 0, -len);
    grd.addColorStop(0, theme.frostDeep);
    grd.addColorStop(0.55, theme.frostLight);
    grd.addColorStop(1, "rgba(255,255,255,0.08)");
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(-halfW, 0);
    g.quadraticCurveTo(-halfW * 0.5, -len * 0.55, 0, -len);
    g.quadraticCurveTo(halfW * 0.6, -len * 0.5, halfW, 0);
    g.closePath();
    g.globalAlpha = alpha;
    g.fill();
    g.restore();
  };

  const drawFrostSmear = (
    yStart: number,
    heightSpan: number,
    upward: boolean,
    alpha: number,
  ) => {
    const grd = g.createLinearGradient(
      0,
      upward ? yStart : yStart - heightSpan,
      0,
      upward ? yStart - heightSpan : yStart,
    );
    grd.addColorStop(0, `rgba(215, 242, 255, ${alpha})`);
    grd.addColorStop(0.55, `rgba(170, 220, 255, ${alpha * 0.45})`);
    grd.addColorStop(1, "rgba(180, 225, 255, 0)");
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(0, yStart);
    let x = 0;
    while (x < width) {
      const step = 14 + rnd() * 28;
      x += step;
      const bump = (rnd() - 0.35) * heightSpan * 0.55;
      const yEdge = yStart - heightSpan + bump;
      g.lineTo(Math.min(width, x), yEdge);
    }
    g.lineTo(width, yStart);
    g.closePath();
    g.fill();
  };

  drawFrostSmear(height, height * 0.2, true, 0.38);
  drawFrostSmear(0, height * 0.1, false, 0.22);

  const clusters: { x: number; y: number; base: number; count: number }[] = [
    { x: 0, y: height, base: height * 0.34, count: 7 },
    { x: width, y: height, base: height * 0.34, count: 7 },
    { x: 0, y: 0, base: height * 0.18, count: 5 },
    { x: width, y: 0, base: height * 0.18, count: 5 },
    { x: width * 0.3, y: height, base: height * 0.18, count: 4 },
    { x: width * 0.72, y: height, base: height * 0.16, count: 4 },
  ];

  for (const cl of clusters) {
    const dirY = cl.y > height * 0.5 ? -1 : 1;
    for (let i = 0; i < cl.count; i++) {
      const ox = (rnd() - 0.5) * Math.min(width * 0.16, 140);
      const len = cl.base * (0.35 + rnd() * 0.85);
      const halfW = len * (0.16 + rnd() * 0.14);
      let angle = (rnd() - 0.5) * 1.15;
      if (dirY < 0) angle += Math.PI;
      drawShard(
        cl.x + ox,
        cl.y + (dirY < 0 ? 2 : -2),
        len,
        halfW,
        angle,
        0.45 + rnd() * 0.45,
      );
    }
    const glow = g.createRadialGradient(
      cl.x,
      cl.y,
      2,
      cl.x,
      cl.y,
      cl.base * 1.5,
    );
    glow.addColorStop(0, "rgba(210, 240, 255, 0.35)");
    glow.addColorStop(1, "rgba(180, 225, 255, 0)");
    g.fillStyle = glow;
    g.fillRect(0, 0, width, height);
  }

  const smallCount = Math.min(90, Math.max(30, Math.floor(width / 18)));
  for (let i = 0; i < smallCount; i++) {
    const x = rnd() * width;
    const y = height - rnd() * height * 0.2;
    const len = 4 + rnd() * 13;
    const halfW = 1.5 + rnd() * 2.5;
    const angle = Math.PI + (rnd() - 0.5) * 0.9;
    drawShard(x, y, len, halfW, angle, 0.25 + rnd() * 0.45);
  }

  return c;
}

export function RowWeather({
  row,
  source = null,
}: {
  row: Row;
  source?: Side | null;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const kind = kindForRow(row);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const theme = themeFor(kind, source);
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const windNoise = makeNoise(kind === "frost" ? 3 : kind === "fog" ? 7 : 11);
    const densityNoise = makeNoise(
      kind === "frost" ? 5 : kind === "fog" ? 13 : 17,
    );
    const gustNoise = makeNoise(
      kind === "frost" ? 19 : kind === "fog" ? 23 : 29,
    );

    let width = 0;
    let height = 0;
    let raf = 0;
    let last = performance.now();
    let elapsed = 0;
    let disposed = false;
    let curDensity = 1;
    let curGust = 0;
    let curTilt = 0.18;

    const dotPrimary = makeSoftDot(theme.primary, 64);
    const dotSecondary = makeSoftDot(theme.secondary, 64);
    const cloudSprites = [
      makeCloudSprite(
        theme.cloudLight,
        theme.cloudDark,
        101 + (source === "dire" ? 7 : 0),
      ),
      makeCloudSprite(
        theme.cloudLight,
        theme.cloudDark,
        213 + (source === "dire" ? 11 : 0),
      ),
      makeCloudSprite(
        theme.cloudLight,
        theme.cloudDark,
        307 + (source === "dire" ? 13 : 0),
      ),
    ];

    let frostOverlay: HTMLCanvasElement | null = null;

    // --- Снег ---
    type Flake = {
      active: boolean;
      x: number;
      y: number;
      r: number;
      vy: number;
      sway: number;
      phase: number;
      layer: number;
      alpha: number;
      drift: number;
    };
    const MAX_FLAKES = 200;
    const flakes: Flake[] = Array.from({ length: MAX_FLAKES }, () => ({
      active: false,
      x: 0,
      y: 0,
      r: 1,
      vy: 30,
      sway: 10,
      phase: 0,
      layer: 0,
      alpha: 0.5,
      drift: 1,
    }));
    let activeFlakes = 0;
    let flakeCursor = 0;

    const spawnFlake = () => {
      for (let i = 0; i < MAX_FLAKES; i++) {
        const idx = (flakeCursor + i) % MAX_FLAKES;
        const f = flakes[idx];
        if (f.active) continue;
        flakeCursor = (idx + 1) % MAX_FLAKES;
        const layer = Math.floor(Math.random() * 3);
        const depth = layer === 0 ? 0.5 : layer === 1 ? 0.8 : 1.2;
        f.active = true;
        f.x = Math.random() * (width + 80) - 40;
        f.y = layer === 0 ? Math.random() * height : -10 - Math.random() * 40;
        f.r = (0.8 + Math.random() * 2.1) * depth;
        f.vy = (22 + Math.random() * 28) * depth;
        f.sway = 6 + Math.random() * 14;
        f.phase = Math.random() * Math.PI * 2;
        f.layer = layer;
        f.alpha = 0.35 + Math.random() * 0.55;
        f.drift = layer === 2 ? 1.5 : layer === 1 ? 1 : 0.6;
        activeFlakes++;
        return;
      }
    };

    type Shard = {
      active: boolean;
      x: number;
      y: number;
      vx: number;
      vy: number;
      size: number;
      rot: number;
      vrot: number;
      alpha: number;
    };
    const MAX_SHARDS = 30;
    const shards: Shard[] = Array.from({ length: MAX_SHARDS }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 2,
      rot: 0,
      vrot: 0,
      alpha: 0.5,
    }));
    let shardCursor = 0;

    const spawnShard = () => {
      for (let i = 0; i < MAX_SHARDS; i++) {
        const idx = (shardCursor + i) % MAX_SHARDS;
        const s = shards[idx];
        if (s.active) continue;
        shardCursor = (idx + 1) % MAX_SHARDS;
        s.active = true;
        s.x = width + Math.random() * 40;
        s.y = Math.random() * height * 0.9;
        s.vx = -(35 + Math.random() * 85);
        s.vy = 8 + Math.random() * 26;
        s.size = 1.5 + Math.random() * 2.5;
        s.rot = Math.random() * Math.PI;
        s.vrot = (Math.random() - 0.5) * 4;
        s.alpha = 0.3 + Math.random() * 0.5;
        return;
      }
    };

    // --- Туман ---
    type FogWisp = {
      x: number;
      y: number;
      w: number;
      h: number;
      vx: number;
      alpha: number;
      phase: number;
      sprite: number;
      layer: number;
    };
    let wisps: FogWisp[] = [];

    // --- Дождь ---
    type Drop = {
      active: boolean;
      x: number;
      y: number;
      len: number;
      vy: number;
      layer: number;
      alpha: number;
    };
    const MAX_DROPS = 260;
    const drops: Drop[] = Array.from({ length: MAX_DROPS }, () => ({
      active: false,
      x: 0,
      y: 0,
      len: 12,
      vy: 600,
      layer: 0,
      alpha: 0.5,
    }));
    let activeDrops = 0;
    let dropCursor = 0;

    const spawnDrop = () => {
      for (let i = 0; i < MAX_DROPS; i++) {
        const idx = (dropCursor + i) % MAX_DROPS;
        const d = drops[idx];
        if (d.active) continue;
        dropCursor = (idx + 1) % MAX_DROPS;
        const layer = Math.floor(Math.random() * 3);
        const depth = layer === 0 ? 0.65 : layer === 1 ? 0.95 : 1.3;
        d.active = true;
        d.x = Math.random() * (width + 140) - 70;
        d.y = -20 - Math.random() * 60;
        d.len = (9 + Math.random() * 14) * depth;
        d.vy = (460 + Math.random() * 300) * depth;
        d.layer = layer;
        d.alpha =
          layer === 0
            ? 0.18 + Math.random() * 0.2
            : layer === 1
              ? 0.32 + Math.random() * 0.28
              : 0.45 + Math.random() * 0.35;
        activeDrops++;
        return;
      }
    };

    type Splash = {
      active: boolean;
      x: number;
      y: number;
      r: number;
      maxR: number;
      alpha: number;
      crown: boolean;
    };
    const MAX_SPLASH = 36;
    const splashes: Splash[] = Array.from({ length: MAX_SPLASH }, () => ({
      active: false,
      x: 0,
      y: 0,
      r: 0,
      maxR: 10,
      alpha: 0,
      crown: false,
    }));
    let splashCursor = 0;

    const spawnSplash = (x: number, y: number, near: boolean) => {
      for (let i = 0; i < MAX_SPLASH; i++) {
        const idx = (splashCursor + i) % MAX_SPLASH;
        const sp = splashes[idx];
        if (sp.active) continue;
        splashCursor = (idx + 1) % MAX_SPLASH;
        sp.active = true;
        sp.x = x;
        sp.y = y;
        sp.r = 1;
        sp.maxR = near ? 7 + Math.random() * 13 : 4 + Math.random() * 8;
        sp.alpha = near
          ? 0.4 + Math.random() * 0.35
          : 0.25 + Math.random() * 0.25;
        sp.crown = near && Math.random() < 0.45;
        return;
      }
    };

    // --- Молния ---
    let flashEnergy = 0;
    let flashQueue: number[] = [];
    let nextStrikeAt = 2.5 + Math.random() * 3;
    let bolt: {
      points: { x: number; y: number }[];
      branches: { x: number; y: number }[][];
      until: number;
    } | null = null;

    const spawnBolt = () => {
      if (!width || !height) return;
      let x = width * (0.12 + Math.random() * 0.76);
      let y = -4;
      const points = [{ x, y }];
      const branches: { x: number; y: number }[][] = [];
      let segs = 8;
      while (segs--) {
        x += (Math.random() - 0.5) * width * 0.08;
        y += height * (0.09 + Math.random() * 0.09);
        points.push({ x, y });
        if (Math.random() < 0.35) {
          let bx = x;
          let by = y;
          const b = [{ x: bx, y: by }];
          for (let k = 0; k < 3; k++) {
            bx += (Math.random() - 0.5) * width * 0.07;
            by += height * (0.06 + Math.random() * 0.08);
            b.push({ x: bx, y: by });
          }
          branches.push(b);
        }
      }
      bolt = { points, branches, until: elapsed + 0.18 };
    };

    const init = () => {
      activeFlakes = 0;
      for (const f of flakes) f.active = false;
      for (const s of shards) s.active = false;
      activeDrops = 0;
      for (const d of drops) d.active = false;
      for (const sp of splashes) sp.active = false;

      frostOverlay =
        kind === "frost"
          ? buildFrostOverlay(
              width,
              height,
              42 + (source === "dire" ? 9 : 0),
              theme,
            )
          : null;

      wisps = [];
      if (kind === "fog") {
        const count = 46;
        for (let i = 0; i < count; i++) {
          const layer = i % 3;
          const depth = layer === 0 ? 0.65 : layer === 1 ? 0.9 : 1.2;
          const wh = height * (0.48 + Math.random() * 0.42) * depth;
          const ww = wh * 2.2;
          wisps.push({
            x: Math.random() * (width + ww) - ww,
            y:
              height *
              (layer === 0
                ? 0.68 + Math.random() * 0.18
                : 0.4 + Math.random() * 0.42),
            w: ww,
            h: wh,
            vx:
              (layer === 0 ? 7 + Math.random() * 9 : 13 + Math.random() * 15) *
              depth,
            alpha:
              layer === 0
                ? 0.13 + Math.random() * 0.1
                : 0.18 + Math.random() * 0.14,
            phase: Math.random() * Math.PI * 2,
            sprite: i % cloudSprites.length,
            layer,
          });
        }
      }

      nextStrikeAt = elapsed + 2.2 + Math.random() * 3;
      flashQueue = [];
      flashEnergy = 0;
      bolt = null;
      curDensity = 1;
      curGust = 0;
      curTilt = 0.18;
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      init();
    };

    const drawAtmosphere = () => {
      ctx.save();
      const top = ctx.createLinearGradient(0, 0, 0, height * 0.22);
      top.addColorStop(0, theme.glow);
      top.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = top;
      ctx.fillRect(0, 0, width, height * 0.22);

      const bottom = ctx.createLinearGradient(0, height, 0, height * 0.8);
      bottom.addColorStop(0, theme.glow);
      bottom.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = bottom;
      ctx.fillRect(0, height * 0.8, width, height * 0.2);
      ctx.restore();
    };

    const updateAndDrawFrost = (dt: number) => {
      const density = 0.4 + 0.6 * (0.5 + 0.5 * densityNoise(elapsed * 0.16));
      const windBase = windNoise(elapsed * 0.22);
      const gust = Math.max(0, gustNoise(elapsed * 0.5) - 0.55) * 2.4;
      curDensity = density;
      curGust = gust;

      if (frostOverlay) {
        ctx.save();
        const shimmer = 0.86 + 0.14 * Math.sin(elapsed * 1.3);
        ctx.globalAlpha = shimmer;
        ctx.drawImage(frostOverlay, 0, 0, width, height);
        ctx.restore();
      }

      ctx.save();
      ctx.globalCompositeOperation = "screen";
      for (let i = 0; i < 3; i++) {
        const sprite = cloudSprites[i % cloudSprites.length];
        const mw = height * 2.4;
        const mh = height * 0.55;
        const mx =
          ((elapsed * (16 + i * 10) + i * width * 0.4) % (width + mw)) -
          mw * 0.5;
        ctx.globalAlpha = 0.12 * density;
        ctx.drawImage(sprite, mx, height - mh * 0.85, mw, mh);
      }
      ctx.restore();

      const target = Math.round(MAX_FLAKES * clamp01(density));
      let budget = Math.min(6, target - activeFlakes);
      while (budget-- > 0 && activeFlakes < target) spawnFlake();

      for (const f of flakes) {
        if (!f.active) continue;
        f.phase += dt * (0.9 + f.layer * 0.25);
        const swayX = Math.sin(f.phase) * f.sway;
        const windVel = windBase * 45 * f.drift + gust * 170 * f.drift;
        f.x += (windVel + swayX) * dt;
        f.y += f.vy * dt;
        if (f.y > height + 12) {
          f.active = false;
          activeFlakes--;
          continue;
        }
        if (f.x < -50) f.x = width + 40;
        if (f.x > width + 50) f.x = -40;

        ctx.save();
        ctx.globalAlpha =
          f.alpha * (f.layer === 0 ? 0.45 : 1) * (0.7 + 0.3 * density);
        if (f.layer === 2) {
          ctx.globalCompositeOperation = "screen";
          const size = f.r * 5;
          ctx.drawImage(dotPrimary, f.x - size / 2, f.y - size / 2, size, size);
        } else {
          ctx.fillStyle = theme.primary;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      const shardChance = dt * (1.0 + gust * 7 + density * 2.0);
      if (Math.random() < shardChance) spawnShard();

      const shardAlpha = 0.25 + 0.75 * Math.min(1, curGust * 1.4);
      for (const s of shards) {
        if (!s.active) continue;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.rot += s.vrot * dt;
        if (s.x < -30 || s.y > height + 20) {
          s.active = false;
          continue;
        }
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        ctx.globalAlpha = s.alpha * shardAlpha;
        ctx.fillStyle = theme.secondary;
        ctx.beginPath();
        ctx.moveTo(0, -s.size);
        ctx.lineTo(s.size * 0.55, 0);
        ctx.lineTo(0, s.size);
        ctx.lineTo(-s.size * 0.55, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    };

    const updateAndDrawFog = (dt: number) => {
      const density = 0.5 + 0.5 * (0.5 + 0.5 * densityNoise(elapsed * 0.11));
      const windBase = windNoise(elapsed * 0.15);
      curDensity = density;
      const windFactor = 0.55 + 0.75 * Math.abs(windBase);

      // Непрерывная лёгкая дымка по ряду
      ctx.save();
      const band = ctx.createLinearGradient(0, height * 0.35, 0, height);
      band.addColorStop(
        0,
        source === "dire"
          ? "rgba(150, 205, 195, 0.04)"
          : "rgba(220, 228, 222, 0.04)",
      );
      band.addColorStop(
        0.6,
        source === "dire"
          ? "rgba(150, 205, 195, 0.12)"
          : "rgba(220, 228, 222, 0.12)",
      );
      band.addColorStop(
        1,
        source === "dire"
          ? "rgba(150, 205, 195, 0.16)"
          : "rgba(220, 228, 222, 0.16)",
      );
      ctx.fillStyle = band;
      ctx.fillRect(0, height * 0.35, width, height * 0.65);
      ctx.restore();

      // Клочья тумана
      ctx.save();
      for (const w of wisps) {
        w.x += w.vx * windFactor * dt;
        w.phase += dt * 0.28;
        if (w.x - w.w * 0.5 > width + 40) w.x = -w.w * 0.5 - 40;
        const bob = Math.sin(w.phase) * (2 + w.layer * 2);
        const pulse = 0.75 + 0.25 * Math.sin(w.phase * 0.7 + w.layer);
        const alpha = w.alpha * (0.55 + 0.45 * density) * pulse;

        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = alpha * 0.35;
        ctx.drawImage(
          cloudSprites[(w.sprite + 1) % cloudSprites.length],
          w.x - w.w * 0.5,
          w.y + bob - w.h * 0.5 + w.h * 0.06,
          w.w,
          w.h,
        );

        ctx.globalCompositeOperation = "screen";
        ctx.globalAlpha = alpha * 0.75;
        ctx.drawImage(
          cloudSprites[w.sprite],
          w.x - w.w * 0.5,
          w.y + bob - w.h * 0.5,
          w.w,
          w.h,
        );
      }
      ctx.restore();

      // Пылинки
      for (let i = 0; i < 12; i++) {
        const px =
          ((i * 137.5 + elapsed * (8 + (i % 3) * 4)) % (width + 40)) - 20;
        const py =
          height * 0.4 +
          ((i * 53.3 + Math.sin(elapsed * 0.4 + i) * 18) % (height * 0.55));
        ctx.save();
        ctx.globalAlpha = 0.1 + (i % 4) * 0.035;
        ctx.fillStyle = theme.primary;
        ctx.beginPath();
        ctx.arc(px, py, 1.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    };

    const updateAndDrawRain = (dt: number) => {
      const density =
        0.25 + 0.75 * clamp01(0.5 + 0.5 * densityNoise(elapsed * 0.14));
      const windBase = windNoise(elapsed * 0.3);
      const gust = Math.max(0, gustNoise(elapsed * 0.6) - 0.6) * 2.2;
      curDensity = density;
      curGust = gust;

      const rawTilt =
        0.16 + 0.45 * windBase + 0.45 * gust * (windBase >= 0 ? 1 : -1);
      curTilt = Math.max(-0.85, Math.min(0.85, rawTilt));

      // Мокрый блик у низа доски
      ctx.save();
      const sheen = ctx.createLinearGradient(0, height * 0.55, 0, height);
      sheen.addColorStop(0, "rgba(0,0,0,0)");
      sheen.addColorStop(0.7, "rgba(160, 200, 255, 0.07)");
      sheen.addColorStop(1, "rgba(190, 225, 255, 0.13)");
      ctx.fillStyle = sheen;
      ctx.fillRect(0, height * 0.55, width, height * 0.45);
      ctx.restore();

      // Брызги/туман у нижней кромки
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      for (let i = 0; i < 3; i++) {
        const sprite = cloudSprites[i % cloudSprites.length];
        const mw = height * 2.6;
        const mh = height * 0.5;
        const mx =
          ((elapsed * (20 + i * 12) + i * width * 0.35) % (width + mw)) -
          mw * 0.5;
        ctx.globalAlpha = 0.1 * density;
        ctx.drawImage(sprite, mx, height - mh * 0.8, mw, mh);
      }
      ctx.restore();

      const target = Math.round(MAX_DROPS * clamp01(density));
      let budget = Math.min(8, target - activeDrops);
      while (budget-- > 0 && activeDrops < target) spawnDrop();

      ctx.save();
      ctx.lineCap = "round";
      for (const d of drops) {
        if (!d.active) continue;
        d.x += d.vy * curTilt * dt;
        d.y += d.vy * dt;

        if (d.y > height * (0.84 + (d.layer === 2 ? 0.12 : 0.08))) {
          if (d.y > height - 4 || d.layer === 2) {
            spawnSplash(
              d.x,
              height * (0.84 + Math.random() * 0.1),
              d.layer === 2,
            );
          }
          d.active = false;
          activeDrops--;
          continue;
        }
        if (d.x < -90) d.x = width + 70;
        if (d.x > width + 90) d.x = -70;

        const alpha = d.alpha * (0.55 + 0.45 * density);
        const tailX = d.x + curTilt * d.len;
        const tailY = d.y + d.len;

        if (d.layer === 2) {
          ctx.save();
          ctx.globalCompositeOperation = "screen";
          ctx.globalAlpha = alpha * 0.55;
          ctx.strokeStyle = theme.glow;
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(tailX, tailY);
          ctx.stroke();
          ctx.restore();

          ctx.globalAlpha = alpha;
          ctx.strokeStyle = theme.primary;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(tailX, tailY);
          ctx.stroke();
        } else {
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = theme.primary;
          ctx.lineWidth = d.layer === 0 ? 0.7 : 1.05;
          ctx.beginPath();
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(tailX, tailY);
          ctx.stroke();
        }
      }
      ctx.restore();

      ctx.save();
      for (const sp of splashes) {
        if (!sp.active) continue;
        sp.r += dt * (20 + sp.maxR * 2.4);
        sp.alpha -= dt * 1.15;
        if (sp.alpha <= 0 || sp.r >= sp.maxR) {
          sp.active = false;
          sp.alpha = 0;
          sp.r = 0;
          continue;
        }
        ctx.globalAlpha = Math.max(0, sp.alpha);
        ctx.strokeStyle = theme.secondary;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y, sp.r, sp.r * 0.32, 0, 0, Math.PI * 2);
        ctx.stroke();

        if (sp.crown && sp.r < sp.maxR * 0.55) {
          ctx.beginPath();
          ctx.moveTo(sp.x - sp.r * 0.45, sp.y);
          ctx.lineTo(sp.x - sp.r * 0.7, sp.y - sp.r * 0.55);
          ctx.moveTo(sp.x, sp.y);
          ctx.lineTo(sp.x, sp.y - sp.r * 0.75);
          ctx.moveTo(sp.x + sp.r * 0.45, sp.y);
          ctx.lineTo(sp.x + sp.r * 0.7, sp.y - sp.r * 0.55);
          ctx.stroke();
        }
      }
      ctx.restore();

      if (elapsed >= nextStrikeAt) {
        const flashes = 1 + Math.floor(Math.random() * 3);
        let t0 = elapsed;
        for (let i = 0; i < flashes; i++) {
          flashQueue.push(t0);
          t0 += 0.05 + Math.random() * 0.13;
        }
        if (Math.random() < 0.65) spawnBolt();
        const stormBoost = 0.4 + density;
        nextStrikeAt = elapsed + (2.4 + Math.random() * 4.8) / stormBoost;
      }

      while (flashQueue.length && flashQueue[0] <= elapsed) {
        flashQueue.shift();
        flashEnergy = Math.max(flashEnergy, 0.85 + Math.random() * 0.15);
      }
      flashEnergy *= Math.exp(-dt * 9.5);
      if (flashEnergy < 0.005) flashEnergy = 0;

      if (bolt && elapsed > bolt.until) bolt = null;

      if (bolt) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.lineJoin = "round";
        ctx.lineCap = "round";

        ctx.globalAlpha = Math.min(1, 0.35 + flashEnergy);
        ctx.strokeStyle = theme.glow;
        ctx.lineWidth = 7;
        ctx.shadowColor = theme.glow;
        ctx.shadowBlur = 18;
        ctx.beginPath();
        bolt.points.forEach((p, i) => {
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();

        ctx.lineWidth = 2;
        ctx.globalAlpha = Math.min(1, 0.3 + flashEnergy * 0.8);
        for (const b of bolt.branches) {
          ctx.beginPath();
          b.forEach((p, i) => {
            if (i === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          });
          ctx.stroke();
        }

        ctx.shadowBlur = 8;
        ctx.strokeStyle = "rgba(245, 250, 255, 0.95)";
        ctx.lineWidth = 1.6;
        ctx.globalAlpha = Math.min(1, 0.5 + flashEnergy);
        ctx.beginPath();
        bolt.points.forEach((p, i) => {
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();
        ctx.restore();
      }

      if (flashEnergy > 0.02) {
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        const flashGrad = ctx.createLinearGradient(0, 0, 0, height);
        flashGrad.addColorStop(
          0,
          source === "dire"
            ? `rgba(205, 185, 255, ${0.32 * flashEnergy})`
            : `rgba(205, 230, 255, ${0.3 * flashEnergy})`,
        );
        flashGrad.addColorStop(
          0.6,
          `rgba(160, 200, 255, ${0.12 * flashEnergy})`,
        );
        flashGrad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = flashGrad;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }
    };

    const frame = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      elapsed += dt;

      ctx.clearRect(0, 0, width, height);
      drawAtmosphere();

      if (kind === "frost") updateAndDrawFrost(dt);
      else if (kind === "fog") updateAndDrawFog(dt);
      else updateAndDrawRain(dt);

      raf = requestAnimationFrame(frame);
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    if (reduceMotion) {
      ctx.clearRect(0, 0, width, height);
      drawAtmosphere();
      if (kind === "frost") updateAndDrawFrost(0);
      else if (kind === "fog") updateAndDrawFog(0);
      else updateAndDrawRain(0);
    } else {
      raf = requestAnimationFrame(frame);
    }

    const onVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(raf);
      } else if (!reduceMotion && !disposed) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [kind, source]);

  return (
    <div
      className={`row-weather row-weather--${kind}`}
      data-source={source ?? undefined}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="row-weather__canvas" />
      <div className="row-weather__front" />
    </div>
  );
}

/**
 * Мини-сцена погоды для арта карты в руке / бестиарии / зума.
 */
export function WeatherScene({ def }: { def: CardDef }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const row = def.row;
  const isClear = def.kind === "clear" || !row;
  const kind: WeatherKind | null =
    def.kind === "weather" && row ? kindForRow(row) : null;
  const side = def.side;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!isClear && !kind) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const theme = kind ? themeFor(kind, side) : null;
    const windNoise = makeNoise(41);
    const densityNoise = makeNoise(43);
    const pulseNoise = makeNoise(47);

    let w = 0;
    let h = 0;
    let raf = 0;
    let last = performance.now();
    let elapsed = 0;
    let disposed = false;

    const dotPrimary = theme ? makeSoftDot(theme.primary, 64) : null;
    const cloudSprites = theme
      ? [
          makeCloudSprite(theme.cloudLight, theme.cloudDark, 51),
          makeCloudSprite(theme.cloudLight, theme.cloudDark, 67),
        ]
      : [];

    type Flake = {
      x: number;
      y: number;
      r: number;
      vy: number;
      sway: number;
      phase: number;
      layer: number;
      alpha: number;
    };
    let flakes: Flake[] = [];
    type Wisp = {
      x: number;
      y: number;
      w: number;
      h: number;
      vx: number;
      alpha: number;
      phase: number;
      sprite: number;
    };
    let wisps: Wisp[] = [];
    type Drop = {
      x: number;
      y: number;
      len: number;
      vy: number;
      alpha: number;
      layer: number;
    };
    let drops: Drop[] = [];
    type Spark = { x: number; y: number; phase: number; r: number };
    let sparks: Spark[] = [];

    const init = () => {
      flakes = [];
      wisps = [];
      drops = [];
      sparks = [];

      if (isClear) {
        for (let i = 0; i < 18; i++) {
          sparks.push({
            x: Math.random() * w,
            y: Math.random() * h,
            phase: Math.random() * Math.PI * 2,
            r: 0.6 + Math.random() * 1.9,
          });
        }
      } else if (kind === "frost") {
        for (let i = 0; i < 44; i++) {
          const layer = i % 3;
          const depth = layer === 0 ? 0.55 : layer === 1 ? 0.85 : 1.2;
          flakes.push({
            x: Math.random() * w,
            y: Math.random() * h,
            r: (0.7 + Math.random() * 1.7) * depth,
            vy: (16 + Math.random() * 22) * depth,
            sway: 3 + Math.random() * 6,
            phase: Math.random() * Math.PI * 2,
            layer,
            alpha: 0.35 + Math.random() * 0.5,
          });
        }
      } else if (kind === "fog") {
        for (let i = 0; i < 12; i++) {
          const ph = h * (0.4 + Math.random() * 0.45);
          const pw = ph * 2.2;
          wisps.push({
            x: Math.random() * (w + pw) - pw,
            y: h * (0.4 + Math.random() * 0.45),
            w: pw,
            h: ph,
            vx: 3 + Math.random() * 7,
            alpha: 0.22 + Math.random() * 0.18,
            phase: Math.random() * Math.PI * 2,
            sprite: i % 2,
          });
        }
      } else if (kind === "rain") {
        for (let i = 0; i < 44; i++) {
          const layer = i % 3;
          drops.push({
            x: Math.random() * w,
            y: Math.random() * h,
            len: (6 + Math.random() * 9) * (0.8 + layer * 0.25),
            vy: (210 + Math.random() * 170) * (0.8 + layer * 0.25),
            alpha:
              layer === 0
                ? 0.2 + Math.random() * 0.2
                : layer === 1
                  ? 0.35 + Math.random() * 0.25
                  : 0.5 + Math.random() * 0.3,
            layer,
          });
        }
      }
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      w = Math.max(1, rect.width);
      h = Math.max(1, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      init();
    };

    const frame = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      elapsed += dt;

      ctx.clearRect(0, 0, w, h);
      const dire = side === "dire";

      if (isClear) {
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        if (dire) {
          grad.addColorStop(0, "#080b18");
          grad.addColorStop(0.6, "#131932");
          grad.addColorStop(1, "#1d2544");
        } else {
          grad.addColorStop(0, "#14202e");
          grad.addColorStop(0.6, "#273a4a");
          grad.addColorStop(1, "#3f5562");
        }
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        const cx = w * (dire ? 0.68 : 0.32);
        const cy = h * 0.16;
        const pulse = 0.75 + 0.25 * (0.5 + 0.5 * pulseNoise(elapsed * 0.22));

        ctx.save();
        ctx.globalCompositeOperation = "screen";
        for (let i = -3; i <= 3; i++) {
          const angle =
            i * 0.22 +
            Math.sin(elapsed * 0.15 + i) * 0.03 +
            (dire ? Math.PI * 0.35 : Math.PI * 0.55);
          const len = h * 1.4;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(angle);
          const rg = ctx.createLinearGradient(0, 0, 0, len);
          rg.addColorStop(
            0,
            dire ? "rgba(185, 200, 255, 0.32)" : "rgba(255, 232, 170, 0.36)",
          );
          rg.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.moveTo(-4, 0);
          ctx.lineTo(4, 0);
          ctx.lineTo(26, len);
          ctx.lineTo(-26, len);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();

        const radial = ctx.createRadialGradient(cx, cy, 2, cx, cy, h * 0.65);
        radial.addColorStop(
          0,
          dire ? "rgba(200, 215, 255, 0.45)" : "rgba(255, 238, 190, 0.55)",
        );
        radial.addColorStop(1, "rgba(0,0,0,0)");
        ctx.globalAlpha = pulse;
        ctx.fillStyle = radial;
        ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = 1;

        for (const sp of sparks) {
          sp.phase += dt * (0.6 + (sp.r % 1));
          sp.y -= dt * 5;
          sp.x += Math.sin(elapsed * 0.4 + sp.phase) * 4 * dt;
          if (sp.y < -4) {
            sp.y = h + 4;
            sp.x = Math.random() * w;
          }
          const a = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(sp.phase));
          ctx.globalAlpha = a;
          ctx.fillStyle = dire
            ? "rgba(205, 220, 255, 0.9)"
            : "rgba(255, 242, 200, 0.95)";
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      } else if (kind && theme) {
        const bg = ctx.createLinearGradient(0, 0, 0, h);
        if (kind === "rain") {
          bg.addColorStop(0, dire ? "#0d081a" : "#07101e");
          bg.addColorStop(1, dire ? "#1b102e" : "#0f2138");
        } else if (kind === "frost") {
          bg.addColorStop(0, dire ? "#09142a" : "#0c1e30");
          bg.addColorStop(1, dire ? "#16264a" : "#1d3c56");
        } else {
          bg.addColorStop(0, dire ? "#0a181a" : "#121c20");
          bg.addColorStop(1, dire ? "#102a2b" : "#213136");
        }
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        const windBase = windNoise(elapsed * 0.3);
        const density =
          0.55 + 0.45 * (0.5 + 0.5 * densityNoise(elapsed * 0.18));

        if (kind === "frost") {
          const smear = ctx.createLinearGradient(0, h, 0, h * 0.78);
          smear.addColorStop(0, "rgba(210, 240, 255, 0.55)");
          smear.addColorStop(1, "rgba(180, 225, 255, 0)");
          ctx.fillStyle = smear;
          ctx.fillRect(0, h * 0.78, w, h * 0.22);

          const rnd = mulberry32(77 + (dire ? 3 : 0));
          for (let i = 0; i < 10; i++) {
            const cx = rnd() < 0.5 ? rnd() * w * 0.22 : w - rnd() * w * 0.22;
            const len = h * (0.12 + rnd() * 0.22);
            const halfW = len * (0.2 + rnd() * 0.12);
            ctx.save();
            ctx.translate(cx, h + 1);
            ctx.rotate(Math.PI + (rnd() - 0.5) * 0.9);
            const grd = ctx.createLinearGradient(0, 0, 0, -len);
            grd.addColorStop(0, theme.frostDeep);
            grd.addColorStop(0.6, theme.frostLight);
            grd.addColorStop(1, "rgba(255,255,255,0.05)");
            ctx.fillStyle = grd;
            ctx.globalAlpha = 0.55 + rnd() * 0.35;
            ctx.beginPath();
            ctx.moveTo(-halfW, 0);
            ctx.quadraticCurveTo(0, -len * 0.55, 0, -len);
            ctx.quadraticCurveTo(halfW * 0.5, -len * 0.45, halfW, 0);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }

          for (const f of flakes) {
            f.phase += dt * (0.8 + f.layer * 0.25);
            f.x +=
              (windBase * 28 * (f.layer === 2 ? 1.4 : 1) +
                Math.sin(f.phase) * f.sway) *
              dt;
            f.y += f.vy * dt;
            if (f.y > h + 4) {
              f.y = -4;
              f.x = Math.random() * w;
            }
            if (f.x < -6) f.x = w + 6;
            if (f.x > w + 6) f.x = -6;

            ctx.globalAlpha =
              f.alpha * (f.layer === 0 ? 0.5 : 1) * (0.7 + 0.3 * density);
            if (f.layer === 2 && dotPrimary) {
              ctx.globalCompositeOperation = "screen";
              const size = f.r * 6;
              ctx.drawImage(
                dotPrimary,
                f.x - size / 2,
                f.y - size / 2,
                size,
                size,
              );
              ctx.globalCompositeOperation = "source-over";
            } else {
              ctx.fillStyle = theme.primary;
              ctx.beginPath();
              ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          ctx.globalAlpha = 1;
        } else if (kind === "fog") {
          const veil = ctx.createLinearGradient(0, h * 0.45, 0, h);
          veil.addColorStop(0, "rgba(0,0,0,0)");
          veil.addColorStop(
            1,
            dire ? "rgba(140,190,185,0.16)" : "rgba(215,222,218,0.16)",
          );
          ctx.fillStyle = veil;
          ctx.fillRect(0, h * 0.45, w, h * 0.55);

          for (const p of wisps) {
            p.phase += dt * 0.3;
            p.x += p.vx * (0.55 + 0.75 * Math.abs(windBase)) * dt;
            if (p.x - p.w * 0.5 > w + 20) p.x = -p.w * 0.5 - 20;
            const bob = Math.sin(p.phase) * 3;
            const local = 0.72 + 0.28 * Math.sin(p.phase * 0.8);
            const alpha = p.alpha * (0.5 + 0.5 * density) * local;

            ctx.save();
            ctx.globalCompositeOperation = "source-over";
            ctx.globalAlpha = alpha * 0.4;
            ctx.drawImage(
              cloudSprites[(p.sprite + 1) % cloudSprites.length],
              p.x - p.w * 0.5,
              p.y + bob - p.h * 0.5 + p.h * 0.05,
              p.w,
              p.h,
            );
            ctx.globalCompositeOperation = "screen";
            ctx.globalAlpha = alpha;
            ctx.drawImage(
              cloudSprites[p.sprite],
              p.x - p.w * 0.5,
              p.y + bob - p.h * 0.5,
              p.w,
              p.h,
            );
            ctx.restore();
          }
        } else {
          const sheen = ctx.createLinearGradient(0, h * 0.55, 0, h);
          sheen.addColorStop(0, "rgba(0,0,0,0)");
          sheen.addColorStop(1, "rgba(180, 215, 255, 0.12)");
          ctx.fillStyle = sheen;
          ctx.fillRect(0, h * 0.55, w, h * 0.45);

          const tilt = 0.15 + 0.45 * windBase;
          for (const d of drops) {
            d.x += d.vy * tilt * dt;
            d.y += d.vy * dt;
            if (d.y > h + 6) {
              d.y = -8 - Math.random() * 20;
              d.x = Math.random() * w;
            }
            if (d.x < -20) d.x = w + 10;
            if (d.x > w + 20) d.x = -10;

            ctx.globalAlpha = d.alpha * (0.5 + 0.5 * density);
            ctx.strokeStyle = theme.primary;
            ctx.lineWidth = d.layer === 2 ? 1.5 : 0.9;
            ctx.beginPath();
            ctx.moveTo(d.x, d.y);
            ctx.lineTo(d.x + tilt * d.len, d.y + d.len);
            ctx.stroke();
          }
          ctx.globalAlpha = 1;

          const strike =
            Math.sin(elapsed * 0.7 + pulseNoise(elapsed * 0.3)) > 0.985;
          if (strike) {
            ctx.save();
            ctx.globalCompositeOperation = "screen";
            const fl = ctx.createLinearGradient(0, 0, 0, h);
            fl.addColorStop(0, "rgba(200, 225, 255, 0.32)");
            fl.addColorStop(1, "rgba(0,0,0,0)");
            ctx.fillStyle = fl;
            ctx.fillRect(0, 0, w, h);
            ctx.restore();
          }
        }
      }

      raf = requestAnimationFrame(frame);
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    if (reduceMotion) {
      frame(performance.now());
      cancelAnimationFrame(raf);
    } else {
      raf = requestAnimationFrame(frame);
    }

    const onVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(raf);
      } else if (!reduceMotion && !disposed) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [isClear, kind, side]);

  if (!isClear && !kind) return null;

  return (
    <canvas
      ref={canvasRef}
      className="weather-scene-canvas"
      aria-hidden="true"
    />
  );
}
