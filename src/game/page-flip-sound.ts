let audioContext: AudioContext | null = null;

type AudioContextWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

/**
 * Короткое шуршание перелистываемой страницы: буфер шума с затуханием,
 * полосовой фильтр и мягкая огибающая. Файл ассета не нужен; если Web Audio
 * недоступен или контекст не запускается, звук просто молчит.
 */
export function playPageFlipSound(): void {
  if (typeof window === "undefined") return;
  try {
    const Ctor =
      window.AudioContext ?? (window as AudioContextWindow).webkitAudioContext;
    if (!Ctor) return;
    audioContext = audioContext ?? new Ctor();
    const ctx = audioContext;
    if (ctx.state === "suspended") void ctx.resume().catch(() => {});

    const duration = 0.42;
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i += 1) {
      const t = i / sampleCount;
      const decay = Math.pow(1 - t, 1.6);
      samples[i] = (Math.random() * 2 - 1) * decay * 0.6;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(2200, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(
      900,
      ctx.currentTime + duration,
    );
    filter.Q.value = 0.9;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.28, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();
  } catch {
    // Web Audio недоступен — переворот остаётся без звука.
  }
}
