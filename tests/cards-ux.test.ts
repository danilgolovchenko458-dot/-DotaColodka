import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CARDS } from "../src/game/cards";
import { isCardZoomHotkey, isEditableTarget } from "../src/game/hotkeys";
import { HERO_VOICE_IDS, heroVoiceUrl } from "../src/game/voice";

describe("реплики героев", () => {
  const SILENT_NEW_HEROES = [
    "adam",
    "queen-of-passion",
    "anti-mage",
    "faceless-void",
    "child-of-aisrak",
    "rebel-knight",
    "demon-of-shadow",
    "terrorblade",
    "magnotaur",
  ];

  it("у 44 из 53 героев есть свой mp3 в public/voice, новые герои и особые карты молчат", () => {
    const heroes = CARDS.filter((card) => card.kind === "hero");
    const specials = CARDS.filter((card) => card.kind !== "hero");
    const voicedHeroes = heroes.filter(
      (card) => !SILENT_NEW_HEROES.includes(card.id),
    );
    expect(heroes).toHaveLength(53);
    expect(voicedHeroes).toHaveLength(44);
    expect(HERO_VOICE_IDS).toHaveLength(44);
    expect([...HERO_VOICE_IDS].sort()).toEqual(
      voicedHeroes.map((card) => card.id).sort(),
    );
    for (const card of voicedHeroes) {
      expect(heroVoiceUrl(card.id)).toBe(`/voice/${card.id}.mp3`);
      const file = join(process.cwd(), "public", "voice", `${card.id}.mp3`);
      expect(existsSync(file), `нет реплики для ${card.id}`).toBe(true);
      const bytes = readFileSync(file);
      expect(bytes.length, `пустая реплика для ${card.id}`).toBeGreaterThan(
        1000,
      );
    }
    const silentCards = [
      ...specials,
      ...heroes.filter((card) => SILENT_NEW_HEROES.includes(card.id)),
    ];
    for (const card of silentCards) {
      expect(heroVoiceUrl(card.id)).toBeNull();
      const file = join(process.cwd(), "public", "voice", `${card.id}.mp3`);
      expect(existsSync(file), `лишняя реплика для ${card.id}`).toBe(false);
    }
    for (const id of SILENT_NEW_HEROES) {
      expect(HERO_VOICE_IDS).not.toContain(id);
      expect(heroVoiceUrl(id)).toBeNull();
    }
    expect(HERO_VOICE_IDS).toContain("juggernaut");
    expect(heroVoiceUrl("juggernaut")).toBe("/voice/juggernaut.mp3");
    expect(heroVoiceUrl("no-such-card")).toBeNull();
  });

  it("в public/voice лежат только mp3 44 озвученных героев из каталога", () => {
    const files = readdirSync(join(process.cwd(), "public", "voice")).sort();
    expect(files).toEqual([...HERO_VOICE_IDS].map((id) => `${id}.mp3`).sort());
    expect(files).toHaveLength(44);
  });
});

describe("горячая клавиша Q", () => {
  it("срабатывает на Q в английской и русской раскладке", () => {
    expect(isCardZoomHotkey({ key: "q", code: "KeyQ" })).toBe(true);
    expect(isCardZoomHotkey({ key: "Q", code: "KeyQ" })).toBe(true);
    expect(isCardZoomHotkey({ key: "й", code: "KeyQ" })).toBe(true);
    expect(isCardZoomHotkey({ key: "й" })).toBe(true);
  });

  it("не срабатывает на другие клавиши, модификаторы, автоповтор и поля ввода", () => {
    expect(isCardZoomHotkey({ key: "w", code: "KeyW" })).toBe(false);
    expect(isCardZoomHotkey({ key: "Escape", code: "Escape" })).toBe(false);
    expect(
      isCardZoomHotkey({ key: "q", code: "KeyQ" }, { ctrlKey: true }),
    ).toBe(false);
    expect(
      isCardZoomHotkey({ key: "q", code: "KeyQ" }, { metaKey: true }),
    ).toBe(false);
    expect(isCardZoomHotkey({ key: "q", code: "KeyQ" }, { altKey: true })).toBe(
      false,
    );
    expect(isCardZoomHotkey({ key: "q", code: "KeyQ" }, { repeat: true })).toBe(
      false,
    );
    expect(
      isCardZoomHotkey({ key: "q", code: "KeyQ" }, { editable: true }),
    ).toBe(false);
  });

  it("распознаёт поля ввода и редактируемые области", () => {
    expect(isEditableTarget(null)).toBe(false);
    expect(isEditableTarget({ tagName: "DIV" } as unknown as EventTarget)).toBe(
      false,
    );
    for (const tagName of ["INPUT", "textarea", "select"]) {
      expect(isEditableTarget({ tagName } as unknown as EventTarget)).toBe(
        true,
      );
    }
    expect(
      isEditableTarget({
        tagName: "div",
        isContentEditable: true,
      } as unknown as EventTarget),
    ).toBe(true);
  });
});

describe("плотные текстуры рядов и просмотр карты", () => {
  it("текстуры Тьмы и Света лежат в public/table как webp", () => {
    for (const name of ["dire-rows.webp", "radiant-rows.webp"]) {
      const file = join(process.cwd(), "public", "table", name);
      expect(existsSync(file), `нет текстуры ${name}`).toBe(true);
      const bytes = readFileSync(file);
      expect(bytes.subarray(0, 4).toString("ascii")).toBe("RIFF");
      expect(bytes.subarray(8, 12).toString("ascii")).toBe("WEBP");
      expect(bytes.length, `слишком лёгкая текстура ${name}`).toBeGreaterThan(
        50_000,
      );
    }
  });

  it("стили подключают обе текстуры, непрозрачные плашки и крупный просмотр", () => {
    const css = readFileSync(
      join(process.cwd(), "src", "app", "globals.css"),
      "utf8",
    );
    expect(css).toContain('url("/table/dire-rows.webp")');
    expect(css).toContain('url("/table/radiant-rows.webp")');
    expect(css).toContain(".table-half--dire");
    expect(css).toContain(".table-half--radiant");
    expect(css).toContain("backdrop-filter: none;");
    expect(css).toContain(".card-zoom");
  });
});

describe("очки силы и игровой шрифт", () => {
  it("сила ряда — в круглом медальоне у эмблемы, общая сила стороны остаётся в панели", () => {
    const board = readFileSync(
      join(process.cwd(), "src", "components", "game", "game-board.tsx"),
      "utf8",
    );
    expect(board).toContain("rowPower");
    expect(board).toContain("row-score");
    expect(board).toContain("Сила ряда");
    expect(board).toContain("table-score");
    expect(board).toContain("Общая сила");

    const css = readFileSync(
      join(process.cwd(), "src", "app", "globals.css"),
      "utf8",
    );
    expect(css).toContain(".row-score");
  });

  it("игровые шрифты Russo One и Play лежат локально и подключены без внешней сети", () => {
    const css = readFileSync(
      join(process.cwd(), "src", "app", "globals.css"),
      "utf8",
    );
    expect(css).toContain('font-family: "Russo One";');
    expect(css).toContain('font-family: "Play";');
    expect(css).toMatch(/--font-display:\s*"Russo One"/);
    expect(css).toMatch(/--font-body:\s*"Play"/);
    expect(css).not.toMatch(/fonts\.(googleapis|gstatic)\.com/);
    expect(css).not.toMatch(/@import\s+url\(/);

    const fontsDir = join(process.cwd(), "public", "fonts");
    const referenced = [...css.matchAll(/url\("\/fonts\/([^"]+)"\)/g)].map(
      (match) => match[1],
    );
    expect(referenced.length).toBeGreaterThanOrEqual(6);
    for (const name of referenced) {
      const file = join(fontsDir, name);
      expect(existsSync(file), `нет шрифта ${name}`).toBe(true);
      const bytes = readFileSync(file);
      expect(bytes.subarray(0, 4).toString("ascii")).toBe("wOF2");
    }
    expect(existsSync(join(fontsDir, "OFL-RussoOne.txt"))).toBe(true);
    expect(existsSync(join(fontsDir, "OFL-Play.txt"))).toBe(true);
  });
});
