/** Готовый звук перелистываемой страницы (WAV, public/sound). */
export const PAGE_FLIP_SOUND_URL = "/sound/page-flip.wav";

let flipAudio: HTMLAudioElement | null = null;

/**
 * Короткое шуршание перелистываемой страницы: заранее подготовленный
 * HTMLAudioElement с файлом ассета. Если браузер не даёт проиграть звук
 * (нет Audio или автозапуск запрещён), переворот остаётся без звука.
 */
export function playPageFlipSound(): void {
  if (typeof Audio === "undefined") return;
  try {
    if (!flipAudio) {
      flipAudio = new Audio(PAGE_FLIP_SOUND_URL);
      flipAudio.preload = "auto";
      flipAudio.volume = 0.85;
    }
    const audio = flipAudio;
    try {
      audio.currentTime = 0;
    } catch {
      // до загрузки метаданных время сбросить нельзя
    }
    const started = audio.play();
    if (started && typeof started.catch === "function") {
      started.catch(() => {});
    }
  } catch {
    // звук недоступен — лист всё равно переворачивается
  }
}
