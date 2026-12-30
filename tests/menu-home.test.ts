import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_MENU_PROFILE,
  MENU_DIFFICULTIES,
  MENU_NEWS,
  MENU_PROFILE_STORAGE_KEY,
  MENU_STYLES,
  sanitizeMenuProfile,
} from "../src/game/menu-profile";

const root = process.cwd();
const read = (relativePath: string) =>
  readFileSync(join(root, relativePath), "utf8");

const css = read("src/app/globals.css");
const menu = read("src/components/game/game-menu.tsx");
const home = read("src/components/game/menu-home.tsx");
const backdrop = read("src/components/game/tavern-backdrop.tsx");
const profileSource = read("src/game/menu-profile.ts");

const HOME_MARKER =
  "/* ---------- Главное меню и таверна (этап 1): кадр 16:9, слои, кнопки и окна ---------- */";
const MULLIGAN_MARKER =
  "/* ---------- Замена карт перед первым боем: муллиган ---------- */";
const homeStart = css.indexOf(HOME_MARKER);
const mulliganStart = css.indexOf(MULLIGAN_MARKER, homeStart);
const homeCss =
  homeStart >= 0 && mulliganStart > homeStart
    ? css.slice(homeStart, mulliganStart)
    : "";

function block(source: string, selector: string): string {
  const start = source.indexOf(selector);
  expect(start, `нет блока ${selector}`).toBeGreaterThanOrEqual(0);
  const open = source.indexOf("{", start);
  let depth = 0;
  for (let i = open; i < source.length; i += 1) {
    if (source[i] === "{") depth += 1;
    if (source[i] === "}") {
      depth -= 1;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  throw new Error(`незакрытый блок ${selector}`);
}

function jpegSize(relativePath: string): { width: number; height: number } {
  const bytes = readFileSync(join(root, relativePath));
  let i = 2;
  while (i < bytes.length) {
    if (bytes[i] !== 0xff) {
      i += 1;
      continue;
    }
    const marker = bytes[i + 1] ?? 0;
    if (marker >= 0xc0 && marker <= 0xc3) {
      return {
        width: bytes.readUInt16BE(i + 7),
        height: bytes.readUInt16BE(i + 5),
      };
    }
    i += 2 + bytes.readUInt16BE(i + 2);
  }
  throw new Error(`не найден SOF в ${relativePath}`);
}

describe("Главное меню и таверна (этап 1)", () => {
  it("ассеты этапа: арт таверны без перекодирования, мобильный кроп 4:5, SVG-логотипы", () => {
    const tavern = join(root, "public", "menu", "tavern.jpg");
    expect(existsSync(tavern)).toBe(true);
    const hash = createHash("sha256")
      .update(readFileSync(tavern))
      .digest("hex")
      .toUpperCase();
    expect(hash).toBe(
      "E039449B7AEE5A784BB439902F8C362B8F68E001E4FE25ACF24663959E014AC6",
    );
    expect(jpegSize("public/menu/tavern.jpg")).toEqual({
      width: 2048,
      height: 1152,
    });
    expect(jpegSize("public/menu/tavern-crop.jpg")).toEqual({
      width: 922,
      height: 1152,
    });

    const logos: readonly [string, string][] = [
      ["logo-horizontal.svg", "820 200"],
      ["logo-vertical.svg", "460 470"],
      ["logo-mono-white.svg", "820 200"],
      ["logo-mono-black.svg", "820 200"],
      ["app-icon.svg", "512 512"],
      ["mark.svg", "200 200"],
    ];
    for (const [file, viewBox] of logos) {
      const path = join(root, "public", "logo", file);
      expect(existsSync(path), file).toBe(true);
      const svg = readFileSync(path, "utf8");
      expect(svg).toContain("<svg");
      expect(svg).toContain(`viewBox="0 0 ${viewBox}"`);
      expect(svg).toContain("aria-label=");
      if (!file.startsWith("mark") && !file.startsWith("app-icon")) {
        expect(svg, file).toContain("GAME 1");
      }
      expect(svg).not.toContain("<image");
    }
    const white = read("public/logo/logo-mono-white.svg");
    const black = read("public/logo/logo-mono-black.svg");
    expect(white).toContain("#ffffff");
    expect(black).toContain("#111111");
  });

  it("/play стартует с главного меню, книга открывается кнопками и возвращается домой", () => {
    expect(menu).toContain('from "./menu-home"');
    expect(menu).toContain('from "./tavern-backdrop"');
    expect(menu).toContain('from "../../game/menu-profile"');
    expect(menu).toContain("<TavernBackdrop />");
    expect(menu).toContain("<MenuHome");
    expect(menu).toContain('useState<MenuScreen>("home")');
    expect(menu).toContain('screenRef.current === "book"');
    expect(menu).toContain('setScreen("home")');
    expect(menu).toContain('setScreen("book")');
    expect(menu).toContain("menu-page--home");
    expect(menu).toContain("menu-page--book");
    expect(menu).toContain("useSyncExternalStore(");
    expect(menu).toContain("getMenuProfileSnapshot");
    expect(menu).toContain("getMenuProfileServerSnapshot");
    expect(menu).toContain("saveMenuProfile(next)");
    expect(menu).toContain("onProfileChange={changeProfile}");
    expect(menu).toContain("onOpenBook={openBook}");
    expect(menu).toContain('className="btn-ghost book-home-btn"');
    expect(menu).toContain("Главное меню");
    expect(menu).toContain("const goHome = () => {");
    expect(menu).toContain("stopHeroVoice();");
    expect(menu).toContain('if (screenRef.current === "book")');

    // Параллакс живёт только в фоне таверны, не в меню-книге.
    expect(menu).not.toContain("pointermove");
    expect(menu).not.toContain("setTilt");
    expect(menu).not.toContain("setRx");
    expect(menu).not.toContain("setRy");
  });

  it("MenuHome: логотип, шесть кнопок, профиль, стиль, вестник и четыре окна", () => {
    expect(home).toContain("/logo/logo-horizontal.svg");
    expect(home).toContain('alt="Game 1 — Партии Судьбы"');
    for (const action of [
      "play",
      "new-game",
      "collection",
      "shop",
      "settings",
      "exit",
    ]) {
      expect(home, action).toContain(`data-action="${action}"`);
    }
    expect(home).toContain('data-action="play"');
    expect(home).toContain('onClick={() => onOpenBook("deck")}');
    expect(home).toContain('onClick={() => onOpenBook("settings")}');
    expect(home.match(/onOpenBook\("deck"\)/g)?.length).toBeGreaterThanOrEqual(
      3,
    );

    expect(home).toContain("Профиль странника");
    expect(home).toContain("menu-home__wallet");
    expect(home).toContain("Уровень {profile.level}");
    expect(home).toContain("profile.gold");
    expect(home).toContain("profile.essence");
    expect(home).toContain("MENU_STYLES.map");
    expect(home).toContain("data-style-option={item.id}");
    expect(home).toContain("aria-pressed={active}");
    expect(home).toContain("Вестник перекрёстка");
    expect(home).toContain("MENU_NEWS.map");

    for (const dialog of ["new", "shop", "news", "exit"]) {
      expect(home, dialog).toContain(`dialog === "${dialog}"`);
    }
    expect(home).toContain('role="dialog"');
    expect(home).toContain('aria-modal="true"');
    expect(home).toContain('aria-labelledby="menuDialogTitle"');
    expect(home).toContain("App.exitApp()");
    expect(home).toContain('event.key === "Escape"');
    expect(home).toContain("Новая игра");
    expect(home).toContain("Начать путь");
    expect(home).toContain("Магазин / Лавка");
    expect(home).toContain("Выйти из игры?");
    expect(home).toContain("aria-label={`Профиль:");
  });

  it("профиль в localStorage: ключ, значения по умолчанию и санитизация", () => {
    expect(MENU_PROFILE_STORAGE_KEY).toBe("game1.menu-profile");
    expect(DEFAULT_MENU_PROFILE).toEqual({
      name: "Странник",
      level: 1,
      gold: 120,
      essence: 0,
      style: "forest",
      difficulty: "wanderer",
      seenPatch: "",
    });
    expect(MENU_STYLES.map((item) => item.id)).toEqual([
      "forest",
      "night",
      "gamble",
    ]);
    expect(MENU_DIFFICULTIES.map((item) => item.id)).toEqual([
      "wanderer",
      "hunter",
      "arbiter",
    ]);
    expect(MENU_NEWS).toHaveLength(3);
    for (const item of [...MENU_STYLES, ...MENU_DIFFICULTIES]) {
      expect(item.name.trim().length).toBeGreaterThan(0);
      expect(item.hint.trim().length).toBeGreaterThan(0);
    }

    expect(sanitizeMenuProfile(null)).toEqual(DEFAULT_MENU_PROFILE);
    expect(sanitizeMenuProfile("мусор")).toEqual(DEFAULT_MENU_PROFILE);

    const cleaned = sanitizeMenuProfile({
      name: "  Алиса  ",
      level: -4,
      gold: 999.6,
      essence: -10,
      style: "night",
      difficulty: "hunter",
      seenPatch: "x".repeat(80),
    });
    expect(cleaned).toEqual({
      name: "Алиса",
      level: 1,
      gold: 1000,
      essence: 0,
      style: "night",
      difficulty: "hunter",
      seenPatch: "x".repeat(40),
    });

    const longName = sanitizeMenuProfile({
      name: "я".repeat(60),
      style: "хаос",
      difficulty: "бог",
      level: 12.7,
    });
    expect(longName.name).toBe("я".repeat(24));
    expect(longName.style).toBe("forest");
    expect(longName.difficulty).toBe("wanderer");
    expect(longName.level).toBe(13);

    expect(profileSource).toContain("window.localStorage.getItem");
    expect(profileSource).toContain("window.localStorage.setItem");
    expect(profileSource).toContain("JSON.parse(raw)");
    expect(profileSource).toContain("catch {");
  });

  it("фон таверны: координатные слои, параллакс в TavernBackdrop и отключение движения", () => {
    expect(backdrop).toContain("const FLAMES");
    expect(backdrop).toContain("const GLINTS");
    expect(backdrop).toContain("const SMOKE");
    expect(backdrop).toContain("const RIMS");
    expect(backdrop.match(/id: "(left|mid|right|bottle)"/g)).toHaveLength(4);
    expect(backdrop.match(/id: "g[1-7]"/g)).toHaveLength(7);
    expect(backdrop.match(/id: "s[1-6]"/g)).toHaveLength(6);
    expect(backdrop.match(/id: "(druid|vampire|table)"/g)).toHaveLength(3);
    expect(backdrop).toContain("FLAMES.map");
    expect(backdrop).toContain("GLINTS.map");
    expect(backdrop).toContain("SMOKE.map");
    expect(backdrop).toContain("RIMS.map");
    expect(backdrop).toContain("/menu/tavern-crop.jpg");
    expect(backdrop).toContain("/menu/tavern.jpg");
    expect(backdrop).toContain(
      'media="(max-width: 760px) and (orientation: portrait)"',
    );
    expect(backdrop).toContain('window.matchMedia("(pointer: fine)")');
    expect(backdrop).toContain(
      'window.matchMedia("(prefers-reduced-motion: reduce)")',
    );
    expect(backdrop).toContain("requestAnimationFrame");
    expect(backdrop).toContain('"pointermove"');
    expect(backdrop).toContain('root.style.setProperty("--tx"');
    expect(backdrop).toContain('root.style.setProperty("--ty"');
    expect(backdrop).not.toContain("setInterval");
    expect(backdrop).toContain('className="tavern-flame__glow"');
    expect(backdrop).toContain('className="tavern-flame__body"');
    expect(backdrop).toContain('className="tavern-coin-sheen"');
    expect(backdrop).toContain('className="tavern-vignette"');
  });

  it("CSS главного меню: кадр 16:9, координаты, кроп, safe-area и компактный ландшафт", () => {
    expect(homeStart).toBeGreaterThan(0);
    expect(mulliganStart).toBeGreaterThan(homeStart);

    const frame = block(homeCss, ".tavern-frame {");
    expect(frame).toContain("width: calc(100vh * 16 / 9);");
    expect(frame).toContain("height: 100%;");
    expect(frame).toContain("translate3d(calc(var(--tx, 0) * -8px)");
    expect(frame).toContain("calc(var(--ty, 0) * -4px)");
    expect(frame).toContain("overflow: hidden;");

    expect(block(homeCss, ".tavern-backdrop {")).toContain("position: fixed;");
    expect(block(homeCss, ".tavern-flame {")).toContain(
      "left: calc(var(--x) * 1%);",
    );
    expect(block(homeCss, ".tavern-smoke {")).toContain(
      "left: calc(var(--x) * 1%);",
    );
    expect(block(homeCss, ".tavern-rim {")).toContain(
      "left: calc(var(--x) * 1%);",
    );
    expect(block(homeCss, ".tavern-glint {")).toContain(
      "left: calc(var(--x) * 1%);",
    );

    const portrait = block(
      homeCss,
      "@media (max-width: 760px) and (orientation: portrait) {",
    );
    expect(block(portrait, ".tavern-frame {")).toContain(
      "width: max(100vw, 80vh);",
    );
    expect(portrait).toContain("left: calc(var(--xm) * 1%);");
    expect(portrait).toContain("top: calc(var(--ym, var(--y)) * 1%);");
    expect(block(portrait, ".tavern-coin-sheen {")).toContain("left: 76%;");

    const page = block(homeCss, ".menu-page.menu-page--home {");
    expect(page).toContain("overflow-x: hidden;");
    expect(page).toContain("overflow-y: auto;");
    expect(block(homeCss, ".menu-home {")).toContain("var(--safe-left, 0px)");
    expect(block(homeCss, ".menu-home {")).toContain("var(--safe-right, 0px)");
    expect(block(homeCss, ".menu-home {")).toContain("var(--safe-top, 0px)");
    expect(block(homeCss, ".menu-home {")).toContain("var(--safe-bottom, 0px)");

    const btn = block(homeCss, ".menu-home__btn {");
    expect(btn).toContain("min-height: 3rem;");
    expect(homeCss).toContain("min-width: 2.75rem;");
    expect(block(homeCss, ".menu-home__style {")).toContain(
      "min-height: 2.75rem;",
    );
    expect(block(homeCss, ".menu-home__news-more {")).toContain(
      "min-height: 2.75rem;",
    );
    expect(block(homeCss, ".menu-dialog__close {")).toContain(
      "width: 2.75rem;",
    );
    expect(block(homeCss, ".book-home-btn {")).toContain(
      "min-height: 2.75rem;",
    );

    const mobile = block(homeCss, "@media (max-width: 760px) {");
    expect(block(mobile, ".menu-home {")).toContain(
      "grid-template-columns: minmax(0, 1fr);",
    );
    expect(block(mobile, ".menu-home__news-btn span {")).toContain(
      "display: none;",
    );
    expect(block(mobile, ".menu-dialog__options {")).toContain(
      "grid-template-columns: minmax(0, 1fr);",
    );

    const compact = block(
      homeCss,
      "@media (max-height: 520px) and (orientation: landscape) {",
    );
    expect(block(compact, ".menu-home__nav {")).toContain(
      "grid-template-columns: repeat(3, minmax(0, 1fr));",
    );
    expect(block(compact, ".menu-home__news {")).toContain("display: none;");
    expect(block(compact, ".menu-home__btn {")).toContain(
      "min-height: 2.75rem;",
    );
    expect(block(compact, ".menu-home__style {")).toContain(
      "min-height: 2.75rem;",
    );
    expect(block(compact, ".menu-dialog__option {")).toContain(
      "min-height: 2.75rem;",
    );
    expect(compact).not.toContain("filter:");
    expect(homeCss).not.toContain("filter:");
    expect(homeCss).not.toContain("backdrop-filter");
    expect(homeCss).not.toContain("100dvh");
  });

  it("CSS главного меню: движение только transform/opacity, reduced-motion выключает слои", () => {
    expect(homeCss).not.toContain("filter:");
    for (const match of homeCss.matchAll(/transition\s*:\s*([^;]+);/g)) {
      expect(match[1], match[1]).not.toMatch(
        /\b(?:background|border|color|box-shadow|filter|width|height|top|left|all)\b/,
      );
    }
    expect(homeCss).not.toMatch(/transition\s*:[^;{}]*(?:filter|box-shadow)/);
    expect(homeCss).not.toMatch(/animation\s*:[^;{}]*(?:filter|box-shadow)/);

    for (const name of [
      "tavern-flicker",
      "tavern-halo",
      "tavern-smoke-drift",
      "tavern-rim-breathe",
      "tavern-sheen",
      "tavern-glint",
      "menu-dialog-in",
    ]) {
      const frames = block(homeCss, `@keyframes ${name} {`);
      const properties = [...frames.matchAll(/([a-z-]+)\s*:/g)].map(
        (match) => match[1],
      );
      expect(properties.length, name).toBeGreaterThan(0);
      for (const property of properties) {
        expect(["transform", "opacity"], `${name}: ${property}`).toContain(
          property,
        );
      }
    }

    const reduced = block(homeCss, "@media (prefers-reduced-motion: reduce) {");
    expect(reduced).toContain("animation: none !important;");
    expect(reduced).toContain("transition: none !important;");
    expect(reduced).toContain(".tavern-backdrop,");
    expect(reduced).toContain(".tavern-glint {");
    expect(reduced).toContain(".menu-home *");
  });

  it("документы фиксируют этап 1 и границу плоского арта", () => {
    const doc = read("docs/menu.md");
    for (const phrase of [
      "плоский композит",
      "E039449B7AEE5A784BB439902F8C362B8F68E001E4FE25ACF24663959E014AC6",
      "tavern-crop.jpg",
      "public/logo/",
      "MenuHome",
      "TavernBackdrop",
      "game1.menu-profile",
      "prefers-reduced-motion: reduce",
    ]) {
      expect(doc, phrase).toContain(phrase);
    }
    expect(read("docs/journal.md")).toContain("⚖️ menu-tavern-stage1");
    expect(read("docs/README.md")).toContain("menu.md");
    expect(read("docs/game.md")).toContain("menu.md");
  });
});
