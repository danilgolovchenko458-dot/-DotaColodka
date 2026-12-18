import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const read = (relativePath: string) =>
  readFileSync(join(root, relativePath), "utf8");

const css = read("src/app/globals.css");
const board = read("src/components/game/game-board.tsx");

const MARKER =
  "/* ---------- Полноэкранный стол строго сверху: рама, крупные ряды и плоские карты ---------- */";
const sectionStart = css.indexOf(MARKER);
const section = sectionStart >= 0 ? css.slice(sectionStart) : "";

/** Возвращает блок от маркера до парной закрывающей скобки. */
function block(source: string, marker: string): string {
  const start = source.indexOf(marker);
  expect(start, `нет блока ${marker}`).toBeGreaterThanOrEqual(0);
  const open = source.indexOf("{", start);
  let depth = 0;
  for (let i = open; i < source.length; i += 1) {
    if (source[i] === "{") depth += 1;
    if (source[i] === "}") {
      depth -= 1;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  throw new Error(`незакрытый блок ${marker}`);
}

/** Возвращает тело функции компонента от `function name(` до парной скобки. */
function fnBlock(source: string, name: string): string {
  const start = source.indexOf(`function ${name}(`);
  expect(start, `нет функции ${name}`).toBeGreaterThanOrEqual(0);
  const bodyOpen = source.indexOf(") {", start);
  expect(bodyOpen, `нет тела функции ${name}`).toBeGreaterThanOrEqual(0);
  let depth = 0;
  for (let i = bodyOpen + 2; i < source.length; i += 1) {
    if (source[i] === "{") depth += 1;
    if (source[i] === "}") {
      depth -= 1;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  throw new Error(`незакрытая функция ${name}`);
}

describe("Полноэкранный стол строго сверху", () => {
  const desktop = block(section, "@media (min-width: 761px)");
  const medium = block(
    section,
    "@media (min-width: 761px) and (max-width: 1900px)",
  );
  const narrow = block(
    section,
    "@media (min-width: 761px) and (max-width: 1120px)",
  );
  const mobile = block(section, "@media (max-width: 760px)");
  const reduced = block(section, "@media (prefers-reduced-motion: reduce)");

  it("TableShell — только декоративная рама без интерактива", () => {
    expect(sectionStart).toBeGreaterThanOrEqual(0);
    expect(board).toContain(
      'className="game-page game-page--battle relative flex min-h-screen flex-col text-zinc-100"',
    );

    const tableStart = board.indexOf('<section className="battle-table"');
    const shellStart = board.indexOf("<TableShell />");
    expect(tableStart).toBeGreaterThanOrEqual(0);
    expect(shellStart).toBeGreaterThan(tableStart);
    expect(shellStart).toBeLessThan(board.indexOf("<TableHalf", shellStart));

    const shell = fnBlock(board, "TableShell");
    expect(shell).toContain('className="table-frame"');
    expect(shell).toContain('aria-hidden="true"');
    expect(shell).not.toContain("table-rim");
    expect(shell).not.toContain("table-edge");
    expect(shell).not.toMatch(/onClick|onKey|<button|<a\b|tabIndex|role=/);
  });

  it("стол занимает весь экран без перспективы, наклона и толщины", () => {
    expect(section).not.toMatch(
      /rotateX|rotateY|translateZ|preserve-3d|table-edge|table-rim|table-settle/,
    );

    const page = block(desktop, ".game-page.game-page--battle {");
    expect(page).toContain("height: 100vh;");
    expect(page).toContain("height: 100dvh;");
    expect(page).toContain("min-height: 0;");
    expect(page).toContain("overflow: hidden;");
    expect(page).toMatch(
      /--hand-reserve:\s*calc\(\s*max\(clamp\(9\.5rem, 21vh, 15rem\), \(100vw - 124px\) \* 0\.1071429\) \+ 3\.25rem\s*\);/,
    );

    const header = block(desktop, ".game-page--battle > header {");
    expect(header).toContain("position: absolute;");
    expect(header).toContain("z-index: 40;");
    expect(header).toContain("pointer-events: none;");
    expect(block(desktop, ".game-page--battle > header > * {")).toContain(
      "pointer-events: auto;",
    );

    const wrap = block(desktop, ".game-page--battle .battle-wrap {");
    expect(wrap).toContain("max-width: none;");
    expect(wrap).toContain("padding: 0;");
    expect(wrap).toContain("perspective: none;");
    expect(wrap).toContain("flex: 1 1 0;");

    const table = block(desktop, ".game-page--battle .battle-table {");
    expect(table).toContain("--table-tilt: 0deg;");
    expect(table).toContain("--card-stand: 0deg;");
    expect(table).toContain("display: flex;");
    expect(table).toContain("flex: 1 1 0;");
    expect(table).toContain("width: 100%;");
    expect(table).toContain("max-width: none;");
    expect(table).toContain("border: 0;");
    expect(table).toContain("transform: none;");
    expect(table).toContain("transform-style: flat;");
    expect(table).toContain("animation: none;");
    expect(table).toMatch(
      /padding:\s*calc\(var\(--top-safe\) \+ var\(--table-frame-w\) \* 0\.4\)/,
    );
    expect(table).toMatch(
      /calc\(var\(--hand-reserve\) \+ var\(--table-frame-w\) \* 0\.3\)/,
    );
  });

  it("по краю экрана — плоская деревянно-бронзовая рама из inset-слоёв", () => {
    const frame = block(
      desktop,
      ".game-page--battle .battle-table > .table-frame {",
    );
    expect(frame).toContain("position: absolute;");
    expect(frame).toContain("inset: 0;");
    expect(frame).toContain("z-index: 0;");
    expect(frame).toContain("pointer-events: none;");
    expect(frame).toContain("transform: none;");
    expect(frame).toContain("inset 0 0 0 1px #070504");
    expect(frame).toContain(
      "inset 0 0 0 calc(var(--table-frame-w) * 0.45) #9a7a45",
    );
    expect(frame).toContain(
      "inset 0 0 0 calc(var(--table-frame-w) * 0.72) #150e08",
    );
    expect(frame).toContain("inset 0 0 0 var(--table-frame-w) #3a2915");
    expect(frame).toContain(
      "inset 0 0 0 calc(var(--table-frame-w) + 2px) #7a5e34",
    );
    expect(frame).toContain(
      "inset 0 0 0 calc(var(--table-frame-w) + 3px) #080604",
    );
  });

  it("половины, ряды и карты поля: градиенты сторон, свечение и плоские крупные карты", () => {
    const half = block(desktop, ".game-page--battle .table-half {");
    expect(half).toContain("display: grid;");
    expect(half).toContain("flex: 1 1 0;");
    expect(half).toContain("min-height: 0;");
    expect(half).toContain(
      "grid-template-columns: clamp(11.6rem, 14.5vw, 15.5rem) minmax(0, 1fr);",
    );

    const dire = block(section, ".game-page--battle .table-half--dire {");
    expect(dire).toContain(
      "background: linear-gradient(135deg, #2b0b3a, #5c0f2b);",
    );
    expect(dire).toContain("rgba(255, 107, 53, 0.24)");
    expect(dire).toContain("rgba(157, 78, 221, 0.2)");

    const radiant = block(
      section.slice(section.indexOf(".game-page--battle .table-half--dire {")),
      ".game-page--battle .table-half--radiant {",
    );
    expect(radiant).toContain(
      "background: linear-gradient(135deg, #103c2c, #2a6f4e);",
    );
    expect(radiant).toContain("rgba(255, 215, 0, 0.2)");

    const rowBg = block(
      section,
      ".game-page--battle .table-half .board-row .row-bg {",
    );
    expect(rowBg).toContain("position: absolute;");
    expect(rowBg).toContain("inset: 0;");
    expect(rowBg).toContain("filter: none;");
    expect(rowBg).toContain("radial-gradient(");
    expect(section).not.toContain("--row-tex");
    expect(section).not.toContain("filter: blur");
    expect(section).not.toContain("brightness(0.6)");

    const plank = block(
      desktop,
      ".game-page--battle .table-half .board-row .row-plank {",
    );
    expect(plank).toContain("display: grid;");
    expect(plank).toContain("height: 100%;");
    expect(plank).toContain("min-height: 0;");
    expect(plank).toContain("transform: none;");
    expect(plank).toContain("transform-style: flat;");

    const plankBase = block(
      section,
      ".game-page--battle .table-half .board-row .row-plank,\n.game-page--battle .table-half .board-row.board-row--weather .row-plank,",
    );
    expect(plankBase).toContain("border: 1px solid rgba(255, 215, 0, 0.35);");
    expect(plankBase).toContain("background: rgba(255, 255, 255, 0.08);");
    expect(plankBase).toContain("-webkit-backdrop-filter: none;");
    expect(plankBase).toContain("backdrop-filter: none;");

    const rows = block(desktop, ".game-page--battle .table-rows {");
    expect(rows).toContain("flex: 1 1 0;");
    expect(rows).toContain("min-height: 0;");

    const row = block(desktop, ".game-page--battle .board-row {");
    expect(row).toContain("flex: 1 1 0;");
    expect(row).toContain("min-height: 0;");

    const units = block(
      desktop,
      ".game-page--battle .battle-table .row-units {",
    );
    expect(units).toContain("height: 100%;");
    expect(units).toContain("min-height: 0;");
    expect(units).toContain("overflow-x: auto;");
    expect(units).toContain("overflow-y: hidden;");
    expect(units).toContain("perspective: none;");
    expect(units).toContain("transform: none;");

    const card = block(
      desktop,
      ".game-page--battle .battle-table .unit-card {",
    );
    expect(card).toContain("width: auto;");
    expect(card).toContain("height: calc(100% - 0.5rem);");
    expect(card).toContain("aspect-ratio: 4.15 / 5.35;");
    expect(card).toContain("transform: none;");
    expect(card).toContain("animation: unit-in-top 0.22s ease-out;");
    expect(card).not.toContain("unit-in-top 0.22s ease-out both");

    const hover = block(
      desktop,
      ".game-page--battle .battle-table .unit-card:hover,",
    );
    expect(hover).toContain("z-index: 10;");
    expect(hover).toContain("transform: scale(1.08);");
    expect(hover).toContain("filter: brightness(1.06);");
  });

  it("карты: цифра силы скрыта, полноразмерный арт под градиентом и цветная обводка по типу ряда", () => {
    const hiddenPower = block(
      section,
      ".card-power,\n.card .hex-badge,\n.game-page--battle .hand-card .hc-power,\n.game-page--battle .battle-table .unit-card .unit-power {",
    );
    expect(hiddenPower).toContain("display: none !important;");

    const art = block(
      section,
      ".game-page--battle .hand-card .hc-art,\n.game-page--battle .battle-table .unit-card .unit-art {",
    );
    expect(art).toContain("position: absolute;");
    expect(art).toContain("inset: 0;");
    expect(art).toContain("width: 100%;");
    expect(art).toContain("height: 100%;");
    expect(art).toContain("overflow: hidden;");

    const artImg = block(
      section,
      ".game-page--battle .hand-card .hc-art-img,\n.game-page--battle .battle-table .unit-card .unit-face {",
    );
    expect(artImg).toContain("position: absolute;");
    expect(artImg).toContain("inset: 0;");
    expect(artImg).toContain("object-fit: cover;");
    expect(artImg).toContain("object-position: 50% 20%;");

    const fade = block(
      section,
      ".game-page--battle .hand-card .hc-art-fade,\n.game-page--battle .battle-table .unit-card .unit-art-fade {",
    );
    expect(fade).toContain("position: absolute;");
    expect(fade).toContain("inset: 0;");
    expect(fade).toContain("rgba(10, 8, 18, 0.95) 0%");
    expect(fade).toContain("rgba(10, 8, 18, 0.35) 55%");
    expect(fade).toContain("rgba(10, 8, 18, 0.7) 100%");

    const melee = block(
      section,
      '.game-page--battle .hand-card[data-row="melee"],\n.game-page--battle .battle-table .unit-card--melee {',
    );
    expect(melee).toContain("border-color: #ff6b35;");
    const ranged = block(
      section,
      '.game-page--battle .hand-card[data-row="ranged"],\n.game-page--battle .battle-table .unit-card--ranged {',
    );
    expect(ranged).toContain("border-color: #2ec4b6;");
    const siege = block(
      section,
      '.game-page--battle .hand-card[data-row="siege"],\n.game-page--battle .battle-table .unit-card--siege {',
    );
    expect(siege).toContain("border-color: #7b2cbf;");
    const special = block(
      section,
      '.game-page--battle .hand-card[data-kind="weather"],\n.game-page--battle .hand-card[data-kind="rune"],\n.game-page--battle .hand-card[data-kind="clear"],\n.game-page--battle .hand-card[data-kind="banner"] {',
    );
    expect(special).toContain("border-color: #ffd166;");

    const badRow = block(
      section,
      ".game-page--battle .hand-card .hc-row,\n.game-page--battle .battle-table .unit-card .unit-row {",
    );
    expect(badRow).toContain("background: rgba(0, 0, 0, 0.65);");
    expect(badRow).toContain("color: #ffd166;");
    expect(badRow).toContain("font-family: var(--font-display);");

    const ability = block(
      section,
      ".game-page--battle .hand-card .hc-ability,\n.game-page--battle .hand-card .hc-kind {",
    );
    expect(ability).toContain("background: rgba(0, 0, 0, 0.65);");
    expect(ability).toContain("color: #f1f5f9;");

    const body = block(
      section,
      ".game-page--battle .hand-card .hc-body,\n.game-page--battle .battle-table .unit-card .unit-body {",
    );
    expect(body).toContain("position: absolute;");
    expect(body).toContain("bottom: 0;");
    expect(body).toContain("flex-direction: column;");

    const name = block(section, ".game-page--battle .hand-card .hc-name {");
    expect(name).toContain("color: #fff;");
    expect(name).toContain("text-shadow:");
    expect(name).toContain("-webkit-line-clamp: 2;");

    const text = block(section, ".game-page--battle .hand-card .hc-text {");
    expect(text).toContain("background: rgba(10, 8, 18, 0.72);");
    expect(text).toContain("color: #f1f5f9;");
    expect(text).toContain("text-shadow:");
    expect(text).toContain("-webkit-line-clamp: 4;");
    expect(
      block(section, ".game-page--battle .hand-card .hc-text:empty {"),
    ).toContain("display: none;");
    expect(
      block(
        section,
        ".game-page--battle .battle-table .unit-card .unit-text:empty {",
      ),
    ).toContain("display: none;");

    // Та же анатомия карты в разметке руки, hover-копии и поля.
    const handFace = fnBlock(board, "HandCardFace");
    for (const className of [
      "hc-art",
      "hc-art-img",
      "hc-art-fade",
      "hc-top",
      "hc-row",
      "hc-body",
      "hc-name",
      "hc-latin",
      "hc-text",
    ]) {
      expect(handFace, `нет класса ${className}`).toContain(className);
    }
    const boardUnit = fnBlock(board, "BoardUnit");
    for (const className of [
      "unit-art",
      "unit-face",
      "unit-art-fade",
      "unit-top",
      "unit-row",
      "unit-body",
      "unit-name",
      "unit-latin",
      "unit-text",
    ]) {
      expect(boardUnit, `нет класса ${className}`).toContain(className);
    }
    expect(board.match(/<CardFrame \/>/g)).toHaveLength(2);
  });

  it("единая панель стороны: аватарки вместо значков и стопки внутри панели", () => {
    expect(board).not.toContain("table-hand-chip");
    expect(board).not.toContain("table-rail--piles");
    expect(board).not.toContain("table-rail");

    const player = fnBlock(board, "PlayerCard");
    expect(player).toContain("table-player table-player--${side}");
    expect(player).toContain('className="table-avatar"');
    expect(player).toContain('"/table/avatar-radiant.jpg"');
    expect(player).toContain('"/table/avatar-dire.jpg"');
    expect(player).toContain("table-player-sub");
    expect(player).toContain("side-tag");
    expect(player).toContain("side-buff");
    expect(player).toContain("pass-tag");
    expect(player).toContain("table-score");
    expect(player).toContain("<PileGroup");
    expect(player).not.toContain("☀");
    expect(player).not.toContain("☾");

    for (const name of ["avatar-radiant.jpg", "avatar-dire.jpg"]) {
      const file = join(root, "public", "table", name);
      expect(existsSync(file), `нет аватарки ${name}`).toBe(true);
      const bytes = readFileSync(file);
      expect(bytes.subarray(0, 3)).toEqual(Buffer.from([0xff, 0xd8, 0xff]));
    }

    const emblem = block(section, ".game-page--battle .table-emblem {");
    expect(emblem).toContain("overflow: hidden;");
    const avatar = block(section, ".game-page--battle .table-avatar {");
    expect(avatar).toContain("width: 100%;");
    expect(avatar).toContain("height: 100%;");
    expect(avatar).toContain("object-fit: cover;");

    const panel = block(section, ".game-page--battle .table-player {");
    expect(panel).toContain("grid-template-areas:");
    expect(panel).toContain('"main score"');
    expect(panel).toContain('"piles piles"');
    const piles = block(section, ".game-page--battle .table-player .piles {");
    expect(piles).toContain("grid-area: piles;");
    expect(piles).toContain(
      "grid-template-columns: repeat(3, minmax(0, 1fr));",
    );
  });

  it("рука — сетка до 7 колонок, hover-подъём, крупная копия и окно руки", () => {
    const fan = block(section, ".game-page--battle .hand-fan {");
    expect(fan).toContain("display: grid;");
    expect(fan).toContain("grid-template-columns: repeat(7, minmax(0, 1fr));");
    expect(fan).toContain("gap: 14px;");
    expect(fan).toContain("width: 100%;");
    expect(fan).toContain("padding: 12px 20px;");
    expect(fan).toContain("pointer-events: none;");
    expect(section).not.toContain("rotate(");

    const slot = block(section, ".game-page--battle .hand-slot {");
    expect(slot).toContain("transform: none;");
    expect(slot).toContain("pointer-events: auto;");
    expect(
      block(
        section,
        ".game-page--battle .hand-slot:hover,\n.game-page--battle .hand-slot:focus-within {",
      ),
    ).toContain("transform: translateY(-16px) scale(1.04);");
    expect(
      block(
        section,
        ".game-page--battle .hand-slot:hover,\n.game-page--battle .hand-slot:focus-within {",
      ),
    ).toContain("z-index: 60;");
    expect(
      block(section, '.game-page--battle .hand-slot[data-selected="true"] {'),
    ).toContain("transform: translateY(-8px);");

    const handCard = block(
      section,
      ".game-page--battle .hand-slot .hand-card {",
    );
    expect(handCard).toContain("width: 100%;");
    expect(handCard).toContain("height: auto;");
    expect(handCard).toContain("min-height: clamp(9.5rem, 21vh, 15rem);");
    expect(handCard).toContain("aspect-ratio: 4 / 3;");
    expect(handCard).toContain("overflow: hidden;");

    const preview = block(section, ".game-page--battle .hand-preview {");
    expect(preview).toContain("position: fixed;");
    expect(preview).toContain("inset: 0;");
    expect(preview).toContain("z-index: 38;");
    expect(preview).toContain("pointer-events: none;");
    const previewCard = block(
      section,
      ".game-page--battle .hand-preview .hand-card {",
    );
    expect(previewCard).toContain("width: clamp(20rem, 27vw, 25rem);");
    expect(previewCard).toContain("height: auto;");
    expect(previewCard).toContain("min-height: 0;");
    expect(previewCard).toContain("aspect-ratio: 4 / 3;");
    expect(previewCard).toContain("pointer-events: none;");
    expect(
      block(section, ".game-page--battle .hand-preview .hc-name {"),
    ).toContain("font-size: clamp(1.15rem, 1.85vw, 1.5rem);");
    expect(block(section, ".game-page--battle .hand-preview-card {")).toContain(
      "animation: hand-preview-in 0.14s ease-out;",
    );

    const hand = block(desktop, ".game-page--battle .hand-area {");
    expect(hand).toContain("position: absolute;");
    expect(hand).toContain("left: 0;");
    expect(hand).toContain("right: 0;");
    expect(hand).toContain("bottom: 0;");
    expect(hand).toContain("z-index: 35;");
    expect(hand).toContain("pointer-events: none;");

    // Окно руки: семь видимых карт, кнопки, счётчик, колесо и автоподстановка выбранной.
    expect(board).toContain("const HAND_WINDOW = 7;");
    const handFan = fnBlock(board, "HandFan");
    expect(handFan).toContain("hand.slice(start, start + HAND_WINDOW)");
    expect(handFan).toContain("hand-window-btn");
    expect(handFan).toContain('aria-label="Предыдущие карты в руке"');
    expect(handFan).toContain('aria-label="Следующие карты в руке"');
    expect(handFan).toContain(
      "{start + 1}–{start + visible.length} из {count}",
    );
    expect(handFan).toContain("onWheel=");
    expect(handFan).toContain("shiftWindow(");
    expect(handFan).toContain("index >= bounded + HAND_WINDOW");
    expect(handFan).toContain("revealCard(");
    expect(handFan).toContain(
      'data-selected={isSelected ? "true" : undefined}',
    );
    expect(handFan).not.toContain("--angle");
    expect(handFan).not.toContain("--lift");

    const previewFn = fnBlock(board, "HandPreview");
    expect(previewFn).toContain('className="hand-preview"');
    expect(previewFn).toContain('aria-hidden="true"');
    expect(previewFn).toContain("hand-preview-card");
    expect(previewFn).toContain("<HandCardFace");
    expect(board.match(/<HandCardFace /g)).toHaveLength(2);
    expect(board).toContain('!zoom && !rulesOpen && game.phase === "playing"');
    expect(board).toContain("<HandPreview card={handPreviewCard} />");
    expect(board).toContain(
      "<RulesOverlay onClose={() => setRulesOpen(false)} />",
    );
    expect(board).toContain(
      "<CardZoom card={zoom} onClose={() => setZoom(null)} />",
    );
  });

  it("медиа-блоки: плашки не обрезаются на средних и узких столах, мобильная раскладка компактна", () => {
    const mediumRow = block(
      medium,
      ".game-page--battle .hand-fan .hand-card .hc-row {",
    );
    expect(mediumRow).toContain("max-width: calc(100% - 0.8rem);");
    const mediumTop = block(
      medium,
      ".game-page--battle .hand-fan .hand-card .hc-top {",
    );
    expect(mediumTop).toContain("right: auto;");
    expect(mediumTop).toContain("justify-content: flex-start;");
    expect(mediumTop).toContain("top: calc(");
    const mediumAbility = block(
      medium,
      ".game-page--battle .hand-fan .hand-card .hc-ability,\n  .game-page--battle .hand-fan .hand-card .hc-kind {",
    );
    expect(mediumAbility).toContain("max-width: 100%;");
    expect(
      block(narrow, ".game-page--battle .hand-fan .hand-card .hc-latin {"),
    ).toContain("font-size: clamp(0.42rem, 0.68vw, 0.55rem);");

    expect(block(mobile, ".battle-wrap {")).toContain("perspective: none;");
    const mobileTable = block(mobile, ".battle-table {");
    expect(mobileTable).toContain("--table-tilt: 0deg;");
    expect(mobileTable).toContain("top: auto;");
    expect(mobileTable).toContain("transform: none;");
    expect(mobileTable).toContain("animation: none;");
    expect(block(mobile, ".battle-table > .table-frame {")).toContain(
      "display: none;",
    );
    expect(
      block(
        mobile,
        ".battle-table .unit-card,\n  .battle-table .unit-card:hover,\n  .battle-table .unit-card:focus-visible {",
      ),
    ).toContain("animation: unit-in 0.22s ease-out both;");
    expect(block(mobile, ".game-page--battle .table-half {")).toContain(
      "grid-template-columns: minmax(0, 1fr);",
    );
    expect(
      block(
        mobile,
        ".game-page--battle .battle-table .unit-card .unit-row,\n  .game-page--battle .battle-table .unit-card .unit-latin,\n  .game-page--battle .battle-table .unit-card .unit-text,\n  .game-page--battle .battle-table .unit-card .unit-ability-name {",
      ),
    ).toContain("display: none;");
    const mobileFan = block(mobile, ".game-page--battle .hand-fan {");
    expect(mobileFan).toContain("display: flex;");
    expect(mobileFan).toContain("overflow-x: auto;");
    expect(mobileFan).toContain("gap: 10px;");
    expect(mobileFan).toContain("padding: 18px 12px 10px;");
    expect(
      block(
        mobile,
        ".game-page--battle .hand-slot:hover,\n  .game-page--battle .hand-slot:focus-within,",
      ),
    ).toContain("transform: translateY(-8px) scale(1.02);");
    expect(block(mobile, ".game-page--battle .hand-preview {")).toContain(
      "display: none;",
    );
    expect(
      block(mobile, ".game-page--battle .hand-fan .hand-card .hc-row {"),
    ).toContain("max-width: calc(100% - 0.8rem);");
  });

  it("порядок медиа, кейфреймы и reduced motion: анимации отключаются", () => {
    expect(section).not.toContain("--hand-reserve: calc(15.4rem + 1.75rem)");
    expect(section).not.toMatch(/@media \(min-width: 761px\) and \(max-height/);

    const markers = [
      "@media (min-width: 761px) {",
      "@media (min-width: 761px) and (max-width: 1900px)",
      "@media (min-width: 761px) and (max-width: 1120px)",
      "@media (max-width: 760px)",
      "@keyframes unit-in-top",
      "@keyframes hand-preview-in",
      "@media (prefers-reduced-motion: reduce)",
    ];
    let previous = -1;
    for (const marker of markers) {
      const index = section.indexOf(marker);
      expect(index, `нет ${marker}`).toBeGreaterThan(previous);
      previous = index;
    }

    const keyframes = block(section, "@keyframes unit-in-top");
    expect(keyframes).toContain("transform: translateY(8px) scale(0.96);");
    expect(block(section, "@keyframes hand-preview-in")).toContain(
      "transform: scale(0.96);",
    );

    for (const selector of [
      ".game-page--battle .battle-table .unit-card,",
      ".game-page--battle .hand-slot,",
      ".game-page--battle .hand-slot .hand-card,",
      ".game-page--battle .hand-card,",
      ".game-page--battle .hand-preview-card,",
      ".game-page--battle .hand-window-btn,",
      ".game-page--battle .table-half .board-row .row-plank {",
    ]) {
      expect(reduced, `нет ${selector}`).toContain(selector);
    }
    expect(reduced).toContain("animation: none;");
    expect(reduced).toContain("transition: none;");
  });
});
