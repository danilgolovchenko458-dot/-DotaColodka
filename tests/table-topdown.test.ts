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
const ANDROID_MARKER =
  "/* ---------- Android: safe area, ввод пальцем и компактный ландшафт ---------- */";
const sectionStart = css.indexOf(MARKER);
const androidStart = css.indexOf(ANDROID_MARKER);
const sectionEnd = androidStart > sectionStart ? androidStart : css.length;
const section = sectionStart >= 0 ? css.slice(sectionStart, sectionEnd) : "";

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

  it("стол — тёмное дерево во весь экран без растровых текстур дерева, перспективы и неона", () => {
    // 3D-перспектива допустима только у сцены погоды в картах, но не у правил стола.
    expect(section).not.toMatch(
      /rotateX|rotateY|table-edge|table-rim|table-settle/,
    );
    expect(desktop).not.toMatch(/translateZ|preserve-3d/);
    expect(medium).not.toMatch(/translateZ|preserve-3d/);
    expect(section).not.toMatch(
      /battlefield-map\.svg|dire-rows\.webp|radiant-rows\.webp|frost-panorama\.jpg/,
    );
    expect(section).not.toMatch(
      /#ff6b35|#2ec4b6|#7b2cbf|#2b0b3a|#5c0f2b|#103c2c|#2a6f4e/,
    );
    // Растр в CSS — только у слоя инея замороженного ряда; дерево и ряды собраны градиентами.
    const withoutFrost = section
      .replaceAll('url("/table/frost-crust.png")', "")
      .replaceAll('url("/table/frost-panorama.webp")', "");
    expect(withoutFrost).not.toContain("url(");

    const page = block(desktop, ".game-page.game-page--battle {");
    expect(page).toContain("height: 100vh;");
    expect(page).toContain("height: 100dvh;");
    expect(page).toContain("min-height: 0;");
    expect(page).toContain("overflow: hidden;");
    expect(page).toContain("--top-safe: 2.4rem;");
    expect(page).toContain("--table-pad-x: clamp(0.6rem, 1vw, 1rem);");
    expect(page).toContain(
      "--hand-card-h: clamp(7.525rem, 13.44vh, 9.275rem);",
    );
    expect(page).not.toContain("--hand-gap");
    expect(page).toContain(
      "--hand-reserve: calc(var(--hand-card-h) + 2.2rem);",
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
      /grid-template-columns:\s*clamp\(10\.625rem, 12vw, 13\.125rem\) minmax\(0, 1fr\)\s*clamp\(3\.6rem, 4vw, 4\.5rem\);/,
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
    expect(halfFn).not.toContain("Сюда →");
    expect(halfFn).toContain("Положить карту в ряд");
    expect(halfFn).toContain("`Положить карту в ряд «${ROW_INFO[row].name}»`");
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
    expect(plankBase).toContain("overflow: visible;");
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
    expect(plank).toContain(
      "grid-template-columns: auto clamp(4.2rem, 18%, 5.8rem) minmax(0, 1fr);",
    );
    expect(plank).toContain("height: 100%;");
    expect(plank).toContain("min-height: 0;");
    expect(plank).toContain(
      "padding: 0 clamp(0.24rem, 0.45vw, 0.45rem) 0 clamp(0.28rem, 0.48vw, 0.46rem);",
    );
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
    // Размытие допустимо только как backdrop-filter ледяной плашки названия ряда.
    expect(section).not.toMatch(/(?<!backdrop-)filter:\s*blur\(/);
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
    const weatherRow = block(
      section,
      ".game-page--battle .table-half .board-row.board-row--weather .row-plank {",
    );
    expect(weatherRow).toContain("overflow: visible;");
    expect(weatherRow).toContain("border-color: rgba(190, 235, 255, 0.65);");
    expect(weatherRow).toContain("inset 0 0 24px rgba(130, 210, 255, 0.2)");
    expect(weatherRow).toContain("0 0 14px rgba(110, 200, 255, 0.25)");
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
    expect(player).not.toContain("side-buff");
    expect(player).not.toContain("dawnSpent");
    expect(player).not.toContain("SIDE_BUFF_INFO");
    expect(section).not.toContain(".side-buff");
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
    expect(score).toContain("width: clamp(2.25rem, 5.2vh, 3.05rem);");
    expect(score).toContain("height: clamp(2.25rem, 5.2vh, 3.05rem);");
    expect(score).toContain("border-radius: 50%;");
    expect(score).toContain("border: 2px solid var(--brass);");
    expect(score).toContain("radial-gradient(");
    expect(block(section, ".game-page--battle .table-score-num {")).toContain(
      "font-size: clamp(0.86rem, 2.1vh, 1.22rem);",
    );
    expect(block(section, ".game-page--battle .table-score-label {")).toContain(
      "font-size: clamp(0.38rem, 0.74vh, 0.44rem);",
    );
    expect(block(desktop, ".game-page--battle .table-score {")).toContain(
      "width: clamp(2.25rem, 5.2vh, 3.05rem);",
    );
    const mobileScore = block(mobile, ".game-page--battle .table-score {");
    expect(mobileScore).toContain("width: 2.4rem;");
    expect(mobileScore).toContain("height: 2.4rem;");
    expect(block(mobile, ".game-page--battle .table-score-num {")).toContain(
      "font-size: 0.88rem;",
    );
    expect(block(mobile, ".game-page--battle .table-score-label {")).toContain(
      "font-size: 0.34rem;",
    );

    // Панель стороны: компактные эмблема и зазор, латиница над меткой в колонку,
    // чтобы «соперник» помещался целиком и не заезжал под круг силы.
    const playerId = block(section, ".game-page--battle .table-player-id {");
    expect(playerId).toContain("gap: clamp(0.26rem, 0.5vh, 0.4rem);");
    const panelEmblem = block(
      section.slice(section.indexOf(".game-page--battle .table-player-id {")),
      ".game-page--battle .table-emblem {",
    );
    expect(panelEmblem).toContain("width: clamp(1.85rem, 4.4vh, 2.15rem);");
    expect(panelEmblem).toContain("height: clamp(1.85rem, 4.4vh, 2.15rem);");
    const panelSub = block(section, ".game-page--battle .table-player-sub {");
    expect(panelSub).toContain("flex-direction: column;");
    expect(panelSub).toContain("align-items: flex-start;");
    expect(panelSub).not.toContain("flex-wrap: wrap;");
    const sideTag = block(
      section,
      ".game-page--battle .table-player .side-tag {",
    );
    expect(sideTag).toContain("padding: 0.04rem 0.24rem;");
    expect(sideTag).toContain("letter-spacing: 0.06em;");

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

  it("карты поля — вертикальный формат 5:7 во всю высоту ряда: сила в гранёном самоцвете в углу, внизу иконки ряда и способности, имя скрыто", () => {
    const unit = fnBlock(board, "BoardUnit");
    for (const className of [
      "unit-art",
      "unit-face",
      "unit-art-fade",
      "unit-top",
      "unit-body",
      "unit-icons",
      "unit-icon",
      "unit-icon--row",
      "unit-icon--ability",
      "unit-name",
    ]) {
      expect(unit, `нет класса ${className}`).toContain(className);
    }
    for (const className of [
      "unit-ability",
      "unit-row",
      "unit-latin",
      "unit-text",
    ]) {
      expect(unit, `лишний класс ${className}`).not.toContain(className);
    }
    expect(board).toContain("const ROW_ICONS");
    expect(board).toContain('melee: "⚔"');
    expect(board).toContain('ranged: "🏹"');
    expect(board).toContain('siege: "🏰"');
    expect(unit).toContain("ROW_ICONS[row]");
    expect(unit).toContain("ability.icon");
    expect(unit).toContain("def.shortName ?? def.name");
    expect(unit).toContain("unit-card--${owner}");
    expect(unit).toContain("unit-card--${row}");
    expect(unit).toContain('"unit-card--ability"');
    expect(unit).toContain('"unit-power unit-power--frozen"');
    expect(unit).toContain('"unit-power unit-power--buffed"');
    expect(unit).toContain('"unit-power unit-power--hurt"');
    expect(unit).toContain("def.latin");
    expect(unit).toContain("ability.name");
    expect(unit).toContain("ability.text");
    expect(unit).toContain("Q — крупно");
    expect(unit).toContain("Нажмите Q, чтобы рассмотреть карту.");
    expect(unit).not.toContain("CardFrame");
    expect(unit).not.toContain("card-frame");

    const hidden = block(section, ".card-power,\n.card .hex-badge {");
    expect(hidden).toContain("display: none !important;");
    expect(hidden).not.toContain("unit-power");
    expect(hidden).not.toContain("hc-power");
    expect(section).not.toContain(".unit-row");
    expect(section).not.toContain(".unit-latin");
    expect(section).not.toContain(".unit-text");

    const card = block(
      section,
      ".game-page--battle .battle-table .unit-card {",
    );
    expect(card).toContain("--unit-accent: #b08a3e;");
    expect(card).toContain("--ribbon-w: clamp(0.48rem, 1.08vh, 0.7rem);");
    expect(card).toContain("--power-size: clamp(0.6rem, 1.58vh, 1.06rem);");
    expect(card).toContain("--edge: clamp(0.04rem, 0.1vh, 0.08rem);");
    expect(card).toContain("position: relative;");
    expect(card).toContain("width: auto;");
    expect(card).toContain("height: 110%;");
    expect(card).not.toContain("height: calc(");
    expect(card).toContain("aspect-ratio: 5 / 7;");
    expect(card).toContain("border: 2px solid var(--unit-accent);");
    expect(card).toContain("0 6px 14px rgba(0, 0, 0, 0.55),");
    expect(card).toContain("0 0 14px rgba(246, 207, 122, 0.2);");
    expect(card).toContain("transform: none;");
    expect(card).toContain("transform-style: flat;");
    expect(card).toContain("transition: transform 0.16s ease;");
    expect(card).toContain("will-change: transform;");
    expect(card).not.toContain(
      "transition:\n    transform 0.16s ease,\n    filter",
    );
    expect(card).not.toContain("filter");
    expect(card).toContain("animation: unit-in-top 0.22s ease-out;");

    const cardGlow = block(
      section,
      ".game-page--battle .battle-table .unit-card::before {",
    );
    expect(cardGlow).toContain("opacity: 0;");
    expect(cardGlow).toContain("transition: opacity 0.16s ease;");
    expect(cardGlow).toContain("pointer-events: none;");
    expect(
      block(
        section,
        ".game-page--battle .battle-table .unit-card:hover::before,\n.game-page--battle .battle-table .unit-card:focus-visible::before {",
      ),
    ).toContain("opacity: 1;");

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
    expect(cardHover).toContain("z-index: 30;");
    expect(cardHover).toContain("transform: translateY(-10px) scale(1.2);");
    expect(cardHover).toContain("border-color: #f4d78f;");
    expect(cardHover).toContain("0 0 24px rgba(246, 207, 122, 0.48),");
    expect(cardHover).not.toContain("filter:");
    expect(card).not.toContain("box-shadow 0.16s");

    const desktopCard = block(
      desktop,
      ".game-page--battle .battle-table .unit-card {",
    );
    expect(desktopCard).toContain("height: 110%;");
    expect(desktopCard).not.toContain("height: calc(");
    expect(desktopCard).toContain("aspect-ratio: 5 / 7;");
    const desktopCardHover = block(
      desktop,
      ".game-page--battle .battle-table .unit-card:hover,",
    );
    expect(desktopCardHover).toContain("z-index: 30;");
    expect(desktopCardHover).toContain(
      "transform: translateY(-10px) scale(1.2);",
    );
    expect(desktopCardHover).not.toContain("filter:");
    const oneCard = block(desktop, '.board-row[data-count="1"]');
    expect(oneCard).toContain("transform: scale(1.07);");
    const twoCards = block(desktop, '.board-row[data-count="2"]');
    expect(twoCards).toContain("transform: scale(1.035);");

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
    expect(fade).toContain("rgba(10, 7, 5, 0.9) 0%");
    expect(fade).toContain("rgba(10, 7, 5, 0.16) 34%");
    expect(fade).toContain("rgba(10, 7, 5, 0.04) 64%");
    expect(fade).toContain("rgba(10, 7, 5, 0.34) 100%");

    const top = block(
      section,
      ".game-page--battle .battle-table .unit-card .unit-top {",
    );
    expect(top).toContain("position: absolute;");
    expect(top).toContain("top: var(--edge);");
    expect(top).toContain("left: var(--edge);");
    expect(top).toContain("z-index: 5;");

    const power = block(
      section,
      ".game-page--battle .battle-table .unit-card .unit-power {",
    );
    expect(power).toContain("--gem-mid: var(--unit-accent, #b08a3e);");
    expect(power).toContain("position: relative;");
    expect(power).toContain("display: inline-flex;");
    expect(power).toContain("padding: 0 0.04rem;");
    expect(power).toContain("border: 0;");
    expect(power).toContain("border-radius: 0;");
    expect(power).toContain("background: none;");
    expect(power).toContain("box-shadow: none;");
    expect(power).toContain("width: var(--power-size);");
    expect(power).toContain("height: var(--power-size);");
    expect(power).toContain("font-family: var(--font-display);");
    expect(power).toContain("font-size: clamp(0.4rem, 0.98vh, 0.62rem);");
    expect(power).toContain("color: #fff8e1;");
    expect(power).toContain("filter: drop-shadow(");
    expect(power).not.toContain("border-radius: 50%;");
    expect(power).not.toContain("radial-gradient(");
    expect(
      block(
        section,
        ".game-page--battle .battle-table .unit-card .unit-power--buffed {",
      ),
    ).toContain("--gem-mid: #4f9a62;");
    expect(
      block(
        section,
        ".game-page--battle .battle-table .unit-card .unit-power--hurt {",
      ),
    ).toContain("--gem-mid: #a65454;");
    expect(
      block(
        section,
        ".game-page--battle .battle-table .unit-card .unit-power--frozen {",
      ),
    ).toContain("--gem-mid: #4a82b4;");

    const ability = block(
      section,
      ".game-page--battle .battle-table .unit-card .unit-ability {",
    );
    expect(ability).toContain("position: absolute;");
    expect(ability).toContain("bottom: 0;");
    expect(ability).toContain("left: 0;");
    expect(ability).toContain("flex-direction: column;");
    expect(ability).toContain("width: var(--ribbon-w);");
    expect(ability).toContain(
      "border-right: 1px solid rgba(216, 184, 120, 0.42);",
    );
    expect(ability).toContain("background: linear-gradient(");
    expect(ability).toContain("font-family: var(--font-display);");
    expect(
      block(
        section,
        ".game-page--battle .battle-table .unit-card .unit-ability-name {",
      ),
    ).toContain("display: none;");
    expect(
      block(
        section,
        ".game-page--battle .battle-table .unit-card .unit-ability-icon {",
      ),
    ).toContain("line-height: 1;");

    const body = block(
      section,
      ".game-page--battle .battle-table .unit-card .unit-body {",
    );
    expect(body).toContain("position: absolute;");
    expect(body).toContain("bottom: 0;");
    expect(body).toContain("flex-direction: column;");
    expect(body).toContain("border-top: 1px solid rgba(216, 184, 120, 0.4);");
    expect(body).toContain("rgba(30, 19, 10, 0.86) 0%");
    expect(body).toContain("rgba(15, 10, 6, 0.94) 60%");
    expect(body).toContain("rgba(10, 7, 4, 0.97) 100%");
    expect(body).toContain("text-align: center;");
    expect(
      block(
        section,
        ".game-page--battle .battle-table .unit-card--ability .unit-body {",
      ),
    ).toContain("padding-left: calc(var(--ribbon-w) + 0.1rem);");
    const name = block(
      section,
      ".game-page--battle .battle-table .unit-card .unit-name {",
    );
    expect(name).toContain("font-size: clamp(0.42rem, 0.84vh, 0.54rem);");
    expect(name).toContain("color: #fff3d6;");
    expect(name).toContain("text-shadow:");
    expect(name).toContain("-webkit-line-clamp: 2;");

    const rowUnits = block(
      section,
      ".game-page--battle .battle-table .row-units {",
    );
    expect(rowUnits).toContain("justify-content: safe center;");
    expect(rowUnits).toContain("gap: clamp(0.12rem, 0.26vw, 0.24rem);");
    expect(rowUnits).toContain("padding: 0 clamp(0.18rem, 0.4vw, 0.4rem);");
    expect(rowUnits).toContain("overflow: visible;");
    const desktopRowUnits = block(
      desktop,
      ".game-page--battle .battle-table .row-units {",
    );
    expect(desktopRowUnits).toContain("justify-content: safe center;");
    expect(desktopRowUnits).toContain("gap: clamp(0.1rem, 0.22vw, 0.2rem);");
    expect(desktopRowUnits).toContain(
      "padding: 0 clamp(0.14rem, 0.3vw, 0.32rem);",
    );
    expect(desktopRowUnits).toContain("overflow: visible;");
    // В очень длинном ряду возвращается горизонтальная прокрутка.
    const overflowRowUnits = block(
      section,
      ".game-page--battle .battle-table .row-units:has(.unit-card:nth-child(16)) {",
    );
    expect(overflowRowUnits).toContain("overflow-x: auto;");
    expect(overflowRowUnits).toContain("overflow-y: hidden;");
    const rowPlank = block(
      section,
      ".game-page--battle .table-half .board-row .row-plank,",
    );
    expect(rowPlank).toContain("padding: 0 0.35rem 0 0.28rem;");
    const desktopRowPlank = block(
      desktop,
      ".game-page--battle .table-half .board-row .row-plank {",
    );
    expect(desktopRowPlank).toMatch(/padding: 0 clamp\(0\.24rem/);

    expect(board).not.toContain("<CardFrame");
    expect(board).not.toContain("card-frame");
  });

  it("карты руки — вертикальный формат 5:7: медальон силы, арт и нижние иконки ряда/способности, имя скрыто по умолчанию", () => {
    const handFace = fnBlock(board, "HandCardFace");
    for (const className of [
      "hc-art",
      "hc-art-img",
      "hc-art-fade",
      "hc-power",
      "hc-body",
      "hc-icons",
      "hc-icon",
      "hc-icon--row",
      "hc-icon--ability",
      "hc-name",
      "hc-special-bg",
      "hc-sigil",
    ]) {
      expect(handFace, `нет класса ${className}`).toContain(className);
    }
    for (const legacy of [
      "hc-top",
      "hc-kind",
      "hc-ability",
      "hc-row",
      "hc-latin",
      "hc-text",
    ]) {
      expect(handFace, `лишний класс ${legacy}`).not.toContain(legacy);
    }
    expect(handFace).not.toContain("SPECIAL_INFO");
    expect(handFace).toContain("ABILITY_INFO[def.ability].icon");
    expect(handFace).not.toContain("cardRule(");
    expect(handFace).toContain('const special = def.kind !== "hero";');
    expect(handFace).toContain("const art = weatherArt(def.id);");
    expect(handFace).toContain("ROW_ICONS[def.row]");
    expect(handFace).toContain("def.shortName ?? def.name");
    expect(handFace).toContain("hc-art hc-art--${def.kind}");
    expect(handFace).toContain("<WeatherScene def={def} />");
    expect(handFace).toContain('className="hc-special-bg"');
    expect(handFace).toContain('className="hc-sigil"');
    expect(handFace).toContain("cardIcon(def)");
    expect(handFace).toContain("hc-art-img hc-art-img--weather");
    expect(handFace).not.toContain("<CardFrame");
    expect(handFace).not.toContain("card-frame");
    expect(handFace).toContain("hc-art-fade");
    expect(handFace.indexOf("hc-art-img--weather")).toBeLessThan(
      handFace.indexOf("<WeatherScene def={def} />"),
    );
    expect(handFace.indexOf("<WeatherScene def={def} />")).toBeLessThan(
      handFace.indexOf('className="hc-special-bg"'),
    );
    expect(handFace.indexOf('className="hc-special-bg"')).toBeLessThan(
      handFace.indexOf('className="hc-sigil"'),
    );

    // Поздний блок Gwent-стиля скрывает имена и рисует нижние иконки, не перекрывая арт и силу.
    const gwentMarker =
      "/* ---------- Gwent-стиль карт: имена скрыты, ряд и способность внизу ---------- */";
    const gwentStart = css.indexOf(gwentMarker);
    expect(gwentStart).toBeGreaterThan(0);
    const gwent = css.slice(gwentStart);
    expect(
      block(gwent, ".game-page--battle .battle-table .unit-card .unit-name {"),
    ).toContain("display: none !important;");
    expect(
      block(
        gwent,
        ".game-page--battle .battle-table .unit-card .unit-icon--row {",
      ),
    ).toContain("color: #ffd88a;");
    expect(
      block(
        gwent,
        ".game-page--battle .battle-table .unit-card .unit-icon--ability {",
      ),
    ).toContain("color: #d8eeff;");
    const handName = block(gwent, ".game-page--battle .hand-card .hc-name {");
    expect(handName).toContain("opacity: 0 !important;");
    expect(handName).toContain("visibility: hidden !important;");
    expect(handName).toContain("font-size: 0.55rem !important;");
    const revealName = block(
      gwent,
      ".game-page--battle .hand-slot:hover .hand-card .hc-name,",
    );
    expect(revealName).toContain("opacity: 1 !important;");
    expect(revealName).toContain("visibility: visible !important;");
    expect(revealName).toContain("transform: translate(-50%, 0) !important;");
    expect(gwent).toContain(
      '.game-page--battle .hand-slot[data-selected="true"] .hand-card .hc-name {',
    );
    expect(gwent).toContain(
      ".game-page--battle .hand-slot:focus-within .hand-card .hc-name",
    );
    expect(
      block(
        gwent,
        '.game-page--battle .hand-card .hc-icon--ability[data-ability="clear"] {',
      ),
    ).toContain("color: #ffe9a8;");
    expect(css).toContain("font-size: 0.875rem !important;");

    const handCard = block(section, ".game-page--battle .hand-card {");
    expect(handCard).toContain("width: 100%;");
    expect(handCard).toContain("height: 100%;");
    expect(handCard).toContain("aspect-ratio: 5 / 7;");
    expect(handCard).toContain("container-type: inline-size;");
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
    const special = block(
      section,
      '.game-page--battle .hand-card[data-kind="weather"],\n.game-page--battle .hand-card[data-kind="clear"] {',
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
    expect(fade).toContain("rgba(10, 8, 6, 0.92) 0%");
    expect(fade).toContain("rgba(10, 8, 6, 0.28) 40%");
    expect(fade).toContain("rgba(10, 8, 6, 0.06) 66%");
    expect(fade).toContain("rgba(10, 8, 6, 0.46) 100%");

    const power = block(section, ".game-page--battle .hand-card .hc-power {");
    expect(power).toContain("position: absolute;");
    expect(power).toContain("top: var(--edge);");
    expect(power).toContain("left: var(--edge);");
    expect(power).toContain("border-radius: 50%;");
    expect(power).toContain("width: var(--power-size);");
    expect(power).toContain("height: var(--power-size);");
    expect(power).toContain("border: 1.5px solid var(--card-accent);");
    expect(power).toContain("background: radial-gradient(");
    expect(power).toContain("font-family: var(--font-display);");
    expect(power).toContain("color: #fff0c8;");

    const body = block(section, ".game-page--battle .hand-card .hc-body {");
    expect(body).toContain("position: absolute;");
    expect(body).toContain("bottom: 0;");
    expect(body).toContain("flex-direction: column;");
    expect(body).toContain("border-top: 1px solid rgba(216, 184, 120, 0.5);");
    expect(body).toContain("background: linear-gradient(");
    expect(body).toContain("text-align: left;");
    expect(
      block(
        section,
        '.game-page--battle .hand-card[data-ability="true"] .hc-body {',
      ),
    ).toContain(
      "padding-left: calc(var(--ribbon-w) + clamp(0.2rem, 0.45vh, 0.3rem));",
    );
    const name = block(section, ".game-page--battle .hand-card .hc-name {");
    expect(name).toContain("line-height: 1.08;");
    expect(name).toContain("color: #fff3d8;");
    expect(name).toContain("text-shadow:");
    expect(name).toContain("-webkit-line-clamp: 2;");
    expect(
      block(section, ".game-page--battle .hand-card .hc-name::before,"),
    ).toContain("display: none;");

    // Погодные карты с готовым артом: картинка от края до края без общей рамы и цветной обводки.
    const artCard = block(
      section,
      '.game-page--battle .hand-card[data-art="true"] {',
    );
    expect(artCard).toContain("border: 0;");
    expect(artCard).toContain("--edge: clamp(0.5rem, 1.05vh, 0.68rem);");
    expect(section).not.toContain(
      '.game-page--battle .hand-card[data-art="true"]::after',
    );
    expect(css).not.toContain(".hand-card::after");
    expect(
      block(
        section,
        '.game-page--battle .hand-card[data-art="true"] .hc-art {',
      ),
    ).toContain("background: #0d0b08;");
    expect(
      block(section, ".game-page--battle .hand-card .hc-art-img--weather {"),
    ).toContain("object-position: 50% 50%;");
    const artBody = block(
      section,
      '.game-page--battle .hand-card[data-art="true"] .hc-body {',
    );
    expect(artBody).toContain("border-top-color: rgba(226, 178, 77, 0.42);");
    expect(artBody).toContain("background: linear-gradient(");
  });

  it("рука — веер на все карты: перекрытие, наклон, дуга, hover-выпрямление и подсветка", () => {
    const fan = block(section, ".game-page--battle .hand-fan {");
    expect(fan).toContain(
      "--hand-card-w: calc(var(--hand-card-h, 9.275rem) * 5 / 7);",
    );
    expect(fan).toContain("--hand-step-ratio: 0.79;");
    expect(fan).toContain("--fan-step-angle: 2.1deg;");
    expect(fan).toContain("--fan-max-angle: 10deg;");
    expect(fan).toContain("--fan-arc: 0.05;");
    expect(fan).toContain("--fan-lift: 0.23;");
    expect(fan).toContain("display: flex;");
    expect(fan).toContain("align-items: flex-end;");
    expect(fan).toContain("justify-content: flex-start;");
    expect(fan).toContain("width: 100%;");
    expect(fan).toContain("padding: 0.1rem 0.75rem 2.1rem;");
    expect(fan).not.toContain("gap:");
    expect(fan).toContain("pointer-events: none;");

    // Больше десяти карт — веер уплотняется сам, чтобы не вылезать за стол.
    expect(
      block(
        section,
        ".game-page--battle .hand-fan:where(:has(.hand-slot:nth-child(11))) {",
      ),
    ).toContain("--hand-step-ratio: 0.74;");
    expect(
      block(
        section,
        ".game-page--battle .hand-fan:where(:has(.hand-slot:nth-child(13))) {",
      ),
    ).toContain("--hand-step-ratio: 0.68;");
    expect(
      block(
        section,
        ".game-page--battle .hand-fan:where(:has(.hand-slot:nth-child(16))) {",
      ),
    ).toContain("--hand-step-ratio: 0.62;");

    const desktopPage = block(desktop, ".game-page.game-page--battle {");
    expect(desktopPage).toContain(
      "--hand-card-h: clamp(7.525rem, 13.44vh, 9.275rem);",
    );
    expect(desktopPage).not.toContain("--hand-gap");
    expect(desktopPage).toContain(
      "--hand-reserve: calc(var(--hand-card-h) + 2.2rem);",
    );

    const slot = block(section, ".game-page--battle .hand-slot {");
    expect(slot).toContain("z-index: calc(var(--i, 0) + 1);");
    expect(slot).toContain("width: var(--hand-card-w);");
    expect(slot).toContain("height: var(--hand-card-h, 9.275rem);");
    expect(slot).toContain("min-width: 0;");
    expect(slot).toContain("transform-origin: 50% 115%;");
    expect(slot).toContain(
      "calc(var(--arc, 0) * var(--hand-card-h, 9.275rem) * var(--fan-arc))",
    );
    expect(slot).toContain("calc(var(--offset, 0) * var(--fan-step-angle))");
    expect(slot).toContain("var(--fan-max-angle)");
    expect(slot).toContain("pointer-events: auto;");

    expect(
      block(section, ".game-page--battle .hand-slot + .hand-slot {"),
    ).toContain(
      "margin-left: calc(var(--hand-card-w) * (var(--hand-step-ratio) - 1));",
    );
    expect(
      block(section, ".game-page--battle .hand-slot:first-child {"),
    ).toContain("margin-left: auto;");
    expect(
      block(section, ".game-page--battle .hand-slot:last-child {"),
    ).toContain("margin-right: auto;");

    const hover = block(
      section,
      ".game-page--battle .hand-slot:hover,\n.game-page--battle .hand-slot:focus-within {",
    );
    expect(hover).toContain("z-index: 80;");
    expect(hover).toContain(
      "calc(var(--hand-card-h, 9.275rem) * var(--fan-lift) * -1)",
    );
    expect(hover).toContain("rotate(0deg) scale(1.16);");
    const selected = block(
      section,
      '.game-page--battle .hand-slot[data-selected="true"] {',
    );
    expect(selected).toContain("z-index: 50;");
    expect(selected).toContain(
      "translateY(calc(var(--hand-card-h, 9.275rem) * -0.045))",
    );
    expect(selected).toContain("rotate(0deg) scale(1.02);");

    const handCard = block(
      section,
      ".game-page--battle .hand-slot .hand-card {",
    );
    expect(handCard).toContain("width: 100%;");
    expect(handCard).toContain("height: 100%;");
    expect(handCard).toContain("min-height: 0;");
    expect(handCard).toContain("aspect-ratio: 5 / 7;");
    expect(handCard).toContain("overflow: hidden;");
    expect(handCard).toContain("cursor: pointer;");
    expect(handCard).toContain("transition: none;");
    expect(handCard).not.toContain("height: auto;");
    expect(slot).toContain("will-change: transform;");
    expect(
      block(
        section,
        '.game-page--battle .hand-slot[data-selected="true"] .hand-card {',
      ),
    ).toContain("border-color: #e6c98e;");
    const hoverCard = block(
      section,
      ".game-page--battle .hand-slot:hover .hand-card,\n.game-page--battle .hand-slot:focus-within .hand-card {",
    );
    expect(hoverCard).toContain("border-color: #f4d78f;");
    expect(hoverCard).not.toContain("filter:");
    expect(hoverCard).not.toContain("box-shadow:");
    const handGlow = block(section, ".game-page--battle .hand-slot::after {");
    expect(handGlow).toContain("opacity: 0;");
    expect(handGlow).toContain("transition: opacity 0.18s ease;");
    expect(handGlow).toContain("0 0 42px rgba(246, 207, 122, 0.3),");
    expect(
      block(
        section,
        '.game-page--battle .hand-slot:hover::after,\n.game-page--battle .hand-slot:focus-within::after,\n.game-page--battle .hand-slot[data-selected="true"]:hover::after,\n.game-page--battle .hand-slot[data-selected="true"]:focus-within::after {',
      ),
    ).toContain("opacity: 1;");
    const handFaceGlow = block(
      section,
      ".game-page--battle .hand-slot .hand-card::before {",
    );
    expect(handFaceGlow).toContain("transition: opacity 0.18s ease;");
    expect(handFaceGlow).toContain("pointer-events: none;");

    // Крупной hover-копии по центру больше нет: остаются карта в руке и Q-просмотр.
    expect(section).not.toContain("hand-preview");
    expect(board).not.toContain("hand-preview");
    expect(board).not.toContain("HandPreview");
    expect(board).not.toContain("handPreviewCard");

    const hand = block(desktop, ".game-page--battle .hand-area {");
    expect(hand).toContain("position: absolute;");
    expect(hand).toContain("left: 0;");
    expect(hand).toContain("right: 0;");
    expect(hand).toContain("bottom: 0;");
    expect(hand).toContain("z-index: 35;");
    expect(hand).toContain("pointer-events: none;");

    // Веер: все карты руки сразу, без окна, колеса и кнопок прокрутки.
    expect(board).not.toContain("HAND_WINDOW");
    expect(board).not.toContain("hand-window");
    expect(section).not.toContain("hand-window");
    expect(section).not.toContain("--hand-gap");
    const handFan = fnBlock(board, "HandFan");
    expect(handFan).toContain("const mid = (count - 1) / 2;");
    expect(handFan).toContain("const maxOffset = Math.max(1, mid);");
    expect(handFan).toContain("(offset / maxOffset) ** 2");
    expect(handFan).toContain("hand.map((unit, index) =>");
    expect(handFan).not.toContain("hand.slice");
    expect(handFan).not.toContain("onWheel");
    expect(handFan).not.toContain("revealCard");
    expect(handFan).not.toContain("shiftWindow");
    expect(handFan).not.toContain("windowStart");
    expect(handFan).toContain('"--i": String(index),');
    expect(handFan).toContain('"--offset": String(offset),');
    expect(handFan).toContain('"--arc": arc.toFixed(3),');
    expect(handFan).toContain(
      'data-selected={isSelected ? "true" : undefined}',
    );
    expect(handFan).toContain("<HandCardFace");
    expect(handFan).toContain('data-ability={ability.name ? "true" : "false"}');
    expect(handFan).toContain("onMouseEnter");
    expect(handFan).toContain("onFocus");

    expect(board.match(/<HandCardFace /g)).toHaveLength(1);
    expect(board).toContain(
      "<RulesOverlay onClose={() => setRulesOpen(false)} />",
    );
    expect(board).toContain(
      "<CardZoom card={zoom} onClose={() => setZoom(null)} />",
    );
  });

  it("погода в арте карты и Q-просмотра: canvas-сцена, палитры мороза/тумана/дождя/ясной и замирание в reduced motion", () => {
    const scene = block(section, ".weather-scene {");
    expect(scene).toContain("position: absolute;");
    expect(scene).toContain("inset: 0;");
    expect(scene).toContain("z-index: 0;");
    expect(scene).toContain("perspective: 34rem;");
    expect(scene).toContain("perspective-origin: 50% 44%;");
    expect(scene).toContain("transform-style: preserve-3d;");
    expect(scene).toContain("pointer-events: none;");
    expect(block(section, ".weather-sky {")).toContain(
      "transform: translateZ(-4rem);",
    );
    expect(block(section, ".weather-clouds {")).toContain(
      "transform: translateZ(-1.7rem);",
    );
    expect(block(section, ".weather-fx--far {")).toContain(
      "transform: translateZ(0.25rem);",
    );
    expect(block(section, ".weather-fx--near {")).toContain(
      "transform: translateZ(2.1rem);",
    );
    expect(block(section, ".weather-glow {")).toContain(
      "transform: translateZ(0.9rem);",
    );
    expect(block(section, ".weather-flash {")).toContain(
      "transform: translateZ(2.6rem);",
    );

    // Ледяной Шип / Буря Айсрока: ледяное небо, облака, мелкий и крупный снег, вихрь и свечение.
    expect(block(section, ".weather-scene--melee .weather-sky {")).toContain(
      "linear-gradient(168deg, #06182f",
    );
    expect(
      block(section, ".weather-scene--melee .weather-clouds::before {"),
    ).toContain("animation: weather-cloud-drift 15s");
    expect(
      block(section, ".weather-scene--melee .weather-fx--far::before {"),
    ).toContain("animation: weather-snow-fall 6.8s linear infinite;");
    expect(
      block(section, ".weather-scene--melee .weather-fx--near::before {"),
    ).toContain("animation: weather-snow-fall-near 4.6s linear infinite;");
    expect(block(section, ".weather-scene--melee .weather-glow {")).toContain(
      "animation: weather-glow-pulse 4.8s",
    );
    expect(
      block(section, ".weather-scene--melee .weather-glow::before {"),
    ).toContain("repeating-conic-gradient(");

    // Кромешный туман: два плана ползущих полос и мутное свечение.
    expect(
      block(section, ".weather-scene--ranged .weather-fx--far::before {"),
    ).toContain("animation: weather-fog-bank 20s");
    expect(
      block(section, ".weather-scene--ranged .weather-fx--near::before {"),
    ).toContain("animation: weather-fog-wisp 11s");
    expect(block(section, ".weather-scene--ranged .weather-glow {")).toContain(
      "animation: weather-glow-pulse 6.2s",
    );

    // Проливной дождь: два плана косых струй и редкая вспышка молнии.
    expect(
      block(section, ".weather-scene--siege .weather-fx--far {"),
    ).toContain("animation: weather-rain-fall 1.05s linear infinite;");
    expect(
      block(section, ".weather-scene--siege .weather-fx--near {"),
    ).toContain("animation: weather-rain-fall-near 0.62s linear infinite;");
    expect(block(section, ".weather-scene--siege .weather-flash {")).toContain(
      "animation: weather-lightning 7.4s linear infinite;",
    );

    // Ясная погода: золотое небо, восходящие искры, вращающиеся лучи.
    expect(
      block(section, ".weather-scene--clear .weather-fx--far::before {"),
    ).toContain("animation: weather-motes-rise 8s linear infinite;");
    expect(
      block(section, ".weather-scene--clear .weather-fx--near::before {"),
    ).toContain("animation: weather-sparkle-rise 5.6s linear infinite;");
    expect(
      block(section, ".weather-scene--clear .weather-glow::before {"),
    ).toContain("animation: weather-spin 42s linear infinite;");

    for (const frame of [
      "weather-cloud-drift",
      "weather-fog-bank",
      "weather-fog-wisp",
      "weather-snow-fall",
      "weather-snow-fall-near",
      "weather-rain-fall",
      "weather-rain-fall-near",
      "weather-lightning",
      "weather-motes-rise",
      "weather-sparkle-rise",
      "weather-spin",
      "weather-glow-pulse",
      "weather-sigil-float",
    ]) {
      expect(section, `нет @keyframes ${frame}`).toContain(
        `@keyframes ${frame} {`,
      );
    }

    // Знак особой карты парит впереди сцены и получает цвет стихии.
    expect(
      block(
        section,
        '.game-page--battle .hand-card[data-kind="weather"] .hc-sigil,\n.card-zoom[data-kind="weather"] .cz-sigil {',
      ),
    ).toContain("color: #e8f6ff;");
    expect(
      block(
        section,
        '.game-page--battle .hand-card[data-kind="weather"] .hc-sigil,\n.game-page--battle .hand-card[data-kind="clear"] .hc-sigil {',
      ),
    ).toContain("z-index: 2;");
    expect(
      block(
        section,
        '.card-zoom[data-kind="weather"] .cz-sigil,\n.card-zoom[data-kind="clear"] .cz-sigil {',
      ),
    ).toContain("z-index: 3;");

    const weatherScene = read("src/components/game/weather-scene.tsx");
    expect(weatherScene).toContain("export function WeatherScene(");
    expect(weatherScene).toContain('def.kind === "weather"');
    expect(weatherScene).toContain('def.kind === "clear"');
    expect(weatherScene).toContain("? kindForRow(row)");
    expect(weatherScene).toContain('def.id.endsWith("rain")');
    expect(weatherScene).toContain(': "fog"');
    expect(weatherScene).toContain("if (!isClear && !kind) return null;");
    expect(weatherScene).toContain('className="weather-scene-canvas"');
    expect(weatherScene).toContain('aria-hidden="true"');
    expect(weatherScene).toContain(
      "const theme = kind ? themeFor(kind, side) : null;",
    );
    expect(weatherScene).toContain('"(prefers-reduced-motion: reduce)"');
    expect(weatherScene).toContain("if (reduceMotion) {");
    expect(weatherScene).toContain("frame(performance.now());");
    expect(weatherScene).toContain("cancelAnimationFrame(raf);");
    expect(weatherScene).toContain("new ResizeObserver(resize)");
    expect(weatherScene).toContain(
      'document.addEventListener("visibilitychange", onVisibility)',
    );
    expect(weatherScene).toContain("requestAnimationFrame(frame)");
    expect(weatherScene).not.toContain("weather-sky");
    expect(weatherScene).not.toContain("weather-clouds");
    expect(weatherScene).not.toContain("weather-fx--far");

    const weatherCanvasCss = block(css, ".weather-scene-canvas {");
    expect(weatherCanvasCss).toContain("position: absolute;");
    expect(weatherCanvasCss).toContain("inset: 0;");
    expect(weatherCanvasCss).toContain("width: 100%;");
    expect(weatherCanvasCss).toContain("height: 100%;");
    expect(weatherCanvasCss).toContain("display: block;");

    const handFace = fnBlock(board, "HandCardFace");
    expect(handFace.indexOf("<WeatherScene def={def} />")).toBeGreaterThan(
      handFace.indexOf("hc-art"),
    );
    expect(handFace.indexOf("<WeatherScene def={def} />")).toBeLessThan(
      handFace.indexOf("hc-special-bg"),
    );
    const zoom = read("src/components/game/card-zoom.tsx");
    expect(zoom).toContain('import { WeatherScene } from "./weather-scene";');
    const czArt = zoom.indexOf("cz-art cz-art--");
    expect(zoom.indexOf("<WeatherScene def={def} />")).toBeGreaterThan(czArt);
    expect(zoom.indexOf("<WeatherScene def={def} />")).toBeLessThan(
      zoom.indexOf("cz-special-bg"),
    );
    const art = zoom.indexOf("const art = zoomArt(def.id);");
    expect(art).toBeGreaterThan(0);
    expect(zoom).toContain(
      '<img className="cz-img" src={art} alt="" draggable={false} />',
    );
    expect(zoom).toContain(
      'className={`cz-art cz-art--${def.kind} ${art ? "cz-art--photo" : ""}`}',
    );
    expect(zoom).not.toContain("cz-latin");
    const zoomCss = read("src/app/globals.css");
    expect(block(zoomCss, ".cz-art.cz-art--photo {")).toContain("#080706;");
    expect(block(zoomCss, ".cz-img {")).toContain("object-fit: cover;");
    expect(block(zoomCss, ".cz-art--photo .cz-art-fade {")).toContain(
      "rgba(5, 5, 5, 0.6) 100%",
    );
  });

  it("погода на ряду: canvas-сцена RowWeather для мороза, тумана и ливня и замирание в reduced motion", () => {
    const weatherScene = read("src/components/game/weather-scene.tsx");
    const rowWeather = fnBlock(weatherScene, "RowWeather");
    expect(rowWeather).toContain("const kind = kindProp ?? kindForRow(row);");
    expect(rowWeather).toContain("kind: kindProp,");
    expect(rowWeather).toContain("const baseTheme = themeFor(kind, source);");
    expect(rowWeather).toContain('"(prefers-reduced-motion: reduce)"');
    expect(rowWeather).toContain("requestAnimationFrame(frame)");
    expect(rowWeather).toContain("new ResizeObserver(resize)");
    expect(rowWeather).toContain("observer.observe(canvas)");
    expect(rowWeather).toContain("window.devicePixelRatio || 1");
    expect(rowWeather).toContain("devicePixelRatio || 1, 2");
    expect(rowWeather).toContain("canvas.width = Math.round(width * dpr);");
    expect(rowWeather).toContain("canvas.height = Math.round(height * dpr);");
    expect(rowWeather).toContain("ctx.setTransform(dpr, 0, 0, dpr, 0, 0);");
    expect(rowWeather).toContain(
      'document.addEventListener("visibilitychange", onVisibility)',
    );
    expect(rowWeather).toContain("cancelAnimationFrame(raf)");
    expect(rowWeather).toContain("drawAtmosphere();");
    expect(rowWeather).toContain(
      'if (kind === "frost") updateAndDrawFrost(dt);',
    );
    expect(rowWeather).toContain(
      'else if (kind === "fog") updateAndDrawFog(dt);',
    );
    expect(rowWeather).toContain("else updateAndDrawRain(dt);");
    expect(rowWeather).toContain("if (reduceMotion) {");
    expect(rowWeather).toContain("updateAndDrawRain(0);");
    expect(rowWeather).toContain("}, [kind, source]);");
    expect(rowWeather).toContain(
      "className={`row-weather row-weather--${kind}`}",
    );
    expect(rowWeather).toContain("data-source={source ?? undefined}");
    expect(rowWeather).toContain('aria-hidden="true"');
    expect(rowWeather).toContain(
      '<canvas ref={canvasRef} className="row-weather__canvas" />',
    );
    expect(rowWeather).toContain('<div className="row-weather__front" />');
    expect(rowWeather).not.toContain("row-frost-layer");
    expect(rowWeather).not.toContain("row-weather-far");
    expect(rowWeather).not.toContain("<RainCanvas />");
    expect(rowWeather).not.toContain("<FogCanvas />");

    // Канвас ряда прозрачен поверх дерева; рамка-виньетка — отдельный слой.
    const rowCanvas = block(css, ".row-weather__canvas {");
    expect(rowCanvas).toContain("display: block;");
    expect(rowCanvas).toContain("width: 100%;");
    expect(rowCanvas).toContain("height: 100%;");
    const rowWeatherBase = block(
      css,
      ".row-weather {\n  position: absolute;\n  inset: 0;\n  z-index: 1;\n  pointer-events: none;\n  overflow: hidden;\n  border-radius: inherit;\n}",
    );
    expect(rowWeatherBase).toContain("pointer-events: none;");
    expect(rowWeatherBase).toContain("overflow: hidden;");
    const rowWeatherFill = block(css, ".game-page--battle .row-weather {");
    expect(rowWeatherFill).toContain("inset: -1px;");
    expect(rowWeatherFill).toContain("border-radius: inherit;");
    const rowFront = block(css, ".row-weather__front {");
    expect(rowFront).toContain("position: absolute;");
    expect(rowFront).toContain("inset: 0;");
    expect(rowFront).toContain("pointer-events: none;");
    expect(rowFront).toContain("radial-gradient(");

    // Погода в руке и на ряду — один компонент weather-scene.tsx.
    expect(board).toContain(
      'import { RowWeather, WeatherScene } from "./weather-scene";',
    );
    const halfFn = fnBlock(board, "TableHalf");
    expect(halfFn).toContain("game.weatherCard[row] ?? null");
    expect(halfFn).toContain(
      'weatherCard === "radiant-rain" || weatherCard === "dire-rain"',
    );
    expect(halfFn).toContain('? "rain"');
    expect(halfFn).toContain(": undefined;");
    expect(halfFn).toContain("isRowWeathered(game, side, row)");
    const rowWeatherCall = halfFn.indexOf("<RowWeather");
    expect(rowWeatherCall).toBeGreaterThan(
      halfFn.indexOf('className="row-units"'),
    );
    const rowWeatherProps = halfFn.slice(rowWeatherCall, rowWeatherCall + 160);
    expect(rowWeatherProps).toContain("row={row}");
    expect(rowWeatherProps).toContain("source={weatherSource}");
    expect(rowWeatherProps).toContain("kind={weatherKind}");

    // Reduced motion: статичный кадр и отключённые анимации погоды.
    expect(reduced).toContain(".row-weather,");
    expect(reduced).toContain("animation: none !important;");
  });

  it("дождь осады: герой и подписи над полем дождя, как на замороженном ряду, и без жёсткой полосы отблеска", () => {
    const rainCanvas = read("src/components/game/rain-canvas.tsx");
    const sheenStart = rainCanvas.indexOf("const drawSheen =");
    expect(sheenStart).toBeGreaterThanOrEqual(0);
    const sheen = rainCanvas.slice(
      sheenStart,
      rainCanvas.indexOf("const getFlash", sheenStart),
    );
    // Радиальное свечение лужи заполняет весь квадрат радиуса: обрезка по 62% высоты давала жёсткую полосу.
    expect(sheen).toContain(
      "ctx.fillRect(x - radius, height - radius, radius * 2, radius * 2);",
    );
    expect(sheen).not.toContain("height * 0.62");
    expect(sheen).not.toContain("height * 0.38");

    // Осадный ряд с ливнем изолирует смешивание, как замороженный.
    const rainRow = block(
      section,
      ".game-page--battle .table-half .board-row:has(.row-weather--siege) {",
    );
    expect(rainRow).toContain("isolation: isolate;");

    // Подписи, медальон, эмблема, контейнер карт и сами карты идут над полем дождя без смешивания.
    const rainStack = block(
      section,
      ".game-page--battle .table-half .board-row:has(.row-weather--siege) .row-score,",
    );
    expect(rainStack).toContain(".row-emblem,");
    expect(rainStack).toContain(".row-name,");
    expect(rainStack).toContain(".row-units,");
    expect(rainStack).toContain(".unit-card {");
    expect(rainStack).toContain("position: relative;");
    expect(rainStack).toContain("z-index: 5;");
    expect(rainStack).toContain("mix-blend-mode: normal;");
    expect(rainStack).toContain("opacity: 1;");
    expect(rainStack).toContain("filter: none;");
    expect(rainStack).not.toContain(".row-weather--ranged");
    expect(rainStack).not.toContain(".row-weather--melee");

    const rainHoverCard = block(
      section,
      ".game-page--battle\n  .table-half\n  .board-row:has(.row-weather--siege)\n  .unit-card:hover,",
    );
    expect(rainHoverCard).toContain("z-index: 30;");
    expect(rainHoverCard).not.toContain("filter:");
    expect(
      block(
        section,
        ".game-page--battle\n  .table-half\n  .board-row:has(.row-weather--siege):has(.unit-card:hover)\n  .row-units,",
      ),
    ).toContain("z-index: 6;");

    const rainEmblem = block(
      section,
      ".game-page--battle .table-half .board-row:has(.row-weather--siege) .row-emblem {",
    );
    expect(rainEmblem).toContain("border-right: 0;");
    expect(rainEmblem).toContain("background: none;");
    expect(rainEmblem).toContain("box-shadow: none;");

    const rainName = block(
      section,
      ".game-page--battle .table-half .board-row:has(.row-weather--siege) .row-name {",
    );
    expect(rainName).toContain("padding: 6px 10px;");
    expect(rainName).toContain("border: 1px solid rgba(180, 225, 255, 0.35);");
    expect(rainName).toContain("background: rgba(8, 14, 20, 0.72);");
    expect(rainName).toContain("color: #eaf6ff;");

    // Поле дождя остаётся над деревом ряда, но под поднятыми картами и подписями.
    expect(block(section, ".row-weather {")).toContain("z-index: 2;");
  });

  it("лёд замороженного ряда: canvas-иней, палитра мороза и мягкая ледяная кромка RowWeather", () => {
    const weatherScene = read("src/components/game/weather-scene.tsx");
    const rowWeather = fnBlock(weatherScene, "RowWeather");
    expect(rowWeather).toContain('kind === "frost"');
    expect(rowWeather).toContain("buildFrostOverlay(");
    expect(rowWeather).toContain('42 + (source === "dire" ? 9 : 0)');
    expect(rowWeather).toContain("frostOverlay");
    expect(rowWeather).toContain("updateAndDrawFrost(dt)");
    expect(rowWeather).toContain("updateAndDrawFrost(0)");
    expect(rowWeather).toContain('className="row-weather__canvas"');
    expect(rowWeather).toContain('className="row-weather__front"');
    expect(rowWeather).toContain('aria-hidden="true"');
    expect(rowWeather).not.toContain("row-frost-layer");
    expect(rowWeather).not.toContain("row-frost-panorama");
    expect(rowWeather).not.toContain("row-frost-crust");

    const frost = weatherScene.slice(
      weatherScene.indexOf("const updateAndDrawFrost ="),
      weatherScene.indexOf("const updateAndDrawFog ="),
    );
    expect(frost.length).toBeGreaterThan(1000);
    expect(frost).toContain("const density = 0.45 + 0.55 *");
    expect(frost).toContain("if (frostOverlay) {");
    expect(frost).toContain(
      "ctx.drawImage(frostOverlay, 0, 0, width, height);",
    );
    expect(frost).toContain('ctx.globalCompositeOperation = "screen";');
    expect(rowWeather).toContain("const MAX_FLAKES = 180;");
    expect(rowWeather).toContain("const MAX_SHARDS = 30;");
    expect(frost).toContain("spawnFlake();");
    expect(frost).toContain("spawnShard();");

    // Палитра themeFor для мороза не менялась.
    expect(weatherScene).toContain('primary: "rgba(215, 235, 255, 0.98)"');
    expect(weatherScene).toContain('primary: "rgba(242, 252, 255, 1)"');
    expect(weatherScene).toContain('secondary: "rgba(145, 180, 255, 0.9)"');
    expect(weatherScene).toContain('secondary: "rgba(170, 230, 255, 0.92)"');
    expect(weatherScene).toContain('glow: "rgba(120, 160, 255, 0.36)"');
    expect(weatherScene).toContain('glow: "rgba(150, 225, 255, 0.34)"');

    // Ледяная кромка ряда — мягкая, без белого свечения.
    const frostFront = block(
      css,
      ".game-page--battle .row-weather--frost .row-weather__front {",
      true,
    );
    expect(frostFront).toContain("background: none !important;");
    expect(frostFront).toContain("inset 0 0 0 1px rgba(200, 232, 255, 0.22)");
    expect(frostFront).toContain("inset 0 0 14px rgba(150, 205, 255, 0.14)");
    expect(frostFront).toContain(
      "inset 0 -6px 12px rgba(190, 230, 255, 0.12) !important",
    );
    const frostBaseFront = block(
      css,
      ".row-weather--frost .row-weather__front {\n  box-shadow:\n    inset 0 0 18px",
    );
    expect(frostBaseFront).toContain("inset 0 0 18px rgba(0, 0, 0, 0.35)");
    expect(frostBaseFront).toContain(
      "inset 0 -8px 18px rgba(190, 232, 255, 0.22)",
    );
    const rowWeatherFill = block(css, ".game-page--battle .row-weather {");
    expect(rowWeatherFill).toContain("inset: -1px;");
    expect(rowWeatherFill).toContain("border-radius: inherit;");
    expect(reduced).toContain(".row-weather,");
  });

  it("туман дальнего боя: canvas-сцена RowWeather — полнорядная дымка, клочья и палитра", () => {
    const weatherScene = read("src/components/game/weather-scene.tsx");
    const rowWeather = fnBlock(weatherScene, "RowWeather");
    expect(weatherScene).not.toContain(
      'import { FogCanvas } from "./fog-canvas";',
    );
    expect(rowWeather).toContain('kind === "fog"');
    expect(rowWeather).toContain("updateAndDrawFog(dt)");
    expect(rowWeather).toContain("updateAndDrawFog(0)");
    expect(rowWeather).toContain("const count = 36;");
    expect(rowWeather).toContain("cloudSprites");
    expect(rowWeather).not.toContain("<FogCanvas />");
    expect(rowWeather).not.toContain("row-fog-canvas");

    const fog = weatherScene.slice(
      weatherScene.indexOf("const updateAndDrawFog ="),
      weatherScene.indexOf("const updateAndDrawRain ="),
    );
    expect(fog.length).toBeGreaterThan(1000);
    expect(fog).toContain("const density = 0.6 + 0.4 *");
    // Полнорядная подложка тумана: холодная у Тьмы, светлая у Света.
    expect(fog).toContain('base.addColorStop(0, "rgba(140, 205, 195, 0.34)");');
    expect(fog).toContain(
      'base.addColorStop(0.45, "rgba(165, 218, 208, 0.26)");',
    );
    expect(fog).toContain('base.addColorStop(1, "rgba(140, 205, 195, 0.38)");');
    expect(fog).toContain('base.addColorStop(0, "rgba(215, 228, 222, 0.34)");');
    expect(fog).toContain(
      'base.addColorStop(0.45, "rgba(228, 238, 232, 0.26)");',
    );
    expect(fog).toContain('base.addColorStop(1, "rgba(215, 228, 222, 0.38)");');
    expect(fog).toContain(
      "const edge = ctx.createLinearGradient(0, 0, width, 0);",
    );
    expect(fog).toContain('edge.addColorStop(0, "rgba(12, 18, 20, 0.42)");');
    expect(fog).toContain('ctx.globalCompositeOperation = "source-over";');
    expect(fog).not.toContain('ctx.globalCompositeOperation = "screen";');
    expect(fog).toContain("cloudSprites[(w.sprite + 1) % cloudSprites.length]");
    expect(fog).toContain("ctx.globalAlpha = alpha * 0.55;");
    expect(fog).toContain("ctx.globalAlpha = alpha * 0.52;");
    expect(fog).toContain("ctx.drawImage(");

    // Палитра themeFor для тумана.
    expect(weatherScene).toContain('primary: "rgba(210, 238, 230, 0.95)"');
    expect(weatherScene).toContain('primary: "rgba(240, 246, 242, 0.95)"');
    expect(weatherScene).toContain('cloudDark: "rgba(8, 22, 24, 0.62)"');
    expect(weatherScene).toContain('cloudDark: "rgba(18, 28, 30, 0.58)"');
    // Дальний ряд по умолчанию — туман, ближний — мороз.
    expect(weatherScene).toContain('return row === "melee" ? "frost" : "fog";');

    // Туман на ряду: мягкая дымчатая кромка.
    const fogFront = block(
      css,
      ".game-page--battle .row-weather--fog .row-weather__front {",
      true,
    );
    expect(fogFront).toContain("background: none !important;");
    expect(fogFront).toContain("inset 0 0 0 1px rgba(210, 232, 226, 0.28)");
    expect(fogFront).toContain("inset 0 0 28px rgba(190, 220, 214, 0.25)");

    // Тот же canvas-слой рисует туман в арте карты и в Q-просмотре.
    const weatherSceneFn = fnBlock(weatherScene, "WeatherScene");
    expect(weatherSceneFn).toContain('else if (kind === "fog")');
    expect(weatherSceneFn).toContain(
      "p.x += p.vx * (0.55 + 0.75 * Math.abs(windBase)) * dt;",
    );
    expect(weatherSceneFn).toContain(
      "const veil = ctx.createLinearGradient(0, 0, 0, h);",
    );
    expect(weatherSceneFn).toContain(
      'ctx.globalCompositeOperation = "screen";',
    );
  });

  it("ливень на ряду: сине-серый canvas-дождь поверх дерева без пересвета, редкая молния", () => {
    const weatherScene = read("src/components/game/weather-scene.tsx");
    const rowWeather = fnBlock(weatherScene, "RowWeather");
    const rain = rowWeather.slice(
      rowWeather.indexOf("const updateAndDrawRain ="),
    );
    expect(rain.length).toBeGreaterThan(1000);

    // Плотность и геометрия косого ливня сохранены: 320 капель, три плана.
    expect(rowWeather).toContain("const MAX_DROPS = 320;");
    expect(rowWeather).toContain("const MAX_SPLASH = 56;");
    expect(rowWeather).toContain(
      "0.42 + 0.58 * clamp01(0.5 + 0.5 * densityNoise(elapsed * 0.14))",
    );
    expect(rowWeather).toContain(
      "const depth = layer === 0 ? 0.65 : layer === 1 ? 0.95 : 1.3;",
    );
    expect(rowWeather).toContain("d.len = (11 + Math.random() * 16) * depth;");
    expect(rowWeather).toContain("d.vy = (460 + Math.random() * 300) * depth;");
    // Умеренные альфы слоёв вместо пересвеченных 0.38–0.64 / 0.62–0.90 / 0.85–1.0.
    expect(rowWeather).toContain("? 0.34 + Math.random() * 0.2");
    expect(rowWeather).toContain("? 0.52 + Math.random() * 0.22");
    expect(rowWeather).toContain(": 0.7 + Math.random() * 0.16;");

    // Капли сине-серые, source-over, только ближние с лёгким свечением, без белых ядер.
    expect(rain).toContain("ctx.globalAlpha = alpha * 0.24;");
    expect(rain).toContain("ctx.strokeStyle = theme.glow;");
    expect(rain).toContain("ctx.lineWidth = 4;");
    expect(rain).toContain("ctx.strokeStyle = theme.primary;");
    expect(rain).toContain("ctx.lineWidth = 1.5;");
    expect(rain).toContain('ctx.strokeStyle = "rgba(206, 224, 240, 0.72)";');
    expect(rain).toContain("ctx.lineWidth = 0.9;");
    expect(rain).toContain("ctx.lineWidth = d.layer === 0 ? 0.85 : 1.25;");
    expect(rain).not.toContain("rgba(255, 255, 255, 0.95)");
    expect(rain).not.toContain("ctx.lineWidth = 6;");
    expect(rain).not.toContain("ctx.lineWidth = 2.6;");
    expect(rain).toContain("ctx.ellipse(");
    expect(rain).toContain("ctx.globalAlpha = Math.max(0, sp.alpha);");

    // Брызги и отблеск умеренные: альфы полосы отблеска не выше 0.08.
    expect(rowWeather).toContain(
      "near ? 7 + Math.random() * 11 : 4 + Math.random() * 7",
    );
    expect(rowWeather).toContain("? 0.5 + Math.random() * 0.24");
    expect(rowWeather).toContain(": 0.34 + Math.random() * 0.2;");
    expect(rowWeather).toContain("sp.crown = near && Math.random() < 0.32;");
    expect(rain).toContain(
      'sheen.addColorStop(0.7, "rgba(128, 168, 198, 0.035)");',
    );
    expect(rain).toContain(
      'sheen.addColorStop(1, "rgba(156, 192, 220, 0.08)");',
    );
    expect(rain).toContain("ctx.globalAlpha = 0.06 * density;");

    // Молния редкая и не засвечивает ряд.
    expect(rain).toContain("flashQueue.push(elapsed);");
    expect(rain).toContain("if (Math.random() < 0.55) spawnBolt();");
    expect(rain).toContain("nextStrikeAt = elapsed + 3 + Math.random() * 4;");
    expect(rain).toContain(
      "flashEnergy = Math.max(flashEnergy, 0.62 + Math.random() * 0.12);",
    );
    expect(rain).toContain("ctx.globalAlpha = Math.min(1, 0.3 + flashEnergy);");
    expect(rain).toContain("ctx.lineWidth = 5;");
    expect(rain).toContain("ctx.shadowBlur = 16;");
    expect(rain).toContain("ctx.lineWidth = 2;");
    expect(rain).toContain(
      "ctx.globalAlpha = Math.min(1, 0.25 + flashEnergy * 0.6);",
    );
    expect(rain).toContain('ctx.strokeStyle = "rgba(224, 238, 250, 0.9)";');
    expect(rain).toContain("ctx.shadowBlur = 14;");
    expect(rain).toContain(
      "ctx.globalAlpha = Math.min(1, 0.35 + flashEnergy);",
    );
    expect(rain).toContain("? `rgba(200, 205, 238, ${0.25 * flashEnergy})`");
    expect(rain).toContain(": `rgba(200, 225, 245, ${0.25 * flashEnergy})`,");
    expect(rain).toContain("`rgba(160, 185, 215, ${0.1 * flashEnergy})`,");
    expect(rain).not.toContain("0.5 * flashEnergy");
    expect(rain).not.toContain("0.48 * flashEnergy");
    expect(rain).not.toContain("0.2 * flashEnergy");

    // Сине-серая палитра ливня только локально в RowWeather, themeFor не тронут.
    expect(rowWeather).toContain("const baseTheme = themeFor(kind, source);");
    expect(rowWeather).toContain('kind === "rain"');
    expect(rowWeather).toContain("...baseTheme,");
    expect(rowWeather).toContain('"rgba(196, 198, 226, 0.9)"');
    expect(rowWeather).toContain('"rgba(184, 208, 228, 0.9)"');
    expect(rowWeather).toContain('"rgba(160, 166, 198, 0.72)"');
    expect(rowWeather).toContain('"rgba(146, 176, 202, 0.72)"');
    expect(rowWeather).toContain('"rgba(130, 126, 186, 0.32)"');
    expect(rowWeather).toContain('"rgba(108, 146, 184, 0.32)"');
    expect(rowWeather).toContain('"rgba(158, 154, 196, 0.18)"');
    expect(rowWeather).toContain('"rgba(150, 176, 204, 0.18)"');
    const themeFn = weatherScene.slice(
      weatherScene.indexOf("function themeFor("),
      weatherScene.indexOf("function makeSoftDot("),
    );
    expect(themeFn).not.toContain("rgba(184, 208, 228, 0.9)");
    expect(themeFn).not.toContain("rgba(196, 198, 226, 0.9)");
    expect(themeFn).toContain('primary: "rgba(202, 184, 255, 0.92)"');
    expect(themeFn).toContain('primary: "rgba(198, 225, 255, 0.92)"');
    expect(themeFn).toContain('primary: "rgba(242, 252, 255, 1)"');
    expect(themeFn).toContain('primary: "rgba(210, 238, 230, 0.95)"');

    // Атмосфера: туман 0.85, ливень и запасные 0.65, мороз 0.35.
    expect(rowWeather).toMatch(
      /kind === "frost"\s*\?\s*0\.35\s*:\s*kind === "fog"\s*\?\s*0\.85\s*:\s*0\.65;/,
    );

    // CSS: канвас ливня в полную яркость, передняя дымка скрыта.
    const rainCanvas = block(
      css,
      ".row-weather--rain .row-weather__canvas {",
      true,
    );
    expect(rainCanvas).toContain("background: transparent !important;");
    expect(rainCanvas).toContain("opacity: 1 !important;");
    expect(rainCanvas).not.toContain("opacity: 0.4");
    const rainFront = block(
      css,
      ".game-page--battle .row-weather--rain .row-weather__front {",
      true,
    );
    expect(rainFront).toContain("opacity: 0 !important;");
    expect(rainFront).toContain("background: none !important;");
  });

  it("запасная RainCanvas: сине-серые капли, source-over, слабый отблеск и редкая молния", () => {
    const rainCanvas = read("src/components/game/rain-canvas.tsx");

    const streak = rainCanvas.slice(
      rainCanvas.indexOf("function makeStreakSprite("),
      rainCanvas.indexOf("function makeGlowSprite("),
    );
    expect(streak).toContain(
      'gradient.addColorStop(0, "rgba(180, 210, 230, 0)");',
    );
    expect(streak).toContain(
      'gradient.addColorStop(0.45, "rgba(190, 220, 240, 0.55)");',
    );
    expect(streak).toContain(
      'gradient.addColorStop(1, "rgba(220, 235, 245, 0.85)");',
    );
    expect(streak).not.toContain("#ffffff");
    expect(streak).not.toContain("#fff");
    expect(streak).toContain("ctx.lineWidth = 1.4;");
    expect(streak).toContain("ctx.shadowBlur = 1.5;");

    const drawRain = rainCanvas.slice(
      rainCanvas.indexOf("const drawRain ="),
      rainCanvas.indexOf("const getFlash ="),
    );
    expect(drawRain).not.toContain('"lighter"');
    expect(drawRain).toContain('ctx.globalCompositeOperation = "source-over";');
    expect(drawRain).toContain(
      "ctx.globalAlpha = drop.alpha * (near ? 1.1 : 0.9);",
    );
    expect(drawRain).toContain("ctx.globalAlpha = drop.alpha * 0.22;");

    const mist = rainCanvas.slice(
      rainCanvas.indexOf("const drawMist ="),
      rainCanvas.indexOf("const drawSplashes ="),
    );
    expect(mist).toContain(
      'band.addColorStop(1, "rgba(154, 194, 226, 0.08)");',
    );
    expect(mist).toContain(
      'glow.addColorStop(0, "rgba(140, 184, 224, 0.08)");',
    );
    expect(mist).not.toContain("0.13)");
    expect(mist).not.toContain("0.14)");
    expect(mist).toContain(
      "ctx.fillRect(x - radius, height - radius, radius * 2, radius * 2);",
    );

    const flash = rainCanvas.slice(
      rainCanvas.indexOf("const getFlash ="),
      rainCanvas.indexOf("const draw ="),
    );
    expect(flash).toContain("nextFlash = t + 3 + rng() * 4;");
    expect(flash).toContain("rgba(200, 225, 245, ${0.25 * flash})");
    expect(flash).not.toContain("0.55 * flash");
    expect(flash).toContain("ctx.lineWidth = 2;");
    expect(flash).toContain("ctx.shadowBlur = 16;");
    expect(flash).not.toContain("shadowBlur = 32;");

    // Детерминированный сид, reduced motion — статичный кадр без молнии.
    expect(rainCanvas).toContain("nextFlash = 3 + rng() * 4;");
    expect(rainCanvas).toContain("if (reduce.matches) drawStatic();");
    expect(rainCanvas).toContain("draw(0, 0, false);");
  });

  it("шапка с крестиком возврата, правила и слот погоды у лидера", () => {
    const headerStart = board.indexOf("<header");
    const headerEnd = board.indexOf("</header>", headerStart);
    expect(headerStart).toBeGreaterThanOrEqual(0);
    expect(headerEnd).toBeGreaterThan(headerStart);
    const header = board.slice(headerStart, headerEnd);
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

    expect(board).not.toContain("WeatherStrip");
    const weather = fnBlock(board, "WeatherSlot");
    expect(weather).toContain("game.weatherCard[row]");
    expect(weather).toContain("game.weatherBy[row] ?? null");
    expect(weather).toContain(
      "className={`weather-leader-stack weather-leader-stack--${side}`}",
    );
    expect(weather).toContain(
      "aria-label={`Погода стороны ${SIDE_INFO[side].name}`}",
    );
    expect(weather).toContain("weatherArt(id)");
    expect(weather).toContain(
      "/weather/${weatherCardId(row, source)}-full.jpeg",
    );
    expect(weather).toContain("/weather/${weatherCardId(row, side)}-full.jpeg");
    expect(weather).not.toMatch(/\.jpg/);
    expect(weather).toContain("weatherCardId(row, source)");
    expect(weather).toContain(
      "className={`weather-leader-card weather-leader-card--${side}`}",
    );
    expect(weather).not.toMatch(/className=\{`leader-card /);
    expect(weather).toContain('className="leader-face"');
    expect(weather).toContain("cardRule(def)");
    expect(weather).toContain("def.name");

    const halfFn = fnBlock(board, "TableHalf");
    expect(halfFn).toContain("game.weatherBy[row] ?? null");
    expect(halfFn).toContain("game.weatherCard[row] ?? null");
    expect(halfFn).toContain("weatherName(row, weatherSource, weatherCard)");
    expect(halfFn).toContain("weatherRule(row, weatherSource, weatherCard)");

    const sideBottomAt = halfFn.indexOf('<div className="table-side-bottom">');
    const leaderAt = halfFn.indexOf("<LeaderCard side={side} />");
    const weatherAt = halfFn.indexOf("<WeatherSlot side={side} game={game} />");
    expect(sideBottomAt).toBeGreaterThan(halfFn.indexOf("<PlayerCard"));
    expect(sideBottomAt).toBeLessThan(leaderAt);
    expect(leaderAt).toBeLessThan(weatherAt);
    // Карточка лидера и слот погоды растут в колонке под панелью стороны:
    // без flex-роста слота лидер схлопывался до 2px.
    const sideBottom = block(css, ".game-page--battle .table-side-bottom {");
    expect(sideBottom).toContain("display: flex;");
    expect(sideBottom).toContain("flex: 1 1 0;");
    expect(sideBottom).toContain("flex-direction: column;");
    expect(sideBottom).toContain("min-height: 0;");
    expect(block(css, ".game-page--battle .weather-slot-empty {")).toContain(
      "display: none;",
    );
    const stack = block(css, ".game-page--battle .weather-leader-stack {");
    expect(stack).toContain("flex: 0 0 auto;");
    expect(stack).toContain("flex-direction: row;");
    expect(stack).toContain("overflow-x: auto;");
    const weatherCard = block(css, ".game-page--battle .weather-leader-card {");
    expect(weatherCard).toContain("width: auto !important;");
    expect(weatherCard).toContain("height: 5rem !important;");
    expect(weatherCard).toContain("aspect-ratio: 4 / 5.4;");
    expect(
      block(css, ".game-page--battle .weather-leader-card .leader-name {"),
    ).toContain("text-overflow: ellipsis;");
    // Компактный ландшафт: карты погоды у лидера уменьшены, подписи скрыты.
    const compactLandscape = block(
      css,
      "@media (orientation: landscape) and (max-height: 520px) {",
      true,
    );
    expect(
      block(compactLandscape, ".game-page--battle .table-side-bottom {"),
    ).toContain("gap: 0.1rem;");
    expect(
      block(compactLandscape, ".game-page--battle .weather-leader-card {"),
    ).toContain("height: clamp(1.5rem, 8.5vh, 2rem) !important;");
    expect(
      block(
        compactLandscape,
        ".game-page--battle .battle-table .table-half .board-row {",
      ),
    ).toContain("min-height: 0 !important;");
    expect(
      block(
        compactLandscape,
        ".game-page--battle .weather-leader-card .leader-name {",
      ),
    ).toContain("display: none;");
    // Туманные ряды теряют голубую рамку и деревянную подложку: остаётся
    // canvas тумана. Селектор привязан к туману, чтобы ливень и мороз
    // сохраняли деревянный стол.
    const fogRow = ":has(.row-weather--fog)";
    expect(css).toContain(fogRow);
    expect(
      block(
        css,
        ".game-page--battle\n  .table-half\n  .board-row--weather:has(.row-weather--fog)\n  .row-plank {",
      ),
    ).toContain("background-image: none !important;");
    expect(
      block(
        css,
        ".game-page--battle\n  .table-half\n  .board-row--weather:has(.row-weather--fog)\n  .row-emblem {",
      ),
    ).toContain("border-right-color: transparent !important;");
    expect(
      block(
        css,
        ".game-page--battle .table-half .board-row--weather:has(.row-weather--fog) {",
      ),
    ).toContain("border: 0 !important;");
    expect(css).not.toContain(
      ".game-page--battle .table-half .board-row--weather .row-plank",
    );
  });

  it("медиа-блоки: компактные плашки карт руки на средних столах и мобильная раскладка", () => {
    const mediumBody = block(
      medium,
      ".game-page--battle .hand-fan .hand-card .hc-body {",
    );
    expect(mediumBody).toContain(
      "padding-right: clamp(0.22rem, 0.5vw, 0.34rem);",
    );
    expect(mediumBody).toContain(
      "padding-bottom: clamp(0.18rem, 0.4vh, 0.26rem);",
    );
    const mediumText = block(
      medium,
      ".game-page--battle .hand-fan .hand-card .hc-text {",
    );
    expect(mediumText).toContain(
      "padding-right: clamp(0.16rem, 0.34vw, 0.24rem);",
    );
    expect(mediumText).toContain(
      "padding-left: clamp(0.16rem, 0.34vw, 0.24rem);",
    );
    // Средний медиа-блок не пережимает плашку ряда у особых карт: её ширину задаёт общее правило вида.
    expect(medium).not.toContain(
      ".game-page--battle .hand-fan .hand-card .hc-row {",
    );
    const narrowFan = block(narrow, ".game-page--battle .hand-fan {");
    expect(narrowFan).toContain("--hand-step-ratio: 0.74;");
    expect(narrowFan).toContain("--fan-step-angle: 1.9deg;");
    expect(
      block(narrow, ".game-page--battle .hand-fan .hand-card .hc-latin {"),
    ).toContain("font-size: clamp(0.34rem, 0.62vw, 0.4rem);");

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
      block(mobile, ".game-page--battle .table-half > .piles {"),
    ).toContain("flex-direction: row;");
    expect(
      block(mobile, ".game-page--battle .table-half .board-row .row-score {"),
    ).toContain("width: 1.95rem;");
    const mobileUnit = block(
      mobile,
      ".game-page--battle .battle-table .unit-card {",
    );
    expect(mobileUnit).toContain("--ribbon-w: 0.54rem;");
    expect(mobileUnit).toContain("--power-size: 0.78rem;");
    expect(mobileUnit).toContain("--edge: 0.1rem;");
    expect(mobileUnit).toContain("width: calc(4.95rem * 5 / 7);");
    expect(mobileUnit).toContain("height: 4.95rem;");
    expect(mobileUnit).toContain("aspect-ratio: 5 / 7;");
    const mobilePage = block(mobile, ".game-page.game-page--battle {");
    expect(mobilePage).toContain(
      "--hand-card-h: clamp(7.4rem, 32vw, 9.25rem);",
    );
    expect(mobilePage).toContain(
      "padding-bottom: calc(var(--hand-card-h) + 4.65rem);",
    );
    const mobileHand = block(mobile, ".game-page--battle .hand-area {");
    expect(mobileHand).toContain("position: fixed;");
    expect(mobileHand).toContain("left: 0;");
    expect(mobileHand).toContain("right: 0;");
    expect(mobileHand).toContain("bottom: 0;");
    expect(mobileHand).toContain("z-index: 35;");
    expect(mobileHand).toContain("width: 100%;");
    expect(mobileHand).toContain("pointer-events: none;");
    expect(mobileHand).not.toContain("position: relative;");
    expect(mobileUnit).toContain("animation: unit-in 0.22s ease-out both;");
    expect(block(mobile, ".game-page--battle .board-row {")).toContain(
      "min-height: 5.4rem;",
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
    expect(mobilePower).toContain("width: var(--power-size);");
    expect(mobilePower).toContain("height: var(--power-size);");
    expect(mobilePower).toContain("padding: 0 0.02rem;");
    expect(mobilePower).toContain("font-size: 0.44rem;");
    expect(mobilePower).not.toContain("border-width");
    expect(
      block(mobile, ".game-page--battle .battle-table .unit-card .unit-name {"),
    ).toContain("font-size: 0.42rem;");
    const mobileFan = block(mobile, ".game-page--battle .hand-fan {");
    expect(mobileFan).toContain("--hand-step-ratio: 0.52;");
    expect(mobileFan).toContain("--fan-step-angle: 2.5deg;");
    expect(mobileFan).toContain("--fan-arc: 0.05;");
    expect(mobileFan).toContain("justify-content: flex-start;");
    expect(mobileFan).toContain("width: 100%;");
    expect(mobileFan).toContain("padding: 2.2rem 1.8rem 2.1rem;");
    expect(mobileFan).toContain("overflow-x: auto;");
    expect(mobileFan).toContain("overflow-y: hidden;");
    expect(mobileFan).toContain("overscroll-behavior-x: contain;");
    expect(mobileFan).not.toContain("gap: var(--hand-gap);");
    const mobileSlot = block(mobile, ".game-page--battle .hand-slot {");
    expect(mobileSlot).toContain("flex: 0 0 auto;");
    expect(mobileSlot).toContain("height: var(--hand-card-h);");
    expect(mobileSlot).not.toContain("perspective");
    // Веер на мобильном наследует наклон/подъём десктопа, а не переопределяет их.
    expect(mobile).not.toContain(".hand-slot:hover");
    expect(mobile).not.toContain("hand-preview");
    expect(mobile).not.toContain("hand-window");
    expect(mobile).not.toContain("--hand-gap");
    expect(block(mobile, ".game-page--battle .weather-row-name {")).toContain(
      "display: none;",
    );
    const mobileRow = block(mobile, ".game-page--battle .hand-card .hc-row {");
    expect(mobileRow).toContain(
      "max-width: calc(100% - var(--power-size) - var(--edge) * 2 - 0.12rem);",
    );
    expect(
      block(mobile, ".game-page--battle .hand-card .hc-ability-name {"),
    ).toContain("font-size: 0.42rem;");
    expect(
      block(
        mobile,
        '.game-page--battle .hand-card[data-ability="true"] .hc-body {',
      ),
    ).toContain("padding-left: calc(var(--ribbon-w) + 0.16rem);");
  });

  it("выбор карты подсвечивает допустимые ряды, приглушает остальные и считает карты в ряду", () => {
    const halfFn = fnBlock(board, "TableHalf");
    expect(halfFn).toContain("targeting = false,");
    expect(halfFn).toContain("targeting?: boolean;");
    expect(halfFn).toContain(
      'targeting && !isTarget ? "board-row--invalid" : ""',
    );
    expect(halfFn).toContain("data-count={units.length}");
    expect(board.match(/targeting=\{Boolean\(target\)\}/g)).toHaveLength(2);

    const targetRow = block(
      section,
      ".game-page--battle .table-half .board-row.board-row--target {",
    );
    expect(targetRow).toContain("cursor: pointer;");
    const invalidRow = block(
      section,
      ".game-page--battle .table-half .board-row.board-row--invalid {",
    );
    expect(invalidRow).toContain("opacity: 0.5;");
    expect(invalidRow).toContain("filter: saturate(0.55);");
    expect(invalidRow).toContain("pointer-events: none;");

    // Наведённая карта ряда выходит поверх погоды, медальона и соседних рядов.
    expect(
      block(
        section,
        ".game-page--battle .table-half .board-row:has(.unit-card:hover) .row-units,",
      ),
    ).toContain("z-index: 6;");
    expect(
      block(
        section,
        ".game-page--battle .table-half .board-row:has(.unit-card:hover),\n.game-page--battle .table-half .board-row:has(.unit-card:focus-visible) {",
      ),
    ).toContain("z-index: 5;");
    expect(
      block(
        section,
        ".game-page--battle .table-half:has(.unit-card:hover),\n.game-page--battle .table-half:has(.unit-card:focus-visible) {",
      ),
    ).toContain("z-index: 2;");
  });

  it("кнопка осмотра «🔍 Осмотр» — бронзовая плашка покрупнее, 12 px с рамкой и градиентом", () => {
    const zoom = block(css, ".btn-zoom {");
    expect(zoom).toContain("min-height: 2rem;");
    expect(zoom).toContain("padding: 8px 14px;");
    expect(zoom).toContain("border-radius: 6px;");
    expect(zoom).toContain("border: 1px solid #7a5e34;");
    expect(zoom).toContain(
      "background: linear-gradient(180deg, #221d16, #121418);",
    );
    expect(zoom).toContain("font-size: 12px;");
    expect(zoom).toContain("letter-spacing: 0.6px;");
    expect(zoom).toContain("text-transform: none;");
    expect(zoom).toContain("color: #d8c294;");
    const centerZoom = block(css, ".center-strip .btn-zoom {");
    expect(centerZoom).toContain("min-height: 2rem;");
    expect(centerZoom).toContain("padding: 8px 14px;");
    expect(centerZoom).toContain("font-size: 12px;");
    expect(centerZoom).toContain("text-transform: none;");
    const desktopZoom = block(
      desktop,
      ".game-page--battle .center-strip .btn-zoom {",
    );
    expect(desktopZoom).toContain("min-height: 2rem;");
    expect(desktopZoom).toContain("padding: 8px 14px;");
    expect(desktopZoom).toContain("font-size: 12px;");
    expect(desktopZoom).toContain("letter-spacing: 0.6px;");
    expect(desktopZoom).toContain("line-height: 1.2;");
    expect(desktopZoom).toContain("text-transform: none;");
    expect(desktopZoom).toContain("color: #d8c294;");
    expect(desktopZoom).toContain(
      "background: linear-gradient(180deg, #221d16, #121418);",
    );
    expect(desktopZoom).toContain("border: 1px solid #7a5e34;");
    expect(desktopZoom).toContain("border-radius: 6px;");
    expect(board).toContain("🔍 Осмотр");
    expect(board).not.toContain("🔍 Осмотр (Q)");
    expect(board).not.toContain("Крупно · Q");
  });

  it("пустое поле под погодой ярче, а эмблема ряда без шва на льду, в тумане и под ливнем", () => {
    const empty = block(
      section,
      ".game-page--battle .table-half .board-row:has(.row-weather) .row-empty {",
    );
    expect(empty).toContain("color: rgba(235, 248, 255, 0.78);");
    expect(empty).toContain("font-weight: 600;");
    expect(empty).toContain("text-shadow: 0 1px 6px rgba(0, 0, 0, 0.8);");
    const baseEmpty = block(
      section,
      ".game-page--battle .table-half .board-row .row-empty {",
    );
    expect(baseEmpty).toContain("color: rgba(235, 215, 180, 0.55);");
    const emblemReset = block(
      section,
      ".game-page--battle .table-half .board-row:has(.row-frost-layer) .row-emblem,\n.game-page--battle .table-half .board-row:has(.row-weather--ranged) .row-emblem,\n.game-page--battle .table-half .board-row:has(.row-weather--siege) .row-emblem {",
    );
    expect(emblemReset).toContain("border-right: 0;");
    expect(emblemReset).toContain("background: none;");
    expect(emblemReset).toContain("box-shadow: none;");
  });

  it("музыка меню: зацикленный трек владельца в меню-книге, пауза в бою и приглушение под реплики", () => {
    const music = read("src/game/menu-music.ts");
    const toggle = read("src/components/game/music-toggle.tsx");
    const voice = read("src/game/voice.ts");
    const menu = read("src/components/game/game-menu.tsx");

    // Присланный трек лежит в public/music/menu.mp3 без перекодирования.
    const mp3Path = join(root, "public/music/menu.mp3");
    expect(existsSync(mp3Path)).toBe(true);
    const mp3 = readFileSync(mp3Path);
    expect(mp3.length).toBe(1544149);
    expect([...mp3.subarray(0, 2)]).toEqual([0xff, 0xfb]);

    // Старая процедурная боевая музыка удалена целиком.
    expect(existsSync(join(root, "src/game/battle-music.ts"))).toBe(false);

    expect(music).toContain('export const MENU_MUSIC_SRC = "/music/menu.mp3";');
    expect(music).toContain(
      'export const MENU_MUSIC_STORAGE_KEY = "game1.menu-music";',
    );
    expect(music).toContain("export const MENU_MUSIC_VOLUME = 0.55;");
    expect(music).toContain("export const MENU_MUSIC_DUCK_LEVEL = 0.35;");
    expect(music).toContain("export function musicToggleText");
    expect(music).toContain('return "♪";');
    expect(music).not.toContain("Музыка: вкл");
    expect(music).toContain("new Audio(MENU_MUSIC_SRC)");
    expect(music).toContain("audio.loop = true;");
    expect(music).toContain('audio.preload = "auto";');
    expect(music).toContain("menuAudio.pause();");
    expect(music).toContain("ducked = active;");
    expect(music).toContain(
      "return ducked ? MENU_MUSIC_VOLUME * MENU_MUSIC_DUCK_LEVEL : MENU_MUSIC_VOLUME;",
    );
    expect(music).toContain(
      'window.addEventListener("pointerdown", onGesture, true);',
    );
    expect(music).toContain(
      'window.addEventListener("keydown", onGesture, true);',
    );
    expect(music).not.toContain("game1.battle-music");
    expect(music).not.toContain("battle-music");
    const start = music.slice(
      music.indexOf("export function startMenuMusic"),
      music.indexOf("export function stopMenuMusic"),
    );
    expect(start).toContain("if (!readMusicEnabled()) {");
    expect(start).toContain("stopMenuMusic();");
    expect(start.indexOf("if (!readMusicEnabled()) {")).toBeLessThan(
      start.indexOf("const audio = audioFor();"),
    );

    expect(toggle).toContain('} from "../../game/menu-music";');
    expect(toggle).not.toContain("battle-music");
    expect(toggle).toContain("MENU_MUSIC_STORAGE_KEY");
    expect(toggle).toContain('className="btn-ghost btn-music"');
    expect(toggle).toContain("aria-pressed={enabled}");
    expect(toggle).toContain("aria-label={");
    expect(toggle).toContain("title={");
    expect(toggle).toContain('className="music-note"');
    expect(toggle).toContain('aria-hidden="true"');
    expect(toggle).toContain("musicToggleText(enabled)");
    expect(toggle).toContain("Выключить музыку меню");
    expect(toggle).toContain("Включить музыку меню");
    expect(toggle).toContain("Музыка меню включена");
    expect(toggle).toContain("Музыка меню выключена");
    expect(toggle).not.toContain("боевую музыку");

    // Голос героя запускает и снимает приглушение музыки меню.
    expect(voice).toContain('import { duckMenuMusic } from "./menu-music";');
    expect(voice).not.toContain("BattleMusic");
    const voicePlay = voice.slice(
      voice.indexOf("export function playHeroVoice"),
    );
    expect(voicePlay).toContain("duckMenuMusic(true)");
    expect(voicePlay.indexOf("audio.play()")).toBeLessThan(
      voicePlay.indexOf("duckMenuMusic(true)"),
    );
    expect(voicePlay).toContain("duckMenuMusic(false)");
    const voiceStop = voice.slice(
      voice.indexOf("export function stopHeroVoice"),
      voice.indexOf("export function playHeroVoice"),
    );
    expect(voiceStop).toContain("duckMenuMusic(false)");

    // В бою музыки и кнопки музыки в шапке нет.
    expect(board).not.toContain("battle-music");
    expect(board).not.toContain("BattleMusic");
    expect(board).not.toContain("MusicToggle");
    expect(board).not.toContain("useMusicPreference");
    expect(board).not.toContain("musicEnabled");
    const boardHeader = board.slice(
      board.indexOf("<header"),
      board.indexOf("</header>"),
    );
    expect(boardHeader).toContain("Правила");
    expect(boardHeader).toContain("Заново");
    expect(boardHeader).not.toContain("music");
    expect(boardHeader).not.toContain("♪");

    // Меню-книга запускает трек при входе и ставит на паузу при уходе в бой.
    expect(menu).toContain('} from "../../game/menu-music";');
    expect(menu).toContain("musicToggleText,");
    expect(menu).toContain("startMenuMusic,");
    expect(menu).toContain("stopMenuMusic,");
    expect(menu).not.toContain("battle-music");
    expect(menu).toContain(
      'import { useMusicPreference } from "./music-toggle";',
    );
    expect(menu).toContain(
      "const [musicEnabled, setMusicEnabled] = useMusicPreference();",
    );
    expect(menu).not.toContain("<MusicToggle");
    expect(menu).toContain("className={`settings-toggle");
    expect(menu).toContain("aria-pressed={musicEnabled}");
    expect(menu).toContain('className="settings-note-icon"');
    expect(menu).toContain("musicToggleText(musicEnabled)");
    expect(menu).toContain('{musicEnabled ? "Включена" : "Выключена"}');
    expect(menu).toContain("if (musicEnabled) startMenuMusic();");
    expect(menu).toContain("else stopMenuMusic();");
    expect(menu.match(/stopMenuMusic\(\);/g)?.length).toBeGreaterThanOrEqual(2);
    expect(menu).toContain("<h3>Музыка меню</h3>");
    expect(menu).not.toContain("Боевая музыка");
    expect(menu).not.toContain("Процедурная тема");

    // Переключатель в «Настройках»: бронзовая палитра и диагональная черта выключенной ноты.
    const settingsToggle = block(css, ".settings-toggle {");
    expect(settingsToggle).toContain("min-width: 8.6rem;");
    expect(settingsToggle).toContain("border: 1px solid #6b5736;");
    expect(settingsToggle).toContain("color: #c9b994;");
    expect(settingsToggle).toContain("text-transform: uppercase;");
    const on = block(css, ".settings-toggle.is-on {");
    expect(on).toContain("border-color: #d2b278;");
    expect(on).toContain(
      "background: linear-gradient(180deg, #33291b, #1a140d);",
    );
    expect(on).toContain("color: #ffe6a8;");
    const noteIcon = block(css, ".settings-note-icon {");
    expect(noteIcon).toContain("font-size: 1rem;");
    const strike = block(
      css,
      ".settings-toggle:not(.is-on) .settings-note-icon::after {",
    );
    expect(strike).toContain("background: #c9a45f;");
    expect(strike).toContain("rotate(-35deg)");
  });

  it("низкие окна стола: компактная рука отдаёт высоту рядам, лидеру и картам поля", () => {
    const low = block(
      section,
      "@media (min-width: 761px) and (max-height: 740px) {",
    );

    const page = block(low, ".game-page.game-page--battle {");
    expect(page).toContain("--hand-card-h: clamp(6.4rem, 14.5vh, 7.4rem);");
    expect(page).toContain(
      "--hand-reserve: calc(var(--hand-card-h) + 2.2rem);",
    );

    expect(block(low, ".game-page--battle .hand-slot .hand-card {")).toContain(
      "min-height: 0;",
    );
    expect(block(low, ".game-page--battle .hand-card .hc-body {")).toContain(
      "padding-top: clamp(0.14rem, 0.3vh, 0.2rem);",
    );
    expect(block(low, ".game-page--battle .hand-card .hc-text {")).toContain(
      "margin-top: clamp(0.1rem, 0.22vh, 0.14rem);",
    );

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
      "@media (min-width: 761px) and (max-height: 740px) {",
      "@keyframes weather-cloud-drift",
      "@keyframes weather-sigil-float",
      "@keyframes unit-in-top",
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
    expect(section).not.toContain("@keyframes hand-preview-in");
    expect(section).not.toContain("hand-preview");

    for (const selector of [
      ".game-page--battle .battle-table .unit-card,",
      ".game-page--battle .hand-slot,",
      ".game-page--battle .hand-slot .hand-card,",
      ".game-page--battle .hand-card,",
      ".game-page--battle .table-half .board-row .row-plank {",
    ]) {
      expect(reduced, `нет ${selector}`).toContain(selector);
    }
    expect(reduced).toContain("animation: none;");
    expect(reduced).toContain("transition: none;");

    // 3D-сцена погоды и парящий знак замирают целиком, включая псевдослои.
    const weatherReduced = block(
      reduced,
      ".game-page--battle .hand-card .hc-sigil,",
    );
    for (const selector of [
      ".card-zoom .cz-sigil,",
      ".weather-scene,",
      ".weather-scene *,",
      ".weather-scene::before,",
      ".weather-scene *::before,",
      ".weather-scene *::after {",
    ]) {
      expect(weatherReduced, `нет ${selector}`).toContain(selector);
    }
    expect(weatherReduced).toContain("animation: none !important;");
    expect(weatherReduced).toContain("transition: none !important;");
    expect(reduced).not.toContain("hand-window");
  });

  it("компактный Android: ряды на всю ширину, карты поля от высоты ряда и видимые детали руки", () => {
    expect(androidStart).toBeGreaterThan(sectionStart);
    const compact = block(
      css.slice(androidStart),
      "@media (orientation: landscape) and (max-height: 520px) {",
    );

    const plank = block(
      compact,
      ".game-page--battle .battle-table .board-row .row-plank,",
    );
    expect(plank).toContain(
      "grid-template-columns: auto clamp(4.4rem, 13%, 5.4rem) minmax(0, 1fr);",
    );
    expect(plank).toContain("width: 100%;");
    expect(plank).toContain("overflow: visible !important;");

    const emblem = block(
      compact,
      ".game-page--battle .battle-table .board-row .row-emblem {",
    );
    expect(emblem).toContain("flex-direction: row;");
    expect(emblem).toContain("gap: 0.06rem;");
    const rowName = block(
      compact,
      ".game-page--battle .battle-table .board-row .row-name,",
    );
    expect(rowName).toContain("padding: 0;");
    expect(rowName).toContain("text-overflow: ellipsis;");

    const units = block(
      compact,
      ".game-page--battle .battle-table .row-units {",
    );
    expect(units).toContain("width: 100%;");
    expect(units).toContain("max-width: 100%;");
    expect(units).toContain("min-width: 0;");
    expect(units).toContain("overflow-x: auto !important;");
    expect(units).toContain("overflow-y: hidden !important;");

    const unitCard = block(
      compact,
      ".game-page--battle .battle-table .unit-card {",
    );
    expect(unitCard).toContain("width: auto !important;");
    expect(unitCard).toContain("height: calc(100% - 0.06rem) !important;");
    expect(unitCard).toContain("max-height: calc(100% - 0.06rem) !important;");
    expect(unitCard).toContain("aspect-ratio: 3.8 / 5.4;");
    expect(unitCard).not.toContain("4.2rem");

    const pick = block(
      compact,
      ".game-page--battle .battle-table .board-row .row-pick {",
    );
    expect(pick).toContain("height: 100%;");
    expect(pick).toContain("min-height: 0;");

    const table = block(compact, ".game-page--battle .battle-table {");
    expect(table).toContain("overflow: hidden;");
    expect(table).not.toContain("overflow-y: auto");

    for (const [marker, expected] of [
      [".game-page--battle .hand-card .hc-name {", "font-size: 0.44rem;"],
      [".game-page--battle .hand-card .hc-latin {", "font-size: 0.31rem;"],
      [
        ".game-page--battle .hand-fan .hand-card .hc-text {",
        "-webkit-line-clamp: 2;",
      ],
      [".game-page--battle .hand-card .hc-kind {", "font-size: 0.34rem;"],
      [".game-page--battle .hand-card .hc-row {", "font-size: 0.29rem;"],
    ] as const) {
      const rule = block(compact, marker);
      expect(rule, marker).toContain(expected);
      expect(rule, marker).not.toContain("display: none");
    }
    const abilityIcon = block(
      compact,
      ".game-page--battle .hand-card .hc-ability-icon {",
    );
    expect(abilityIcon).toContain("font-size: 0.6rem;");
    expect(
      block(compact, ".game-page--battle .hand-card .hc-ability-name {"),
    ).toContain("font-size: 0.4rem;");

    expect(compact).not.toContain("width: 4.2rem !important");
    expect(compact).not.toContain("88vw");
  });

  it("канон размеров: рука читаемая, карта поля снова растёт от высоты ряда, без scale()", () => {
    const marker = "Канон карт 2026-12-27: рука читаемая, поле от высоты ряда";
    const start = css.lastIndexOf(marker);
    expect(start).toBeGreaterThan(0);
    const end = css.indexOf("одна внешняя рамка 2px", start);
    expect(end).toBeGreaterThan(start);
    const block = css.slice(start, end);
    const flat = block.replace(/\s+/g, " ");

    const rowStart = css.indexOf("Карты на поле — крупные");
    const rowEnd = css.indexOf("Дождь:", rowStart);
    const rowBlock = css.slice(rowStart, rowEnd).replace(/\s+/g, " ");
    expect(rowBlock).toContain("height: calc(100% - 0.5rem) !important;");
    expect(rowBlock).toContain("aspect-ratio: 4 / 5.4 !important;");
    expect(rowBlock).toContain("min-height: 6.2rem !important;");

    expect(flat).toContain("--hand-card-w: clamp(120px, 13vh, 165px);");
    expect(flat).toContain("--hand-card-w: clamp(150px, 16vh, 190px);");
    expect(flat).toContain("--hand-card-w: clamp(90px, 9vh, 115px);");
    expect(flat).not.toContain(
      "height: clamp(4.2rem, 9vh, 5.2rem) !important;",
    );
    expect(flat).not.toContain(
      "height: clamp(3.2rem, 7vh, 3.8rem) !important;",
    );
    expect(flat).not.toContain("aspect-ratio: 4 / 5.4 !important;");
    expect(flat).toContain("transform: none !important;");
    expect(flat).toContain("font-variant-numeric: tabular-nums;");
    expect(flat).toContain("font-weight: 900;");
    expect(flat).toContain("font-size: 1.3rem;");
    expect(flat).toContain("font-size: 0.82rem;");
    expect(flat).toContain("color: #ffe3a0;");
    expect(flat).toContain("color: #b9e9ff;");
    expect(flat).toContain("-webkit-line-clamp: 2 !important;");
    expect(flat).toContain("min-height: 2.3em !important;");
    expect(flat).toContain("transform: translateY(-6px) !important;");
    expect(flat).not.toContain("scale(");
    expect(flat).not.toMatch(/filter:\s*(?:blur|brightness|saturate)/);

    const compactStart = css.indexOf("Крупная рука и поле от высоты ряда");
    const compactEnd = css.indexOf("Туманные ряды", compactStart);
    const compact = css.slice(compactStart, compactEnd);
    const compactFlat = compact.replace(/\s+/g, " ");
    expect(compactFlat).toContain("--hand-card-w: clamp(86px, 10.5vh, 104px);");
    expect(compactFlat).toContain("--hand-card-w: clamp(110px, 13vh, 130px);");
    expect(compactFlat).toContain("--hand-card-w: clamp(72px, 8.5vh, 88px);");
    expect(compactFlat).not.toContain(
      "height: clamp(3.2rem, 7vh, 3.8rem) !important;",
    );
    expect(compactFlat).not.toContain("height: clamp(4.2rem");
    expect(compactFlat).toContain("--power-size: 1.1rem;");
  });

  it("муллиган перед первым раундом: экран замены, выбор до 3 карт, «Подтвердить» и «Пропустить»", () => {
    expect(board).toContain("applyMulligan");
    expect(board).toContain("MULLIGAN_LIMIT");
    const overlay = fnBlock(board, "MulliganOverlay");
    expect(overlay).toContain('className="mulligan-overlay"');
    expect(overlay).toContain('role="dialog"');
    expect(overlay).toContain('aria-modal="true"');
    expect(overlay).toContain('aria-labelledby="mulligan-title"');
    expect(overlay).toContain('className="mulligan-panel"');
    expect(overlay).toContain("<HandFan");
    expect(overlay).toContain("mulligan");
    expect(overlay).toContain('selectedUids={stage === "in" ? [] : selected}');
    expect(overlay).toContain("onSelect={handleToggle}");
    expect(overlay).toContain("выбрано {selected.length}/{MULLIGAN_LIMIT}");
    expect(overlay).toContain("Подтвердить");
    expect(overlay).toContain("Пропустить");
    expect(overlay).toContain('className="btn-primary mulligan-confirm"');
    expect(overlay).toContain('className="btn-ghost mulligan-skip"');

    expect(board).toContain('game.phase === "mulligan"');
    expect(board).toContain("onFinish={finishMulligan}");
    expect(overlay).toContain("applyMulligan(game, playerSide, uids)");
    expect(overlay).toContain("finishImmediate(selected)");
    expect(overlay).toContain("finishImmediate([])");
    expect(board).toContain(
      "if (current.length >= MULLIGAN_LIMIT) return current;",
    );
    expect(board).toContain("setMulliganSelected([])");
    expect(board).toContain("if (mulliganSelected.length > 0)");
    const handFan = fnBlock(board, "HandFan");
    expect(handFan.replace(/\s+/g, " ")).toContain(
      "mulligan ? (selectedUids ?? []).includes(unit.uid) : selected === unit.uid;",
    );
    expect(handFan).toContain(
      'mulligan ? "mulligan-hand" : "hand-area relative z-20"',
    );
    expect(handFan).toContain('mulligan ? "mulligan-fan" : "hand-fan"');

    const mulliganMarker =
      "/* ---------- Замена карт перед первым боем: муллиган ---------- */";
    const mulliganStart = css.lastIndexOf(mulliganMarker);
    expect(mulliganStart).toBeGreaterThan(0);
    expect(mulliganStart).toBeGreaterThan(css.indexOf("Gwent-стиль карт"));
    const mulliganCss = css.slice(mulliganStart);
    const screen = block(mulliganCss, ".mulligan-overlay {");
    expect(screen).toContain("position: fixed;");
    expect(screen).toContain("inset: 0;");
    expect(screen).toContain("z-index: 90;");
    expect(screen).toContain("var(--safe-top, 0px)");
    const panel = block(mulliganCss, ".mulligan-panel {");
    expect(panel).toContain("width: min(76rem, 100%);");
    expect(panel).toContain("text-align: center;");
    const fan = block(mulliganCss, ".mulligan-fan {");
    expect(fan).toContain("grid-template-columns: repeat(10, minmax(0, 1fr));");
    const actions = block(
      mulliganCss,
      ".mulligan-actions .btn-primary,\n.mulligan-actions .btn-ghost {",
    );
    expect(actions).toContain("min-width: 2.75rem;");
    expect(actions).toContain("min-height: 2.75rem;");
    const reduced = block(
      mulliganCss,
      "@media (prefers-reduced-motion: reduce) {",
    );
    expect(reduced).toContain("transition: none !important;");
    expect(mulliganCss).not.toContain("filter:");
  });

  it("муллиган: свечение выбора и анимация обмена только transform/opacity, звук и reduced motion", () => {
    expect(board).toContain("useReducedMotion");
    expect(board).toContain("MULLIGAN_FLY_MS = 360;");
    expect(board).toContain("MULLIGAN_DRAW_MS = 460;");
    expect(board).toContain("MULLIGAN_DRAW_STAGGER_MS = 45;");
    expect(board).toContain("applyMulligan(game, playerSide, selected, rng)");
    expect(board).toContain('".mulligan-fan .hand-slot"');
    expect(board).toContain("`.pile--deck.pile--${playerSide} .pile-stack`");
    expect(board).toContain("leaving[unit.uid] = {");
    expect(board).toContain("kept[unit.uid] = Math.round");
    expect(board).toContain("fresh[unit.uid] = {");

    const overlay = fnBlock(board, "MulliganOverlay");
    const overlayFlat = overlay.replace(/\s+/g, " ");
    expect(overlayFlat).toContain("useReducedMotion()");
    expect(overlayFlat).toContain("planMulliganSwap(");
    expect(overlayFlat).toContain(
      "if (selected.length === 0 || reducedMotion)",
    );
    expect(overlayFlat).toContain('playSfx("drop")');
    expect(overlayFlat).toContain('playSfx("draw")');
    expect(overlayFlat).toContain("finishRef.current(plan.next)");
    expect(overlayFlat).toContain('setSwap({ plan, stage: "leaving" })');
    expect(overlayFlat).toContain('setSwap({ plan, stage: "in" })');
    expect(overlayFlat).toContain("disabled={locked}");
    expect(overlayFlat).toContain(
      'data-animating={locked ? "true" : undefined}',
    );
    expect(overlayFlat).toContain("if (swap) return;");
    for (const variable of [
      '"--fly-x"',
      '"--fly-y"',
      '"--fly-rot"',
      '"--shift-x"',
      '"--enter-x"',
      '"--enter-y"',
      '"--enter-rot"',
      '"--enter-delay"',
    ]) {
      expect(board).toContain(variable);
    }

    const handFan = fnBlock(board, "HandFan");
    expect(handFan).toContain('className="mulligan-glow"');
    expect(handFan).toContain("data-mulligan={cardMotion?.state}");
    expect(handFan.replace(/\s+/g, " ")).toContain(
      "data-mulligan-stage={mulligan ? mulliganStage : undefined}",
    );

    const mulliganMarker =
      "/* ---------- Замена карт перед первым боем: муллиган ---------- */";
    const mulliganCss = css.slice(css.lastIndexOf(mulliganMarker));
    const glow = block(mulliganCss, ".mulligan-glow {");
    expect(glow).toContain("opacity: 0;");
    expect(glow).toContain("transition: opacity 0.16s ease;");
    expect(glow).toContain("box-shadow:");
    expect(glow).not.toContain("filter:");
    expect(
      block(
        mulliganCss,
        '.mulligan-hand .hand-slot[data-selected="true"] .mulligan-glow {',
      ),
    ).toContain("opacity: 1;");

    const leaving = block(
      mulliganCss,
      '.mulligan-hand .hand-slot[data-mulligan="leaving"] {',
    ).replace(/\s+/g, " ");
    expect(leaving).toContain("opacity: 0;");
    expect(leaving).toContain(
      "transform: translate(var(--fly-x, 0px), var(--fly-y, 0px)) rotate(var(--fly-rot, 0deg)) scale(0.55);",
    );
    expect(leaving).toContain("transform 360ms");
    expect(leaving).toContain("opacity 360ms");

    const kept = block(
      mulliganCss,
      '.mulligan-hand .hand-slot[data-mulligan="kept"] {',
    ).replace(/\s+/g, " ");
    expect(kept).toContain("transform: translateX(var(--shift-x, 0px));");
    expect(kept).toContain("transition: transform 280ms");
    expect(
      block(
        mulliganCss,
        '.mulligan-fan[data-mulligan-stage="in"] .hand-slot[data-mulligan="kept"] {',
      ).replace(/\s+/g, " "),
    ).toContain("transition: none;");

    const fresh = block(
      mulliganCss,
      '.mulligan-hand .hand-slot[data-mulligan="fresh"] {',
    ).replace(/\s+/g, " ");
    expect(fresh).toContain("animation: mulligan-card-in 460ms");
    expect(fresh).toContain("var(--enter-delay, 0ms) both;");

    const keyframes = block(
      mulliganCss,
      "@keyframes mulligan-card-in {",
    ).replace(/\s+/g, " ");
    expect(keyframes).toContain("opacity: 0;");
    expect(keyframes).toContain("opacity: 1;");
    expect(keyframes).toContain("var(--enter-x, 0px)");
    expect(keyframes).toContain("var(--enter-y, 0px)");
    expect(keyframes).toContain("var(--enter-rot, 0deg)");
    expect(keyframes).not.toContain("filter");

    const reduced = block(
      mulliganCss,
      "@media (prefers-reduced-motion: reduce) {",
    ).replace(/\s+/g, " ");
    expect(reduced).toContain("transition: none !important;");
    expect(reduced).toContain("animation: none !important;");
    expect(mulliganCss).not.toContain("filter:");
    expect(mulliganCss).not.toMatch(
      /(?:transition|animation)\s*:[^;{}]*(?:filter|box-shadow)/,
    );
  });

  it("погода с рядом выбирается кликом по карте и ждёт клик по подсвеченному ряду, а ливень и ясная погода играются сразу", () => {
    const normalize = (source: string) => source.replace(/\s+/g, " ");

    const playTarget = fnBlock(board, "playTarget");
    expect(normalize(playTarget)).toContain(
      'case "weather": return def.row ? { owner: "any", rows: [def.row] } : null;',
    );
    const targetsOnSide = fnBlock(board, "targetsOnSide");
    expect(targetsOnSide).toContain("if (!target) return [];");
    expect(targetsOnSide).toContain(
      'if (target.owner !== "any" && target.owner !== side) return [];',
    );
    expect(targetsOnSide).toContain("return target.rows;");
    const hintFor = fnBlock(board, "hintFor");
    expect(hintFor).toContain("кликните по ряду");
    expect(hintFor).toContain("разыгрывается сразу по клику на карту");

    const select = block(board, "const handleSelect = (uid: string) => {");
    expect(select).toContain(
      'if (def.kind === "clear" || (def.kind === "weather" && !def.row)) {',
    );
    expect(select).toContain("const next = playCard(game, playerSide, uid);");
    expect(select).toContain("setSelected(uid);");
    expect(select.indexOf("setSelected(uid);")).toBeGreaterThan(
      select.indexOf(
        'if (def.kind === "clear" || (def.kind === "weather" && !def.row)) {',
      ),
    );

    const rowClick = block(
      board,
      "const handleRowClick = (owner: Side, row: Row) => {",
    );
    expect(rowClick).toContain(
      "if (!game || !selectedUnit || !selected) return;",
    );
    expect(rowClick).toContain(
      "targetsOnSide(playTarget(selectedUnit, playerSide), owner).includes(row)",
    );
    expect(rowClick).toContain(
      "if (!canPlayCard(game, playerSide, selected)) return;",
    );
    expect(rowClick).toContain(
      "const next = playCard(game, playerSide, selected, row);",
    );
    expect(rowClick).toContain("setSelected(null);");

    const halfFn = fnBlock(board, "TableHalf");
    expect(halfFn).toContain('isTarget ? "board-row--target" : ""');
    expect(halfFn).toContain(
      'targeting && !isTarget ? "board-row--invalid" : ""',
    );
    expect(halfFn).toContain(
      "onClick={isTarget ? () => onRowClick(side, row) : undefined}",
    );
    expect(halfFn).toContain('event.key === "Enter" || event.key === " "');
    expect(board).toContain("targetRows={targetsOnSide(target, enemySide)}");
    expect(board).toContain("targetRows={targetsOnSide(target, playerSide)}");
  });
});
