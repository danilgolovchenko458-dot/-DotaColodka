import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CARDS } from "../src/game/cards";

describe("лор карт", () => {
  it("у всех 56 карт есть короткий непустой и уникальный лор", () => {
    expect(CARDS).toHaveLength(56);
    expect(CARDS.filter((card) => card.kind === "hero")).toHaveLength(46);
    expect(CARDS.filter((card) => card.kind !== "hero")).toHaveLength(10);
    expect(new Set(CARDS.map((card) => card.lore)).size).toBe(CARDS.length);
    for (const card of CARDS) {
      const lore = card.lore.trim();
      expect(lore, `пустой лор у ${card.id}`).not.toBe("");
      expect(
        lore.length,
        `слишком короткий лор у ${card.id}`,
      ).toBeGreaterThanOrEqual(80);
      expect(
        lore.length,
        `слишком длинный лор у ${card.id}`,
      ).toBeLessThanOrEqual(240);
      expect(card.lore, `лор с угловыми скобками у ${card.id}`).not.toMatch(
        /[<>]/,
      );
    }
  });

  it("лор новых героев раскрывает их характер и сторону", () => {
    const adam = CARDS.find((card) => card.id === "adam");
    const queen = CARDS.find((card) => card.id === "queen-of-passion");
    expect(adam?.lore).toContain("Адам");
    expect(adam?.lore).toMatch(/туман/i);
    expect(adam?.lore).toMatch(/павш/i);
    expect(queen?.lore).toContain("Королева Страсти");
    expect(queen?.lore).toMatch(/Свет/);
    expect(queen?.lore).toMatch(/крик/i);
  });

  it("лор морозных карт раскрывает их суть: колдуны Даннуола у Света и некромантия древнего дракона у Тьмы", () => {
    const spike = CARDS.find((card) => card.id === "radiant-frost");
    const storm = CARDS.find((card) => card.id === "dire-frost");
    expect(spike?.lore).toMatch(/сильн/i);
    expect(spike?.lore).toMatch(/заклинани/i);
    expect(spike?.lore).toContain("колдунов Даннуола");
    expect(storm?.lore).toMatch(/некромант/i);
    expect(storm?.lore).toMatch(/древн/i);
    expect(storm?.lore).toMatch(/дракон/i);
    expect(storm?.lore).toMatch(/льд/i);
    expect(storm?.lore).toMatch(/павш|мертв|мёртв/i);
  });

  it("у особых карт обеих сторон есть свой лор, и он различается между сторонами", () => {
    const specials = CARDS.filter((card) => card.kind !== "hero");
    for (const card of specials.filter((item) => item.side === "radiant")) {
      const mirror = specials.find(
        (item) =>
          item.side === "dire" &&
          item.kind === card.kind &&
          item.row === card.row,
      );
      expect(mirror, `нет пары у ${card.id}`).toBeTruthy();
      expect(mirror?.lore).not.toBe(card.lore);
    }
  });

  it("лор показывается в крупном просмотре под правилом, стили содержат блок лора", () => {
    const zoom = readFileSync(
      join(process.cwd(), "src", "components", "game", "card-zoom.tsx"),
      "utf8",
    );
    expect(zoom).toContain("def.lore");
    expect(zoom).toContain("cz-lore");
    expect(zoom).toContain("<h3>Лор</h3>");
    expect(zoom.indexOf("cz-rule")).toBeLessThan(zoom.indexOf("cz-lore"));

    const css = readFileSync(
      join(process.cwd(), "src", "app", "globals.css"),
      "utf8",
    );
    expect(css).toContain(".cz-lore");
    expect(css).toContain(".cz-lore p");

    const menu = readFileSync(
      join(process.cwd(), "src", "components", "game", "game-menu.tsx"),
      "utf8",
    );
    expect(menu).toContain("лор и правило");
  });
});
