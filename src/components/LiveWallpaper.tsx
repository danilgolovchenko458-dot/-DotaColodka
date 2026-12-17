"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { LiveBackground, type LiveTheme } from "./LiveBackground";

export type LiveWallpaperProps = {
  /** Тема тонировки обоев: `light` — Свет, `dark` — Тьма, `neutral` — до выбора стороны. */
  theme: LiveTheme;
};

const WALLPAPER_VIDEO = "/wallpaper/rubick-loop.mp4";
const WALLPAPER_POSTER = "/wallpaper/rubick-poster.jpg";
const CANVAS_RELEASE_MS = 950;
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void): () => void {
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function getReducedMotion(): boolean {
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

/**
 * Живые обои экранов игры: зацикленное видео Rubick с постером, виньеткой и
 * тонировкой выбранной стороны. Пока видео грузится или если оно не заиграло,
 * под ним остаётся запасной canvas-фон; после запуска canvas снимается.
 */
export function LiveWallpaper({ theme }: LiveWallpaperProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoReady, setVideoReady] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [canvasReleased, setCanvasReleased] = useState(false);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotion,
    () => false,
  );

  // Слушаем события видео; автовоспроизведение могло начаться до гидратации.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = true;

    const handlePlaying = () => {
      setVideoReady(true);
      setVideoFailed(false);
    };
    const handleError = () => {
      setVideoReady(false);
      setVideoFailed(true);
      setCanvasReleased(false);
    };

    video.addEventListener("playing", handlePlaying);
    video.addEventListener("error", handleError);

    const syncTimer = window.setTimeout(() => {
      if (video.error) {
        handleError();
        return;
      }
      if (!video.paused && video.readyState >= 2) handlePlaying();
    }, 0);

    return () => {
      window.clearTimeout(syncTimer);
      video.removeEventListener("playing", handlePlaying);
      video.removeEventListener("error", handleError);
    };
  }, []);

  // Пауза при уменьшенном движении и в скрытой вкладке, возврат при показе.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const syncPlayback = () => {
      if (reducedMotion || videoFailed || document.hidden) {
        video.pause();
        return;
      }
      const attempt = video.play();
      if (attempt) attempt.catch(() => {});
    };

    syncPlayback();
    document.addEventListener("visibilitychange", syncPlayback);
    return () => document.removeEventListener("visibilitychange", syncPlayback);
  }, [reducedMotion, videoFailed]);

  // Даём видео плавно проявиться поверх canvas и снимаем canvas после перехода.
  useEffect(() => {
    if (!videoReady) return;
    const timer = window.setTimeout(
      () => setCanvasReleased(true),
      CANVAS_RELEASE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [videoReady]);

  const showCanvas = !reducedMotion && !canvasReleased;

  return (
    <div
      className="live-wallpaper"
      data-live-theme={theme}
      data-video-ready={videoReady ? "true" : "false"}
      data-video-failed={videoFailed ? "true" : "false"}
      aria-hidden="true"
    >
      {showCanvas ? <LiveBackground theme={theme} /> : null}
      <video
        ref={videoRef}
        className="live-wallpaper__video"
        src={WALLPAPER_VIDEO}
        poster={WALLPAPER_POSTER}
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        tabIndex={-1}
        disablePictureInPicture
        aria-hidden="true"
      />
      <img
        className="live-wallpaper__poster"
        src={WALLPAPER_POSTER}
        alt=""
        draggable={false}
      />
      <div className="live-wallpaper__veil" />
      <div
        className="live-wallpaper__tint live-wallpaper__tint--light"
        data-active={theme === "light" ? "true" : "false"}
      />
      <div
        className="live-wallpaper__tint live-wallpaper__tint--dark"
        data-active={theme === "dark" ? "true" : "false"}
      />
      <div
        className="live-wallpaper__tint live-wallpaper__tint--neutral"
        data-active={theme === "neutral" ? "true" : "false"}
      />
    </div>
  );
}
