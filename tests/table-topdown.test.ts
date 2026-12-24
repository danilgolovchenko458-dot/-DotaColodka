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

  it("карты поля — вертикальный формат 5:7 во всю высоту ряда: сила в гранёном самоцвете в углу, лента способности и имя без строки, латиницы и правила", () => {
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
    expect(unit).toContain('"unit-card--ability"');
    expect(unit).toContain('"unit-power unit-power--frozen"');
    expect(unit).toContain('"unit-power unit-power--buffed"');
    expect(unit).toContain('"unit-power unit-power--hurt"');
    expect(unit).toContain("def.latin");
    expect(unit).toContain("ability.name");
    expect(unit).toContain("ability.text");
    expect(unit).toContain("Q — крупно");
    expect(unit).toContain("Нажмите Q, чтобы рассмотреть карту.");
    expect(unit).toContain("<CardFrame />");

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

    expect(board.match(/<CardFrame \/>/g)).toHaveLength(2);
  });

  it("карты руки — вертикальный формат 5:7: медальон силы, лента способности, плашка ряда и нижняя плашка с именем и правилом", () => {
    const handFace = fnBlock(board, "HandCardFace");
    for (const className of [
      "hc-art",
      "hc-art-img",
      "hc-art-fade",
      "hc-power",
      "hc-kind",
      "hc-ability",
      "hc-ability-icon",
      "hc-ability-name",
      "hc-row",
      "hc-body",
      "hc-name",
      "hc-latin",
      "hc-text",
    ]) {
      expect(handFace, `нет класса ${className}`).toContain(className);
    }
    expect(handFace).not.toContain("hc-top");
    expect(handFace).toContain("SPECIAL_INFO");
    expect(handFace).toContain("<WeatherScene def={def} />");
    expect(handFace).toContain("<CardFrame />");
    expect(handFace).toContain("const art = weatherArt(def.id);");
    expect(handFace).toContain("hc-art-img hc-art-img--weather");
    expect(handFace).toContain("{art ? null : <CardFrame />}");
    expect(handFace).toContain("hc-art-fade");
    expect(handFace.indexOf("hc-art-img--weather")).toBeLessThan(
      handFace.indexOf("<WeatherScene def={def} />"),
    );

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
    const siege = block(
      section,
      '.game-page--battle .hand-card[data-row="siege"] {',
    );
    expect(siege).toContain("--card-accent: #6b4a9e;");
    expect(siege).toContain("border-color: #6b4a9e;");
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

    const kind = block(section, ".game-page--battle .hand-card .hc-kind {");
    expect(kind).toContain("position: absolute;");
    expect(kind).toContain("top: var(--edge);");
    expect(kind).toContain("left: var(--edge);");
    expect(kind).toContain("border: 1px solid var(--card-accent);");
    expect(kind).toContain("font-family: var(--font-display);");
    expect(kind).toContain("text-transform: uppercase;");
    expect(kind).toContain("text-overflow: ellipsis;");

    const row = block(section, ".game-page--battle .hand-card .hc-row {");
    expect(row).toContain("top: var(--edge);");
    expect(row).toContain("right: var(--edge);");
    expect(row).toContain("display: inline-block;");
    expect(row).toContain("background: rgba(12, 9, 6, 0.78);");
    expect(row).toContain("color: #e6c98e;");
    expect(row).toContain("font-family: var(--font-display);");
    expect(row).toContain("text-align: center;");
    expect(row).toContain("white-space: normal;");
    expect(row).toContain("overflow-wrap: anywhere;");
    expect(row).not.toContain("text-overflow: ellipsis;");
    const kindMedia = block(
      section,
      "@media (min-width: 761px) {\n  .game-page--battle .hand-card .hc-kind {",
    );
    expect(kindMedia).toContain("gap: clamp(0.08rem, 1.3cqw, 0.16rem);");
    expect(kindMedia).toContain(
      "padding: clamp(0.08rem, 1cqw, 0.16rem) clamp(0.12rem, 3cqw, 0.36rem);",
    );
    expect(kindMedia).toContain("font-size: clamp(0.34rem, 6.8cqw, 0.54rem);");
    const specialRow = block(
      section,
      '.game-page--battle .hand-card[data-kind="weather"] .hc-row,',
    );
    expect(specialRow).toContain("top: calc(var(--edge) + 1.02rem + 0.14rem);");
    expect(specialRow).toContain("left: var(--edge);");

    const ability = block(
      section,
      ".game-page--battle .hand-card .hc-ability {",
    );
    expect(ability).toContain("position: absolute;");
    expect(ability).toContain("left: 0;");
    expect(ability).toContain("bottom: 0;");
    expect(ability).toContain("flex-direction: column;");
    expect(ability).toContain("width: var(--ribbon-w);");
    expect(ability).toContain(
      "border-right: 1px solid rgba(216, 184, 120, 0.42);",
    );
    expect(ability).toContain("background: linear-gradient(");
    expect(ability).toContain("font-family: var(--font-display);");
    expect(
      block(section, ".game-page--battle .hand-card .hc-ability-icon {"),
    ).toContain("line-height: 1;");
    const abilityName = block(
      section,
      ".game-page--battle .hand-card .hc-ability-name {",
    );
    expect(abilityName).toContain("writing-mode: vertical-rl;");
    expect(abilityName).toContain("text-orientation: mixed;");
    expect(abilityName).toContain("text-transform: uppercase;");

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
    const latin = block(section, ".game-page--battle .hand-card .hc-latin {");
    expect(latin).toContain("text-transform: uppercase;");
    expect(latin).toContain("text-overflow: ellipsis;");
    expect(latin).toContain("color: #c7b084;");
    const text = block(section, ".game-page--battle .hand-card .hc-text {");
    expect(text).toContain("background: rgba(8, 6, 4, 0.62);");
    expect(text).toContain("color: #f3e7cf;");
    expect(text).toContain("text-shadow:");
    expect(text).toContain("-webkit-line-clamp: 4;");
    expect(
      block(section, ".game-page--battle .hand-card .hc-text:empty {"),
    ).toContain("display: none;");

    // Погодные карты с готовым артом: картинка от края до края без общей рамы и цветной обводки.
    const artCard = block(
      section,
      '.game-page--battle .hand-card[data-art="true"] {',
    );
    expect(artCard).toContain("border: 0;");
    expect(artCard).toContain("--edge: clamp(0.5rem, 1.05vh, 0.68rem);");
    expect(
      block(section, '.game-page--battle .hand-card[data-art="true"]::after {'),
    ).toContain("content: none;");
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

  it("3D-погода: слои сцены в арте карты и Q-просмотра, снег/туман/дождь/солнце и замирание в reduced motion", () => {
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
    expect(weatherScene).toContain('def.kind === "weather" && def.row');
    expect(weatherScene).toContain('def.kind === "clear"');
    expect(weatherScene).toContain("if (!kind) return null;");
    expect(weatherScene).toContain("weather-scene weather-scene--${kind}");
    for (const layer of [
      "weather-sky",
      "weather-clouds",
      "weather-fx--far",
      "weather-fx--near",
      "weather-glow",
      "weather-flash",
    ]) {
      expect(weatherScene, `нет слоя ${layer}`).toContain(layer);
    }
    expect(weatherScene).toContain('aria-hidden="true"');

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

  it("погода на ряду: 3D-поле тумана и снега, canvas-ливень на осаде и замирание в reduced motion", () => {
    const weatherScene = read("src/components/game/weather-scene.tsx");
    const rainCanvas = read("src/components/game/rain-canvas.tsx");
    expect(weatherScene).toContain("export function RowWeather(");
    expect(weatherScene).toContain(
      "weather-scene weather-scene--${row} row-weather row-weather--${row}",
    );
    for (const layer of [
      "row-weather-haze",
      "row-weather-stage",
      "row-weather-far",
      "row-weather-mid",
      "row-weather-near",
      "row-weather-glow",
      "row-weather-flash",
    ]) {
      expect(weatherScene, `нет слоя ряда ${layer}`).toContain(layer);
    }
    expect(weatherScene).toContain(
      'import { RainCanvas } from "./rain-canvas";',
    );
    expect(weatherScene).toContain('row === "siege" ? (');
    expect(weatherScene).toContain("<RainCanvas />");

    // Ливень — canvas-сцена: три плана капель, брызги, мгла, отблеск и молния.
    expect(rainCanvas).toContain("export function RainCanvas(");
    expect(rainCanvas).toContain('className="row-rain-canvas"');
    expect(rainCanvas).toContain('aria-hidden="true"');
    expect(rainCanvas).toContain("useEffect(");
    expect(rainCanvas).toContain("requestAnimationFrame(frame)");
    expect(rainCanvas).toContain("new ResizeObserver");
    expect(rainCanvas).toContain(
      'window.matchMedia("(prefers-reduced-motion: reduce)")',
    );
    expect(rainCanvas).toContain("devicePixelRatio");
    // Детерминированный сид: сервер и клиент не расходятся, Math.random нет.
    expect(rainCanvas).toContain("mulberry32(0x51ed270b)");
    expect(rainCanvas).not.toContain("Math.random");
    for (const layer of [
      "drawRain(",
      "drawMist(",
      "drawSplashes(",
      "drawSheen(",
      "drawLightning(",
      "drawStatic()",
    ]) {
      expect(rainCanvas, `нет canvas-слоя ${layer}`).toContain(layer);
    }
    expect(rainCanvas).toContain("const far = Math.round(clamp(width / 16.5");
    expect(rainCanvas).toContain("const mid = Math.round(clamp(width / 23");
    expect(rainCanvas).toContain("const near = Math.round(clamp(width / 44");
    expect(rainCanvas).toContain("drops.sort((a, b) => a.depth - b.depth);");
    expect(rainCanvas).toContain('ctx.globalCompositeOperation = "lighter"');
    expect(rainCanvas).toContain("ctx.ellipse(");

    expect(board).toContain(
      'import { RowWeather, WeatherScene } from "./weather-scene";',
    );
    const halfFn = fnBlock(board, "TableHalf");
    expect(halfFn).toContain("{frozen ? <RowWeather row={row} /> : null}");
    expect(
      halfFn.indexOf("{frozen ? <RowWeather row={row} /> : null}"),
    ).toBeGreaterThan(halfFn.indexOf('className="row-units"'));
    expect(
      halfFn.indexOf("isRowWeathered(game, side, row)"),
    ).toBeGreaterThanOrEqual(0);

    // Поле ряда — отдельная 3D-сцена поверх карт, но под медальоном и эмблемой ряда.
    // Остальные дети ряда остаются в потоке, а сцена погоды — абсолютный оверлей.
    expect(
      block(css, ".table-half .board-row .row-plank > :not(.row-weather) {"),
    ).toContain("position: relative;");
    const rowWeather = block(section, ".row-weather {");
    expect(rowWeather).toContain("position: absolute;");
    expect(rowWeather).toContain("inset: 0;");
    expect(rowWeather).toContain("z-index: 2;");
    expect(rowWeather).toContain("overflow: hidden;");
    expect(rowWeather).toContain("perspective: 24rem;");
    expect(rowWeather).toContain("transform-style: preserve-3d;");
    expect(rowWeather).toContain("pointer-events: none;");
    expect(rowWeather).toContain("animation: weather-row-camera 10s");
    expect(block(section, ".row-weather-stage > span {")).toContain(
      "transform: translateZ(var(--row-z, 0));",
    );

    const scoreLayer = block(
      section,
      ".game-page--battle .table-half .board-row .row-score,\n.game-page--battle .table-half .board-row .row-emblem {",
    );
    expect(scoreLayer).toContain("z-index: 3;");

    // Туман: три полосы с разной глубиной, скоростью и направлением.
    for (const layer of ["far", "mid", "near"]) {
      const fog = block(
        section,
        `.row-weather--ranged .row-weather-${layer} {`,
      );
      expect(fog).toContain("background-size: 33.3333% 100%;");
      expect(fog).toContain("animation: row-fog-drift ");
      expect(fog).toMatch(/--row-z: (-?[\d.]+rem);/);
    }
    expect(block(section, ".row-weather--ranged .row-weather-mid {")).toContain(
      "reverse;",
    );
    expect(block(section, "@keyframes row-fog-drift {")).toContain(
      "translate3d(-33.3333%, 0, var(--row-z, 0));",
    );

    // Мороз: редкая ледяная пыль без повторяющейся сетки, два размытых пятна и медленный дрейф.
    const frostFar = block(section, ".row-weather--melee .row-weather-far {");
    expect(frostFar.match(/radial-gradient\(/g)).toHaveLength(4);
    expect(frostFar).toContain("background-size: 100% 100%;");
    expect(frostFar).toContain("background-repeat: no-repeat;");
    expect(frostFar).toContain(
      "animation: row-ice-dust-far 32s ease-in-out infinite alternate;",
    );
    expect(frostFar).not.toContain("2.4rem 2.2rem");
    expect(frostFar).not.toContain("background-repeat: repeat;");
    expect(frostFar).not.toContain("repeat-x;");

    const frostMid = block(section, ".row-weather--melee .row-weather-mid {");
    expect(frostMid.match(/radial-gradient\(/g)).toHaveLength(2);
    expect(frostMid).toContain("background-size: 100% 100%;");
    expect(frostMid).toContain("background-repeat: no-repeat;");
    expect(frostMid).toContain(
      "animation: row-ice-haze 34s ease-in-out infinite alternate;",
    );
    expect(frostMid).not.toContain("33.3333%");
    expect(frostMid).not.toContain("width: 300%;");
    expect(frostMid).not.toContain("background-repeat: repeat;");
    expect(frostMid).not.toContain("repeat-x;");

    const frostNear = block(section, ".row-weather--melee .row-weather-near {");
    expect(frostNear.match(/radial-gradient\(/g)).toHaveLength(3);
    expect(frostNear).toContain("background-size: 100% 100%;");
    expect(frostNear).toContain("background-repeat: no-repeat;");
    expect(frostNear).toContain(
      "animation: row-ice-dust-near 27s ease-in-out infinite alternate;",
    );
    expect(frostNear).not.toContain("3.8rem 3.4rem");
    expect(frostNear).not.toContain("background-repeat: repeat;");
    expect(frostNear).not.toContain("repeat-x;");

    expect(block(section, "@keyframes row-ice-dust-far {")).toContain(
      "background-position: 1.6rem -1.1rem;",
    );
    expect(block(section, "@keyframes row-ice-dust-near {")).toContain(
      "background-position: -1.2rem 0.9rem;",
    );
    expect(block(section, "@keyframes row-ice-haze {")).toContain(
      "background-position: 1.2rem -0.6rem;",
    );
    expect(section).not.toContain("@keyframes row-snow-far");
    expect(section).not.toContain("@keyframes row-snow-near");

    // Дождь: canvas на весь ряд, поверх карт, без перехвата кликов.
    const rainCanvasCss = block(
      section,
      ".row-weather-stage > .row-rain-canvas {",
    );
    expect(rainCanvasCss).toContain("position: absolute;");
    expect(rainCanvasCss).toContain("inset: 0;");
    expect(rainCanvasCss).toContain("width: 100%;");
    expect(rainCanvasCss).toContain("height: 100%;");
    expect(rainCanvasCss).toContain("pointer-events: none;");
    expect(
      block(section, ".row-weather--siege .row-weather-haze {"),
    ).not.toContain("repeating-linear-gradient");
    // Старые CSS-капли, брызги и их keyframes удалены.
    for (const dead of [
      ".row-rain-plane",
      ".row-rain-drop",
      ".row-rain-splash",
      ".row-rain-mist",
      "@keyframes row-rain",
    ]) {
      expect(section, `остался старый слой ${dead}`).not.toContain(dead);
    }

    // Камера: ближние слои сцены и ряда смещаются сильнее дальних.
    expect(block(section, ".weather-scene {")).toContain(
      "animation: weather-camera 9s ease-in-out infinite alternate;",
    );
    expect(block(section, "@keyframes weather-camera {")).toContain(
      "perspective-origin: 34% 40%;",
    );
    expect(block(section, "@keyframes weather-row-camera {")).toContain(
      "perspective-origin: 62% 56%;",
    );
    expect(
      block(section, "@media (prefers-reduced-motion: reduce) {"),
    ).toContain(".row-weather,");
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

  it("лёд замороженного ряда: слой инея под картами, кромка и панорама с screen, рамка и ореол", () => {
    const weatherScene = read("src/components/game/weather-scene.tsx");
    const rowWeather = fnBlock(weatherScene, "RowWeather");
    expect(rowWeather).toContain('row === "melee" ? (');
    expect(rowWeather).toContain('className="row-frost-layer"');
    expect(rowWeather).toContain('className="row-frost-panorama"');
    expect(rowWeather).toContain('className="row-frost-crust"');
    expect(rowWeather).toContain('aria-hidden="true"');
    expect(rowWeather.indexOf('className="row-frost-layer"')).toBeLessThan(
      rowWeather.indexOf("row-weather row-weather--"),
    );

    // Замороженный ряд изолирует смешивание, чтобы экранный иней не выходил за скругление ряда.
    expect(
      block(
        section,
        ".game-page--battle .table-half .board-row:has(.row-frost-layer),",
      ),
    ).toContain("isolation: isolate;");

    // Слой инея лежит под картами на z-index 1, обрезается скруглением ряда и смешивается экраном.
    const frostLayer = block(
      section,
      ".game-page--battle .table-half .board-row .row-frost-layer {",
    );
    expect(frostLayer).toContain("position: absolute;");
    expect(frostLayer).toContain("inset: 0;");
    expect(frostLayer).toContain("z-index: 1;");
    expect(frostLayer).toContain("overflow: hidden;");
    expect(frostLayer).toContain("border-radius: inherit;");
    expect(frostLayer).toContain("pointer-events: none;");
    expect(frostLayer).toContain("mix-blend-mode: screen;");

    // Панорама кристаллов идёт без искажения по ширине, кромка растянута на всю доску.
    const frostPanorama = block(
      section,
      ".game-page--battle .table-half .board-row .row-frost-panorama {",
    );
    expect(frostPanorama).toContain('url("/table/frost-panorama.webp")');
    expect(frostPanorama).toContain("background-size: auto 100%;");
    expect(frostPanorama).toContain("background-repeat: repeat-x;");
    expect(frostPanorama).toContain("opacity: 0.82;");
    expect(frostPanorama).not.toContain("cover");

    const frostCrust = block(
      section,
      ".game-page--battle .table-half .board-row .row-frost-crust {",
    );
    expect(frostCrust).toContain('url("/table/frost-crust.png")');
    expect(frostCrust).toContain("background-size: 100% 100%;");
    expect(frostCrust).toContain("background-repeat: no-repeat;");
    expect(frostCrust).toContain("opacity: 0.92;");

    const frostAfter = block(
      section,
      ".game-page--battle .table-half .board-row .row-frost-layer::after {",
    );
    expect(frostAfter).toContain("rgba(190, 235, 255, 0.16) 0%");
    expect(frostAfter).toContain("rgba(140, 210, 255, 0.04) 25%");
    expect(frostAfter).toContain("rgba(140, 210, 255, 0.04) 75%");
    expect(frostAfter).toContain("rgba(190, 235, 255, 0.16) 100%");
    expect(frostAfter).toContain("opacity: 0.18;");

    // Фон замороженного ряда холодно темнеет, но не заливается цианом.
    const frostBg = block(
      section,
      ".game-page--battle .table-half .board-row:has(.row-frost-layer) .row-bg {",
    );
    expect(frostBg).toContain("background-color: rgba(8, 20, 32, 0.35);");

    // Подписи, эмблема, контейнер карт и карты идут поверх инея и погоды без смешивания.
    const frostStack = block(
      section,
      ".game-page--battle .table-half .board-row:has(.row-frost-layer) .row-score,",
    );
    expect(frostStack).toContain(".row-emblem,");
    expect(frostStack).toContain(".row-name,");
    expect(frostStack).toContain(".row-units,");
    expect(frostStack).toContain(".unit-card {");
    expect(frostStack).toContain(
      ".game-page--battle .table-half .board-row:has(.row-weather--ranged) .row-score,",
    );
    expect(frostStack).toContain(
      ".game-page--battle .table-half .board-row:has(.row-weather--ranged) .unit-card,",
    );
    expect(frostStack).toContain("position: relative;");
    expect(frostStack).toContain("z-index: 5;");
    expect(frostStack).toContain("mix-blend-mode: normal;");
    expect(frostStack).toContain("opacity: 1;");
    expect(frostStack).toContain("filter: none;");

    // Наведённая карта на льду остаётся выше соседей и сохраняет подъём с подсветкой.
    const frostHoverCard = block(
      section,
      ".game-page--battle\n  .table-half\n  .board-row:has(.row-frost-layer)\n  .unit-card:hover,",
    );
    expect(frostHoverCard).toContain("z-index: 30;");
    expect(frostHoverCard).not.toContain("filter:");
    expect(
      block(
        section,
        ".game-page--battle\n  .table-half\n  .board-row:has(.row-frost-layer):has(.unit-card:hover)\n  .row-units,",
      ),
    ).toContain("z-index: 6;");

    // Левая панель замороженного ряда не рисует фон, правую границу и тень — шва со льдом нет.
    const frostEmblem = block(
      section,
      ".game-page--battle .table-half .board-row:has(.row-frost-layer) .row-emblem,\n.game-page--battle .table-half .board-row:has(.row-weather--ranged) .row-emblem,\n.game-page--battle .table-half .board-row:has(.row-weather--siege) .row-emblem {",
    );
    expect(frostEmblem).toContain("border-right: 0;");
    expect(frostEmblem).toContain("background: none;");
    expect(frostEmblem).toContain("box-shadow: none;");

    // Название ряда получает ледяную плашку, как заголовок замороженного ряда.
    const frostName = block(
      section,
      ".game-page--battle .table-half .board-row:has(.row-frost-layer) .row-name,\n.game-page--battle .table-half .board-row:has(.row-weather--ranged) .row-name,\n.game-page--battle .table-half .board-row:has(.row-weather--siege) .row-name {",
    );
    expect(frostName).toContain("box-sizing: border-box;");
    expect(frostName).toContain("max-width: 100%;");
    expect(frostName).toContain("padding: 6px 10px;");
    expect(frostName).toContain("border: 1px solid rgba(180, 225, 255, 0.35);");
    expect(frostName).toContain("border-radius: 10px;");
    expect(frostName).toContain("background: rgba(8, 14, 20, 0.72);");
    expect(frostName).toContain("backdrop-filter: blur(2px);");
    expect(frostName).toContain("color: #eaf6ff;");

    // Стопка ряда: фон на нуле, иней на единице, карты на пяти, снег и дымка на двух, медальон и эмблема выше всех.
    const rowBg = block(
      section,
      ".game-page--battle .table-half .board-row .row-bg {",
    );
    expect(rowBg).toContain("z-index: 0;");
    expect(
      block(
        section,
        ".game-page--battle .table-half .board-row .row-score,\n.game-page--battle .table-half .board-row .row-emblem,\n.game-page--battle .table-half .board-row .row-units {",
      ),
    ).toContain("z-index: 1;");
    expect(block(section, ".row-weather {")).toContain("z-index: 2;");
    expect(
      block(
        section,
        ".game-page--battle .table-half .board-row .row-score,\n.game-page--battle .table-half .board-row .row-emblem {",
      ),
    ).toContain("z-index: 3;");
    expect(
      block(
        section,
        ".game-page--battle .table-half .board-row:has(.unit-card:hover) .row-units,",
      ),
    ).toContain("z-index: 6;");

    // Картинки инея лежат в public/table; тяжёлый исходный JPEG не храним.
    for (const asset of [
      "public/table/frost-crust.png",
      "public/table/frost-panorama.webp",
    ]) {
      expect(existsSync(join(root, asset)), `нет ${asset}`).toBe(true);
    }
    expect(
      existsSync(join(root, "public/table/frost-panorama.jpg")),
      "исходный JPEG инея не должен лежать в public/table",
    ).toBe(false);
  });

  it("туман дальнего боя — WebGL1-шейдер FogCanvas: три слоя fBm, маска краёв, кромочный свет и тихий запас", () => {
    const fog = read("src/components/game/fog-canvas.tsx");
    const weatherScene = read("src/components/game/weather-scene.tsx");

    expect(weatherScene).toContain('import { FogCanvas } from "./fog-canvas";');
    const rowWeather = fnBlock(weatherScene, "RowWeather");
    expect(rowWeather).toContain('{row === "ranged" ? <FogCanvas /> : null}');
    expect(
      rowWeather.indexOf('{row === "ranged" ? <FogCanvas /> : null}'),
    ).toBeLessThan(rowWeather.indexOf('className="row-weather-far"'));
    expect(rowWeather).toContain('row === "siege" ? (');
    expect(rowWeather).toContain("<RainCanvas />");

    expect(fog).toContain("export function FogCanvas()");
    expect(fog).toContain('className="row-fog-canvas"');
    expect(fog).toContain('aria-hidden="true"');
    expect(fog).toContain('canvas.getContext("webgl"');
    expect(fog).toContain("attribute vec2 a_pos;");
    expect(fog).toContain("uniform float u_time;");
    expect(fog).toContain("uniform vec2 u_res;");
    expect(fog).toContain("float fbm(vec2 p)");
    expect(fog).toContain("vec3 fogPalette(float t)");
    // Палитра: глубокая синева, средний дымчато-синий, светлая дымка.
    expect(fog).toContain("vec3(0.08, 0.16, 0.22)");
    expect(fog).toContain("vec3(0.36, 0.54, 0.64)");
    expect(fog).toContain("vec3(0.72, 0.88, 0.96)");
    // Три слоя fBm с разными масштабами и направлениями дрейфа.
    expect(fog).toContain("float far = fbm(p * 2.2");
    expect(fog).toContain("float middle = fbm(p * 3.5");
    expect(fog).toContain("float near = fbm(p * 5.4");
    expect(fog).toContain("float edgeMask =");
    expect(fog).toContain("float rim =");
    expect(fog).toContain("0.0, 0.88);");
    expect(fog).toContain("gl_FragColor = vec4(color * alpha, alpha);");

    expect(fog).toContain("const FOG_STATIC_TIME = 4.0;");
    expect(fog).toContain("const FOG_RESOLUTION_SCALE = 0.6;");
    expect(fog).toContain("const FOG_MAX_DPR = 2;");
    expect(fog).toContain("const FOG_TIME_WRAP = 3600;");
    expect(fog).toContain("rect.width * FOG_RESOLUTION_SCALE * dpr");
    expect(fog).toContain(
      "Math.min(window.devicePixelRatio || 1, FOG_MAX_DPR)",
    );
    expect(fog).toContain("new ResizeObserver");
    expect(fog).toContain('document.addEventListener("visibilitychange"');
    expect(fog).toContain("window.matchMedia");
    expect(fog).toContain("prefers-reduced-motion: reduce");
    expect(fog).toContain("if (reducedMotion)");
    expect(fog).toContain("draw(FOG_STATIC_TIME)");
    expect(fog).toContain("context.deleteBuffer(buffer)");
    expect(fog).toContain("context.deleteProgram(program)");
    expect(fog).not.toContain("WEBGL_lose_context");
    expect(fog).not.toContain("loseContext");
    expect(fog).not.toContain("Math.random");
    // Без WebGL компонент молча оставляет canvas прозрачным — CSS-туман остаётся.
    expect(fog).toContain("if (!gl) return;");
    expect(fog).toContain("if (!program) return;");

    const fogCss = block(section, ".row-weather-stage > .row-fog-canvas {");
    expect(fogCss).toContain("position: absolute;");
    expect(fogCss).toContain("inset: 0;");
    expect(fogCss).toContain("z-index: 2;");
    expect(fogCss).toContain("width: 100%;");
    expect(fogCss).toContain("height: 100%;");
    expect(fogCss).toContain("pointer-events: none;");
    expect(fogCss).toContain("mix-blend-mode: screen;");
    // Живой WebGL притухает прежние CSS-полосы; при сбое атрибута нет и они работают в полную силу.
    expect(fog).toContain('canvas.dataset.fogActive = "true";');
    expect(fog).toContain('canvas.addEventListener("webglcontextlost"');
    expect(fog).toContain("delete canvas.dataset.fogActive;");
    for (const [layer, opacity] of [
      ["far", "0.22"],
      ["mid", "0.2"],
      ["near", "0.24"],
    ] as const) {
      const dim = block(
        section,
        `.row-weather--ranged:has(.row-fog-canvas[data-fog-active="true"])\n  .row-weather-${layer} {`,
      );
      expect(dim).toContain(`opacity: ${opacity};`);
      expect(dim).not.toContain("display: none");
    }
  });

  it("ливень осадного ряда: косые струи 4–7°, два читаемых плана и брызги у нижней кромки", () => {
    const rain = read("src/components/game/rain-canvas.tsx");
    const makeDrop = rain.slice(
      rain.indexOf("const makeDrop ="),
      rain.indexOf("const splashLift ="),
    );
    // Наклон задан по планам: дальний 4.3–5.0°, средний 5.0–6.1°, ближний 6.1–7.0°.
    expect(makeDrop).toContain("depth < 0.32");
    expect(makeDrop).toContain("0.075 + rng() * 0.013");
    expect(makeDrop).toContain("0.088 + rng() * 0.018");
    expect(makeDrop).toContain("depth > 0.68");
    expect(makeDrop).toContain("0.106 + rng() * 0.016");
    expect(makeDrop).toContain("drift: -speed * slant");
    // Дальние тоньше, короче, медленнее и тусклее; ближние толще, длиннее, быстрее и ярче.
    expect(makeDrop).toContain("lerp(0.5, 4, depth)");
    expect(makeDrop).toContain("lerp(7, 68, depth)");
    expect(makeDrop).toContain("lerp(210, 920, depth)");
    expect(makeDrop).toContain("depth > 0.68");
    expect(makeDrop).toContain("0.86 + rng() * 0.14");
    expect(rain).toContain("ctx.rotate(angle);");
    expect(rain).toContain("const near = drop.depth > 0.66;");
    expect(rain).toContain("drop.alpha * 0.46");
    expect(rain).toContain("drop.width * 5.6");
    expect(rain).toContain("drop.len * 1.2");
    // Брызги остаются у нижней кромки: подъём ограничен десятой частью ряда и 10 px.
    expect(rain).toContain(
      "const splashLift = () => rng() * Math.min(10, height * 0.1);",
    );
    expect(rain).toContain("lift: splashLift(),");
    expect(rain).toContain("splash.lift = splashLift();");
    expect(rain).toContain("const y = height - 3 - splash.lift;");
  });

  it("шапка с крестиком возврата, правила и полоса погоды под половиной игрока", () => {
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

    const weather = fnBlock(board, "WeatherStrip");
    expect(weather).toContain('className="weather-strip"');
    expect(weather).toContain('role="group"');
    expect(weather).toContain("aria-label={`Погода: ${summary}`}");
    expect(weather).toContain("weatherBy");
    expect(weather).toContain("weatherBy[row]");
    expect(weather).toContain("weatherName(row, source)");
    expect(weather).toContain("weatherRule(row, source)");
    expect(weather).not.toContain("WEATHER_INFO[row].name");
    expect(weather).toContain('"Ясно"');
    expect(weather).toContain("ROWS.map");
    expect(weather).toContain("weather-slot");
    expect(weather).toContain("weather-slot--on");
    expect(weather).toContain('data-weather={on ? row : "clear"}');
    expect(weather).toContain('className="weather-dot"');
    expect(weather).toContain('className="weather-row-icon"');
    expect(weather).toContain('className="weather-name"');
    expect(weather).toContain('{on ? name : "Ясно"}');
    // В названии больше нет дубля значка: тип различает цветная точка.
    expect(weather).not.toContain("WEATHER_INFO[row].icon}");
    expect(weather.indexOf('className="weather-dot"')).toBeLessThan(
      weather.indexOf('className="weather-row-icon"'),
    );

    const halfFn = fnBlock(board, "TableHalf");
    expect(halfFn).toContain("game.weatherBy[row] ?? null");
    expect(halfFn).toContain("weatherName(row, weatherSource)");
    expect(halfFn).toContain("weatherRule(row, weatherSource)");

    const playerHalfStart = board.indexOf("side={playerSide}");
    const weatherStart = board.indexOf(
      "<WeatherStrip weather={game.weather} weatherBy={game.weatherBy} />",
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
    expect(strip).toContain("padding: 0.18rem 0.24rem;");
    expect(strip).toContain("border: 1px solid rgba(122, 92, 50, 0.55);");
    expect(block(section, ".game-page--battle .weather-slot {")).toContain(
      "gap: 0.22rem;",
    );
    expect(block(section, ".game-page--battle .weather-slot--on {")).toContain(
      "border-color: rgba(125, 211, 252, 0.65);",
    );
    expect(block(desktop, ".game-page--battle .weather-strip {")).toContain(
      "margin-top: 0.08rem;",
    );
    const dot = block(section, ".game-page--battle .weather-dot {");
    expect(dot).toContain("width: 0.42rem;");
    expect(dot).toContain("height: 0.42rem;");
    expect(dot).toContain("border-radius: 50%;");
    expect(
      block(
        section,
        '.game-page--battle .weather-slot[data-weather="melee"] .weather-dot {',
      ),
    ).toContain("background: #9ad9ff;");
    expect(
      block(
        section,
        '.game-page--battle .weather-slot[data-weather="ranged"] .weather-dot {',
      ),
    ).toContain("background: #8fb8b0;");
    expect(
      block(
        section,
        '.game-page--battle .weather-slot[data-weather="siege"] .weather-dot {',
      ),
    ).toContain("background: #4b93ff;");
    expect(
      block(
        section,
        '.game-page--battle .weather-slot[data-weather="clear"] .weather-dot {',
      ),
    ).toContain("background: #b08a3e;");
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

  it("кнопка осмотра «🔍 Осмотр (Q)» — бронзовая плашка покрупнее, 12 px с рамкой и градиентом", () => {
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
    expect(board).toContain("🔍 Осмотр (Q)");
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
});
