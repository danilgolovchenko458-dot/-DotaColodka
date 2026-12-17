"use client";

import { useEffect, useRef, type CSSProperties } from "react";

export type LiveTheme = "light" | "dark" | "neutral";

export type LiveBackgroundProps = {
  /** Тема фона: `light` — Свет, `dark` — Тьма, `neutral` — до выбора стороны. */
  theme: LiveTheme;
  /** Лёгкое отталкивание частиц от курсора в радиусе ~150 px. */
  interactive?: boolean;
  className?: string;
  style?: CSSProperties;
};

/** Тема живого фона для стороны партии. */
export function liveThemeForSide(side: "radiant" | "dire"): LiveTheme {
  return side === "radiant" ? "light" : "dark";
}

type Rgb = readonly [number, number, number];

type Palette = {
  bgTop: Rgb;
  bgMid: Rgb;
  bgBottom: Rgb;
  glowA: Rgb;
  glowAX: number;
  glowAY: number;
  glowAR: number;
  glowAAlpha: number;
  glowB: Rgb;
  glowBX: number;
  glowBY: number;
  glowBR: number;
  glowBAlpha: number;
  particleA: Rgb;
  particleB: Rgb;
  particleAlpha: number;
  particleSpeed: number;
  fogColor: Rgb;
  fogAlpha: number;
  starColor: Rgb;
  starAlpha: number;
  rayColor: Rgb;
  rayAlpha: number;
  waveColor: Rgb;
  waveAlpha: number;
  flashColor: Rgb;
  flashAlpha: number;
  vignetteAlpha: number;
};

const THEME_TRANSITION_MS = 2400;
const POINTER_RADIUS = 150;
const TAU = Math.PI * 2;
const SMALL_SCREEN = 768;

// Палитры выдержаны в духе старого «Гвинта»: тёмная антикварная бронза,
// глубокий сине-зелёный в тенях, приглушённый свет и ни одного неонового тона.
const LIGHT: Palette = {
  bgTop: [27, 20, 10],
  bgMid: [14, 12, 9],
  bgBottom: [6, 13, 13],
  glowA: [255, 190, 88],
  glowAX: 0.5,
  glowAY: -0.05,
  glowAR: 0.92,
  glowAAlpha: 0.24,
  glowB: [34, 112, 98],
  glowBX: 0.82,
  glowBY: 0.92,
  glowBR: 0.62,
  glowBAlpha: 0.12,
  particleA: [255, 224, 148],
  particleB: [240, 172, 72],
  particleAlpha: 0.82,
  particleSpeed: 1,
  fogColor: [184, 134, 58],
  fogAlpha: 0.05,
  starColor: [255, 236, 190],
  starAlpha: 0.14,
  rayColor: [255, 220, 138],
  rayAlpha: 0.17,
  waveColor: [246, 188, 88],
  waveAlpha: 0.11,
  flashColor: [255, 220, 150],
  flashAlpha: 0,
  vignetteAlpha: 0.58,
};

const DARK: Palette = {
  bgTop: [14, 7, 22],
  bgMid: [9, 6, 14],
  bgBottom: [20, 5, 13],
  glowA: [120, 56, 204],
  glowAX: 0.5,
  glowAY: 1.03,
  glowAR: 0.95,
  glowAAlpha: 0.3,
  glowB: [178, 32, 76],
  glowBX: 0.16,
  glowBY: 0.2,
  glowBR: 0.62,
  glowBAlpha: 0.2,
  particleA: [200, 166, 250],
  particleB: [236, 88, 116],
  particleAlpha: 0.8,
  particleSpeed: 1.25,
  fogColor: [86, 40, 138],
  fogAlpha: 0.14,
  starColor: [226, 212, 250],
  starAlpha: 0.74,
  rayColor: [180, 120, 255],
  rayAlpha: 0,
  waveColor: [160, 36, 92],
  waveAlpha: 0.055,
  flashColor: [190, 128, 250],
  flashAlpha: 0.36,
  vignetteAlpha: 0.65,
};

const NEUTRAL: Palette = {
  bgTop: [22, 18, 13],
  bgMid: [12, 12, 12],
  bgBottom: [7, 17, 17],
  glowA: [178, 132, 68],
  glowAX: 0.5,
  glowAY: 0.02,
  glowAR: 0.78,
  glowAAlpha: 0.12,
  glowB: [30, 102, 92],
  glowBX: 0.5,
  glowBY: 1,
  glowBR: 0.85,
  glowBAlpha: 0.17,
  particleA: [210, 180, 126],
  particleB: [108, 160, 146],
  particleAlpha: 0.5,
  particleSpeed: 0.8,
  fogColor: [70, 94, 86],
  fogAlpha: 0.11,
  starColor: [214, 204, 182],
  starAlpha: 0.34,
  rayColor: [220, 190, 140],
  rayAlpha: 0,
  waveColor: [50, 110, 100],
  waveAlpha: 0.07,
  flashColor: [150, 130, 190],
  flashAlpha: 0,
  vignetteAlpha: 0.62,
};

const PALETTES: Record<LiveTheme, Palette> = {
  light: LIGHT,
  dark: DARK,
  neutral: NEUTRAL,
};

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
  mix(a[2], b[2], t),
];
const rgb = (color: Rgb) =>
  `rgb(${Math.round(color[0])}, ${Math.round(color[1])}, ${Math.round(color[2])})`;
const rgba = (color: Rgb, alpha: number) =>
  `rgba(${Math.round(color[0])}, ${Math.round(color[1])}, ${Math.round(color[2])}, ${clamp01(alpha).toFixed(3)})`;

function lerpPalette(a: Palette, b: Palette, t: number): Palette {
  return {
    bgTop: mixRgb(a.bgTop, b.bgTop, t),
    bgMid: mixRgb(a.bgMid, b.bgMid, t),
    bgBottom: mixRgb(a.bgBottom, b.bgBottom, t),
    glowA: mixRgb(a.glowA, b.glowA, t),
    glowAX: mix(a.glowAX, b.glowAX, t),
    glowAY: mix(a.glowAY, b.glowAY, t),
    glowAR: mix(a.glowAR, b.glowAR, t),
    glowAAlpha: mix(a.glowAAlpha, b.glowAAlpha, t),
    glowB: mixRgb(a.glowB, b.glowB, t),
    glowBX: mix(a.glowBX, b.glowBX, t),
    glowBY: mix(a.glowBY, b.glowBY, t),
    glowBR: mix(a.glowBR, b.glowBR, t),
    glowBAlpha: mix(a.glowBAlpha, b.glowBAlpha, t),
    particleA: mixRgb(a.particleA, b.particleA, t),
    particleB: mixRgb(a.particleB, b.particleB, t),
    particleAlpha: mix(a.particleAlpha, b.particleAlpha, t),
    particleSpeed: mix(a.particleSpeed, b.particleSpeed, t),
    fogColor: mixRgb(a.fogColor, b.fogColor, t),
    fogAlpha: mix(a.fogAlpha, b.fogAlpha, t),
    starColor: mixRgb(a.starColor, b.starColor, t),
    starAlpha: mix(a.starAlpha, b.starAlpha, t),
    rayColor: mixRgb(a.rayColor, b.rayColor, t),
    rayAlpha: mix(a.rayAlpha, b.rayAlpha, t),
    waveColor: mixRgb(a.waveColor, b.waveColor, t),
    waveAlpha: mix(a.waveAlpha, b.waveAlpha, t),
    flashColor: mixRgb(a.flashColor, b.flashColor, t),
    flashAlpha: mix(a.flashAlpha, b.flashAlpha, t),
    vignetteAlpha: mix(a.vignetteAlpha, b.vignetteAlpha, t),
  };
}

/** Детерминированный генератор, чтобы звёзды, туман и лучи не прыгали при монтировании. */
function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

type StarSeed = {
  x: number;
  y: number;
  z: number;
  size: number;
  phase: number;
  freq: number;
};

const STAR_SEEDS: StarSeed[] = (() => {
  const rnd = createRandom(20261217);
  return Array.from({ length: 84 }, () => ({
    x: rnd(),
    y: rnd() * 0.86,
    z: 0.25 + rnd() * 0.75,
    size: 0.55 + rnd() * 0.95,
    phase: rnd() * TAU,
    freq: 0.45 + rnd() * 1.25,
  }));
})();

type FogSeed = {
  baseX: number;
  y: number;
  radius: number;
  speed: number;
  dir: number;
  phase: number;
  alpha: number;
};

const FOG_SEEDS: FogSeed[] = (() => {
  const rnd = createRandom(7113);
  return Array.from({ length: 6 }, () => ({
    baseX: rnd() * 1.4,
    y: 0.16 + rnd() * 0.72,
    radius: 0.24 + rnd() * 0.2,
    speed: 0.55 + rnd() * 0.85,
    dir: rnd() > 0.5 ? 1 : -1,
    phase: rnd() * TAU,
    alpha: 0.38 + rnd() * 0.42,
  }));
})();

type RaySeed = {
  x: number;
  width: number;
  phase: number;
  speed: number;
};

const RAY_SEEDS: RaySeed[] = [
  { x: 0.14, width: 0.085, phase: 0.3, speed: 0.9 },
  { x: 0.32, width: 0.14, phase: 2.1, speed: 0.75 },
  { x: 0.52, width: 0.07, phase: 3.8, speed: 1.15 },
  { x: 0.7, width: 0.15, phase: 1.4, speed: 0.85 },
  { x: 0.88, width: 0.095, phase: 4.9, speed: 1.05 },
];

type Particle = {
  x: number;
  y: number;
  z: number;
  radius: number;
  rise: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  twinkleFreq: number;
  tone: 0 | 1;
  vx: number;
  vy: number;
};

const PARTICLES_DESKTOP = 92;
const PARTICLES_MOBILE = 44;

function makeParticles(): Particle[] {
  const rnd = createRandom(9001);
  return Array.from({ length: PARTICLES_DESKTOP }, () => ({
    x: rnd(),
    y: rnd(),
    z: 0.25 + rnd() * 0.75,
    radius: 0.7 + rnd() * 1.7,
    rise: 7 + rnd() * 24,
    swayAmp: 4 + rnd() * 14,
    swayFreq: 0.28 + rnd() * 0.62,
    phase: rnd() * TAU,
    twinkleFreq: 0.6 + rnd() * 1.8,
    tone: rnd() > 0.5 ? 1 : 0,
    vx: 0,
    vy: 0,
  }));
}

type FlashState = {
  start: number;
  x: number;
  y: number;
  duration: number;
};

const GRAIN_TILE = 160;

/**
 * Тайл зернистости под старую кожу: рисуется один раз и повторяется паттерном,
 * поэтому фактура не стоит покадровых вычислений.
 */
let grainTileCache: HTMLCanvasElement | null = null;

function getGrainTile(): HTMLCanvasElement | null {
  if (grainTileCache) return grainTileCache;
  const tile = document.createElement("canvas");
  tile.width = GRAIN_TILE;
  tile.height = GRAIN_TILE;
  const tileCtx = tile.getContext("2d");
  if (!tileCtx) return null;
  const image = tileCtx.createImageData(GRAIN_TILE, GRAIN_TILE);
  const rnd = createRandom(424242);
  for (let i = 0; i < image.data.length; i += 4) {
    // Светлые и тёмные крупинки с прозрачностью: на тёмном фоне дают
    // шероховатость старой кожи, не поднимая общую яркость.
    const bright = rnd() > 0.5;
    const tone = bright ? 255 : 0;
    const strength = Math.abs(rnd() - 0.5) * 2;
    image.data[i] = tone;
    image.data[i + 1] = tone;
    image.data[i + 2] = tone;
    image.data[i + 3] = Math.round(strength * 88);
  }
  tileCtx.putImageData(image, 0, 0);
  grainTileCache = tile;
  return tile;
}

export function LiveBackground({
  theme,
  interactive = true,
  className,
  style,
}: LiveBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const targetThemeRef = useRef<LiveTheme>(theme);
  const applyThemeRef = useRef<(() => void) | null>(null);

  // Смена пропа theme: в анимированном режиме цикл сам начнёт плавный переход,
  // в режиме уменьшенного движения сразу перерисуем статичный градиент.
  useEffect(() => {
    targetThemeRef.current = theme;
    applyThemeRef.current?.();
  }, [theme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduced = motionQuery.matches;

    const grainTile = getGrainTile();
    const grainPattern = grainTile
      ? ctx.createPattern(grainTile, "repeat")
      : null;

    let width = 0;
    let height = 0;
    let dpr = 1;

    const resizeCanvas = () => {
      const nextWidth = Math.max(1, window.innerWidth);
      const nextHeight = Math.max(1, window.innerHeight);
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      if (nextWidth === width && nextHeight === height && nextDpr === dpr) {
        return;
      }
      width = nextWidth;
      height = nextHeight;
      dpr = nextDpr;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (grainPattern && typeof DOMMatrix !== "undefined") {
        // Держим размер крупинки в CSS-пикселях независимо от плотности экрана.
        grainPattern.setTransform(new DOMMatrix().scale(1 / dpr));
      }
    };

    const particles = makeParticles();
    const pointer = { x: 0, y: 0, active: false };

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.active = true;
    };
    const handlePointerEnd = () => {
      pointer.active = false;
    };

    let current: Palette = PALETTES[targetThemeRef.current];
    let activeTheme: LiveTheme = targetThemeRef.current;
    let transition: {
      from: Palette;
      to: Palette;
      start: number;
    } | null = null;

    let nextFlashAt = performance.now() + 2600;
    let flash: FlashState | null = null;

    const drawBackground = (p: Palette) => {
      const gradient = ctx.createLinearGradient(0, 0, 0, height);
      gradient.addColorStop(0, rgb(p.bgTop));
      gradient.addColorStop(0.55, rgb(p.bgMid));
      gradient.addColorStop(1, rgb(p.bgBottom));
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);
    };

    const drawGrain = () => {
      if (!grainPattern) return;
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 0.6;
      ctx.fillStyle = grainPattern;
      ctx.fillRect(0, 0, width, height);
    };

    const drawGlow = (
      p: Palette,
      xRatio: number,
      yRatio: number,
      radiusRatio: number,
      color: Rgb,
      alpha: number,
    ) => {
      if (alpha <= 0.002) return;
      const cx = xRatio * width;
      const cy = yRatio * height;
      const radius = Math.max(width, height) * radiusRatio;
      const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      gradient.addColorStop(0, rgba(color, alpha));
      gradient.addColorStop(0.42, rgba(color, alpha * 0.48));
      gradient.addColorStop(0.76, rgba(color, alpha * 0.13));
      gradient.addColorStop(1, rgba(color, 0));
      ctx.fillStyle = gradient;
      ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    };

    const drawAmbient = (p: Palette, now: number) => {
      ctx.globalCompositeOperation = "lighter";
      const pulseA = 0.78 + 0.22 * Math.sin(now * 0.00042);
      const pulseB = 0.8 + 0.2 * Math.sin(now * 0.00031 + 1.9);
      drawGlow(p, p.glowAX, p.glowAY, p.glowAR, p.glowA, p.glowAAlpha * pulseA);
      drawGlow(p, p.glowBX, p.glowBY, p.glowBR, p.glowB, p.glowBAlpha * pulseB);
    };

    const drawAmbientStatic = (p: Palette) => {
      ctx.globalCompositeOperation = "lighter";
      drawGlow(p, p.glowAX, p.glowAY, p.glowAR, p.glowA, p.glowAAlpha);
      drawGlow(p, p.glowBX, p.glowBY, p.glowBR, p.glowB, p.glowBAlpha);
    };

    const drawFlash = (p: Palette, now: number) => {
      if (p.flashAlpha <= 0.004) return;
      if (now >= nextFlashAt) {
        flash = {
          start: now,
          x: 0.24 + Math.random() * 0.52,
          y: 0.72 + Math.random() * 0.3,
          duration: 850 + Math.random() * 450,
        };
        nextFlashAt = now + 3600 + Math.random() * 4800;
      }
      if (!flash) return;
      const progress = (now - flash.start) / flash.duration;
      if (progress >= 1) {
        flash = null;
        return;
      }
      const envelope =
        progress < 0.12
          ? progress / 0.12
          : Math.pow(1 - (progress - 0.12) / 0.88, 2.4);
      const span = Math.max(width, height);
      const cx = flash.x * width;
      const cy = flash.y * height;
      const alpha = p.flashAlpha * envelope;
      ctx.globalCompositeOperation = "lighter";

      const outer = span * (0.5 + 0.22 * envelope);
      const outerGradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, outer);
      outerGradient.addColorStop(0, rgba(p.flashColor, alpha * 0.55));
      outerGradient.addColorStop(0.45, rgba(p.flashColor, alpha * 0.2));
      outerGradient.addColorStop(1, rgba(p.flashColor, 0));
      ctx.fillStyle = outerGradient;
      ctx.fillRect(cx - outer, cy - outer, outer * 2, outer * 2);

      const inner = span * 0.18;
      const innerGradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, inner);
      innerGradient.addColorStop(0, rgba(p.flashColor, alpha * 0.95));
      innerGradient.addColorStop(0.35, rgba(p.flashColor, alpha * 0.35));
      innerGradient.addColorStop(1, rgba(p.flashColor, 0));
      ctx.fillStyle = innerGradient;
      ctx.fillRect(cx - inner, cy - inner, inner * 2, inner * 2);
    };

    const drawRays = (p: Palette, now: number) => {
      if (p.rayAlpha <= 0.003) return;
      const slices = 12;
      ctx.globalCompositeOperation = "lighter";
      for (const ray of RAY_SEEDS) {
        const cx =
          (ray.x + Math.sin(now * 0.00007 * ray.speed + ray.phase) * 0.022) *
          width;
        const beamWidth = ray.width * width;
        ctx.save();
        ctx.translate(cx, 0);
        ctx.rotate((0.5 - ray.x) * 0.2);
        const gradient = ctx.createLinearGradient(
          -beamWidth / 2,
          0,
          beamWidth / 2,
          0,
        );
        gradient.addColorStop(0, rgba(p.rayColor, 0));
        gradient.addColorStop(0.5, rgba(p.rayColor, 1));
        gradient.addColorStop(1, rgba(p.rayColor, 0));
        ctx.fillStyle = gradient;
        const step = (height * 1.02) / slices;
        const flicker =
          0.72 + 0.28 * Math.sin(now * 0.00055 * ray.speed + ray.phase * 1.7);
        for (let i = 0; i < slices; i++) {
          const falloff = 1 - i / slices;
          const shimmer =
            0.55 +
            0.45 * Math.sin(now * 0.0011 * ray.speed - i * 0.85 + ray.phase);
          ctx.globalAlpha =
            p.rayAlpha * flicker * falloff * falloff * (0.42 + 0.58 * shimmer);
          ctx.fillRect(-beamWidth / 2, i * step, beamWidth, step + 0.75);
        }
        ctx.restore();
      }
    };

    const drawWaves = (p: Palette, now: number) => {
      if (p.waveAlpha <= 0.003) return;
      ctx.globalCompositeOperation = "lighter";
      const layers = 3;
      for (let layer = 0; layer < layers; layer++) {
        const baseY = height * (0.66 + layer * 0.09);
        const amp = height * (0.03 + layer * 0.011);
        const freq = 0.0072 - layer * 0.0013;
        const drift =
          now * (0.00015 + layer * 0.000035) * (layer % 2 === 0 ? 1 : -1);
        const pulse = 0.55 + 0.45 * Math.sin(now * 0.0004 + layer * 1.9);
        const top = baseY - amp * 2.2;
        const bottom = baseY + height * (0.18 + layer * 0.05);
        const gradient = ctx.createLinearGradient(0, top, 0, bottom);
        gradient.addColorStop(0, rgba(p.waveColor, 0));
        gradient.addColorStop(0.32, rgba(p.waveColor, 0.65));
        gradient.addColorStop(0.7, rgba(p.waveColor, 0.22));
        gradient.addColorStop(1, rgba(p.waveColor, 0));
        ctx.fillStyle = gradient;
        ctx.globalAlpha = p.waveAlpha * pulse * (1 - layer * 0.18);
        ctx.beginPath();
        const segments = 18;
        for (let i = 0; i <= segments; i++) {
          const x = -24 + ((width + 48) * i) / segments;
          const y =
            baseY +
            Math.sin(x * freq + drift + layer * 1.3) * amp +
            Math.sin(x * freq * 2.1 - drift * 0.6 + layer) * amp * 0.32;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.lineTo(width + 24, bottom);
        ctx.lineTo(-24, bottom);
        ctx.closePath();
        ctx.fill();
      }
    };

    const drawFog = (p: Palette, now: number) => {
      if (p.fogAlpha <= 0.003) return;
      ctx.globalCompositeOperation = "lighter";
      const count = width < SMALL_SCREEN ? 4 : FOG_SEEDS.length;
      const span = Math.max(width, height);
      for (let i = 0; i < count; i++) {
        const blob = FOG_SEEDS[i];
        if (!blob) break;
        const travel = now * 0.0000075 * blob.speed * blob.dir;
        const wrapped = (((blob.baseX + travel) % 1.4) + 1.4) % 1.4;
        const cx = (wrapped - 0.2) * width;
        const cy =
          (blob.y + Math.sin(now * 0.00006 + blob.phase) * 0.035) * height;
        const radius =
          span *
          blob.radius *
          (0.92 + 0.08 * Math.sin(now * 0.00009 + blob.phase));
        const breathe = 0.7 + 0.3 * Math.sin(now * 0.00012 + blob.phase * 2);
        const alpha = p.fogAlpha * blob.alpha * breathe;
        const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
        gradient.addColorStop(0, rgba(p.fogColor, alpha));
        gradient.addColorStop(0.5, rgba(p.fogColor, alpha * 0.48));
        gradient.addColorStop(1, rgba(p.fogColor, 0));
        ctx.fillStyle = gradient;
        ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
      }
    };

    const drawStars = (p: Palette, now: number) => {
      if (p.starAlpha <= 0.004) return;
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = rgb(p.starColor);
      const count = width < SMALL_SCREEN ? 56 : STAR_SEEDS.length;
      for (let i = 0; i < count; i++) {
        const star = STAR_SEEDS[i];
        if (!star) break;
        const wave = Math.sin(now * 0.001 * star.freq + star.phase);
        ctx.globalAlpha =
          p.starAlpha * star.z * (0.28 + 0.72 * (0.5 + 0.5 * wave));
        ctx.beginPath();
        ctx.arc(
          star.x * width,
          star.y * height,
          star.size * (0.6 + 0.55 * star.z),
          0,
          TAU,
        );
        ctx.fill();
      }
    };

    const drawParticles = (p: Palette, now: number, dt: number) => {
      if (p.particleAlpha <= 0.004) return;
      ctx.globalCompositeOperation = "lighter";
      const count = width < SMALL_SCREEN ? PARTICLES_MOBILE : PARTICLES_DESKTOP;
      const fillA = rgb(p.particleA);
      const fillB = rgb(p.particleB);
      const parallaxX = pointer.active ? -(pointer.x / width - 0.5) * 22 : 0;
      const parallaxY = pointer.active ? -(pointer.y / height - 0.5) * 14 : 0;

      for (let i = 0; i < count; i++) {
        const particle = particles[i];
        if (!particle) continue;
        const px = particle.x * width;
        const py = particle.y * height;

        if (interactive && pointer.active) {
          const dx = px - pointer.x;
          const dy = py - pointer.y;
          const distSq = dx * dx + dy * dy;
          if (distSq > 0.01 && distSq < POINTER_RADIUS * POINTER_RADIUS) {
            const dist = Math.sqrt(distSq);
            const force = (1 - dist / POINTER_RADIUS) * 95 * particle.z;
            particle.vx += (dx / dist) * force * dt;
            particle.vy += (dy / dist) * force * dt;
          }
        }

        const damping = Math.exp(-2.6 * dt);
        particle.vx *= damping;
        particle.vy *= damping;

        const sway =
          Math.sin(now * 0.001 * particle.swayFreq + particle.phase) *
          particle.swayAmp;
        const lift =
          -particle.rise * (0.45 + 0.75 * particle.z) * p.particleSpeed;
        let nx = px + (sway + particle.vx) * dt;
        let ny = py + (lift + particle.vy) * dt;

        if (ny < -28) {
          ny = height + 22;
          nx = Math.random() * width;
          particle.vx = 0;
          particle.vy = 0;
        } else if (ny > height + 28) {
          ny = -22;
          nx = Math.random() * width;
          particle.vx = 0;
          particle.vy = 0;
        }
        if (nx < -28) nx = width + 22;
        else if (nx > width + 28) nx = -22;

        particle.x = nx / width;
        particle.y = ny / height;

        const drawX = nx + parallaxX * particle.z;
        const drawY = ny + parallaxY * particle.z;
        const twinkle =
          0.62 +
          0.38 *
            Math.sin(now * 0.001 * particle.twinkleFreq + particle.phase * 2.7);
        const alpha = p.particleAlpha * (0.32 + 0.68 * particle.z) * twinkle;
        const radius = particle.radius * (0.5 + 0.7 * particle.z);

        ctx.fillStyle = particle.tone === 0 ? fillA : fillB;
        ctx.globalAlpha = alpha * 0.2;
        ctx.beginPath();
        ctx.arc(drawX, drawY, radius * 2.7, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(drawX, drawY, radius, 0, TAU);
        ctx.fill();
      }
    };

    const drawVignette = (p: Palette) => {
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      const cx = width / 2;
      const cy = height * 0.46;
      const inner = Math.min(width, height) * 0.28;
      const outer = Math.max(width, height) * 0.78;
      const gradient = ctx.createRadialGradient(cx, cy, inner, cx, cy, outer);
      gradient.addColorStop(0, "rgba(0, 0, 0, 0)");
      gradient.addColorStop(0.62, rgba([0, 0, 0], p.vignetteAlpha * 0.42));
      gradient.addColorStop(1, rgba([0, 0, 0], p.vignetteAlpha));
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);

      const edge = ctx.createLinearGradient(0, 0, 0, height);
      edge.addColorStop(0, rgba([0, 0, 0], 0.2));
      edge.addColorStop(0.16, rgba([0, 0, 0], 0));
      edge.addColorStop(0.8, rgba([0, 0, 0], 0));
      edge.addColorStop(1, rgba([0, 0, 0], 0.28));
      ctx.fillStyle = edge;
      ctx.fillRect(0, 0, width, height);
    };

    const drawAnimatedFrame = (p: Palette, now: number, dt: number) => {
      drawBackground(p);
      drawGrain();
      drawAmbient(p, now);
      drawFlash(p, now);
      drawRays(p, now);
      drawWaves(p, now);
      drawFog(p, now);
      drawStars(p, now);
      drawParticles(p, now, dt);
      drawVignette(p);
    };

    const drawStaticFrame = () => {
      const target = PALETTES[targetThemeRef.current];
      current = target;
      activeTheme = targetThemeRef.current;
      transition = null;
      drawBackground(target);
      drawGrain();
      drawAmbientStatic(target);
      drawVignette(target);
    };

    let rafId = 0;
    let lastTime = 0;

    const tick = (now: number) => {
      if (reduced || document.hidden) {
        rafId = 0;
        return;
      }
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const target = targetThemeRef.current;
      if (target !== activeTheme) {
        activeTheme = target;
        transition = { from: current, to: PALETTES[target], start: now };
      }
      if (transition) {
        const raw = Math.min(
          1,
          Math.max(0, (now - transition.start) / THEME_TRANSITION_MS),
        );
        const eased = raw * raw * (3 - 2 * raw);
        current = lerpPalette(transition.from, transition.to, eased);
        if (raw >= 1) {
          current = transition.to;
          transition = null;
        }
      }
      drawAnimatedFrame(current, now, dt);
    };

    const startLoop = () => {
      if (rafId !== 0 || reduced || document.hidden) return;
      lastTime = performance.now();
      rafId = requestAnimationFrame(tick);
    };

    const stopLoop = () => {
      if (rafId !== 0) cancelAnimationFrame(rafId);
      rafId = 0;
    };

    let resizeTimer: number | undefined;
    const handleResize = () => {
      if (resizeTimer !== undefined) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        resizeTimer = undefined;
        resizeCanvas();
        if (reduced) drawStaticFrame();
      }, 120);
    };

    const handleVisibility = () => {
      if (document.hidden) {
        stopLoop();
      } else if (!reduced) {
        startLoop();
      }
    };

    const handleMotionChange = () => {
      reduced = motionQuery.matches;
      if (reduced) {
        stopLoop();
        drawStaticFrame();
      } else {
        startLoop();
      }
    };

    const handleThemeChange = () => {
      if (reduced) drawStaticFrame();
    };

    resizeCanvas();

    if (interactive) {
      window.addEventListener("pointermove", handlePointerMove, {
        passive: true,
      });
      window.addEventListener("blur", handlePointerEnd);
      document.documentElement.addEventListener(
        "pointerleave",
        handlePointerEnd,
      );
    }
    window.addEventListener("resize", handleResize, { passive: true });
    document.addEventListener("visibilitychange", handleVisibility);
    motionQuery.addEventListener("change", handleMotionChange);
    applyThemeRef.current = handleThemeChange;

    if (reduced) {
      drawStaticFrame();
    } else {
      drawAnimatedFrame(current, performance.now(), 0);
      startLoop();
    }

    return () => {
      stopLoop();
      if (resizeTimer !== undefined) window.clearTimeout(resizeTimer);
      window.removeEventListener("resize", handleResize);
      document.removeEventListener("visibilitychange", handleVisibility);
      motionQuery.removeEventListener("change", handleMotionChange);
      if (interactive) {
        window.removeEventListener("pointermove", handlePointerMove);
        window.removeEventListener("blur", handlePointerEnd);
        document.documentElement.removeEventListener(
          "pointerleave",
          handlePointerEnd,
        );
      }
      if (applyThemeRef.current === handleThemeChange) {
        applyThemeRef.current = null;
      }
    };
  }, [interactive]);

  const canvasStyle: CSSProperties = {
    position: "fixed",
    inset: 0,
    width: "100%",
    height: "100%",
    zIndex: -1,
    pointerEvents: "none",
    ...style,
  };

  return (
    <canvas
      ref={canvasRef}
      className={className ? `live-background ${className}` : "live-background"}
      style={canvasStyle}
      aria-hidden="true"
      data-live-theme={theme}
    />
  );
}
