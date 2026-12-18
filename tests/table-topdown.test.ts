import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const read = (relativePath: string) =>
  readFileSync(join(root, relativePath), "utf8");

const css = read("src/app/globals.css");
const board = read("src/components/game/game-board.tsx");

const MARKER =
  "/* ---------- Деревянный стол в духе Gwent: доски, медальоны, лидер, погода и рука ---------- */";
const sectionStart = css.indexOf(MARKER);
const section = sectionStart >= 0 ? css.slice(sectionStart) : "";

/** Возвращает блок от маркера до парной закрывающей скобки. */
function block(source: string, marker: string, fromEnd = false): string {
  const start = fromEnd ? source.lastIndexOf(marker) : source.indexOf(marker);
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

describe("Деревянный стол в духе Gwent", () => {
  const desktop = block(section, "@media (min-width: 761px) {");
  const medium = block(
    section,
    "@media (min-width: 761px) and (max-width: 1900px) {",
  );
  const narrow = block(
    section,
    "@media (min-width: 761px) and (max-width: 1120px) {",
  );
  const mobile = block(section, "@media (max-width: 760px) {");
  const reduced = block(section, "@media (prefers-reduced-motion: reduce) {");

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
    expect(board.match(/<TableShell \/>/g)).toHaveLength(1);

    const shell = fnBlock(board, "TableShell");
    expect(shell).toContain('className="table-frame"');
    expect(shell).toContain('aria-hidden="true"');
    expect(shell).not.toContain("table-rim");
    expect(shell).not.toContain("table-edge");
    expect(shell).not.toMatch(/onClick|onKey|<button|<a\b|tabIndex|role=/);
  });

  it("стол — тёмное дерево во весь экран без растровых текстур, перспективы и неона", () => {
    expect(section).not.toMatch(
      /rotateX|rotateY|translateZ|preserve-3d|table-edge|table-rim|table-settle/,
    );
    expect(section).not.toMatch(
      /battlefield-map\.svg|dire-rows\.webp|radiant-rows\.webp/,
    );
    expect(section).not.toMatch(
      /#ff6b35|#2ec4b6|#7b2cbf|#2b0b3a|#5c0f2b|#103c2c|#2a6f4e/,
    );
    expect(section).not.toContain("url(");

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
    expect(wrap).toContain("display: flex;");
    expect(wrap).toContain("flex: 1 1 0;");
    expect(wrap).toContain("max-width: none;");
    expect(wrap).toContain("padding: 0;");
    expect(wrap).toContain("perspective: none;");

    const table = block(desktop, ".game-page--battle .battle-table {");
    expect(table).toContain("display: flex;");
    expect(table).toContain("flex: 1 1 0;");
    expect(table).toContain("flex-direction: column;");
    expect(table).toContain("width: 100%;");
    expect(table).toContain("max-width: none;");
    expect(table).toContain("border: 0;");
    expect(table).toContain("overflow: hidden;");
    expect(table).toContain("repeating-linear-gradient(");
    expect(table).toContain("radial-gradient(");
    expect(table).toContain("linear-gradient(");
    expect(table).toContain("transform: none;");
    expect(table).toContain("transform-style: flat;");
    expect(table).toContain("animation: none;");
    expect(table).toMatch(
      /padding:\s*calc\(var\(--top-safe\) \+ var\(--table-frame-w\) \* 0\.4\)/,
    );
    expect(table).toMatch(
      /calc\(var\(--hand-reserve\) \+ var\(--table-frame-w\) \* 0\.3\)/,
    );
    expect(table).not.toContain("url(");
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

  it("половина стола: панель с лидером слева, деревянные ряды по центру, стопки справа", () => {
    const half = block(desktop, ".game-page--battle .table-half {");
    expect(half).toContain("display: grid;");
    expect(half).toContain("flex: 1 1 0;");
    expect(half).toContain("min-height: 0;");
    expect(half).toContain('grid-template-areas: "side rows piles";');
    expect(half).toMatch(
      /grid-template-columns:\s*clamp\(11\.4rem, 14\.4vw, 15\.4rem\) minmax\(0, 1fr\)\s*clamp\(3\.6rem, 4\.6vw, 5rem\);/,
    );

    expect(block(desktop, ".game-page--battle .table-side {")).toContain(
      "grid-area: side;",
    );
    expect(block(desktop, ".game-page--battle .table-rows {")).toContain(
      "grid-area: rows;",
    );
    const sidePiles = block(
      desktop,
      ".game-page--battle .table-half > .piles {",
    );
    expect(sidePiles).toContain("grid-area: piles;");
    expect(sidePiles).toContain("height: 100%;");
    expect(section).not.toMatch(
      /\.table-half--(dire|radiant)\s*\{[^}]*gradient/,
    );

    const halfFn = fnBlock(board, "TableHalf");
    const sideIdx = halfFn.indexOf('className="table-side"');
    const leaderIdx = halfFn.indexOf("<LeaderCard");
    const rowsIdx = halfFn.indexOf('className="table-rows"');
    const pilesIdx = halfFn.indexOf("<PileGroup");
    expect(sideIdx).toBeGreaterThanOrEqual(0);
    expect(leaderIdx).toBeGreaterThan(sideIdx);
    expect(rowsIdx).toBeGreaterThan(leaderIdx);
    expect(pilesIdx).toBeGreaterThan(rowsIdx);
    expect(halfFn).toContain("const rows = top ? [...ROWS].reverse() : ROWS;");
    expect(halfFn).toContain("const rowTotal = rowPower(game, side, row);");
    expect(halfFn).toContain('className="row-score"');
    expect(halfFn).toContain("Сила ряда");
    expect(halfFn).toContain("{rowTotal}");
    expect(halfFn).toContain("Сюда →");
    expect(halfFn).toContain("Положить карту в ряд");
    const scoreIdx = halfFn.indexOf('className="row-score"');
    const emblemIdx = halfFn.indexOf('className="row-emblem"');
    const unitsIdx = halfFn.indexOf('className="row-units"');
    expect(scoreIdx).toBeLessThan(emblemIdx);
    expect(emblemIdx).toBeLessThan(unitsIdx);

    expect(block(section, ".game-page--battle .table-rows {")).toContain(
      "flex-direction: column;",
    );
    const rows = block(desktop, ".game-page--battle .table-rows {");
    expect(rows).toContain("grid-area: rows;");
    expect(rows).toContain("flex: 1 1 0;");
    expect(rows).toContain("min-height: 0;");

    const row = block(desktop, ".game-page--battle .board-row {");
    expect(row).toContain("display: grid;");
    expect(row).toContain("flex: 1 1 0;");
    expect(row).toContain("min-height: 0;");

    const plankBase = block(
      section,
      ".game-page--battle .table-half .board-row .row-plank,\n.game-page--battle .table-half .board-row.board-row--weather .row-plank,",
    );
    expect(plankBase).toContain("position: relative;");
    expect(plankBase).toContain("display: grid;");
    expect(plankBase).toContain(
      "grid-template-columns: auto clamp(4.6rem, 22%, 7rem) minmax(0, 1fr);",
    );
    expect(plankBase).toContain("border: 1px solid #5d4326;");
    expect(plankBase).toContain("repeating-linear-gradient(");
    expect(plankBase).toContain(
      "linear-gradient(180deg, #3b2615 0%, #2e1d10 46%, #24160c 100%);",
    );
    expect(plankBase).toContain("-webkit-backdrop-filter: none;");
    expect(plankBase).toContain("backdrop-filter: none;");
    expect(plankBase).toContain("transform: none;");
    expect(plankBase).toContain("transform-style: flat;");

    const plank = block(
      desktop,
      ".game-page--battle .table-half .board-row .row-plank {",
    );
    expect(plank).toContain("display: grid;");
    expect(plank).toContain("height: 100%;");
    expect(plank).toContain("min-height: 0;");
    expect(plank).toContain("transform: none;");
    expect(plank).toContain("transform-style: flat;");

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

    const rowScore = block(
      section,
      ".game-page--battle .table-half .board-row .row-score {",
    );
    expect(rowScore).toContain("display: inline-flex;");
    expect(rowScore).toContain("border-radius: 50%;");
    expect(rowScore).toContain("border: 2px solid var(--brass);");
    expect(rowScore).toContain("radial-gradient(");
    expect(rowScore).toContain("font-family: var(--font-display);");
    expect(rowScore).toContain("font-variant-numeric: tabular-nums;");

    const rowIcon = block(
      section,
      ".game-page--battle .table-half .board-row .row-icon {",
    );
    expect(rowIcon).toContain("border-radius: 50%;");
    expect(rowIcon).toContain("font-size: clamp(0.78rem, 1.86vh, 1.12rem);");
    expect(rowIcon).toContain("text-shadow:");
    expect(rowIcon).toContain("inset 0 2px 3px rgba(255, 225, 170, 0.22)");

    expect(
      block(section, ".game-page--battle .table-half .board-row .row-emblem {"),
    ).toContain("flex-direction: column;");
    expect(
      block(
        section,
        ".game-page--battle .table-half .board-row.board-row--weather .row-plank {",
      ),
    ).toContain("border-color: #7dd3fc;");
    expect(
      block(
        section,
        ".game-page--battle .table-half .board-row.board-row--rune .row-plank {",
      ),
    ).toContain("border-color: #b9a1f0;");
    expect(
      block(
        section,
        ".game-page--battle .table-half .board-row.board-row--banner .row-plank {",
      ),
    ).toContain("border-color: #d8b878;");
    expect(
      block(
        section,
        ".game-page--battle .table-half .board-row.board-row--target .row-plank {",
        true,
      ),
    ).toContain("border-color: #ffd166;");
    const rowPick = block(
      section,
      ".game-page--battle .table-half .board-row .row-pick {",
    );
    expect(rowPick).toContain("border: 1px dashed #ffd166;");
    expect(rowPick).toContain("font-family: var(--font-display);");
  });

  it("панель стороны: аватар, статус, счётчик руки, общая сила; под ней лидер; справа две стопки", () => {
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
    expect(player).toContain("table-status");
    expect(player).toContain('passed ? "Пас" : active ? "Ход" : "Ждёт"');
    expect(player).toContain("table-hand-count");
    expect(player).toContain("player.hand.length");
    expect(player).toContain("table-score");
    expect(player).toContain("playerPower(game, side)");
    expect(player).not.toContain("<PileGroup");
    expect(player).not.toContain("pass-tag");
    expect(player).not.toContain("☀");
    expect(player).not.toContain("☾");

    const leader = fnBlock(board, "LeaderCard");
    expect(leader).toContain("leader-card leader-card--${side}");
    expect(leader).toContain("Лидер");
    expect(leader).toContain("SIDE_BUFF_INFO[side]");
    expect(leader).toContain("buff.name");
    expect(leader).toContain("buff.short");
    expect(leader).toContain("leader-face");
    expect(leader).toContain("leader-art-fade");
    expect(leader).toContain('"/table/avatar-radiant.jpg"');
    expect(leader).toContain('"/table/avatar-dire.jpg"');
    expect(leader).not.toMatch(/playCard|rowPower|pass\(/);

    const piles = fnBlock(board, "PileGroup");
    expect(piles).not.toContain('kind="hand"');
    expect(piles).not.toMatch(/label="рука"/);
    expect(piles).toContain('kind="deck"');
    expect(piles).toContain('kind="discard"');
    expect(piles).toContain('label="колода"');
    expect(piles).toContain('label="сброс"');
    expect(piles).toContain("player.deck.length");
    expect(piles).toContain("player.discard.length");
    expect(piles).toContain("faceId={topDiscardFace}");
    expect(piles).toContain("в руке ${player.hand.length}");
    expect(piles.match(/<Pile\b/g)).toHaveLength(2);

    const pile = fnBlock(board, "Pile");
    expect(pile).toContain('kind: "deck" | "discard";');
    expect(pile).not.toContain('"hand"');

    for (const name of ["avatar-radiant.jpg", "avatar-dire.jpg"]) {
      const file = join(root, "public", "table", name);
      expect(existsSync(file), `нет аватарки ${name}`).toBe(true);
      const bytes = readFileSync(file);
      expect(bytes.subarray(0, 3)).toEqual(Buffer.from([0xff, 0xd8, 0xff]));
    }

    const emblem = block(section, ".game-page--battle .table-emblem {");
    expect(emblem).toContain("overflow: hidden;");
    expect(emblem).toContain("border-radius: 0.16rem;");
    const avatar = block(section, ".game-page--battle .table-avatar {");
    expect(avatar).toContain("width: 100%;");
    expect(avatar).toContain("height: 100%;");
    expect(avatar).toContain("object-fit: cover;");
    expect(avatar).toContain("object-position: 50% 22%;");

    const panel = block(section, ".game-page--battle .table-player {");
    expect(panel).toContain("display: grid;");
    expect(panel).toContain('grid-template-areas: "main score";');
    expect(panel).toContain("-webkit-backdrop-filter: none;");
    expect(panel).toContain("backdrop-filter: none;");
    expect(panel).toContain("border: 1px solid #6b5736;");
    expect(
      block(section, ".game-page--battle .table-player--radiant {"),
    ).toContain("linear-gradient(180deg, #1d3024 0%, #0f1c15 100%)");
    expect(
      block(section, ".game-page--battle .table-player--dire {"),
    ).toContain("linear-gradient(180deg, #30151b 0%, #180b0f 100%)");
    expect(
      block(section, ".game-page--battle .table-player.table-player--active {"),
    ).toContain("border-color: #d2b278;");
    expect(
      block(section, ".game-page--battle .table-status--active {"),
    ).toContain("border-color: #d2b278;");
    expect(
      block(section, ".game-page--battle .table-status--pass {"),
    ).toContain("border-color: #8a4d55;");
    expect(block(section, ".game-page--battle .table-hand-count {")).toContain(
      "font-family: var(--font-display);",
    );

    const score = block(section, ".game-page--battle .table-score {");
    expect(score).toContain("grid-area: score;");
    expect(score).toContain("border-radius: 50%;");
    expect(score).toContain("border: 2px solid var(--brass);");
    expect(score).toContain("radial-gradient(");
    expect(block(section, ".game-page--battle .table-score-num {")).toContain(
      "font-family: var(--font-display);",
    );

    const leaderCard = block(section, ".game-page--battle .leader-card {");
    expect(leaderCard).toContain("position: relative;");
    expect(leaderCard).toContain("flex: 1 1 0;");
    expect(leaderCard).toContain("min-height: 0;");
    expect(leaderCard).toContain("overflow: hidden;");
    expect(block(section, ".game-page--battle .leader-art {")).toContain(
      "position: absolute;",
    );
    expect(block(section, ".game-page--battle .leader-face {")).toContain(
      "object-fit: cover;",
    );
    expect(block(section, ".game-page--battle .leader-art-fade {")).toContain(
      "linear-gradient(",
    );
    const leaderBody = block(section, ".game-page--battle .leader-body {");
    expect(leaderBody).toContain("position: absolute;");
    expect(leaderBody).toContain("bottom: 0;");
    expect(block(section, ".game-page--battle .leader-kicker {")).toContain(
      "text-transform: uppercase;",
    );

    const pileList = block(section, ".game-page--battle .piles {");
    expect(pileList).toContain("display: flex;");
    expect(pileList).toContain("flex-direction: column;");
    expect(pileList).toContain("justify-content: center;");
    const deck = block(section, ".game-page--battle .pile--deck .pile-stack {");
    expect(deck).toContain("border-color: #567a56;");
    expect(deck).toContain("linear-gradient(160deg, #274a2e, #102515)");
    const discard = block(
      section,
      ".game-page--battle .pile--discard .pile-stack {",
    );
    expect(discard).toContain("border-color: #8a4d55;");
    expect(discard).toContain("linear-gradient(160deg, #4a1e22, #210c0e)");
    const stack = block(section, ".game-page--battle .pile-stack {");
    expect(stack).toContain("width: clamp(2.2rem, 3.3vw, 2.9rem);");
    expect(stack).toContain("height: clamp(2.85rem, 5.2vh, 3.85rem);");
    const count = block(section, ".game-page--battle .pile-count {");
    expect(count).toContain("border-radius: 50%;");
    expect(count).toContain("font-family: var(--font-display);");
    expect(block(section, ".game-page--battle .pile-face {")).toContain(
      "object-fit: cover;",
    );
    expect(section).not.toContain(".pile--hand");
  });

  it("карты поля крупные: сила в небольшом круглом медальоне и иконка способности, без строки, латиницы и правила", () => {
    const unit = fnBlock(board, "BoardUnit");
    for (const className of [
      "unit-art",
      "unit-face",
      "unit-art-fade",
      "unit-top",
      "unit-ability",
      "unit-ability-icon",
      "unit-ability-name",
      "unit-body",
      "unit-name",
    ]) {
      expect(unit, `нет класса ${className}`).toContain(className);
    }
    for (const className of ["unit-row", "unit-latin", "unit-text"]) {
      expect(unit, `лишний класс ${className}`).not.toContain(className);
    }
    expect(unit).toContain("unit-card--${owner}");
    expect(unit).toContain("unit-card--${row}");
    expect(unit).toContain('"unit-power unit-power--frozen"');
    expect(unit).toContain('"unit-power unit-power--buffed"');
    expect(unit).toContain('"unit-power unit-power--hurt"');
    expect(unit).toContain("def.latin");
    expect(unit).toContain("ability.name");
    expect(unit).toContain("ability.text");
    expect(unit).toContain("Q — крупно");
    expect(unit).toContain("Нажмите Q, чтобы рассмотреть карту.");
    expect(unit).toContain("<CardFrame />");

    const hidden = block(
      section,
      ".card-power,\n.card .hex-badge,\n.game-page--battle .hand-card .hc-power {",
    );
    expect(hidden).toContain("display: none !important;");
    expect(hidden).not.toContain("unit-power");
    expect(section).not.toContain(".unit-row");
    expect(section).not.toContain(".unit-latin");
    expect(section).not.toContain(".unit-text");

    const card = block(
      section,
      ".game-page--battle .battle-table .unit-card {",
    );
    expect(card).toContain("position: relative;");
    expect(card).toContain("width: auto;");
    expect(card).toContain(
      "height: calc(100% - clamp(0.14rem, 0.32vh, 0.24rem));",
    );
    expect(card).toContain("aspect-ratio: 4.3 / 5.4;");
    expect(card).toContain("border: 2px solid var(--unit-accent);");
    expect(card).toContain("transform: none;");
    expect(card).toContain("transform-style: flat;");
    expect(card).toContain("animation: unit-in-top 0.22s ease-out;");

    expect(
      block(section, ".game-page--battle .battle-table .unit-card--melee {"),
    ).toContain("--unit-accent: #b5532d;");
    expect(
      block(section, ".game-page--battle .battle-table .unit-card--ranged {"),
    ).toContain("--unit-accent: #2f8f86;");
    expect(
      block(section, ".game-page--battle .battle-table .unit-card--siege {"),
    ).toContain("--unit-accent: #6b4a9e;");

    const cardHover = block(
      section,
      ".game-page--battle .battle-table .unit-card:hover,",
    );
    expect(cardHover).toContain("z-index: 10;");
    expect(cardHover).toContain("transform: scale(1.04);");
    expect(cardHover).toContain("filter: brightness(1.06);");

    const desktopCard = block(
      desktop,
      ".game-page--battle .battle-table .unit-card {",
    );
    expect(desktopCard).toContain(
      "height: calc(100% - clamp(0.14rem, 0.32vh, 0.24rem));",
    );
    const desktopCardHover = block(
      desktop,
      ".game-page--battle .battle-table .unit-card:hover,",
    );
    expect(desktopCardHover).toContain("transform: scale(1.04);");

    const art = block(
      section,
      ".game-page--battle .battle-table .unit-card .unit-art {",
    );
    expect(art).toContain("position: absolute;");
    expect(art).toContain("inset: 0;");
    expect(art).toContain("width: 100%;");
    expect(art).toContain("height: 100%;");
    expect(art).toContain("overflow: hidden;");
    const face = block(
      section,
      ".game-page--battle .battle-table .unit-card .unit-face {",
    );
    expect(face).toContain("position: absolute;");
    expect(face).toContain("object-fit: cover;");
    expect(face).toContain("object-position: 50% 20%;");
    const fade = block(
      section,
      ".game-page--battle .battle-table .unit-card .unit-art-fade {",
    );
    expect(fade).toContain("position: absolute;");
    expect(fade).toContain("inset: 0;");
    expect(fade).toContain("rgba(10, 7, 5, 0.96) 0%");
    expect(fade).toContain("rgba(10, 7, 5, 0.42) 42%");
    expect(fade).toContain("rgba(10, 7, 5, 0.08) 66%");

    const power = block(
      section,
      ".game-page--battle .battle-table .unit-card .unit-power {",
    );
    expect(power).toContain("display: inline-flex;");
    expect(power).toContain("border-radius: 50%;");
    expect(power).toContain("border: 1.5px solid var(--unit-accent, #b08a3e);");
    expect(power).toContain("min-width: clamp(0.8rem, 1.7vh, 1.2rem);");
    expect(power).toContain("height: clamp(0.8rem, 1.7vh, 1.2rem);");
    expect(power).toContain("font-size: clamp(0.5rem, 1.04vh, 0.76rem);");
    expect(power).toContain("font-family: var(--font-display);");
    expect(
      block(
        section,
        ".game-page--battle .battle-table .unit-card .unit-power--buffed {",
      ),
    ).toContain("border-color: #f0c75a;");
    expect(
      block(
        section,
        ".game-page--battle .battle-table .unit-card .unit-power--hurt {",
      ),
    ).toContain("border-color: #e07a6a;");
    expect(
      block(
        section,
        ".game-page--battle .battle-table .unit-card .unit-power--frozen {",
      ),
    ).toContain("border-color: #7dd3fc;");

    const ability = block(
      section,
      ".game-page--battle .battle-table .unit-card .unit-ability {",
    );
    expect(ability).toContain("display: inline-flex;");
    expect(ability).toContain("border-radius: 50%;");
    expect(
      block(
        section,
        ".game-page--battle .battle-table .unit-card .unit-ability-name {",
      ),
    ).toContain("display: none;");
    expect(
      block(section, ".game-page--battle .unit-card .unit-ability-icon {"),
    ).toContain("line-height: 1;");

    const body = block(
      section,
      ".game-page--battle .battle-table .unit-card .unit-body {",
    );
    expect(body).toContain("position: absolute;");
    expect(body).toContain("bottom: 0;");
    expect(body).toContain("flex-direction: column;");
    const name = block(
      section,
      ".game-page--battle .battle-table .unit-card .unit-name {",
    );
    expect(name).toContain("color: #fff;");
    expect(name).toContain("text-shadow:");
    expect(name).toContain("-webkit-line-clamp: 2;");

    expect(board.match(/<CardFrame \/>/g)).toHaveLength(2);
  });

  it("карты руки: крупный арт, приглушённые обводки по ряду, плашки, имя и правило", () => {
    const handFace = fnBlock(board, "HandCardFace");
    for (const className of [
      "hc-art",
      "hc-art-img",
      "hc-art-fade",
      "hc-top",
      "hc-power",
      "hc-ability",
      "hc-kind",
      "hc-row",
      "hc-body",
      "hc-name",
      "hc-latin",
      "hc-text",
    ]) {
      expect(handFace, `нет класса ${className}`).toContain(className);
    }
    expect(handFace).toContain("<CardFrame />");

    const handCard = block(section, ".game-page--battle .hand-card {");
    expect(handCard).toContain("border: 2px solid var(--card-accent);");
    expect(handCard).toContain("background: #120c08;");

    const melee = block(
      section,
      '.game-page--battle .hand-card[data-row="melee"] {',
    );
    expect(melee).toContain("--card-accent: #b5532d;");
    expect(melee).toContain("border-color: #b5532d;");
    const ranged = block(
      section,
      '.game-page--battle .hand-card[data-row="ranged"] {',
    );
    expect(ranged).toContain("--card-accent: #2f8f86;");
    expect(ranged).toContain("border-color: #2f8f86;");
    const siege = block(
      section,
      '.game-page--battle .hand-card[data-row="siege"] {',
    );
    expect(siege).toContain("--card-accent: #6b4a9e;");
    expect(siege).toContain("border-color: #6b4a9e;");
    const special = block(
      section,
      '.game-page--battle .hand-card[data-kind="weather"],\n.game-page--battle .hand-card[data-kind="rune"],\n.game-page--battle .hand-card[data-kind="clear"],\n.game-page--battle .hand-card[data-kind="banner"] {',
    );
    expect(special).toContain("--card-accent: #b08a3e;");
    expect(special).toContain("border-color: #b08a3e;");

    const art = block(section, ".game-page--battle .hand-card .hc-art {");
    expect(art).toContain("position: absolute;");
    expect(art).toContain("inset: 0;");
    expect(art).toContain("width: 100%;");
    expect(art).toContain("height: 100%;");
    expect(art).toContain("overflow: hidden;");
    const artImg = block(
      section,
      ".game-page--battle .hand-card .hc-art-img {",
    );
    expect(artImg).toContain("position: absolute;");
    expect(artImg).toContain("inset: 0;");
    expect(artImg).toContain("object-fit: cover;");
    expect(artImg).toContain("object-position: 50% 20%;");
    const fade = block(section, ".game-page--battle .hand-card .hc-art-fade {");
    expect(fade).toContain("position: absolute;");
    expect(fade).toContain("inset: 0;");
    expect(fade).toContain("rgba(10, 8, 18, 0.95) 0%");
    expect(fade).toContain("rgba(10, 8, 18, 0.35) 55%");
    expect(fade).toContain("rgba(10, 8, 18, 0.7) 100%");

    const row = block(section, ".game-page--battle .hand-card .hc-row {");
    expect(row).toContain("background: rgba(0, 0, 0, 0.65);");
    expect(row).toContain("color: #e6c98e;");
    expect(row).toContain("font-family: var(--font-display);");
    expect(row).toContain("text-overflow: ellipsis;");

    const ability = block(
      section,
      ".game-page--battle .hand-card .hc-ability,\n.game-page--battle .hand-card .hc-kind {",
    );
    expect(ability).toContain("background: rgba(0, 0, 0, 0.65);");
    expect(ability).toContain("color: #f1f5f9;");
    expect(ability).toContain("font-family: var(--font-display);");

    const body = block(section, ".game-page--battle .hand-card .hc-body {");
    expect(body).toContain("position: absolute;");
    expect(body).toContain("bottom: 0;");
    expect(body).toContain("flex-direction: column;");
    const name = block(section, ".game-page--battle .hand-card .hc-name {");
    expect(name).toContain("color: #fff;");
    expect(name).toContain("text-shadow:");
    expect(name).toContain("-webkit-line-clamp: 2;");
    expect(
      block(section, ".game-page--battle .hand-card .hc-name::before,"),
    ).toContain("display: none;");
    const latin = block(section, ".game-page--battle .hand-card .hc-latin {");
    expect(latin).toContain("text-transform: uppercase;");
    expect(latin).toContain("text-overflow: ellipsis;");
    const text = block(section, ".game-page--battle .hand-card .hc-text {");
    expect(text).toContain("background: rgba(10, 8, 18, 0.72);");
    expect(text).toContain("color: #f1f5f9;");
    expect(text).toContain("text-shadow:");
    expect(text).toContain("-webkit-line-clamp: 4;");
    expect(
      block(section, ".game-page--battle .hand-card .hc-text:empty {"),
    ).toContain("display: none;");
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
    expect(slot).toContain("min-width: 0;");
    expect(slot).toContain("transform: none;");
    expect(slot).toContain("pointer-events: auto;");
    const hover = block(
      section,
      ".game-page--battle .hand-slot:hover,\n.game-page--battle .hand-slot:focus-within {",
    );
    expect(hover).toContain("z-index: 60;");
    expect(hover).toContain("transform: translateY(-16px) scale(1.04);");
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
    expect(handCard).toContain("cursor: pointer;");
    expect(
      block(
        section,
        '.game-page--battle .hand-slot[data-selected="true"] .hand-card {',
      ),
    ).toContain("border-color: #e6c98e;");

    const preview = block(section, ".game-page--battle .hand-preview {");
    expect(preview).toContain("position: fixed;");
    expect(preview).toContain("inset: 0;");
    expect(preview).toContain("z-index: 38;");
    expect(preview).toContain("pointer-events: none;");
    const previewCard = block(
      section,
      ".game-page--battle .hand-preview-card {",
    );
    expect(previewCard).toContain("animation: hand-preview-in 0.14s ease-out;");
    const previewHand = block(
      section,
      ".game-page--battle .hand-preview .hand-card {",
    );
    expect(previewHand).toContain("width: clamp(20rem, 27vw, 25rem);");
    expect(previewHand).toContain("height: auto;");
    expect(previewHand).toContain("min-height: 0;");
    expect(previewHand).toContain("aspect-ratio: 4 / 3;");
    expect(previewHand).toContain("pointer-events: none;");
    expect(
      block(section, ".game-page--battle .hand-preview .hc-name {"),
    ).toContain("font-size: clamp(1.15rem, 1.85vw, 1.5rem);");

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
    expect(handFan).toContain("<HandCardFace");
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

  it("шапка с крестиком возврата, правила и полоса погоды под половиной игрока", () => {
    const headerStart = board.indexOf("<header");
    const headerEnd = board.indexOf("</header>", headerStart);
    expect(headerStart).toBeGreaterThanOrEqual(0);
    expect(headerEnd).toBeGreaterThan(headerStart);
    const header = board.slice(headerStart, headerEnd);
    expect(header).toContain("<MusicToggle");
    expect(header).toContain("Правила");
    expect(header).toContain("Заново");
    expect(header).toContain('className="btn-close"');
    expect(header).toContain('aria-label="В меню"');
    expect(header).toContain('title="В меню"');
    expect(header).toContain("×");
    expect(header).not.toContain(">В меню<");

    const gameOverStart = board.indexOf('game.phase === "gameOver"');
    expect(gameOverStart).toBeGreaterThanOrEqual(0);
    const gameOver = board.slice(
      gameOverStart,
      board.indexOf("</Overlay>", gameOverStart),
    );
    expect(gameOver).toContain("onClick={backToMenu}");
    expect(gameOver).toContain("В меню");

    const close = block(section, ".game-page--battle .btn-close {");
    expect(close).toContain("width: 2.15rem;");
    expect(close).toContain("height: 2.15rem;");
    expect(close).toContain("font-family: var(--font-display);");
    expect(close).toContain("cursor: pointer;");

    const weather = fnBlock(board, "WeatherStrip");
    expect(weather).toContain('className="weather-strip"');
    expect(weather).toContain('role="group"');
    expect(weather).toContain("aria-label={`Погода: ${summary}`}");
    expect(weather).toContain("WEATHER_INFO[row].name");
    expect(weather).toContain('"Ясно"');
    expect(weather).toContain("ROWS.map");
    expect(weather).toContain("weather-slot");
    expect(weather).toContain("weather-slot--on");

    const playerHalfStart = board.indexOf("side={playerSide}");
    const weatherStart = board.indexOf(
      "<WeatherStrip weather={game.weather} />",
    );
    const tableEnd = board.indexOf("</section>", playerHalfStart);
    expect(playerHalfStart).toBeGreaterThanOrEqual(0);
    expect(weatherStart).toBeGreaterThan(playerHalfStart);
    expect(weatherStart).toBeLessThan(tableEnd);

    const strip = block(section, ".game-page--battle .weather-strip {");
    expect(strip).toContain("display: grid;");
    expect(strip).toContain(
      "grid-template-columns: repeat(3, minmax(0, 1fr));",
    );
    expect(strip).toContain("border: 1px solid rgba(122, 92, 50, 0.55);");
    expect(block(section, ".game-page--battle .weather-slot--on {")).toContain(
      "border-color: rgba(125, 211, 252, 0.65);",
    );
    expect(block(desktop, ".game-page--battle .weather-strip {")).toContain(
      "margin-top: clamp(0.2rem, 0.5vh, 0.38rem);",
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

    expect(block(mobile, ".game-page--battle .battle-wrap {")).toContain(
      "perspective: none;",
    );
    const mobileTable = block(mobile, ".game-page--battle .battle-table {");
    expect(mobileTable).toContain("--table-tilt: 0deg;");
    expect(mobileTable).toContain("display: flex;");
    expect(mobileTable).toContain("flex-direction: column;");
    expect(mobileTable).toContain("border: 1px solid #5d4326;");
    expect(mobileTable).toContain("repeating-linear-gradient(");
    expect(mobileTable).toContain("transform: none;");
    expect(mobileTable).toContain("animation: none;");
    expect(
      block(mobile, ".game-page--battle .battle-table > .table-frame {"),
    ).toContain("display: none;");
    const mobileHalf = block(mobile, ".game-page--battle .table-half {");
    expect(mobileHalf).toContain("grid-template-columns: minmax(0, 1fr) auto;");
    expect(mobileHalf).toContain('"side piles"');
    expect(mobileHalf).toContain('"rows rows"');
    expect(block(mobile, ".game-page--battle .leader-card {")).toContain(
      "display: none;",
    );
    expect(
      block(mobile, ".game-page--battle .table-player-tags .side-buff {"),
    ).toContain("display: none;");
    expect(
      block(mobile, ".game-page--battle .table-half > .piles {"),
    ).toContain("flex-direction: row;");
    expect(
      block(mobile, ".game-page--battle .table-half .board-row .row-score {"),
    ).toContain("width: 1.95rem;");
    const mobileUnit = block(
      mobile,
      ".game-page--battle .battle-table .unit-card {",
    );
    expect(mobileUnit).toContain("width: 3.56rem;");
    expect(mobileUnit).toContain("height: 4.48rem;");
    expect(mobileUnit).toContain("aspect-ratio: auto;");
    expect(mobileUnit).toContain("animation: unit-in 0.22s ease-out both;");
    expect(block(mobile, ".game-page--battle .board-row {")).toContain(
      "min-height: 4.9rem;",
    );
    const mobileHover = block(
      mobile,
      ".game-page--battle .battle-table .unit-card:hover,",
    );
    expect(mobileHover).toContain("z-index: 1;");
    expect(mobileHover).toContain("transform: none;");
    expect(mobileHover).toContain("filter: none;");
    const mobilePower = block(
      mobile,
      ".game-page--battle .battle-table .unit-card .unit-power {",
    );
    expect(mobilePower).toContain("min-width: 0.86rem;");
    expect(mobilePower).toContain("height: 0.86rem;");
    expect(mobilePower).toContain("font-size: 0.5rem;");
    const mobileFan = block(mobile, ".game-page--battle .hand-fan {");
    expect(mobileFan).toContain("display: flex;");
    expect(mobileFan).toContain("overflow-x: auto;");
    expect(mobileFan).toContain("gap: 10px;");
    expect(mobileFan).toContain("padding: 18px 12px 10px;");
    const mobileSlot = block(mobile, ".game-page--battle .hand-slot {");
    expect(mobileSlot).toContain("flex: 0 0 clamp(8.6rem, 42vw, 11rem);");
    expect(mobileSlot).toContain("perspective: none;");
    expect(block(mobile, ".game-page--battle .hand-slot:hover,")).toContain(
      "transform: translateY(-8px) scale(1.02);",
    );
    expect(block(mobile, ".game-page--battle .hand-preview {")).toContain(
      "display: none;",
    );
    expect(block(mobile, ".game-page--battle .hand-window {")).toContain(
      "position: static;",
    );
    expect(block(mobile, ".game-page--battle .weather-row-name {")).toContain(
      "display: none;",
    );
    expect(
      block(mobile, ".game-page--battle .hand-fan .hand-card .hc-row {"),
    ).toContain("max-width: calc(100% - 0.8rem);");
  });

  it("низкие окна стола: компактная рука отдаёт высоту рядам, лидеру и картам поля", () => {
    const low = block(
      section,
      "@media (min-width: 761px) and (max-height: 740px) {",
    );

    const page = block(low, ".game-page.game-page--battle {");
    expect(page).toContain("--hand-reserve:");
    expect(page).toContain("max(6.75rem, (100vw - 124px) * 0.1071429)");

    expect(block(low, ".game-page--battle .hand-slot .hand-card {")).toContain(
      "min-height: 6.75rem;",
    );

    const top = block(
      low,
      ".game-page--battle .battle-table .unit-card .unit-top {",
    );
    expect(top).toContain("top: 0.06rem;");
    expect(top).toContain("gap: 0.04rem;");
    const lowPower = block(
      low,
      ".game-page--battle .battle-table .unit-card .unit-power {",
    );
    expect(lowPower).toContain("min-width: clamp(0.72rem, 1.55vh, 1rem);");
    expect(lowPower).toContain("height: clamp(0.72rem, 1.55vh, 1rem);");
    expect(lowPower).toContain("border-width: 1px;");
    expect(
      block(low, ".game-page--battle .battle-table .unit-card .unit-ability {"),
    ).toContain("min-height: clamp(0.62rem, 1.6vh, 1.35rem);");

    const mobileAt = section.indexOf("@media (max-width: 760px) {");
    const lowAt = section.indexOf(
      "@media (min-width: 761px) and (max-height: 740px) {",
    );
    const keyframesAt = section.indexOf("@keyframes unit-in-top");
    expect(lowAt).toBeGreaterThan(mobileAt);
    expect(lowAt).toBeLessThan(keyframesAt);
  });

  it("порядок медиа, кейфреймы и reduced motion: анимации отключаются", () => {
    const markers = [
      "@media (min-width: 761px) {",
      "@media (min-width: 761px) and (max-width: 1900px) {",
      "@media (min-width: 761px) and (max-width: 1120px) {",
      "@media (max-width: 760px) {",
      "@keyframes unit-in-top",
      "@keyframes hand-preview-in",
      "@media (prefers-reduced-motion: reduce) {",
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
