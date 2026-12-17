import { CARDS } from "./cards";
import { duckBattleMusic } from "./battle-music";

/** Герои, у которых есть реплика при выборе карты (mp3 лежит в public/voice). */
export const HERO_VOICE_IDS: readonly string[] = CARDS.filter(
  (card) => card.kind === "hero",
).map((card) => card.id);

const HERO_IDS = new Set(HERO_VOICE_IDS);

/** Адрес реплики героя; у особых карт и неизвестных id реплики нет. */
export function heroVoiceUrl(defId: string): string | null {
  return HERO_IDS.has(defId) ? `/voice/${defId}.mp3` : null;
}

const cache = new Map<string, HTMLAudioElement>();
let current: HTMLAudioElement | null = null;

function audioFor(url: string): HTMLAudioElement {
  const cached = cache.get(url);
  if (cached) return cached;
  const audio = new Audio();
  audio.preload = "auto";
  audio.src = url;
  audio.volume = 0.9;
  cache.set(url, audio);
  return audio;
}

/** Заранее подгружает реплики карт в руке, чтобы первая фраза звучала без задержки. */
export function warmHeroVoice(defId: string): void {
  const url = heroVoiceUrl(defId);
  if (!url || typeof Audio === "undefined" || cache.has(url)) return;
  audioFor(url);
}

/** Останавливает текущую реплику (повторный клик по выбранной карте, пас, конец матча). */
export function stopHeroVoice(): void {
  if (!current) return;
  current.pause();
  try {
    current.currentTime = 0;
  } catch {
    // некоторые браузеры не дают сбросить время до загрузки метаданных
  }
  current = null;
  duckBattleMusic(false);
}

/**
 * Играет реплику героя. Одновременно звучит только одна фраза: новая
 * останавливает предыдущую. Возвращает true, если реплика запущена.
 */
export function playHeroVoice(defId: string): boolean {
  const url = heroVoiceUrl(defId);
  if (!url || typeof Audio === "undefined") return false;
  stopHeroVoice();
  const audio = audioFor(url);
  try {
    audio.currentTime = 0;
  } catch {
    // при первом запуске currentTime ещё нулевой
  }
  current = audio;
  const clear = () => {
    if (current === audio) {
      current = null;
      duckBattleMusic(false);
    }
  };
  audio.addEventListener("ended", clear, { once: true });
  const started = audio.play();
  duckBattleMusic(true);
  if (started && typeof started.catch === "function") {
    started.catch(clear);
  }
  return true;
}
