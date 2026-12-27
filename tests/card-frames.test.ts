import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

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

  it("CardFrame — отдельный некликабельный слой в руке, на поле и в коллекции", () => {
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

    // Крупный просмотр по Q показывает чистый полноформатный арт без общей рамы.
    const zoom = read("src/components/game/card-zoom.tsx");
    expect(zoom).not.toContain('from "./card-frame"');
    expect(zoom).not.toContain("<CardFrame />");
  });

  it("стили рисуют раму готовым PNG через border-image и масштабируют её под каждую форму карты", () => {
    const css = read("src/app/globals.css");
    const png = readFileSync(
      join(root, "public", "frames", "hs-card-frame.png"),
    );
    expect(png.subarray(1, 4).toString("ascii")).toBe("PNG");
    expect(png.readUInt32BE(16)).toBe(384);
    expect(png.readUInt32BE(20)).toBe(384);
    expect(css).toContain('url("/frames/hs-card-frame.png")');
    expect(css).toContain("128 fill / var(--card-frame-w)");
    expect(css).not.toContain('url("/frames/hs-card-frame.svg")');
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
  });

  it("внутренняя рама скрыта у карт руки и поля во всех состояниях, а в коллекции меню остаётся", () => {
    const css = read("src/app/globals.css");
    const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(
      ([, selector, body]) => ({ selector, body }),
    );
    const isHandOrFieldFrame = (part: string) =>
      /\.(hand-card|unit-card|hand-slot)\b[^,{]*\.card-frame/.test(part);
    const cardFrameSelectors = rules.flatMap((rule) =>
      rule.selector
        .split(",")
        .filter((part) => part.includes(".card-frame"))
        .map((part) => ({ part: part.trim(), body: rule.body })),
    );

    const hideRule = css.match(
      /\.hand-card \.card-frame,\s*\.unit-card \.card-frame,[\s\S]*?\{\s*display: none !important;\s*\}/,
    );
    expect(
      hideRule,
      "нет правила, скрывающего .card-frame у руки и поля",
    ).not.toBeNull();
    expect(css).toMatch(/\.hand-slot\[data-selected="true"\] \.card-frame/);
    expect(css).toMatch(/\.hand-card:hover \.card-frame/);
    expect(css).toMatch(/\.unit-card:hover \.card-frame/);

    const handFieldRules = cardFrameSelectors.filter(({ part }) =>
      isHandOrFieldFrame(part),
    );
    expect(handFieldRules.length).toBeGreaterThan(0);
    for (const { part, body } of handFieldRules) {
      if (/display\s*:/.test(body)) {
        expect(body, `правило ${part} не должно включать раму`).toMatch(
          /display:\s*none !important/,
        );
      }
    }
    const pickRules = cardFrameSelectors.filter(({ part }) =>
      /\.pick-card/.test(part),
    );
    expect(pickRules.length).toBeGreaterThan(0);
    for (const { body } of pickRules) {
      expect(body).not.toMatch(/display:\s*none/);
    }
    expect(css).not.toMatch(
      /\.(hand-card|unit-card)[^{,]*\.card-frame[^{}]*\{[^{}]*display:\s*(?!none)[a-z-]+/,
    );
  });
});
