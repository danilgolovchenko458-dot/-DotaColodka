import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { weatherArt } from "../src/game/cards";

const root = process.cwd();

function read(relativePath: string): string {
  return readFileSync(join(root, relativePath), "utf8");
}

const WEATHER_ART_IDS = [
  "dire-fog",
  "dire-rain",
  "radiant-fog",
  "radiant-rain",
  "radiant-frost",
  "dire-frost",
  "radiant-clear",
  "dire-clear",
];

describe("рамка карт и погодные арты", () => {
  it("внутренней рамы .card-frame нет ни в разметке, ни в компонентах, ни в CSS, ни в ассетах", () => {
    expect(
      existsSync(join(root, "src", "components", "game", "card-frame.tsx")),
    ).toBe(false);
    for (const file of [
      "hs-card-frame.png",
      "hs-card-frame.svg",
      "card-frame.svg",
    ]) {
      expect(existsSync(join(root, "public", "frames", file))).toBe(false);
    }

    const board = read("src/components/game/game-board.tsx");
    const menu = read("src/components/game/game-menu.tsx");
    const zoom = read("src/components/game/card-zoom.tsx");
    for (const [name, source] of [
      ["board", board],
      ["menu", menu],
      ["zoom", zoom],
    ]) {
      expect(source, `${name} ссылается на card-frame`).not.toContain(
        "card-frame",
      );
      expect(source, `${name} ссылается на CardFrame`).not.toContain(
        "CardFrame",
      );
    }

    const css = read("src/app/globals.css");
    expect(css).not.toContain(".card-frame");
    expect(css).not.toContain("card-frame-w");
    expect(css).not.toContain("hs-card-frame");
    expect(css).not.toContain("card-frame.svg");
    expect(css).not.toContain(".hand-card::after");
  });

  it("внешние рамки, свечения, самоцветы, ленты имён и орнаменты интерфейса сохранены", () => {
    const css = read("src/app/globals.css");
    expect(css).toContain(".hand-card {");
    expect(css).toContain("border: 1px solid #6b5736;");
    expect(css).toContain("box-shadow:");
    expect(css).toContain(".hand-card::before");
    expect(css).toContain(".pick-card::after");
    expect(css).toContain(".pick-card--special.pick-card--art {");
    expect(css).toContain("border: 0;");
    expect(css).toContain("clip-path: polygon(");
    expect(css).toContain("--gem-core");
    expect(css).toContain("--gem-mid");
    expect(css).toContain("--gem-edge");
    expect(css).toContain(".hand-card .hc-name::before");
    expect(css).toContain(".unit-card .unit-ability");
    expect(css).toContain('url("/frames/panel-frame.svg")');

    for (const file of ["panel-frame.svg", "divider.svg", "stars.svg"]) {
      expect(existsSync(join(root, "public", "frames", file))).toBe(true);
    }
  });

  it("у карт одна внешняя рамка 2px #c9a86c, псевдоэлементы-рамки отключены, движения только transform/opacity", () => {
    const css = read("src/app/globals.css");
    const marker = "Канон карт 2026-12-27: одна внешняя рамка 2px #c9a86c";
    const start = css.lastIndexOf(marker);
    const end = css.indexOf("Меню-книга на всю ширину: одна колонка", start);
    expect(start).toBeGreaterThan(0);
    expect(end).toBeGreaterThan(start);
    const block = css.slice(start, end);
    const flat = block.replace(/\s+/g, " ");

    expect(flat).toContain(
      ".pick-card, .beast-card, .game-page--battle .hand-card, .game-page--battle .battle-table .unit-card, .card-zoom { border: 2px solid #c9a86c !important; }",
    );
    expect(flat).toContain(
      "transition: transform 0.16s ease, opacity 0.16s ease !important;",
    );
    for (const pseudo of [
      ".game-page--battle .hand-slot::after",
      ".game-page--battle .hand-slot:hover::after",
      '.game-page--battle .hand-slot[data-selected="true"]::after',
      ".game-page--battle .hand-slot .hand-card::before",
      ".game-page--battle .battle-table .unit-card::before",
      ".pick-card::after",
      ".beast-card::after",
    ]) {
      expect(flat).toContain(pseudo);
    }
    expect(flat).toContain(
      "content: none !important; display: none !important;",
    );
    expect(flat).toContain("min-height: 2.75rem;");
    expect(flat).toContain("@media (prefers-reduced-motion: reduce) {");
    expect(flat).toContain(
      "animation: none !important; transition: none !important;",
    );
    const pulseStart = css.indexOf("@keyframes crystal-pulse");
    expect(pulseStart).toBeGreaterThan(0);
    const pulseEnd = css.indexOf("@keyframes", pulseStart + 10);
    const pulse = css.slice(pulseStart, pulseEnd);
    expect(pulse).toContain("opacity: 1;");
    expect(pulse).toContain("opacity: 0.72;");
    expect(pulse).not.toContain("box-shadow");
  });

  it("все восемь особых карт везде используют чистые -full.jpeg без старой карточной рамы", () => {
    const files = readdirSync(join(root, "public", "weather"));
    expect(files.filter((file) => file.endsWith(".jpg"))).toEqual([]);
    for (const id of WEATHER_ART_IDS) {
      expect(weatherArt(id)).toBe(`/weather/${id}-full.jpeg`);
      expect(files).toContain(`${id}-full.jpeg`);
    }
    expect(weatherArt("juggernaut")).toBeNull();

    const board = read("src/components/game/game-board.tsx");
    expect(board).toContain("weatherArt(id)");
    expect(board).toContain("-full.jpeg");
    expect(board).not.toMatch(/\/weather\/\$\{[^}]+\}\.jpg/);
    expect(board).not.toMatch(/weatherCardId\(row, (?:source|side)\)\}\.jpg/);

    const menu = read("src/components/game/game-menu.tsx");
    expect(menu).toContain("weatherArt(card.id)");
    expect(menu).not.toContain("/weather/");
  });
});
