"use client";

import { useEffect, useRef } from "react";
import type { CardDef, Row, Side } from "../../game/cards";

export type WeatherKind = "frost" | "fog" | "rain";

function kindForRow(row: Row): WeatherKind {
  return row === "melee" ? "frost" : "fog";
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
          primary: "rgba(215, 235, 255, 0.98)",
          secondary: "rgba(145, 180, 255, 0.9)",
          glow: "rgba(120, 160, 255, 0.36)",
          cloudLight: "rgba(180, 210, 255, 0.2)",
          cloudDark: "rgba(12, 24, 52, 0.3)",
          frostLight: "rgba(238, 250, 255, 0.98)",
          frostDeep: "rgba(105, 155, 245, 0.85)",
        }
      : {
          primary: "rgba(242, 252, 255, 1)",
          secondary: "rgba(170, 230, 255, 0.92)",
          glow: "rgba(150, 225, 255, 0.34)",
          cloudLight: "rgba(215, 245, 255, 0.2)",
          cloudDark: "rgba(16, 34, 54, 0.28)",
          frostLight: "rgba(250, 254, 255, 1)",
          frostDeep: "rgba(130, 205, 245, 0.85)",
        };
  }

  if (kind === "fog") {
    return dire
      ? {
          primary: "rgba(198, 232, 224, 0.85)",
          secondary: "rgba(142, 196, 190, 0.65)",
          glow: "rgba(130, 202, 192, 0.18)",
          cloudLight: "rgba(195, 230, 222, 0.3)",
          cloudDark: "rgba(8, 22, 24, 0.45)",
          frostLight: "rgba(210, 235, 228, 0.9)",
          frostDeep: "rgba(100, 160, 150, 0.5)",
        }
      : {
          primary: "rgba(230, 238, 234, 0.85)",
          secondary: "rgba(184, 200, 194, 0.65)",
          glow: "rgba(200, 220, 214, 0.16)",
          cloudLight: "rgba(232, 240, 234, 0.3)",
          cloudDark: "rgba(18, 28, 30, 0.4)",
          frostLight: "rgba(240, 244, 240, 0.9)",
          frostDeep: "rgba(140, 155, 150, 0.5)",
        };
  }

  return dire
    ? {
        primary: "rgba(202, 184, 255, 0.92)",
        secondary: "rgba(150, 228, 188, 0.78)",
        glow: "rgba(165, 120, 255, 0.3)",
        cloudLight: "rgba(178, 154, 234, 0.18)",
        cloudDark: "rgba(12, 6, 24, 0.45)",
        frostLight: "rgba(220, 200, 255, 0.9)",
        frostDeep: "rgba(120, 80, 200, 0.5)",
      }
    : {
        primary: "rgba(198, 225, 255, 0.92)",
        secondary: "rgba(136, 182, 232, 0.78)",
        glow: "rgba(130, 184, 255, 0.28)",
        cloudLight: "rgba(182, 212, 248, 0.18)",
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
    grd.addColorStop(0.4, color.replace(/[\d.]+\)$/, "0.35)"));
    grd.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, size, size);
  }
  return c;
}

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

/**
 * Тонкий слой мороза на весь ряд:
 * полупрозрачная вуаль, лёгкие прожилки, небольшие кристаллы по углам и кромкам,
 * немного бликов. Дерево под слоем остаётся видимым.
 */
function buildFrostOverlay(
  width: number,
  height: number,
  seed: number,
  theme: Theme,
  dpr = 1,
): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(width * dpr));
  c.height = Math.max(1, Math.round(height * dpr));
  const g = c.getContext("2d");
  if (!g) return c;
  g.scale(dpr, dpr);
  const rnd = mulberry32(seed);

  // 1. Мягкая полупрозрачная ледяная вуаль — дерево остаётся видно
  const veil = g.createLinearGradient(0, 0, 0, height);
  veil.addColorStop(0, "rgba(205, 240, 255, 0.22)");
  veil.addColorStop(0.2, "rgba(190, 232, 255, 0.07)");
  veil.addColorStop(0.5, "rgba(180, 226, 255, 0.03)");
  veil.addColorStop(0.8, "rgba(195, 236, 255, 0.08)");
  veil.addColorStop(1, "rgba(215, 246, 255, 0.26)");
  g.fillStyle = veil;
  g.fillRect(0, 0, width, height);

  // Лёгкие боковые кромки
  for (const left of [true, false]) {
    const x0 = left ? 0 : width;
    const x1 = left
      ? Math.min(width * 0.07, 90)
      : width - Math.min(width * 0.07, 90);
    const lg = g.createLinearGradient(x0, 0, x1, 0);
    lg.addColorStop(0, "rgba(210, 242, 255, 0.2)");
    lg.addColorStop(1, "rgba(210, 242, 255, 0)");
    g.fillStyle = lg;
    g.fillRect(Math.min(x0, x1), 0, Math.abs(x1 - x0), height);
  }

  // 2. Тонкие ледяные прожилки
  const drawVein = (sx: number, sy: number, steps: number, stepLen: number) => {
    let x = sx;
    let y = sy;
    let ang = (rnd() - 0.5) * Math.PI * 2;
    g.beginPath();
    g.moveTo(x, y);
    for (let i = 0; i < steps; i++) {
      ang += (rnd() - 0.5) * 0.7;
      x += Math.cos(ang) * stepLen * (0.7 + rnd() * 0.6);
      y += Math.sin(ang) * stepLen * (0.5 + rnd() * 0.5);
      y = Math.max(0, Math.min(height, y));
      g.lineTo(x, y);
    }
    g.save();
    g.strokeStyle = "rgba(190, 236, 255, 0.16)";
    g.lineWidth = 1.4;
    g.shadowColor = "rgba(160, 220, 255, 0.35)";
    g.shadowBlur = 4;
    g.stroke();
    g.strokeStyle = "rgba(245, 253, 255, 0.25)";
    g.lineWidth = 0.6;
    g.shadowBlur = 0;
    g.stroke();
    g.restore();
  };

  const veins = Math.max(6, Math.floor(width / 180));
  for (let i = 0; i < veins; i++) {
    const sx = rnd() * width;
    const sy =
      rnd() < 0.5 ? height * (0.8 + rnd() * 0.2) : rnd() * height * 0.2;
    drawVein(sx, sy, 4 + Math.floor(rnd() * 3), 8 + rnd() * 10);
  }

  // 3. Морозные пятна у кромок
  for (let i = 0; i < 14; i++) {
    const bx = rnd() * width;
    const bottom = rnd() < 0.65;
    const by = bottom ? height + 2 : -2;
    const br = height * (0.14 + rnd() * 0.22);
    const rg = g.createRadialGradient(bx, by, 0, bx, by, br);
    rg.addColorStop(0, "rgba(220, 246, 255, 0.16)");
    rg.addColorStop(0.6, "rgba(190, 230, 255, 0.06)");
    rg.addColorStop(1, "rgba(180, 226, 255, 0)");
    g.fillStyle = rg;
    g.beginPath();
    g.ellipse(bx, by, br * 1.6, br, 0, 0, Math.PI * 2);
    g.fill();
  }

  // 4. Небольшие кристаллы по углам и кромкам — без шариков на концах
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
    g.beginPath();
    g.moveTo(-halfW, 0);
    g.quadraticCurveTo(-halfW * 0.45, -len * 0.55, 0, -len);
    g.lineTo(0, 0);
    g.closePath();
    const leftGrad = g.createLinearGradient(0, 0, 0, -len);
    leftGrad.addColorStop(0, theme.frostDeep);
    leftGrad.addColorStop(0.55, theme.frostLight);
    leftGrad.addColorStop(1, "rgba(255,255,255,0.12)");
    g.fillStyle = leftGrad;
    g.globalAlpha = alpha * 0.9;
    g.fill();

    g.beginPath();
    g.moveTo(halfW, 0);
    g.quadraticCurveTo(halfW * 0.5, -len * 0.45, 0, -len);
    g.lineTo(0, 0);
    g.closePath();
    const rightGrad = g.createLinearGradient(0, 0, halfW, -len * 0.4);
    rightGrad.addColorStop(0, "rgba(120, 175, 245, 0.6)");
    rightGrad.addColorStop(1, "rgba(225, 248, 255, 0.35)");
    g.fillStyle = rightGrad;
    g.globalAlpha = alpha * 0.8;
    g.fill();

    g.globalAlpha = alpha * 0.55;
    g.strokeStyle = "rgba(255, 255, 255, 0.7)";
    g.lineWidth = 0.6;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -len);
    g.stroke();
    g.restore();
  };

  // Углы — небольшие кластеры
  for (const cx of [0, width]) {
    for (let k = 0; k < 4; k++) {
      const len = height * (0.16 + rnd() * 0.16);
      const halfW = len * (0.15 + rnd() * 0.1);
      const angle = (cx === 0 ? 1 : -1) * (0.4 + rnd() * 0.6);
      drawShard(cx, height + 1, len, halfW, angle, 0.4 + rnd() * 0.3);
    }
  }

  // Редкие тонкие сосульки снизу
  const bottomClusters = Math.max(4, Math.floor(width / 260));
  for (let i = 0; i < bottomClusters; i++) {
    const cx = (width * (i + 0.5)) / bottomClusters + (rnd() - 0.5) * 50;
    const len = height * (0.07 + rnd() * 0.1);
    const halfW = len * (0.16 + rnd() * 0.12);
    drawShard(
      cx,
      height + 1,
      len,
      halfW,
      (rnd() - 0.5) * 0.9,
      0.3 + rnd() * 0.3,
    );
  }

  // Пара сосулек сверху
  for (let i = 0; i < 3; i++) {
    const cx = width * (0.2 + i * 0.3) + (rnd() - 0.5) * 40;
    const len = height * (0.06 + rnd() * 0.07);
    const halfW = len * (0.16 + rnd() * 0.1);
    drawShard(
      cx,
      -1,
      len,
      halfW,
      Math.PI + (rnd() - 0.5) * 0.7,
      0.25 + rnd() * 0.25,
    );
  }

  // Мелкие ледяные искры у низа
  const smallCount = Math.min(40, Math.max(20, Math.floor(width / 35)));
  for (let i = 0; i < smallCount; i++) {
    const x = rnd() * width;
    const y = height - rnd() * height * 0.16;
    const len = 2 + rnd() * 6;
    const halfW = 1 + rnd() * 1.4;
    const angle = (rnd() - 0.5) * 1.2;
    drawShard(x, y, len, halfW, angle, 0.22 + rnd() * 0.3);
  }

  // 5. Немного звёздочек-бликов
  for (let i = 0; i < 10; i++) {
    const sx = rnd() * width;
    const sy = rnd() * height;
    const sr = 1.5 + rnd() * 2.2;
    g.save();
    g.translate(sx, sy);
    g.globalAlpha = 0.25 + rnd() * 0.3;
    g.fillStyle = "rgba(255,255,255,0.9)";
    g.beginPath();
    g.moveTo(0, -sr);
    g.lineTo(sr * 0.22, -sr * 0.22);
    g.lineTo(sr, 0);
    g.lineTo(sr * 0.22, sr * 0.22);
    g.lineTo(0, sr);
    g.lineTo(-sr * 0.22, sr * 0.22);
    g.lineTo(-sr, 0);
    g.lineTo(-sr * 0.22, -sr * 0.22);
    g.closePath();
    g.fill();
    g.restore();
  }

  return c;
}

export function RowWeather({
  row,
  source = null,
  kind: kindProp,
}: {
  row: Row;
  source?: Side | null;
  kind?: WeatherKind;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const kind = kindProp ?? kindForRow(row);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const baseTheme = themeFor(kind, source);
    // Ливень на столе заметно ярче: светлее палитра и сильнее свечение.
    // Остальные погоды используют прежнюю палитру без изменений.
    const theme: Theme =
      kind === "rain"
        ? {
            ...baseTheme,
            primary:
              source === "dire"
                ? "rgba(240, 228, 255, 1)"
                : "rgba(232, 246, 255, 1)",
            secondary:
              source === "dire"
                ? "rgba(190, 255, 224, 0.98)"
                : "rgba(178, 224, 255, 0.98)",
            glow:
              source === "dire"
                ? "rgba(190, 150, 255, 0.78)"
                : "rgba(142, 202, 255, 0.78)",
            cloudLight:
              source === "dire"
                ? "rgba(200, 178, 250, 0.3)"
                : "rgba(198, 228, 255, 0.3)",
          }
        : baseTheme;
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
    let dpr = 1;
    let raf = 0;
    let last = performance.now();
    let elapsed = 0;
    let disposed = false;
    let curGust = 0;
    let curTilt = 0.18;

    const dotPrimary = makeSoftDot(theme.primary, 64);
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
    const MAX_FLAKES = 180;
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
        const depth = layer === 0 ? 0.5 : layer === 1 ? 0.8 : 1.25;
        f.active = true;
        f.x = Math.random() * (width + 80) - 40;
        f.y = layer === 0 ? Math.random() * height : -10 - Math.random() * 40;
        f.r = (0.8 + Math.random() * 2.2) * depth;
        f.vy = (22 + Math.random() * 30) * depth;
        f.sway = 6 + Math.random() * 14;
        f.phase = Math.random() * Math.PI * 2;
        f.layer = layer;
        f.alpha = 0.4 + Math.random() * 0.55;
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
        s.x = Math.random() < 0.5 ? -20 : width + 20;
        s.y = Math.random() * height * 0.9;
        s.vx = s.x < 0 ? 45 + Math.random() * 110 : -(45 + Math.random() * 110);
        s.vy = 8 + Math.random() * 30;
        s.size = 2 + Math.random() * 3.2;
        s.rot = Math.random() * Math.PI;
        s.vrot = (Math.random() - 0.5) * 5;
        s.alpha = 0.45 + Math.random() * 0.5;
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
    const MAX_DROPS = 320;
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
        d.len = (11 + Math.random() * 16) * depth;
        d.vy = (460 + Math.random() * 300) * depth;
        d.layer = layer;
        d.alpha =
          layer === 0
            ? 0.38 + Math.random() * 0.26
            : layer === 1
              ? 0.62 + Math.random() * 0.28
              : 0.85 + Math.random() * 0.15;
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
    const MAX_SPLASH = 56;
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
        sp.maxR = near ? 8 + Math.random() * 14 : 5 + Math.random() * 9;
        sp.alpha = near
          ? 0.62 + Math.random() * 0.32
          : 0.42 + Math.random() * 0.28;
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
              dpr,
            )
          : null;

      wisps = [];
      if (kind === "fog") {
        const count = 64;
        for (let i = 0; i < count; i++) {
          const layer = i % 3;
          const depth = layer === 0 ? 0.7 : layer === 1 ? 0.95 : 1.25;
          const wh = height * (0.55 + Math.random() * 0.5) * depth;
          const ww = wh * 2.2;
          const yy =
            layer === 0
              ? height * (0.68 + Math.random() * 0.24)
              : layer === 1
                ? height * (0.25 + Math.random() * 0.6)
                : height * (0.1 + Math.random() * 0.8);
          wisps.push({
            x: Math.random() * (width + ww * 2) - ww,
            y: yy,
            w: ww,
            h: wh,
            vx:
              (layer === 0 ? 6 + Math.random() * 9 : 12 + Math.random() * 16) *
              depth,
            alpha:
              layer === 0
                ? 0.16 + Math.random() * 0.12
                : 0.2 + Math.random() * 0.15,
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
      curGust = 0;
      curTilt = 0.18;
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      init();
    };

    const drawAtmosphere = () => {
      ctx.save();
      const top = ctx.createLinearGradient(0, 0, 0, height * 0.28);
      top.addColorStop(0, theme.glow);
      top.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = kind === "frost" ? 0.35 : kind === "rain" ? 0.95 : 0.65;
      ctx.fillStyle = top;
      ctx.fillRect(0, 0, width, height * 0.28);

      const bottom = ctx.createLinearGradient(0, height, 0, height * 0.72);
      bottom.addColorStop(0, theme.glow);
      bottom.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = bottom;
      ctx.fillRect(0, height * 0.72, width, height * 0.28);
      ctx.restore();
    };

    const updateAndDrawFrost = (dt: number) => {
      const density = 0.45 + 0.55 * (0.5 + 0.5 * densityNoise(elapsed * 0.16));
      const windBase = windNoise(elapsed * 0.22);
      const gust = Math.max(0, gustNoise(elapsed * 0.5) - 0.55) * 2.4;
      curGust = gust;

      if (frostOverlay) {
        ctx.save();
        const shimmer = 0.84 + 0.08 * Math.sin(elapsed * 1.3);
        ctx.globalAlpha = shimmer;
        ctx.drawImage(frostOverlay, 0, 0, width, height);
        ctx.restore();
      }

      ctx.save();
      ctx.globalCompositeOperation = "screen";
      for (let i = 0; i < 3; i++) {
        const sprite = cloudSprites[i % cloudSprites.length];
        const mw = Math.max(width * 0.4, 200);
        const mh = height * 0.4;
        const mxTop =
          ((elapsed * (12 + i * 5) + i * width * 0.33) % (width + mw)) -
          mw * 0.5;
        ctx.globalAlpha = 0.07 * density;
        ctx.drawImage(sprite, mxTop, -mh * 0.1, mw, mh);

        const mxBot =
          ((elapsed * (9 + i * 6) + i * width * 0.41 + 300) % (width + mw)) -
          mw * 0.5;
        ctx.globalAlpha = 0.09 * density;
        ctx.drawImage(sprite, mxBot, height - mh * 0.85, mw, mh);
      }
      ctx.restore();

      const target = Math.round(MAX_FLAKES * clamp01(density));
      let budget = Math.min(8, target - activeFlakes);
      while (budget-- > 0 && activeFlakes < target) spawnFlake();

      for (const f of flakes) {
        if (!f.active) continue;
        f.phase += dt * (0.9 + f.layer * 0.25);
        const swayX = Math.sin(f.phase) * f.sway;
        const windVel = windBase * 48 * f.drift + gust * 190 * f.drift;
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
          f.alpha * (f.layer === 0 ? 0.4 : 0.85) * (0.75 + 0.25 * density);
        if (f.layer === 2) {
          ctx.globalCompositeOperation = "screen";
          const size = f.r * 4;
          ctx.drawImage(dotPrimary, f.x - size / 2, f.y - size / 2, size, size);
        } else {
          ctx.fillStyle = theme.primary;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (gust > 0.35) {
        ctx.save();
        ctx.strokeStyle = theme.primary;
        ctx.lineCap = "round";
        const n = 8;
        for (let i = 0; i < n; i++) {
          const sx =
            ((i * 97 + elapsed * (260 + windBase * 180)) % (width + 180)) - 90;
          const sy = (i * 53.7 + elapsed * 45) % height;
          const len = 28 + (i % 4) * 16;
          ctx.globalAlpha = 0.05 + 0.06 * Math.min(1, gust);
          ctx.lineWidth = 1 + (i % 2) * 0.4;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + Math.sign(windBase || 1) * len, sy + len * 0.14);
          ctx.stroke();
        }
        ctx.restore();
      }

      const shardChance = dt * (0.6 + gust * 3 + density * 1.2);
      if (Math.random() < shardChance) spawnShard();

      const shardAlpha = 0.3 + 0.5 * Math.min(1, curGust * 1.4);
      for (const s of shards) {
        if (!s.active) continue;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.rot += s.vrot * dt;
        if (s.x < -40 || s.x > width + 40 || s.y > height + 24) {
          s.active = false;
          continue;
        }
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        ctx.globalAlpha = s.alpha * shardAlpha * 0.7;
        ctx.fillStyle = theme.secondary;
        ctx.beginPath();
        ctx.moveTo(0, -s.size);
        ctx.lineTo(s.size * 0.5, 0);
        ctx.lineTo(0, s.size);
        ctx.lineTo(-s.size * 0.5, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      ctx.globalCompositeOperation = "screen";
      for (let i = 0; i < 6; i++) {
        const tw = 0.5 + 0.5 * Math.sin(elapsed * (1.5 + i * 0.21) + i * 1.7);
        if (tw < 0.68) continue;
        const sx = (i * 197.3 + 40) % width;
        const sy = (i * 71.9 + 20) % height;
        const sr = 1.6 + (i % 3) * 1.1;
        ctx.globalAlpha = (tw - 0.68) * 0.9 * density;
        ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
        ctx.beginPath();
        ctx.moveTo(sx, sy - sr);
        ctx.lineTo(sx + sr * 0.22, sy - sr * 0.22);
        ctx.lineTo(sx + sr, sy);
        ctx.lineTo(sx + sr * 0.22, sy + sr * 0.22);
        ctx.lineTo(sx, sy + sr);
        ctx.lineTo(sx - sr * 0.22, sy + sr * 0.22);
        ctx.lineTo(sx - sr, sy);
        ctx.lineTo(sx - sr * 0.22, sy - sr * 0.22);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    };

    const updateAndDrawFog = (dt: number) => {
      const density = 0.55 + 0.45 * (0.5 + 0.5 * densityNoise(elapsed * 0.11));
      const windBase = windNoise(elapsed * 0.15);
      const windFactor = 0.55 + 0.75 * Math.abs(windBase);

      // Полнорядная подложка тумана — от верхней до нижней границы
      ctx.save();
      const base = ctx.createLinearGradient(0, 0, 0, height);
      if (source === "dire") {
        base.addColorStop(0, "rgba(150, 210, 200, 0.24)");
        base.addColorStop(0.22, "rgba(168, 226, 216, 0.16)");
        base.addColorStop(0.5, "rgba(176, 232, 222, 0.14)");
        base.addColorStop(0.78, "rgba(168, 226, 216, 0.16)");
        base.addColorStop(1, "rgba(150, 210, 200, 0.26)");
      } else {
        base.addColorStop(0, "rgba(220, 232, 226, 0.22)");
        base.addColorStop(0.22, "rgba(230, 238, 232, 0.14)");
        base.addColorStop(0.5, "rgba(236, 242, 236, 0.12)");
        base.addColorStop(0.78, "rgba(230, 238, 232, 0.14)");
        base.addColorStop(1, "rgba(220, 232, 226, 0.24)");
      }
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, width, height);

      const edge = ctx.createLinearGradient(0, 0, width, 0);
      edge.addColorStop(0, "rgba(200, 230, 224, 0.18)");
      edge.addColorStop(0.12, "rgba(0,0,0,0)");
      edge.addColorStop(0.88, "rgba(0,0,0,0)");
      edge.addColorStop(1, "rgba(200, 230, 224, 0.18)");
      ctx.fillStyle = edge;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();

      // Клочья тумана по всей высоте
      ctx.save();
      for (const w of wisps) {
        w.x += w.vx * windFactor * dt;
        w.phase += dt * 0.28;
        if (w.x - w.w * 0.5 > width + 60) w.x = -w.w * 0.5 - 60;
        const bob = Math.sin(w.phase) * (2 + w.layer * 2);
        const pulse = 0.75 + 0.25 * Math.sin(w.phase * 0.7 + w.layer);
        const alpha = w.alpha * (0.55 + 0.45 * density) * pulse;

        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = alpha * 0.38;
        ctx.drawImage(
          cloudSprites[(w.sprite + 1) % cloudSprites.length],
          w.x - w.w * 0.5,
          w.y + bob - w.h * 0.5 + w.h * 0.06,
          w.w,
          w.h,
        );

        ctx.globalCompositeOperation = "screen";
        ctx.globalAlpha = alpha * 0.8;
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
      for (let i = 0; i < 16; i++) {
        const px =
          ((i * 137.5 + elapsed * (8 + (i % 3) * 4)) % (width + 40)) - 20;
        const py =
          height * 0.1 +
          ((i * 53.3 + Math.sin(elapsed * 0.4 + i) * 18) % (height * 0.8));
        ctx.save();
        ctx.globalAlpha = 0.12 + (i % 4) * 0.04;
        ctx.fillStyle = theme.primary;
        ctx.beginPath();
        ctx.arc(px, py, 1.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    };

    const updateAndDrawRain = (dt: number) => {
      const density =
        0.42 + 0.58 * clamp01(0.5 + 0.5 * densityNoise(elapsed * 0.14));
      const windBase = windNoise(elapsed * 0.3);
      const gust = Math.max(0, gustNoise(elapsed * 0.6) - 0.6) * 2.2;
      curGust = gust;

      const rawTilt =
        0.16 + 0.45 * windBase + 0.45 * gust * (windBase >= 0 ? 1 : -1);
      curTilt = Math.max(-0.85, Math.min(0.85, rawTilt));

      ctx.save();
      const sheen = ctx.createLinearGradient(0, height * 0.55, 0, height);
      sheen.addColorStop(0, "rgba(0,0,0,0)");
      sheen.addColorStop(0.7, "rgba(170, 215, 255, 0.17)");
      sheen.addColorStop(1, "rgba(210, 238, 255, 0.3)");
      ctx.fillStyle = sheen;
      ctx.fillRect(0, height * 0.55, width, height * 0.45);
      ctx.restore();

      ctx.save();
      ctx.globalCompositeOperation = "screen";
      for (let i = 0; i < 3; i++) {
        const sprite = cloudSprites[i % cloudSprites.length];
        const mw = height * 2.6;
        const mh = height * 0.5;
        const mx =
          ((elapsed * (20 + i * 12) + i * width * 0.35) % (width + mw)) -
          mw * 0.5;
        ctx.globalAlpha = 0.16 * density;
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

        const alpha = d.alpha * (0.8 + 0.2 * density);
        const tailX = d.x + curTilt * d.len;
        const tailY = d.y + d.len;

        if (d.layer === 2) {
          ctx.save();
          ctx.globalCompositeOperation = "screen";
          ctx.globalAlpha = alpha * 0.85;
          ctx.strokeStyle = theme.glow;
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(tailX, tailY);
          ctx.stroke();
          ctx.restore();

          ctx.globalAlpha = alpha;
          ctx.strokeStyle = theme.primary;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(tailX, tailY);
          ctx.stroke();

          ctx.globalAlpha = alpha * 0.9;
          ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(tailX, tailY);
          ctx.stroke();
        } else {
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = theme.primary;
          ctx.lineWidth = d.layer === 0 ? 1.05 : 1.7;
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
        sp.r += dt * (22 + sp.maxR * 2.6);
        sp.alpha -= dt * 0.95;
        if (sp.alpha <= 0 || sp.r >= sp.maxR) {
          sp.active = false;
          sp.alpha = 0;
          sp.r = 0;
          continue;
        }
        ctx.globalAlpha = Math.max(0, sp.alpha);
        ctx.strokeStyle = theme.secondary;
        ctx.lineWidth = 1.6;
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
        flashEnergy = Math.max(flashEnergy, 0.95 + Math.random() * 0.05);
      }
      flashEnergy *= Math.exp(-dt * 9.5);
      if (flashEnergy < 0.005) flashEnergy = 0;

      if (bolt && elapsed > bolt.until) bolt = null;

      if (bolt) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.lineJoin = "round";
        ctx.lineCap = "round";

        ctx.globalAlpha = Math.min(1, 0.45 + flashEnergy);
        ctx.strokeStyle = theme.glow;
        ctx.lineWidth = 10;
        ctx.shadowColor = theme.glow;
        ctx.shadowBlur = 26;
        ctx.beginPath();
        bolt.points.forEach((p, i) => {
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();

        ctx.lineWidth = 3;
        ctx.globalAlpha = Math.min(1, 0.4 + flashEnergy * 0.8);
        for (const b of bolt.branches) {
          ctx.beginPath();
          b.forEach((p, i) => {
            if (i === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          });
          ctx.stroke();
        }

        ctx.shadowBlur = 12;
        ctx.strokeStyle = "rgba(245, 250, 255, 0.98)";
        ctx.lineWidth = 2.4;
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
            ? `rgba(205, 185, 255, ${0.5 * flashEnergy})`
            : `rgba(205, 230, 255, ${0.48 * flashEnergy})`,
        );
        flashGrad.addColorStop(
          0.6,
          `rgba(160, 200, 255, ${0.2 * flashEnergy})`,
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
  const isClear = def.kind === "clear";
  const kind: WeatherKind | null =
    def.kind === "weather"
      ? row
        ? kindForRow(row)
        : def.id.endsWith("rain")
          ? "rain"
          : "fog"
      : null;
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
    let dpr = 1;
    let raf = 0;
    let last = performance.now();
    let elapsed = 0;
    let disposed = false;
    let frostOverlay: HTMLCanvasElement | null = null;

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

      frostOverlay =
        kind === "frost" && theme
          ? buildFrostOverlay(w, h, 77 + (side === "dire" ? 3 : 0), theme, dpr)
          : null;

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
        for (let i = 0; i < 50; i++) {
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
            alpha: 0.4 + Math.random() * 0.5,
          });
        }
      } else if (kind === "fog") {
        for (let i = 0; i < 16; i++) {
          const ph = h * (0.45 + Math.random() * 0.5);
          const pw = ph * 2.2;
          wisps.push({
            x: Math.random() * (w + pw) - pw,
            y: h * (0.15 + Math.random() * 0.75),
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
      dpr = Math.min(window.devicePixelRatio || 1, 2);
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
          if (frostOverlay) {
            ctx.save();
            ctx.globalAlpha = 0.85 + 0.08 * Math.sin(elapsed * 1.3);
            ctx.drawImage(frostOverlay, 0, 0, w, h);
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
              const size = f.r * 5;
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
          // Полная дымка по всей карте
          ctx.save();
          const veil = ctx.createLinearGradient(0, 0, 0, h);
          veil.addColorStop(
            0,
            dire ? "rgba(150, 205, 195, 0.2)" : "rgba(220, 228, 222, 0.2)",
          );
          veil.addColorStop(
            0.5,
            dire ? "rgba(165, 220, 210, 0.12)" : "rgba(230, 238, 232, 0.12)",
          );
          veil.addColorStop(
            1,
            dire ? "rgba(150, 205, 195, 0.24)" : "rgba(220, 228, 222, 0.24)",
          );
          ctx.fillStyle = veil;
          ctx.fillRect(0, 0, w, h);
          ctx.restore();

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
