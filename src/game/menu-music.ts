/**
 * Музыка меню: готовый трек владельца (`public/music/menu.mp3`) играет по кругу
 * только в меню-книге. Звук живёт в HTMLAudioElement: пауза при уходе в бой
 * сохраняет позицию, возврат в меню продолжает с того же места. Если браузер
 * не даёт запустить звук до жеста, запуск ждёт первого pointerdown или keydown;
 * ошибки воспроизведения гасятся молча. Во время реплики героя музыка
 * приглушается до 35%, а в бою её нет.
 */

export const MENU_MUSIC_SRC = "/music/menu.mp3";
export const MENU_MUSIC_STORAGE_KEY = "game1.menu-music";
export const MENU_MUSIC_VOLUME = 0.55;
export const MENU_MUSIC_DUCK_LEVEL = 0.35;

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
    return musicPreferenceFrom(
      window.localStorage.getItem(MENU_MUSIC_STORAGE_KEY),
    );
  } catch {
    return true;
  }
}

/** Сохраняет выбор музыки между заходами; при недоступном хранилище молчит. */
export function saveMusicEnabled(enabled: boolean): void {
  try {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(
      MENU_MUSIC_STORAGE_KEY,
      musicPreferenceValue(enabled),
    );
  } catch {
    // приватный режим или запрет хранилища — просто не запоминаем выбор
  }
}

let menuAudio: HTMLAudioElement | null = null;
let shouldPlay = false;
let ducked = false;
let retryArmed = false;

function targetVolume(): number {
  return ducked ? MENU_MUSIC_VOLUME * MENU_MUSIC_DUCK_LEVEL : MENU_MUSIC_VOLUME;
}

function applyVolume(audio: HTMLAudioElement): void {
  try {
    audio.volume = targetVolume();
  } catch {
    // громкость — необязательная роскошь
  }
}

function audioFor(): HTMLAudioElement | null {
  if (menuAudio) return menuAudio;
  if (typeof Audio === "undefined") return null;
  try {
    const audio = new Audio(MENU_MUSIC_SRC);
    audio.loop = true;
    audio.preload = "auto";
    applyVolume(audio);
    menuAudio = audio;
    return audio;
  } catch {
    return null;
  }
}

function onGesture(): void {
  if (!shouldPlay) {
    disarmGestureRetry();
    return;
  }
  const audio = audioFor();
  if (!audio) {
    disarmGestureRetry();
    return;
  }
  tryPlay(audio);
}

function armGestureRetry(): void {
  if (retryArmed || typeof window === "undefined") return;
  retryArmed = true;
  window.addEventListener("pointerdown", onGesture, true);
  window.addEventListener("keydown", onGesture, true);
}

function disarmGestureRetry(): void {
  if (!retryArmed || typeof window === "undefined") return;
  retryArmed = false;
  window.removeEventListener("pointerdown", onGesture, true);
  window.removeEventListener("keydown", onGesture, true);
}

function tryPlay(audio: HTMLAudioElement): void {
  try {
    const started = audio.play();
    if (started && typeof started.then === "function") {
      started.then(
        () => {
          if (menuAudio === audio && shouldPlay) disarmGestureRetry();
        },
        () => {
          if (menuAudio === audio && shouldPlay) armGestureRetry();
        },
      );
    } else {
      disarmGestureRetry();
    }
  } catch {
    armGestureRetry();
  }
}

/**
 * Запускает (или продолжает с места паузы) музыку меню; до жеста ждёт первый ввод.
 * Сверяется с сохранённым выбором: при `off` плеер не создаётся, поэтому
 * серверное «вкл» до гидратации не запускает трек у выключившего его игрока.
 */
export function startMenuMusic(): void {
  if (typeof window === "undefined") return;
  if (!readMusicEnabled()) {
    stopMenuMusic();
    return;
  }
  const audio = audioFor();
  shouldPlay = true;
  if (!audio) return;
  applyVolume(audio);
  tryPlay(audio);
}

/** Ставит музыку меню на паузу, сохраняя позицию для возврата из боя. */
export function stopMenuMusic(): void {
  shouldPlay = false;
  disarmGestureRetry();
  if (!menuAudio) return;
  try {
    menuAudio.pause();
  } catch {
    // без звука меню продолжает работать
  }
}

/** Приглушает музыку меню под реплику героя (true) и возвращает громкость после неё (false). */
export function duckMenuMusic(active: boolean): void {
  ducked = active;
  if (menuAudio) applyVolume(menuAudio);
}
