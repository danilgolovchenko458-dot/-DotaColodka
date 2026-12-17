import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  MUSIC_BARS,
  MUSIC_BEAT_SECONDS,
  MUSIC_BPM,
  MUSIC_CYCLE_SECONDS,
  MUSIC_DUCK_LEVEL,
  MUSIC_STORAGE_KEY,
  MUSIC_TOTAL_STEPS,
  duckBattleMusic,
  isBattleMusicActive,
  musicPreferenceFrom,
  musicPreferenceValue,
  musicToggleText,
  readMusicEnabled,
  saveMusicEnabled,
  startBattleMusic,
  stopBattleMusic,
} from "../src/game/battle-music";

const root = process.cwd();

function read(relativePath: string): string {
  return readFileSync(join(root, relativePath), "utf8");
}

describe("оплётка карт", () => {
  it("SVG-рама лежит в public/frames и рассчитана на 9-slice 96×96", () => {
    const file = join(root, "public", "frames", "hs-card-frame.svg");
    expect(existsSync(file)).toBe(true);
    const svg = readFileSync(file, "utf8");
    expect(svg).toContain("<svg");
    expect(svg).toContain('viewBox="0 0 96 96"');
    expect(svg).toContain('id="bronze"');
    expect(svg).toContain('id="goldRail"');
    expect(svg.match(/href="#corner"/g)).toHaveLength(4);
  });

  it("CardFrame — отдельный некликабельный слой во всех четырёх местах", () => {
    const frame = read("src/components/game/card-frame.tsx");
    expect(frame).toContain('className="card-frame"');
    expect(frame).toContain('aria-hidden="true"');

    // Рука и карты на поле.
    const board = read("src/components/game/game-board.tsx");
    expect(board).toContain('from "./card-frame"');
    expect(board.match(/<CardFrame \/>/g)).toHaveLength(2);

    // Коллекция в меню: герои и особые карты.
    const menu = read("src/components/game/game-menu.tsx");
    expect(menu).toContain('from "./card-frame"');
    expect(menu.match(/<CardFrame \/>/g)).toHaveLength(2);

    // Крупный просмотр по Q.
    const zoom = read("src/components/game/card-zoom.tsx");
    expect(zoom).toContain('from "./card-frame"');
    expect(zoom.match(/<CardFrame \/>/g)).toHaveLength(1);
  });

  it("стили рисуют раму через border-image и масштабируют её под каждую форму карты", () => {
    const css = read("src/app/globals.css");
    expect(css).toContain('url("/frames/hs-card-frame.svg")');
    expect(css).toContain("32 fill / var(--card-frame-w)");
    for (const selector of [
      ".hand-card .card-frame",
      ".unit-card .card-frame",
      ".pick-card .card-frame",
      ".pick-card--special .card-frame",
      ".card-zoom .card-frame",
    ]) {
      expect(css, `нет правила ${selector}`).toContain(selector);
    }
    expect(css).toContain("clip-path: polygon(");
    expect(css).toContain("--gem-core");
    expect(css).toContain("--gem-mid");
    expect(css).toContain("--gem-edge");
    expect(css).toContain(".hand-card .hc-name::before");
    expect(css).toContain(".unit-card .unit-ability");
    expect(css).toContain(".btn-music");
  });
});

describe("боевая музыка", () => {
  it("тема зациклена на 16 тактов в ре миноре, 102 BPM, около 38 секунд", () => {
    expect(MUSIC_BPM).toBe(102);
    expect(MUSIC_BARS).toBe(16);
    expect(MUSIC_TOTAL_STEPS).toBe(256);
    expect(MUSIC_BEAT_SECONDS).toBeCloseTo(60 / 102, 6);
    expect(MUSIC_CYCLE_SECONDS).toBeGreaterThan(35);
    expect(MUSIC_CYCLE_SECONDS).toBeLessThan(40);
    expect(MUSIC_DUCK_LEVEL).toBeCloseTo(0.35, 5);
  });

  it("выбор хранится как on/off, по умолчанию включён, подпись кнопки понятная", () => {
    expect(MUSIC_STORAGE_KEY).toBe("game1.battle-music");
    expect(musicPreferenceValue(true)).toBe("on");
    expect(musicPreferenceValue(false)).toBe("off");
    expect(musicPreferenceFrom("off")).toBe(false);
    expect(musicPreferenceFrom("on")).toBe(true);
    expect(musicPreferenceFrom(null)).toBe(true);
    expect(musicPreferenceFrom("что-то ещё")).toBe(true);
    expect(musicToggleText(true)).toBe("♪ Музыка: вкл");
    expect(musicToggleText(false)).toBe("♪ Музыка: выкл");
  });

  it("без окна музыка молчит и не бросает ошибок", () => {
    expect(readMusicEnabled()).toBe(true);
    expect(isBattleMusicActive()).toBe(false);
    expect(() => startBattleMusic()).not.toThrow();
    expect(isBattleMusicActive()).toBe(false);
    expect(() => duckBattleMusic(true)).not.toThrow();
    expect(() => duckBattleMusic(false)).not.toThrow();
    expect(() => stopBattleMusic()).not.toThrow();
    expect(() => saveMusicEnabled(false)).not.toThrow();
  });

  it("синтезатор не использует аудиофайлы и сеть", () => {
    const source = read("src/game/battle-music.ts");
    expect(source).toContain("AudioContext");
    expect(source).not.toMatch(/https?:\/\//);
    expect(source).not.toMatch(/\.mp3|\.wav|\.ogg/i);
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toMatch(/new Audio\b/);
    expect(source).not.toMatch(/<audio/i);
  });

  it("переключатель доступен с клавиатуры и сообщает состояние через aria-pressed", () => {
    const toggle = read("src/components/game/music-toggle.tsx");
    expect(toggle).toContain('type="button"');
    expect(toggle).toContain("aria-pressed={enabled}");
    expect(toggle).toContain("musicToggleText(enabled)");
    expect(toggle).toContain("MUSIC_STORAGE_KEY");
    expect(toggle).toContain("useMusicPreference");

    const menu = read("src/components/game/game-menu.tsx");
    expect(menu).toContain("<MusicToggle");
    expect(menu).toContain("useMusicPreference()");
  });

  it("музыка стартует в бою, замолкает в меню и приглушается под реплику героя", () => {
    const board = read("src/components/game/game-board.tsx");
    expect(board).toContain("<MusicToggle");
    expect(board).toContain("useMusicPreference()");
    expect(board.match(/startBattleMusic\(\)/g)?.length).toBeGreaterThanOrEqual(
      3,
    );
    expect(board.match(/stopBattleMusic\(\)/g)?.length).toBeGreaterThanOrEqual(
      3,
    );

    const voice = read("src/game/voice.ts");
    expect(voice).toContain("duckBattleMusic(true)");
    expect(voice).toContain("duckBattleMusic(false)");
    expect(voice).toContain('from "./battle-music"');
  });
});
