"use client";

import { useEffect, useRef } from "react";

type Drop = {
  x: number;
  y: number;
  depth: number;
  len: number;
  width: number;
  speed: number;
  drift: number;
  alpha: number;
};

type Splash = {
  x: number;
  lift: number;
  age: number;
  life: number;
  size: number;
};

type Cloud = {
  x: number;
  y: number;
  size: number;
  speed: number;
  alpha: number;
  dark: boolean;
};

type Mist = {
  x: number;
  y: number;
  size: number;
  speed: number;
  alpha: number;
};

type Bolt = {
  points: Array<[number, number]>;
  branch: [number, number, number, number] | null;
};

type Sprites = {
  streak: HTMLCanvasElement;
  glow: HTMLCanvasElement;
  cloud: HTMLCanvasElement;
  darkCloud: HTMLCanvasElement;
  mist: HTMLCanvasElement;
};

const TAU = Math.PI * 2;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function lerp(from: number, to: number, t: number) {
  return from + (to - from) * t;
}

function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sprite(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/** Капля: сужается к хвосту, ярче к голове, с мягким ореолом. */
function makeStreakSprite() {
  const canvas = sprite(10, 64);
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const gradient = ctx.createLinearGradient(0, 0, 0, 64);
  gradient.addColorStop(0, "rgba(210, 238, 255, 0)");
  gradient.addColorStop(0.16, "rgba(210, 238, 255, 0.35)");
  gradient.addColorStop(0.62, "rgba(236, 248, 255, 0.92)");
  gradient.addColorStop(1, "#fff");
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.moveTo(5, 0);
  ctx.lineTo(7.2, 64);
  ctx.lineTo(2.8, 64);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.78)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(5, 7);
  ctx.lineTo(5, 62);
  ctx.stroke();
  return canvas;
}

function makeGlowSprite() {
  const canvas = sprite(48, 96);
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  ctx.filter = "blur(6px)";
  const gradient = ctx.createLinearGradient(0, 0, 0, 96);
  gradient.addColorStop(0, "rgba(140, 200, 255, 0)");
  gradient.addColorStop(0.3, "rgba(150, 208, 255, 0.28)");
  gradient.addColorStop(0.8, "rgba(210, 238, 255, 0.45)");
  gradient.addColorStop(1, "rgba(220, 244, 255, 0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(18, 0, 12, 96);
  ctx.filter = "none";
  return canvas;
}

function makeCloudSprite(dark: boolean) {
  const canvas = sprite(256, 128);
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const rgb = dark ? "6, 12, 26" : "148, 190, 244";
  const gradient = ctx.createRadialGradient(128, 78, 8, 128, 78, 118);
  gradient.addColorStop(0, `rgba(${rgb}, ${dark ? 0.6 : 0.38})`);
  gradient.addColorStop(0.5, `rgba(${rgb}, ${dark ? 0.28 : 0.18})`);
  gradient.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.ellipse(128, 80, 120, 48, 0, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 0.6;
  ctx.beginPath();
  ctx.ellipse(78, 62, 58, 34, -0.12, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(174, 66, 66, 38, 0.1, 0, TAU);
  ctx.fill();
  return canvas;
}

function makeMistSprite() {
  const canvas = sprite(256, 96);
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  ctx.filter = "blur(8px)";
  const gradient = ctx.createLinearGradient(0, 0, 0, 96);
  gradient.addColorStop(0, "rgba(150, 200, 255, 0)");
  gradient.addColorStop(0.58, "rgba(164, 210, 255, 0.18)");
  gradient.addColorStop(1, "rgba(196, 228, 255, 0.34)");
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.ellipse(128, 62, 122, 42, 0, 0, TAU);
  ctx.fill();
  ctx.filter = "none";
  return canvas;
}

function makeSprites(): Sprites {
  return {
    streak: makeStreakSprite(),
    glow: makeGlowSprite(),
    cloud: makeCloudSprite(false),
    darkCloud: makeCloudSprite(true),
    mist: makeMistSprite(),
  };
}

/**
 * Ливень на ряду осады: canvas-сцена с тремя планами капель, облаками,
 * мглой, брызгами, мокрым отблеском и редкой молнией.
 *
 * Частицы строятся детерминированным сидом, canvas учитывает DPR,
 * а при reduced motion рисуется один статичный кадр.
 */
export function RainCanvas() {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sprites = makeSprites();
    let width = 1;
    let height = 1;
    let dpr = 1;
    let rng = mulberry32(0x51ed270b);
    let drops: Drop[] = [];
    let splashes: Splash[] = [];
    let clouds: Cloud[] = [];
    let mists: Mist[] = [];
    let bolt: Bolt | null = null;
    let nextFlash = 3;
    let flashStart = -100;
    let raf = 0;
    let last = 0;
    let elapsed = 0;
    let disposed = false;

    // Ветер задаёт наклон явно: дальние капли почти отвесные (≈4–5°),
    // ближние заметно круче (≈6–7°), средний план между ними — два читаемых слоя.
    const makeDrop = (depth: number): Drop => {
      const dropWidth = lerp(0.5, 4, depth) * (0.85 + rng() * 0.4);
      const slant =
        depth < 0.32
          ? 0.075 + rng() * 0.013
          : depth > 0.68
            ? 0.106 + rng() * 0.016
            : 0.088 + rng() * 0.018;
      const speed = lerp(210, 920, depth) * (0.85 + rng() * 0.35);
      const alpha =
        depth > 0.68
          ? 0.86 + rng() * 0.14
          : lerp(0.07, 0.6, depth) * (0.7 + rng() * 0.4);
      return {
        x: rng() * (width + 80) - 40,
        y: rng() * height,
        depth,
        len: lerp(7, 68, depth) * (0.8 + rng() * 0.55),
        width: dropWidth,
        speed,
        drift: -speed * slant,
        alpha,
      };
    };

    // Брызги остаются у нижней кромки: подъём не выше десятой части ряда.
    const splashLift = () => rng() * Math.min(10, height * 0.1);

    const makeSplash = (initial: boolean): Splash => {
      const life = 0.55 + rng() * 0.8;
      return {
        x: 8 + rng() * Math.max(1, width - 16),
        lift: splashLift(),
        age: initial ? rng() * life : 0,
        life,
        size: 8 + rng() * 22,
      };
    };

    const resetSplash = (splash: Splash) => {
      splash.x = 8 + rng() * Math.max(1, width - 16);
      splash.lift = splashLift();
      splash.age = 0;
      splash.life = 0.55 + rng() * 0.8;
      splash.size = 8 + rng() * 22;
    };

    const makeBolt = (): Bolt => {
      const points: Array<[number, number]> = [];
      let x = width * (0.2 + rng() * 0.6);
      let y = -4;
      points.push([x, y]);
      const steps = 5 + Math.floor(rng() * 4);
      for (let index = 0; index < steps; index += 1) {
        x += (rng() - 0.5) * width * 0.07;
        y += (height * (0.5 + rng() * 0.35)) / steps;
        points.push([x, y]);
      }
      const middle = points[2 + Math.floor(rng() * Math.max(1, steps - 2))];
      return {
        points,
        branch: middle
          ? [
              middle[0],
              middle[1],
              middle[0] + (rng() - 0.5) * width * 0.16,
              middle[1] + height * (0.12 + rng() * 0.16),
            ]
          : null,
      };
    };

    const seedScene = () => {
      rng = mulberry32(0x51ed270b);
      drops = [];
      const far = Math.round(clamp(width / 16.5, 16, 100));
      const mid = Math.round(clamp(width / 23, 14, 65));
      const near = Math.round(clamp(width / 44, 8, 34));
      for (let index = 0; index < far; index += 1) {
        drops.push(makeDrop(rng() * 0.3));
      }
      for (let index = 0; index < mid; index += 1) {
        drops.push(makeDrop(0.3 + rng() * 0.35));
      }
      for (let index = 0; index < near; index += 1) {
        drops.push(makeDrop(0.65 + rng() * 0.35));
      }
      drops.sort((a, b) => a.depth - b.depth);

      const splashCount = Math.round(clamp(width / 65, 6, 26));
      splashes = Array.from({ length: splashCount }, () => makeSplash(true));

      clouds = [];
      const cloudCount = Math.round(clamp(width / 260, 3, 7));
      for (let index = 0; index < cloudCount; index += 1) {
        const size = clamp(width * (0.18 + rng() * 0.28), 120, 560);
        clouds.push({
          x: rng() * (width + size) - size,
          y: -height * 0.12 + rng() * height * 0.58,
          size,
          speed: 3 + rng() * 10,
          alpha: 0.18 + rng() * 0.26,
          dark: index < Math.ceil(cloudCount / 2),
        });
      }

      mists = Array.from({ length: 4 }, () => {
        const size = clamp(width * (0.25 + rng() * 0.4), 100, 700);
        return {
          x: rng() * (width + size) - size,
          y: height * (0.62 + rng() * 0.25),
          size,
          speed: 4 + rng() * 12,
          alpha: 0.16 + rng() * 0.24,
        };
      });

      nextFlash = 3 + rng() * 3;
      flashStart = -100;
      bolt = null;
    };

    const drawSky = (flash: number) => {
      const base = ctx.createLinearGradient(0, 0, 0, height);
      base.addColorStop(0, "rgba(3, 7, 15, 0.78)");
      base.addColorStop(0.48, "rgba(9, 20, 40, 0.48)");
      base.addColorStop(0.82, "rgba(8, 18, 36, 0.34)");
      base.addColorStop(1, "rgba(2, 6, 14, 0.64)");
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, width, height);

      const top = ctx.createLinearGradient(0, 0, 0, height * 0.55);
      top.addColorStop(0, `rgba(112, 172, 255, ${0.14 + flash * 0.34})`);
      top.addColorStop(1, "rgba(112, 172, 255, 0)");
      ctx.fillStyle = top;
      ctx.fillRect(0, 0, width, height * 0.55);

      const bottom = ctx.createLinearGradient(0, height * 0.62, 0, height);
      bottom.addColorStop(0, "rgba(104, 166, 238, 0)");
      bottom.addColorStop(1, `rgba(118, 178, 245, ${0.1 + flash * 0.22})`);
      ctx.fillStyle = bottom;
      ctx.fillRect(0, height * 0.62, width, height * 0.38);
    };

    const drawClouds = (dt: number, flash: number, animate: boolean) => {
      for (const cloud of clouds) {
        if (animate) {
          cloud.x += cloud.speed * dt;
          if (cloud.x > width + cloud.size) cloud.x = -cloud.size;
        }
        ctx.globalCompositeOperation = cloud.dark ? "source-over" : "screen";
        ctx.globalAlpha = clamp(
          cloud.alpha * (1 + flash * 1.6),
          0,
          cloud.dark ? 0.85 : 1,
        );
        ctx.drawImage(
          cloud.dark ? sprites.darkCloud : sprites.cloud,
          cloud.x,
          cloud.y,
          cloud.size,
          cloud.size * 0.55,
        );
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    };

    const drawRain = (dt: number, animate: boolean) => {
      const gust = animate ? 1 + Math.sin(elapsed * 0.8) * 0.12 : 1;
      for (const drop of drops) {
        if (animate) {
          drop.y += drop.speed * gust * dt;
          drop.x += drop.drift * gust * dt;
          if (drop.y > height + drop.len) {
            drop.y = -drop.len - rng() * height * 0.15;
            drop.x = rng() * (width + 80) - 40;
          }
          if (drop.x < -40) drop.x += width + 80;
          if (drop.x > width + 40) drop.x -= width + 80;
        }
        // Ближний план крупнее и ярче: золотистое свечение только у него.
        const near = drop.depth > 0.66;
        const angle = Math.atan2(-drop.drift, drop.speed);
        ctx.save();
        ctx.translate(drop.x, drop.y);
        ctx.rotate(angle);
        if (near) {
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = drop.alpha * 0.46;
          ctx.drawImage(
            sprites.glow,
            -drop.width * 2.8,
            -drop.len * 0.06,
            drop.width * 5.6,
            drop.len * 1.2,
          );
        }
        ctx.globalCompositeOperation = near ? "lighter" : "source-over";
        ctx.globalAlpha = drop.alpha;
        ctx.drawImage(sprites.streak, -drop.width / 2, 0, drop.width, drop.len);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    };

    const drawMist = (t: number, dt: number, animate: boolean) => {
      ctx.globalCompositeOperation = "screen";
      for (const mist of mists) {
        if (animate) {
          mist.x += mist.speed * dt;
          if (mist.x > width + mist.size) mist.x = -mist.size;
        }
        ctx.globalAlpha =
          mist.alpha * (0.82 + 0.18 * Math.sin(t * 0.7 + mist.y));
        ctx.drawImage(
          sprites.mist,
          mist.x,
          mist.y,
          mist.size,
          mist.size * 0.28,
        );
      }
      const band = ctx.createLinearGradient(0, height * 0.68, 0, height);
      band.addColorStop(0, "rgba(126, 186, 245, 0)");
      band.addColorStop(0.62, "rgba(132, 190, 246, 0.06)");
      band.addColorStop(1, "rgba(164, 212, 255, 0.13)");
      ctx.globalAlpha = 1;
      ctx.fillStyle = band;
      ctx.fillRect(0, height * 0.62, width, height * 0.38);
      ctx.globalCompositeOperation = "source-over";
    };

    const drawSplashes = (dt: number, animate: boolean) => {
      ctx.globalCompositeOperation = "lighter";
      for (const splash of splashes) {
        if (animate) {
          splash.age += dt;
          if (splash.age > splash.life) resetSplash(splash);
        }
        const progress = clamp(splash.age / splash.life, 0, 1);
        const y = height - 3 - splash.lift;
        const fade = 1 - progress;
        const radius = 2 + splash.size * (0.15 + progress * 0.85);

        ctx.globalAlpha = fade * 0.7;
        ctx.strokeStyle = "rgba(198, 236, 255, 0.9)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(splash.x, y, radius, radius * 0.28, 0, 0, TAU);
        ctx.stroke();

        const second = clamp(
          (splash.age - splash.life * 0.18) / splash.life,
          0,
          1,
        );
        if (second > 0 && second < 1) {
          const secondRadius = 2 + splash.size * (0.1 + second * 0.55);
          ctx.globalAlpha = (1 - second) * 0.32;
          ctx.beginPath();
          ctx.ellipse(
            splash.x,
            y,
            secondRadius,
            secondRadius * 0.26,
            0,
            0,
            TAU,
          );
          ctx.stroke();
        }

        if (progress < 0.24) {
          ctx.globalAlpha = (0.24 - progress) * 3;
          ctx.fillStyle = "rgba(236, 250, 255, 0.95)";
          ctx.beginPath();
          ctx.ellipse(splash.x, y, radius * 0.24, radius * 0.1, 0, 0, TAU);
          ctx.fill();
        }

        if (progress < 0.5) {
          const spray = splash.size * 0.5 * (1 - progress * 2);
          ctx.globalAlpha = (0.5 - progress) * 1.4;
          ctx.strokeStyle = "rgba(222, 246, 255, 0.85)";
          ctx.lineWidth = 1;
          for (let index = 0; index < 3; index += 1) {
            const angle = -Math.PI / 2 + (index - 1) * 0.5;
            ctx.beginPath();
            ctx.moveTo(splash.x, y);
            ctx.lineTo(
              splash.x + Math.cos(angle) * spray,
              y + Math.sin(angle) * spray,
            );
            ctx.stroke();
          }
        }
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    };

    const drawSheen = (t: number) => {
      ctx.globalCompositeOperation = "screen";
      const band = ctx.createLinearGradient(0, height * 0.72, 0, height);
      band.addColorStop(0, "rgba(132, 190, 255, 0)");
      band.addColorStop(0.64, "rgba(132, 190, 255, 0.06)");
      band.addColorStop(1, "rgba(172, 216, 255, 0.14)");
      ctx.fillStyle = band;
      ctx.fillRect(0, height * 0.7, width, height * 0.3);

      for (let index = 0; index < 3; index += 1) {
        const x =
          width * (0.22 + index * 0.28) +
          Math.sin(t * 0.24 + index * 1.7) * width * 0.06;
        const radius = width * 0.14;
        const glow = ctx.createRadialGradient(x, height, 0, x, height, radius);
        glow.addColorStop(0, "rgba(156, 206, 255, 0.12)");
        glow.addColorStop(1, "rgba(156, 206, 255, 0)");
        ctx.fillStyle = glow;
        ctx.fillRect(x - radius, height - radius, radius * 2, radius * 2);
      }
      ctx.globalCompositeOperation = "source-over";
    };

    const getFlash = (t: number, animate: boolean) => {
      if (animate && t >= nextFlash) {
        flashStart = t;
        nextFlash = t + 6 + rng() * 5;
        bolt = makeBolt();
      }
      const age = t - flashStart;
      if (age < 0 || age > 0.55) return 0;
      if (age < 0.08) return 1 - age / 0.08;
      if (age < 0.18) return 0.3;
      if (age < 0.32) return 0.85 * (1 - (age - 0.18) / 0.14);
      return 0.25 * (1 - (age - 0.32) / 0.23);
    };

    const drawLightning = (flash: number) => {
      if (flash <= 0) return;
      ctx.globalCompositeOperation = "screen";
      ctx.fillStyle = `rgba(176, 216, 255, ${0.22 * flash})`;
      ctx.fillRect(0, 0, width, height);
      if (bolt) {
        ctx.strokeStyle = `rgba(236, 248, 255, ${0.92 * flash})`;
        ctx.lineWidth = 1.4;
        ctx.shadowColor = "rgba(150, 210, 255, 0.9)";
        ctx.shadowBlur = 10;
        ctx.beginPath();
        const [first, ...rest] = bolt.points;
        if (first) {
          ctx.moveTo(first[0], first[1]);
          for (const [x, y] of rest) ctx.lineTo(x, y);
        }
        ctx.stroke();
        if (bolt.branch) {
          ctx.beginPath();
          ctx.moveTo(bolt.branch[0], bolt.branch[1]);
          ctx.lineTo(bolt.branch[2], bolt.branch[3]);
          ctx.stroke();
        }
        ctx.shadowBlur = 0;
        ctx.strokeStyle = `rgba(140, 200, 255, ${0.22 * flash})`;
        ctx.lineWidth = 6;
        ctx.beginPath();
        if (first) {
          ctx.moveTo(first[0], first[1]);
          for (const [x, y] of rest) ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.globalCompositeOperation = "source-over";
    };

    const draw = (t: number, dt: number, animate: boolean) => {
      ctx.clearRect(0, 0, width, height);
      const flash = getFlash(t, animate);
      drawSky(flash);
      drawClouds(dt, flash, animate);
      drawRain(dt, animate);
      drawMist(t, dt, animate);
      drawSplashes(dt, animate);
      drawSheen(t);
      drawLightning(flash);
    };

    const drawStatic = () => {
      draw(0, 0, false);
    };

    const frame = (now: number) => {
      if (disposed) return;
      if (reduce.matches || document.hidden) {
        raf = 0;
        return;
      }
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      elapsed += dt;
      draw(elapsed, dt, true);
      raf = requestAnimationFrame(frame);
    };

    const start = () => {
      if (disposed || raf || reduce.matches || document.hidden) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };

    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };

    const resize = () => {
      if (disposed) return;
      const rect = host.getBoundingClientRect();
      const nextWidth = Math.round(rect.width);
      const nextHeight = Math.round(rect.height);
      if (nextWidth < 2 || nextHeight < 2) return;
      if (nextWidth === width && nextHeight === height) return;
      width = nextWidth;
      height = nextHeight;
      dpr = clamp(window.devicePixelRatio || 1, 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seedScene();
      if (reduce.matches) drawStatic();
      else start();
    };

    const onVisibility = () => {
      if (document.hidden) stop();
      else start();
    };

    const onMotion = () => {
      stop();
      if (reduce.matches) drawStatic();
      else start();
    };

    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(() => resize());
    observer?.observe(host);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);
    reduce.addEventListener("change", onMotion);

    resize();
    if (reduce.matches) drawStatic();
    else start();

    return () => {
      disposed = true;
      stop();
      observer?.disconnect();
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
      reduce.removeEventListener("change", onMotion);
    };
  }, []);

  return <canvas ref={ref} className="row-rain-canvas" aria-hidden="true" />;
}
