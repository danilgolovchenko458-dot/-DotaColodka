"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  MUSIC_STORAGE_KEY,
  musicToggleText,
  readMusicEnabled,
  saveMusicEnabled,
} from "../../game/battle-music";

const listeners = new Set<() => void>();

function emitMusicChange(): void {
  for (const listener of listeners) listener();
}

function subscribeMusic(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === MUSIC_STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function getMusicSnapshot(): boolean {
  return readMusicEnabled();
}

function getMusicServerSnapshot(): boolean {
  return true;
}

/**
 * Выбор музыки из localStorage с безопасным первым рендером на сервере
 * (до гидратации показывается значение по умолчанию — «вкл»).
 */
export function useMusicPreference(): readonly [
  boolean,
  (next: boolean) => void,
] {
  const enabled = useSyncExternalStore(
    subscribeMusic,
    getMusicSnapshot,
    getMusicServerSnapshot,
  );
  const setEnabled = useCallback((next: boolean) => {
    saveMusicEnabled(next);
    emitMusicChange();
  }, []);
  return [enabled, setEnabled] as const;
}

/** Кнопка-переключатель боевой музыки в шапке меню и экрана партии. */
export function MusicToggle({
  enabled,
  onToggle,
}: {
  enabled: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      className="btn-ghost btn-music"
      aria-pressed={enabled}
      aria-label={
        enabled ? "Выключить боевую музыку" : "Включить боевую музыку"
      }
      title={
        enabled
          ? "Боевая музыка включена — нажмите, чтобы выключить"
          : "Боевая музыка выключена — нажмите, чтобы включить"
      }
      onClick={onToggle}
    >
      <span className="music-note" aria-hidden="true">
        {musicToggleText(enabled)}
      </span>
    </button>
  );
}
