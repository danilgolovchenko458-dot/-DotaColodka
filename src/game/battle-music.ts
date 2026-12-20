/**
 * Боевая музыка партии: процедурный синтезатор на Web Audio API.
 *
 * Никаких аудиофайлов и сетевых запросов: тема из 16 тактов в ре миноре
 * (102 удара в минуту, около 38 секунд) собирается из осцилляторов и шумовых
 * буферов в браузере. Ноты ставятся в очередь с опережением по аудиочасам,
 * мастер проходит через компрессор, вход и выход плавные. Во время реплики
 * героя музыка приглушается, в скрытой вкладке контекст засыпает, а ошибки
 * Web Audio гасятся молча — партия без звука продолжает работать.
 */

export const MUSIC_STORAGE_KEY = "game1.battle-music";
export const MUSIC_BPM = 102;
export const MUSIC_BARS = 16;
export const MUSIC_BEATS_PER_BAR = 4;
export const MUSIC_BEAT_SECONDS = 60 / MUSIC_BPM;
export const MUSIC_STEPS_PER_BAR = 16;
export const MUSIC_TOTAL_STEPS = MUSIC_BARS * MUSIC_STEPS_PER_BAR;
export const MUSIC_STEP_SECONDS = MUSIC_BEAT_SECONDS / 4;
export const MUSIC_BAR_SECONDS = MUSIC_BEAT_SECONDS * MUSIC_BEATS_PER_BAR;
export const MUSIC_CYCLE_SECONDS = MUSIC_BAR_SECONDS * MUSIC_BARS;
export const MUSIC_LOOKAHEAD_SECONDS = 0.12;
export const MUSIC_SCHEDULER_INTERVAL_MS = 30;
export const MUSIC_DUCK_LEVEL = 0.35;
export const MUSIC_FADE_IN_SECONDS = 1.2;
export const MUSIC_FADE_OUT_SECONDS = 0.6;
const MASTER_LEVEL = 0.58;

/** Значение для localStorage: "on" или "off". */
export function musicPreferenceValue(enabled: boolean): "on" | "off" {
  return enabled ? "on" : "off";
}

/** Сохранённый выбор: всё, кроме явного "off", означает включённую музыку. */
export function musicPreferenceFrom(raw: string | null): boolean {
  return raw !== "off";
}

/** Подпись кнопки-переключателя в шапке: только иконка-нота в обоих состояниях. */
export function musicToggleText(enabled: boolean): string {
  void enabled;
  return "♪";
}

/** Включена ли музыка по сохранённому выбору (по умолчанию — да). */
export function readMusicEnabled(): boolean {
  try {
    if (typeof window === "undefined") return true;
    return musicPreferenceFrom(window.localStorage.getItem(MUSIC_STORAGE_KEY));
  } catch {
    return true;
  }
}

/** Сохраняет выбор музыки между заходами; при недоступном хранилище молчит. */
export function saveMusicEnabled(enabled: boolean): void {
  try {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(
      MUSIC_STORAGE_KEY,
      musicPreferenceValue(enabled),
    );
  } catch {
    // приватный режим или запрет хранилища — просто не запоминаем выбор
  }
}

type Chord = { bass: number; pad: readonly number[] };
type MelodyNote = readonly [step: number, length: number, midi: number];

const CHORDS_BY_BAR: readonly Chord[] = [
  { bass: 38, pad: [50, 57, 62, 65] }, // Dm
  { bass: 38, pad: [50, 57, 62, 65] }, // Dm
  { bass: 34, pad: [46, 53, 58, 62] }, // Bb
  { bass: 34, pad: [46, 53, 58, 62] }, // Bb
  { bass: 41, pad: [53, 57, 60, 65] }, // F
  { bass: 41, pad: [53, 57, 60, 65] }, // F
  { bass: 36, pad: [48, 52, 55, 60] }, // C
  { bass: 36, pad: [48, 52, 55, 60] }, // C
  { bass: 38, pad: [50, 57, 62, 65] }, // Dm
  { bass: 38, pad: [50, 57, 62, 65] }, // Dm
  { bass: 34, pad: [46, 53, 58, 62] }, // Bb
  { bass: 34, pad: [46, 53, 58, 62] }, // Bb
  { bass: 43, pad: [55, 58, 62, 67] }, // Gm
  { bass: 43, pad: [55, 58, 62, 67] }, // Gm
  { bass: 33, pad: [45, 52, 57, 61] }, // A
  { bass: 33, pad: [45, 52, 57, 61] }, // A
];

/** Восьмые ноты басового остинато: смещения в полутонах от тоники. */
const BASS_PATTERN: readonly number[] = [0, 0, 12, 0, 7, 0, 12, 7];

/** Медная мелодия: такт → ноты [шаг в 16-х, длительность, midi]. */
const MELODY: readonly (readonly MelodyNote[])[] = [
  [
    [0, 6, 62],
    [6, 2, 65],
    [8, 6, 69],
    [14, 2, 67],
  ],
  [
    [0, 4, 65],
    [4, 4, 64],
    [8, 8, 62],
  ],
  [
    [0, 6, 62],
    [6, 2, 65],
    [8, 6, 70],
    [14, 2, 69],
  ],
  [
    [0, 4, 67],
    [4, 4, 65],
    [8, 8, 62],
  ],
  [
    [0, 6, 69],
    [6, 2, 72],
    [8, 4, 69],
    [12, 4, 67],
  ],
  [
    [0, 8, 65],
    [8, 4, 67],
    [12, 4, 69],
  ],
  [
    [0, 6, 67],
    [6, 2, 64],
    [8, 4, 67],
    [12, 4, 72],
  ],
  [
    [0, 4, 72],
    [4, 4, 67],
    [8, 8, 64],
  ],
  [
    [0, 6, 74],
    [6, 2, 72],
    [8, 6, 69],
    [14, 2, 65],
  ],
  [
    [0, 4, 64],
    [4, 4, 65],
    [8, 8, 62],
  ],
  [
    [0, 4, 74],
    [4, 4, 70],
    [8, 4, 65],
    [12, 4, 70],
  ],
  [
    [0, 4, 69],
    [4, 4, 67],
    [8, 8, 65],
  ],
  [
    [0, 6, 67],
    [6, 2, 70],
    [8, 6, 74],
    [14, 2, 72],
  ],
  [
    [0, 4, 70],
    [4, 4, 69],
    [8, 8, 67],
  ],
  [
    [0, 4, 69],
    [4, 4, 73],
    [8, 4, 76],
    [12, 4, 73],
  ],
  [
    [0, 6, 76],
    [6, 2, 73],
    [8, 4, 69],
    [12, 4, 73],
  ],
];

function midiToFreq(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

type MusicGraph = {
  ctx: AudioContext;
  dry: GainNode;
  reverbSend: GainNode;
  duck: GainNode;
  master: GainNode;
  noise: AudioBuffer;
};

let graph: MusicGraph | null = null;
let shouldPlay = false;
let ducked = false;
let stepIndex = 0;
let nextStepTime = 0;
let schedulerTimer: ReturnType<typeof setInterval> | null = null;
let stopTimer: ReturnType<typeof setTimeout> | null = null;
let visibilityBound = false;
let gestureArmed = false;

function buildNoiseBuffer(ctx: AudioContext): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * 1.6));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

function buildImpulse(ctx: AudioContext): AudioBuffer {
  const seconds = 1.9;
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel += 1) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < length; i += 1) {
      const decay = (1 - i / length) ** 2.7;
      data[i] = (Math.random() * 2 - 1) * decay;
    }
  }
  return buffer;
}

function createGraph(): MusicGraph | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext;
  if (typeof Ctor !== "function") return null;
  const ctx = new Ctor();

  const dry = ctx.createGain();
  dry.gain.value = 1;

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -15;
  compressor.knee.value = 16;
  compressor.ratio.value = 3.5;
  compressor.attack.value = 0.008;
  compressor.release.value = 0.24;

  const convolver = ctx.createConvolver();
  convolver.buffer = buildImpulse(ctx);

  const reverbSend = ctx.createGain();
  reverbSend.gain.value = 1;

  const wet = ctx.createGain();
  wet.gain.value = 0.55;

  const duck = ctx.createGain();
  duck.gain.value = ducked ? MUSIC_DUCK_LEVEL : 1;

  const master = ctx.createGain();
  master.gain.value = 0;

  dry.connect(compressor);
  compressor.connect(duck);
  reverbSend.connect(convolver);
  convolver.connect(wet);
  wet.connect(duck);
  duck.connect(master);
  master.connect(ctx.destination);

  return {
    ctx,
    dry,
    reverbSend,
    duck,
    master,
    noise: buildNoiseBuffer(ctx),
  };
}

/** Подключает голос к сухому миксу и посылу на ревербератор. */
function route(g: MusicGraph, out: AudioNode, send: number): void {
  out.connect(g.dry);
  if (send > 0) {
    const sendGain = g.ctx.createGain();
    sendGain.gain.value = send;
    out.connect(sendGain);
    sendGain.connect(g.reverbSend);
  }
}

function safeTime(ctx: AudioContext, time: number): number {
  return Math.max(time, ctx.currentTime + 0.004);
}

function playBass(
  g: MusicGraph,
  rawTime: number,
  midi: number,
  duration: number,
  velocity: number,
): void {
  const ctx = g.ctx;
  const t = safeTime(ctx, rawTime);
  const freq = midiToFreq(midi);

  const saw = ctx.createOscillator();
  saw.type = "sawtooth";
  saw.frequency.setValueAtTime(freq, t);
  saw.detune.setValueAtTime(-4, t);

  const body = ctx.createOscillator();
  body.type = "triangle";
  body.frequency.setValueAtTime(freq, t);
  body.detune.setValueAtTime(5, t);

  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.Q.value = 1.3;
  filter.frequency.setValueAtTime(540, t);
  filter.frequency.exponentialRampToValueAtTime(
    230,
    t + Math.min(0.3, Math.max(0.08, duration)),
  );

  const gain = ctx.createGain();
  const peak = 0.2 * velocity;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(peak, t + 0.018);
  gain.gain.exponentialRampToValueAtTime(peak * 0.72, t + 0.1);
  gain.gain.setValueAtTime(peak * 0.72, t + Math.max(0.1, duration));
  gain.gain.exponentialRampToValueAtTime(
    0.0001,
    t + Math.max(0.1, duration) + 0.08,
  );

  saw.connect(filter);
  body.connect(filter);
  filter.connect(gain);
  route(g, gain, 0.1);

  const end = t + Math.max(0.1, duration) + 0.1;
  saw.start(t);
  body.start(t);
  saw.stop(end);
  body.stop(end);
}

function playPad(
  g: MusicGraph,
  rawTime: number,
  tones: readonly number[],
  duration: number,
): void {
  const ctx = g.ctx;
  const t = safeTime(ctx, rawTime);
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(820, t);
  filter.Q.value = 0.6;

  const bus = ctx.createGain();
  bus.gain.setValueAtTime(0.0001, t);
  bus.gain.linearRampToValueAtTime(1, t + 0.5);
  bus.gain.setValueAtTime(1, t + Math.max(0.6, duration - 0.05));
  bus.gain.linearRampToValueAtTime(0.0001, t + duration + 0.62);

  filter.connect(bus);
  route(g, bus, 0.55);

  const end = t + duration + 0.7;
  tones.forEach((midi, index) => {
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(midiToFreq(midi), t);
    osc.detune.setValueAtTime(index % 2 === 0 ? -5 : 5, t);
    const toneGain = ctx.createGain();
    toneGain.gain.value = 0.026;
    osc.connect(toneGain);
    toneGain.connect(filter);
    osc.start(t);
    osc.stop(end);
  });
}

function playBrass(
  g: MusicGraph,
  rawTime: number,
  midi: number,
  duration: number,
  velocity: number,
): void {
  const ctx = g.ctx;
  const t = safeTime(ctx, rawTime);
  const freq = midiToFreq(midi);
  const hold = Math.max(0.1, duration * 0.92);

  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.Q.value = 0.9;
  filter.frequency.setValueAtTime(560, t);
  filter.frequency.linearRampToValueAtTime(2100, t + 0.07);
  filter.frequency.exponentialRampToValueAtTime(1250, t + hold + 0.08);

  const gain = ctx.createGain();
  const peak = 0.115 * velocity;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(peak, t + 0.045);
  gain.gain.exponentialRampToValueAtTime(peak * 0.72, t + 0.16);
  gain.gain.setValueAtTime(peak * 0.72, t + hold);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + hold + 0.11);

  filter.connect(gain);
  route(g, gain, 0.46);

  const end = t + hold + 0.14;
  for (const detune of [-5, 5]) {
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(freq, t);
    osc.detune.setValueAtTime(detune, t);
    osc.connect(filter);
    osc.start(t);
    osc.stop(end);
  }
}

function playTaiko(g: MusicGraph, rawTime: number, velocity: number): void {
  const ctx = g.ctx;
  const t = safeTime(ctx, rawTime);

  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(118, t);
  osc.frequency.exponentialRampToValueAtTime(46, t + 0.19);

  const gain = ctx.createGain();
  const peak = 0.52 * velocity;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(peak, t + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
  osc.connect(gain);
  route(g, gain, 0.18);
  osc.start(t);
  osc.stop(t + 0.4);

  const stick = ctx.createBufferSource();
  stick.buffer = g.noise;
  const stickFilter = ctx.createBiquadFilter();
  stickFilter.type = "lowpass";
  stickFilter.frequency.value = 520;
  const stickGain = ctx.createGain();
  stickGain.gain.setValueAtTime(0.16 * velocity, t);
  stickGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
  stick.connect(stickFilter);
  stickFilter.connect(stickGain);
  route(g, stickGain, 0.12);
  stick.start(t);
  stick.stop(t + 0.08);
}

function playTom(
  g: MusicGraph,
  rawTime: number,
  velocity: number,
  fromHz: number,
): void {
  const ctx = g.ctx;
  const t = safeTime(ctx, rawTime);
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(fromHz, t);
  osc.frequency.exponentialRampToValueAtTime(fromHz * 0.58, t + 0.13);

  const gain = ctx.createGain();
  const peak = 0.34 * velocity;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(peak, t + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
  osc.connect(gain);
  route(g, gain, 0.2);
  osc.start(t);
  osc.stop(t + 0.25);
}

function playSnare(g: MusicGraph, rawTime: number, velocity: number): void {
  const ctx = g.ctx;
  const t = safeTime(ctx, rawTime);

  const noise = ctx.createBufferSource();
  noise.buffer = g.noise;
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = 1900;
  band.Q.value = 0.85;
  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.24 * velocity, t);
  noiseGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
  noise.connect(band);
  band.connect(noiseGain);
  route(g, noiseGain, 0.24);
  noise.start(t);
  noise.stop(t + 0.17);

  const body = ctx.createOscillator();
  body.type = "triangle";
  body.frequency.setValueAtTime(190, t);
  body.frequency.exponentialRampToValueAtTime(140, t + 0.07);
  const bodyGain = ctx.createGain();
  bodyGain.gain.setValueAtTime(0.11 * velocity, t);
  bodyGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
  body.connect(bodyGain);
  route(g, bodyGain, 0.1);
  body.start(t);
  body.stop(t + 0.1);
}

function playShaker(g: MusicGraph, rawTime: number, level: number): void {
  const ctx = g.ctx;
  const t = safeTime(ctx, rawTime);
  const noise = ctx.createBufferSource();
  noise.buffer = g.noise;
  const high = ctx.createBiquadFilter();
  high.type = "highpass";
  high.frequency.value = 6200;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(level, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.042);
  noise.connect(high);
  high.connect(gain);
  route(g, gain, 0.08);
  noise.start(t);
  noise.stop(t + 0.055);
}

function playCrash(g: MusicGraph, rawTime: number, velocity: number): void {
  const ctx = g.ctx;
  const t = safeTime(ctx, rawTime);
  const noise = ctx.createBufferSource();
  noise.buffer = g.noise;
  noise.loop = true;
  const high = ctx.createBiquadFilter();
  high.type = "highpass";
  high.frequency.value = 3400;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(0.14 * velocity, t + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
  noise.connect(high);
  high.connect(gain);
  route(g, gain, 0.3);
  noise.start(t);
  noise.stop(t + 1.55);
}

function scheduleStep(g: MusicGraph, step: number, time: number): void {
  const bar = Math.floor(step / MUSIC_STEPS_PER_BAR);
  const inBar = step % MUSIC_STEPS_PER_BAR;
  const chord = CHORDS_BY_BAR[bar];
  const fill = bar % 4 === 3;

  if (inBar === 0) {
    playPad(g, time, chord.pad, MUSIC_BAR_SECONDS);
    if (bar === 0 || bar === 8) {
      playCrash(g, time, bar === 0 ? 0.8 : 0.6);
    }
  }

  if (inBar % 2 === 0) {
    const eighth = inBar / 2;
    const offset = BASS_PATTERN[eighth];
    playBass(
      g,
      time,
      chord.bass + offset,
      MUSIC_STEP_SECONDS * 1.7,
      eighth === 0 ? 1 : 0.82,
    );
  }

  if (inBar === 0) playTaiko(g, time, 0.95);
  if (inBar === 6) playTaiko(g, time, 0.5);
  if (inBar === 8) playTaiko(g, time, 0.85);
  if (inBar === 11) playTaiko(g, time, 0.42);
  if (fill && inBar === 14) playTaiko(g, time, 0.65);
  if (fill && inBar === 15) playTaiko(g, time, 0.75);

  if (inBar === 4) playTom(g, time, 0.42, 170);
  if (inBar === 10) playTom(g, time, 0.34, 140);
  if (fill) {
    if (inBar === 12) playTom(g, time, 0.48, 200);
    if (inBar === 13) playTom(g, time, 0.56, 164);
    if (inBar === 14) playTom(g, time, 0.64, 128);
    if (inBar === 15) playTom(g, time, 0.72, 104);
  } else if (inBar === 12) {
    playTom(g, time, 0.4, 188);
  }

  if (inBar === 4) playSnare(g, time, 0.55);
  if (inBar === 12 && !fill) playSnare(g, time, 0.58);
  if (inBar === 7) playSnare(g, time, 0.18);
  if (fill && inBar >= 12) {
    playSnare(g, time, 0.3 + (inBar - 12) * 0.1);
  }

  if (inBar % 4 === 2) playShaker(g, time, 0.125);
  else if (inBar % 2 === 0) playShaker(g, time, 0.085);
  else playShaker(g, time, 0.05);

  for (const [startStep, lengthSteps, midi] of MELODY[bar]) {
    if (startStep !== inBar) continue;
    playBrass(
      g,
      time,
      midi,
      lengthSteps * MUSIC_STEP_SECONDS,
      bar >= 8 ? 0.94 : 0.84,
    );
  }
}

function schedulerTick(): void {
  const g = graph;
  if (!g || !shouldPlay) return;
  const ctx = g.ctx;
  if (ctx.state !== "running") return;
  try {
    while (nextStepTime < ctx.currentTime + MUSIC_LOOKAHEAD_SECONDS) {
      scheduleStep(g, stepIndex, nextStepTime);
      stepIndex = (stepIndex + 1) % MUSIC_TOTAL_STEPS;
      nextStepTime += MUSIC_STEP_SECONDS;
    }
  } catch {
    // сбой одного голоса не должен останавливать партию
  }
}

function startScheduler(): void {
  const g = graph;
  if (!g || !shouldPlay || schedulerTimer !== null) return;
  if (g.ctx.state !== "running") return;
  if (nextStepTime < g.ctx.currentTime + 0.02) {
    nextStepTime = g.ctx.currentTime + 0.06;
  }
  schedulerTimer = setInterval(schedulerTick, MUSIC_SCHEDULER_INTERVAL_MS);
  schedulerTick();
}

function stopScheduler(): void {
  if (schedulerTimer === null) return;
  clearInterval(schedulerTimer);
  schedulerTimer = null;
}

function onGestureRetry(): void {
  clearGestureRetry();
  if (shouldPlay) resumeContext();
}

function armGestureRetry(): void {
  if (gestureArmed || typeof window === "undefined") return;
  gestureArmed = true;
  window.addEventListener("pointerdown", onGestureRetry, true);
  window.addEventListener("keydown", onGestureRetry, true);
}

function clearGestureRetry(): void {
  if (!gestureArmed || typeof window === "undefined") return;
  gestureArmed = false;
  window.removeEventListener("pointerdown", onGestureRetry, true);
  window.removeEventListener("keydown", onGestureRetry, true);
}

function resumeContext(): void {
  const g = graph;
  if (!g) return;
  try {
    if (g.ctx.state === "running") {
      clearGestureRetry();
      startScheduler();
      return;
    }
    const attempt = g.ctx.resume();
    if (attempt && typeof attempt.then === "function") {
      attempt
        .then(() => {
          if (graph !== g || !shouldPlay) return;
          clearGestureRetry();
          startScheduler();
        })
        .catch(() => {
          if (graph === g && shouldPlay) armGestureRetry();
        });
    } else if (shouldPlay) {
      startScheduler();
    }
  } catch {
    armGestureRetry();
  }
}

function onVisibilityChange(): void {
  if (typeof document === "undefined" || !graph) return;
  try {
    if (document.visibilityState === "hidden") {
      stopScheduler();
      void graph.ctx.suspend().catch(() => undefined);
    } else if (shouldPlay) {
      resumeContext();
    }
  } catch {
    // видимость не должна ломать музыку
  }
}

function bindVisibility(): void {
  if (visibilityBound || typeof document === "undefined") return;
  visibilityBound = true;
  document.addEventListener("visibilitychange", onVisibilityChange);
}

function fadeMaster(g: MusicGraph, target: number, seconds: number): void {
  const now = g.ctx.currentTime;
  const param = g.master.gain;
  param.cancelScheduledValues(now);
  param.setValueAtTime(Math.max(0.0001, param.value), now);
  param.linearRampToValueAtTime(target, now + seconds);
}

/** Запускает боевую музыку (или продолжает уже звучащую) по жесту пользователя. */
export function startBattleMusic(): void {
  if (typeof window === "undefined") return;
  try {
    if (!graph) {
      graph = createGraph();
      if (!graph) return;
    }
    const g = graph;
    bindVisibility();

    if (stopTimer !== null) {
      clearTimeout(stopTimer);
      stopTimer = null;
    }

    const freshStart = !shouldPlay;
    shouldPlay = true;

    if (freshStart) {
      stepIndex = 0;
      nextStepTime = g.ctx.currentTime + 0.06;
      fadeMaster(g, MASTER_LEVEL, MUSIC_FADE_IN_SECONDS);
      const now = g.ctx.currentTime;
      const duckParam = g.duck.gain;
      duckParam.cancelScheduledValues(now);
      duckParam.setValueAtTime(ducked ? MUSIC_DUCK_LEVEL : 1, now);
    }

    if (g.ctx.state === "running") {
      clearGestureRetry();
      startScheduler();
    } else {
      resumeContext();
    }
  } catch {
    // без звука партия продолжает работать
  }
}

/** Останавливает боевую музыку с плавным затуханием; контекст закрывается после паузы. */
export function stopBattleMusic(): void {
  shouldPlay = false;
  stopScheduler();
  clearGestureRetry();
  const g = graph;
  if (!g) return;
  try {
    if (stopTimer !== null) clearTimeout(stopTimer);
    fadeMaster(g, 0, MUSIC_FADE_OUT_SECONDS);
    stopTimer = setTimeout(
      () => {
        stopTimer = null;
        if (shouldPlay || graph !== g) return;
        graph = null;
        try {
          void g.ctx.close().catch(() => undefined);
        } catch {
          // контекст уже закрыт
        }
      },
      MUSIC_FADE_OUT_SECONDS * 1000 + 90,
    );
  } catch {
    graph = null;
    try {
      void g.ctx.close().catch(() => undefined);
    } catch {
      // контекст уже закрыт
    }
  }
}

/** Приглушает музыку под реплику героя (true) и возвращает громкость после неё (false). */
export function duckBattleMusic(active: boolean): void {
  ducked = active;
  const g = graph;
  if (!g || !shouldPlay) return;
  try {
    const now = g.ctx.currentTime;
    const param = g.duck.gain;
    const target = active ? MUSIC_DUCK_LEVEL : 1;
    param.cancelScheduledValues(now);
    param.setValueAtTime(param.value, now);
    param.linearRampToValueAtTime(target, now + (active ? 0.18 : 0.36));
  } catch {
    // приглушение — необязательная роскошь
  }
}

/** Идёт ли сейчас музыка (контекст создан и запуск запрошен). */
export function isBattleMusicActive(): boolean {
  return shouldPlay && graph !== null;
}
