"use client";

import { usePathname } from "next/navigation";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { LiveWallpaper } from "./LiveWallpaper";
import type { LiveTheme } from "./LiveBackground";

type LiveThemeSetter = (theme: LiveTheme) => void;

const LiveThemeContext = createContext<LiveThemeSetter | null>(null);

/** Служебные страницы без игры: им живой фон не нужен, формы остаются читаемыми в любой теме. */
function showsLiveBackground(pathname: string | null): boolean {
  if (!pathname) return false;
  return !pathname.startsWith("/admin") && !pathname.startsWith("/login");
}

export function LiveBackgroundProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<LiveTheme>("neutral");
  const pathname = usePathname();

  return (
    <LiveThemeContext.Provider value={setTheme}>
      {showsLiveBackground(pathname) ? <LiveWallpaper theme={theme} /> : null}
      {children}
    </LiveThemeContext.Provider>
  );
}

/**
 * Экран публикует тему фона для выбранной стороны.
 * При уходе с экрана (или смене темы) возвращает нейтральную палитру.
 */
export function useLiveBackgroundTheme(theme: LiveTheme): void {
  const setTheme = useContext(LiveThemeContext);
  if (!setTheme) {
    throw new Error(
      "useLiveBackgroundTheme используется вне LiveBackgroundProvider",
    );
  }
  useEffect(() => {
    setTheme(theme);
    return () => setTheme("neutral");
  }, [setTheme, theme]);
}
