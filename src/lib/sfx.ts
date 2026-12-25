type SfxName = "grab" | "drop" | "land" | "pass" | "draw";

const FILES: Partial<Record<SfxName, string>> = {
  grab: "/sound/page-flip.wav",
  draw: "/sound/card-draw.mp3",
  drop: "/sound/card-place.mp3",
  land: "/sound/card-place.mp3", // отскок можно на тот же файл, или позже отдельный
  // pass: "/sound/card-pass.mp3", // пока нет файла — оставляем синтез
};

const VOLUME: Record<SfxName, number> = {
  grab: 0.35,
  drop: 0.7,
  land: 0.5,
  pass: 0.55,
  draw: 0.6,
};

// кэш Audio-объектов, чтобы не пересоздавать на каждый клик
const audioCache = new Map<SfxName, HTMLAudioElement>();
// для браузеров, которые любят «разблокировать» звук только после жеста
const unlocked = new Set<SfxName>();

const lastAt: Record<SfxName, number> = {
  grab: 0,
  drop: 0,
  land: 0,
  pass: 0,
  draw: 0,
};

function getAudio(name: SfxName): HTMLAudioElement | null {
  const src = FILES[name];
  if (!src || typeof window === "undefined") return null;
  let el = audioCache.get(name);
  if (!el) {
    el = new Audio(src);
    el.preload = "auto";
    audioCache.set(name, el);
  }
  return el;
}

// --- fallback синтез, как раньше ---
let ctx: AudioContext | null = null;
function getCtx() {
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function synth(name: SfxName) {
  const c = getCtx();
  const now = c.currentTime;
  const g = c.createGain();
  g.gain.value = VOLUME[name] * 0.4;
  g.connect(c.destination);

  if (name === "drop" || name === "land") {
    const osc = c.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(name === "drop" ? 140 : 180, now);
    osc.frequency.exponentialRampToValueAtTime(70, now + 0.12);
    const env = c.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(1, now + 0.005);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(env).connect(g);
    osc.start(now);
    osc.stop(now + 0.18);
  } else {
    const buf = c.createBuffer(
      1,
      Math.floor(c.sampleRate * 0.12),
      c.sampleRate,
    );
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = name === "pass" ? 500 : 1800;
    filter.Q.value = 0.8;
    src.connect(filter).connect(g);
    src.start(now);
  }
}

export function playSfx(name: SfxName) {
  if (typeof window === "undefined") return;

  // анти-спам
  const nowMs = performance.now();
  const gap = name === "grab" || name === "draw" ? 70 : 25;
  if (nowMs - lastAt[name] < gap) return;
  lastAt[name] = nowMs;

  const el = getAudio(name);
  if (el) {
    try {
      el.currentTime = 0;
      el.volume = VOLUME[name];
      const p = el.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => {
          // если браузер не дал проиграть — тихий синтез-fallback
          if (!unlocked.has(name)) {
            unlocked.add(name);
            try {
              synth(name);
            } catch {
              /* ignore */
            }
          }
        });
      }
      return;
    } catch {
      // падаем в синтез
    }
  }
  try {
    synth(name);
  } catch {
    /* ignore */
  }
}

/** Прогрев: вызвать один раз после первого клика пользователя,
 *  чтобы браузер разрешил Audio до первого действия. */
export function warmSfx() {
  if (typeof window === "undefined") return;
  (["grab", "draw", "drop"] as const).forEach((name) => {
    const el = getAudio(name);
    if (el) {
      el.load();
    }
  });
}
