import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const read = (relativePath: string) =>
  readFileSync(join(root, relativePath), "utf8");

const css = read("src/app/globals.css");
const layout = read("src/app/layout.tsx");
const capConfig = read("capacitor.config.ts");
const nextConfig = read("next.config.ts");
const menu = read("src/components/game/game-menu.tsx");
const board = read("src/components/game/game-board.tsx");
const zoom = read("src/components/game/card-zoom.tsx");
const pkg = JSON.parse(read("package.json")) as {
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
};

const ANDROID_MARKER =
  "/* ---------- Android: safe area, ввод пальцем и компактный ландшафт ---------- */";
const androidStart = css.indexOf(ANDROID_MARKER);
const androidCss = androidStart >= 0 ? css.slice(androidStart) : "";
const androidNorm = norm(androidCss);
const compactMarker =
  "@media (orientation: landscape) and (max-height: 520px) {";
const coarseMarker = "@media (hover: none), (pointer: coarse) {";
const narrowMarker =
  "@media (orientation: landscape) and (max-height: 520px) and (max-width: 560px) {";

/** Блок CSS от селектора до парной закрывающей скобки. */
function cssBlock(source: string, marker: string): string {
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

function norm(source: string): string {
  return source.replace(/\s+/g, " ").trim();
}

/** Нормализованный блок по селектору внутри уже нормализованного CSS. */
function normBlock(source: string, selector: string): string {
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

describe("Android-порт", () => {
  it("Tailwind собирается через Turbopack при прежнем статическом экспорте", () => {
    expect(css).toContain('@import "tailwindcss";');
    expect(nextConfig).toContain('output: "export"');
    expect(nextConfig).toContain("trailingSlash: true");
    expect(nextConfig).toContain('assetPrefix: "/"');
    expect(nextConfig).toContain("unoptimized: true");
    expect(nextConfig).toContain('"*.css": {');
    expect(nextConfig).toContain('loaders: ["@tailwindcss/turbopack"]');
    expect(nextConfig).toContain('as: "*.css"');
    expect(pkg.devDependencies["@tailwindcss/turbopack"]).toBeTruthy();
    expect(pkg.dependencies["@capacitor/app"]).toMatch(/^\^?9\./);
  });

  it("viewport-fit=cover и SystemBars с нативными insets отдают вырез в safe area", () => {
    expect(layout).toContain('import type { Metadata, Viewport } from "next";');
    const viewport = cssBlock(layout, "export const viewport: Viewport = {");
    expect(viewport).toContain('width: "device-width"');
    expect(viewport).toContain("initialScale: 1");
    expect(viewport).toContain('viewportFit: "cover"');
    expect(viewport).toContain('themeColor: "#000000"');

    expect(capConfig).toContain('appId: "com.game1.mobile"');
    expect(capConfig).toContain('webDir: "out"');
    expect(capConfig).toContain("SystemBars: {");
    expect(capConfig).toContain("hidden: true");
    expect(capConfig).toContain('style: "DARK"');
    expect(capConfig).toContain('insetsHandling: "native"');
    expect(capConfig).toContain('initialViewportFitValueHint: "cover"');
    expect(capConfig).not.toContain("StatusBar:");
  });

  it("переменные --safe-* читают env(safe-area-inset-*) и добавляются к отступам, не подменяя их", () => {
    expect(androidStart).toBeGreaterThan(0);
    const rootBlock = norm(cssBlock(androidCss, ":root {"));
    for (const side of ["top", "right", "bottom", "left"]) {
      expect(rootBlock).toMatch(
        new RegExp(
          `--safe-${side}:\\s*var\\(\\s*--safe-area-inset-${side},\\s*env\\(safe-area-inset-${side},\\s*0px\\)\\s*\\);`,
        ),
      );
    }

    const header = norm(cssBlock(androidCss, ".menu-page > header {"));
    expect(header).toContain("var(--safe-top)");
    expect(header).toContain("var(--safe-right)");
    expect(header).toContain("var(--safe-left)");
    expect(norm(cssBlock(androidCss, ".book-stage {"))).toContain(
      "var(--safe-bottom)",
    );
    const overlay = norm(cssBlock(androidCss, ".overlay {"));
    expect(overlay).toContain("var(--safe-top)");
    expect(overlay).toContain("var(--safe-bottom)");
    const zoomOverlay = norm(cssBlock(androidCss, ".card-zoom-overlay {"));
    expect(zoomOverlay).toContain("var(--safe-left)");
    expect(zoomOverlay).toContain("var(--safe-bottom)");
    expect(norm(cssBlock(androidCss, ".modal {"))).toContain(
      "var(--safe-top) - var(--safe-bottom)",
    );

    const compact = norm(cssBlock(androidCss, compactMarker));
    expect(compact).toContain(
      "--battle-header-h: calc(3.05rem + var(--safe-top, 0px));",
    );
    expect(compact).toMatch(
      /--hand-reserve:\s*calc\(\s*var\(--hand-card-h\)\s*\+\s*1\.02rem\s*\+\s*var\(--safe-bottom,\s*0px\)\s*\);/,
    );
    const handArea = normBlock(compact, ".game-page--battle .hand-area {");
    expect(handArea).toContain("var(--safe-left)");
    expect(handArea).toContain("var(--safe-right)");
    expect(handArea).toContain("var(--safe-bottom)");
    const table = normBlock(compact, ".game-page--battle .battle-table {");
    expect(table).toContain("var(--safe-right)");
    expect(table).toContain("var(--safe-left)");
    expect(table).not.toContain("overflow-y: auto");
  });

  it("касания: manipulation, без выделения и drag, поиск остаётся полем ввода", () => {
    const touch = normBlock(androidNorm, ".game-page, .game-page button,");
    expect(touch).toContain("touch-action: manipulation;");
    expect(touch).toContain("-webkit-tap-highlight-color: transparent;");
    expect(touch).toContain(".overlay button");

    const selectNone = normBlock(
      androidNorm,
      ".game-page button, .game-page .pick-card,",
    );
    expect(selectNone).toContain("-webkit-user-select: none;");
    expect(selectNone).toContain("user-select: none;");
    expect(selectNone).toContain("-webkit-touch-callout: none;");
    expect(selectNone).toContain(".game-page .hand-card");
    expect(selectNone).toContain(".overlay button");

    const drag = normBlock(androidNorm, ".game-page button img,");
    expect(drag).toContain("-webkit-user-drag: none;");
    expect(drag).toContain("user-drag: none;");
    expect(drag).toContain(".hand-card img");

    const search = normBlock(androidNorm, ".game-page .search-input {");
    expect(search).toContain("-webkit-user-select: text;");
    expect(search).toContain("user-select: text;");
  });

  it("сенсорные цели не меньше 44×44 CSS px, hover не залипает, отдача только transform/opacity", () => {
    const coarse = norm(cssBlock(androidCss, coarseMarker));
    const targets = normBlock(coarse, ".game-page .btn-primary,");
    expect(targets).toContain("min-height: 2.75rem;");
    for (const selector of [
      ".game-page .btn-primary",
      ".game-page .btn-ghost",
      ".game-page .btn-close",
      ".game-page .btn-zoom",
      ".game-page .btn-pass",
      ".game-page .btn-reset",
      ".game-page .btn-fight",
      ".game-page .book-tab",
      ".game-page .chip",
      ".game-page .settings-toggle",
      ".game-page .search-input",
      ".game-page .modal-close",
      ".game-page .card-zoom-close",
      ".game-page .faction-card",
      ".game-page .row-pick",
    ]) {
      expect(targets).toContain(selector);
    }

    const widths = normBlock(
      coarse,
      ".game-page .btn-close, .game-page .card-zoom-close, .game-page .modal-close, .game-page .btn-ghost.btn-music,",
    );
    expect(widths).toContain("min-width: 2.75rem;");
    for (const selector of [
      ".game-page .modal-close",
      ".game-page .card-zoom-close",
      ".game-page .book-tab",
      ".game-page .chip",
      ".game-page .row-pick",
    ]) {
      expect(widths).toContain(selector);
    }

    const overlayTargets = normBlock(coarse, ".overlay .btn-primary,");
    expect(overlayTargets).toContain(".overlay .modal-close");
    expect(overlayTargets).toContain("min-height: 2.75rem;");
    expect(coarse).toContain(".overlay .modal-close { min-width: 2.75rem; }");

    const reset = normBlock(coarse, ".game-page .btn-primary:hover,");
    expect(reset).toContain("transform: none;");
    expect(normBlock(coarse, ".game-page .btn-primary:hover {")).toContain(
      "filter: none;",
    );
    expect(coarse).toContain(
      '.game-page .hand-slot:hover:not([data-selected="true"])',
    );
    expect(coarse).toContain("opacity: 0;");
    expect(coarse).toContain("opacity: 1;");

    const active = normBlock(coarse, ".game-page .btn-primary:active,");
    expect(active).toContain("transform: scale(0.97);");
    expect(active).toContain("opacity: 0.82;");
    expect(active).toContain(".game-page .hand-card:active");
    expect(active).not.toContain("transition");
    expect(active).not.toContain("filter");
    expect(active).not.toContain("box-shadow");

    // В сенсорном блоке нет новых transition/animation: путь композитора не ломается.
    expect(coarse).not.toContain("transition:");
    expect(coarse).not.toContain("animation:");
  });

  it("компактный ландшафт меню умещает шапку, книгу и планку в 100dvh с внутренним скроллом", () => {
    const compact = norm(cssBlock(androidCss, compactMarker));
    expect(compact).toContain(
      ".menu-page { display: flex; flex-direction: column; height: 100dvh; min-height: 0; overflow: hidden; }",
    );

    const header = normBlock(compact, ".menu-page > header {");
    expect(header).toContain("min-height: calc(2.75rem + var(--safe-top));");
    expect(header).toContain("flex: 0 0 auto;");

    // Книга — одна колонка на всю высоту вьюпорта, без левой страницы, корешка и 3D-наклона.
    const spread = normBlock(compact, ".menu-page .book-spread {");
    expect(spread).toContain("grid-template-columns: minmax(0, 1fr);");
    expect(spread).not.toContain("--left-page");
    expect(spread).not.toContain("rotateX(3deg)");
    expect(spread).toContain(
      "grid-template-rows: 2.85rem minmax(0, 1fr) 2.85rem;",
    );
    expect(spread).toContain('grid-template-areas: "tabs" "right" "footer";');
    expect(spread).toContain("height: 100%;");
    expect(spread).toContain("transform: none !important;");
    expect(spread).toContain("transform-style: flat;");
    expect(spread).toContain("overflow: hidden;");

    expect(compact).toContain(
      ".menu-page .book-spine, .menu-page .page-flipper { display: none; }",
    );
    expect(compact).not.toContain(".menu-page .page-left");
    expect(compact).not.toContain(".page-left .page-inner {");
    expect(normBlock(compact, ".menu-page .book-tabs {")).toContain(
      "overflow-x: auto;",
    );
    expect(normBlock(compact, ".menu-page .book-tab {")).toContain(
      "min-height: 2.75rem;",
    );
    expect(
      normBlock(compact, ".menu-page .page-right .page-inner {"),
    ).toContain("overflow: hidden;");
    expect(
      normBlock(compact, ".menu-page .page-right .page-inner--scroll {"),
    ).toContain("overflow-y: auto;");
    expect(normBlock(compact, ".menu-page .deck-toolbar {")).toContain(
      "overflow-x: auto;",
    );

    // Сетка героев и бестиария — семь колонок, карты 3 / 4.2, прокрутка только внутри сетки.
    const grid = normBlock(compact, ".menu-page .card-grid--heroes,");
    expect(grid).toContain(".menu-page .card-grid--bestiary");
    expect(grid).toContain("flex: 1 1 0 !important;");
    expect(grid).toContain(
      "grid-template-columns: repeat(7, minmax(0, 1fr)) !important;",
    );
    expect(grid).toContain("grid-auto-rows: max-content;");
    expect(grid).toContain("max-height: none !important;");
    expect(grid).toContain("min-height: 0 !important;");
    expect(grid).toContain("overflow-x: hidden !important;");
    expect(grid).toContain("overflow-y: auto !important;");
    const heroCards = normBlock(
      compact,
      ".menu-page .card-grid--heroes .pick-card--hero,",
    );
    expect(heroCards).toContain("width: 100% !important;");
    expect(heroCards).toContain("height: auto !important;");
    expect(heroCards).toContain("aspect-ratio: 3 / 4.2 !important;");
    expect(compact).toContain(
      ".menu-page .card-grid--heroes .pick-card--hero .card-frame { --card-frame-w: 6px; }",
    );

    // Особые — вертикальные читаемые карточки в горизонтальной прокрутке.
    const specialRow = normBlock(compact, ".menu-page .special-row {");
    expect(specialRow).toContain("overflow-x: auto;");
    expect(specialRow).toContain("overflow-y: hidden;");
    const specialCard = normBlock(compact, ".menu-page .pick-card--special {");
    expect(specialCard).toContain("flex-direction: column;");
    expect(specialCard).toContain(
      "width: clamp(3.4rem, 6.7vw, 4.3rem) !important;",
    );
    expect(specialCard).toContain("height: auto !important;");
    expect(specialCard).toContain("min-height: 0 !important;");
    expect(specialCard).toContain("aspect-ratio: 4 / 4.7 !important;");
    expect(specialCard).toContain("justify-content: flex-end;");
    expect(normBlock(compact, ".menu-page .pick-special-name {")).toContain(
      "-webkit-line-clamp: 2;",
    );
    expect(
      normBlock(
        compact,
        ".menu-page .pick-card.pick-card--special .pick-check {",
      ),
    ).toContain("width: 1rem;");

    const fight = normBlock(compact, ".menu-page .btn-fight {");
    expect(fight).toContain("height: 2.85rem;");
    expect(fight).toContain("min-height: 2.85rem;");

    // «Фракции» ограничены высотой страницы и прокручиваются внутри .faction-cards.
    const factions = normBlock(compact, ".menu-page .faction-cards {");
    expect(factions).toContain("flex: 1 1 0;");
    expect(factions).toContain("min-height: 0;");
    expect(factions).toContain("max-height: 100%;");
    expect(factions).toContain("overflow-x: hidden;");
    expect(factions).toContain("overflow-y: auto;");
    expect(factions).toContain("overscroll-behavior: contain;");

    // Удалённый хвост 6298e83 не вернулся: нет старых размеров, колонок и областей.
    expect(compact).not.toContain("width: 4.2rem !important");
    expect(compact).not.toContain("max-width: 88vw");
    expect(compact).not.toContain("--left-page");
    expect(compact).not.toContain("repeat(5, minmax(0, 1fr))");
    expect(compact).not.toContain("height: 2.85rem !important;");
  });

  it("компактный ландшафт ≤860px: особые карты, имена и эмблемы ряда поджимаются под ширину", () => {
    const media = norm(
      cssBlock(
        androidCss,
        "@media (orientation: landscape) and (max-height: 520px) and (max-width: 860px) {",
      ),
    );
    const specialCard = normBlock(media, ".menu-page .pick-card--special {");
    expect(specialCard).toContain("width: 2.95rem !important;");
    expect(specialCard).toContain("aspect-ratio: 4 / 4.6 !important;");
    expect(normBlock(media, ".menu-page .pick-special-name {")).toContain(
      "font-size: 0.35rem;",
    );
    expect(
      normBlock(
        media,
        ".menu-page .pick-card.pick-card--special .pick-check {",
      ),
    ).toContain("width: 0.86rem;");
    const emblem = normBlock(
      media,
      ".game-page--battle .battle-table .board-row .row-emblem {",
    );
    expect(emblem).toContain("gap: 0.04rem;");
    expect(emblem).toContain("padding: 0 0.06rem 0 0.04rem;");
    expect(
      normBlock(
        media,
        ".game-page--battle .battle-table .board-row .row-icon {",
      ),
    ).toContain("width: 0.85rem;");
    expect(
      normBlock(
        media,
        ".game-page--battle .battle-table .board-row .row-badge {",
      ),
    ).toContain("min-width: 0.55rem;");
    expect(
      normBlock(
        media,
        ".game-page--battle .battle-table .unit-card .unit-name {",
      ),
    ).toContain("font-size: 0.33rem;");
  });

  it("компактный бой: все шесть рядов видны сразу без прокрутки стола, вставка закреплена в шапке, рука и плашки внутри карт", () => {
    const compact = norm(cssBlock(androidCss, compactMarker));
    const page = normBlock(compact, ".game-page.game-page--battle {");
    expect(page).toContain("height: 100dvh;");
    expect(page).toContain("overflow: hidden;");
    expect(page).toMatch(
      /--hand-reserve:\s*calc\(\s*var\(--hand-card-h\)\s*\+\s*1\.02rem\s*\+\s*var\(--safe-bottom,\s*0px\)\s*\);/,
    );
    expect(page).toContain(
      "--battle-top-pad: calc(var(--battle-header-h) + 0.08rem);",
    );

    const header = normBlock(compact, ".game-page--battle > header {");
    expect(header).toContain("position: absolute;");
    expect(header).toContain("z-index: 40;");
    expect(header).toContain("pointer-events: none;");
    expect(normBlock(compact, ".game-page--battle > header > * {")).toContain(
      "pointer-events: auto;",
    );

    const wrap = normBlock(compact, ".game-page--battle .battle-wrap {");
    expect(wrap).toContain("perspective: none;");
    expect(wrap).toContain("z-index: auto;");

    const table = normBlock(compact, ".game-page--battle .battle-table {");
    expect(table).toContain("flex-direction: column;");
    expect(table).toContain("gap: 0.12rem;");
    expect(table).toContain("overflow: hidden;");
    expect(table).toContain("overscroll-behavior: none;");
    expect(table).toContain("perspective: none;");
    expect(table).toContain("transform: none;");
    expect(table).toContain("transform-style: flat;");
    expect(table).not.toContain("overflow-y: auto");
    expect(table).not.toContain("overflow-x: auto");
    expect(compact).toContain(
      ".game-page--battle .battle-table > .table-frame { display: none; }",
    );

    const half = normBlock(
      compact,
      ".game-page--battle .battle-table .table-half {",
    );
    expect(half).toContain("flex: 1 1 0;");
    expect(half).toContain(
      "grid-template-columns: clamp(6.4rem, 13vw, 7.2rem) minmax(0, 1fr) clamp(2.4rem, 5vw, 3rem);",
    );
    expect(half).toContain("height: auto;");
    expect(half).toContain("min-height: 0;");
    expect(half).toContain("overflow: hidden;");

    const rows = normBlock(
      compact,
      ".game-page--battle .battle-table .table-rows {",
    );
    expect(rows).toContain("flex: 1 1 auto;");
    expect(rows).toContain("flex-direction: column;");
    expect(rows).toContain("gap: 0.1rem;");
    expect(rows).toContain("height: 100%;");
    expect(rows).toContain("min-height: 0;");

    const boardRow = normBlock(
      compact,
      ".game-page--battle .battle-table .board-row {",
    );
    expect(boardRow).toContain("flex: 1 1 0;");
    expect(boardRow).toContain("height: auto;");
    expect(boardRow).toContain("min-height: 0;");
    expect(boardRow).toContain("overflow: hidden;");
    // Позднее десктопное правило .table-half .board-row держит
    // min-height: 6.2rem !important; в компактном ландшафте ряд обязан
    // вернуть 0, иначе два ряда перекрываются и обрезаются половиной.
    expect(androidNorm).toContain(
      ".game-page--battle .battle-table .table-half .board-row { min-height: 0 !important; }",
    );

    const plank = normBlock(
      compact,
      ".game-page--battle .battle-table .board-row .row-plank,",
    );
    expect(plank).toContain(
      "grid-template-columns: auto clamp(4.4rem, 13%, 5.4rem) minmax(0, 1fr);",
    );
    expect(plank).toContain("width: 100%;");
    expect(plank).toContain("height: 100%;");
    expect(plank).toContain("min-height: 0 !important;");
    expect(plank).toContain("overflow: visible !important;");

    const score = normBlock(
      compact,
      ".game-page--battle .battle-table .board-row .row-score {",
    );
    expect(score).toContain("width: 1.55rem;");
    expect(score).toContain("height: 1.55rem;");

    const emblem = normBlock(
      compact,
      ".game-page--battle .battle-table .board-row .row-emblem {",
    );
    expect(emblem).toContain("flex-direction: row;");
    expect(emblem).toContain("gap: 0.06rem;");
    expect(emblem).toContain("padding: 0 0.1rem 0 0.06rem;");
    expect(emblem).toContain("overflow: hidden;");

    const rowName = normBlock(
      compact,
      ".game-page--battle .battle-table .board-row .row-name,",
    );
    expect(rowName).toContain("padding: 0;");
    expect(rowName).toContain("background: none;");
    expect(rowName).toContain("font-size: 0.42rem;");
    expect(rowName).toContain("overflow: hidden;");
    expect(rowName).toContain("text-overflow: ellipsis;");
    expect(
      normBlock(
        compact,
        ".game-page--battle .battle-table .board-row .row-badge {",
      ),
    ).toContain("min-width: 0.6rem;");

    const units = normBlock(
      compact,
      ".game-page--battle .battle-table .row-units {",
    );
    expect(units).toContain("flex: 1 1 auto;");
    expect(units).toContain("width: 100%;");
    expect(units).toContain("max-width: 100%;");
    expect(units).toContain("min-width: 0;");
    expect(units).toContain("height: 100%;");
    expect(units).toContain("gap: 0.1rem !important;");
    expect(units).toContain("padding: 0.03rem 0.12rem !important;");
    expect(units).toContain("overflow-x: auto !important;");
    expect(units).toContain("overflow-y: hidden !important;");

    // Карта поля растёт от высоты ряда, а не из фиксированных 4.2 × 5.4rem.
    const unitCard = normBlock(
      compact,
      ".game-page--battle .battle-table .unit-card {",
    );
    expect(unitCard).toContain("--ribbon-w: 0.34rem;");
    expect(unitCard).toContain("--power-size: 0.66rem;");
    expect(unitCard).toContain("--edge: 0.03rem;");
    expect(unitCard).toContain("width: auto !important;");
    expect(unitCard).toContain("height: calc(100% - 0.06rem) !important;");
    expect(unitCard).toContain("max-height: calc(100% - 0.06rem) !important;");
    expect(unitCard).toContain("aspect-ratio: 3.8 / 5.4;");
    expect(unitCard).toContain("border-width: 1.5px;");
    expect(unitCard).toContain("transform: none !important;");
    expect(unitCard).not.toContain("aspect-ratio: 4.15");
    expect(unitCard).not.toContain("4.2rem");
    expect(
      normBlock(
        compact,
        ".game-page--battle .battle-table .unit-card .unit-body {",
      ),
    ).toContain("z-index: 5;");
    expect(
      normBlock(
        compact,
        ".game-page--battle .battle-table .unit-card--ability .unit-body {",
      ),
    ).toContain("padding-left: 0.02rem;");
    const unitName = normBlock(
      compact,
      ".game-page--battle .battle-table .unit-card .unit-name {",
    );
    expect(unitName).toContain("padding: 0 !important;");
    expect(unitName).toContain("font-size: 0.35rem;");
    expect(compact).not.toContain("width: 4.2rem !important");
    expect(compact).not.toContain("max-width: 88vw");

    // Исключение из 44×44: выбор ряда занимает всю высоту ряда, иначе 6 рядов не влезают.
    // Селектор с .board-row перекрывает базовый min-height: 2.6rem.
    const pick = normBlock(
      compact,
      ".game-page--battle .battle-table .board-row .row-pick {",
    );
    expect(pick).toContain("height: 100%;");
    expect(pick).toContain("min-height: 0;");
    expect(pick).toContain("font-size: 0.5rem;");
    expect(pick).toContain("border-radius: 0.14rem;");
    expect(compact).not.toContain(
      ".game-page--battle .battle-table .row-pick {",
    );

    const center = normBlock(compact, ".game-page--battle .center-strip {");
    expect(center).toContain("position: fixed;");
    expect(center).toContain("top: calc(0.12rem + var(--safe-top, 0px));");
    expect(center).toContain("left: calc(11.8rem + var(--safe-left, 0px));");
    expect(center).toContain("right: calc(15.4rem + var(--safe-right, 0px));");
    expect(center).toContain("order: 0;");
    expect(center).toContain("z-index: 41;");
    expect(center).toContain("height: 2.9rem;");
    expect(center).not.toContain("position: sticky;");
    expect(center).not.toContain("order: -1;");
    expect(
      normBlock(compact, ".game-page--battle .center-strip .center-hint {"),
    ).toContain("flex: 1 1 8rem;");

    const centerButtons = normBlock(
      compact,
      ".game-page--battle .center-strip .btn-zoom,",
    );
    expect(centerButtons).toContain("min-height: 2.75rem;");
    expect(centerButtons).toContain("height: 2.75rem;");
    expect(centerButtons).toContain("padding: 0 0.45rem;");
    expect(centerButtons).toContain("font-size: 0.58rem;");
    expect(compact).toContain(
      ".game-page--battle .center-strip .btn-pass { min-width: 2.75rem; padding: 0 0.5rem; }",
    );

    const handArea = normBlock(compact, ".game-page--battle .hand-area {");
    expect(handArea).toContain("--hand-card-h: clamp(5.25rem, 21vh, 6rem);");
    expect(handArea).toContain("position: fixed;");
    expect(handArea).toContain("bottom: 0;");
    expect(handArea).toContain("z-index: 35;");
    const handFan = normBlock(compact, ".game-page--battle .hand-fan {");
    expect(handFan).toContain("--fan-arc: 0;");
    expect(handFan).toContain("overflow-x: auto;");
    expect(handFan).toContain("overflow-y: hidden;");
    expect(normBlock(compact, ".game-page--battle .hand-slot {")).toContain(
      "transform: none !important;",
    );
    expect(compact).toContain(
      '.game-page--battle .hand-slot[data-selected="true"], .game-page--battle .hand-slot[data-selected="true"]:hover, .game-page--battle .hand-slot[data-selected="true"]:focus-within { z-index: 50; transform: translateY(-0.45rem) !important; }',
    );

    expect(normBlock(compact, ".game-page--battle .hand-card {")).toContain(
      "--ribbon-w: 0.64rem;",
    );
    const name = normBlock(compact, ".game-page--battle .hand-card .hc-name {");
    expect(name).toContain("margin: 0;");
    expect(name).toContain("padding: 0;");
    expect(name).toContain("font-size: 0.44rem;");
    expect(name).toContain("overflow-wrap: anywhere;");
    const latin = normBlock(
      compact,
      ".game-page--battle .hand-card .hc-latin {",
    );
    expect(latin).toContain("font-size: 0.31rem;");
    expect(latin).toContain("letter-spacing: 0.05em;");
    const text = normBlock(
      compact,
      ".game-page--battle .hand-fan .hand-card .hc-text {",
    );
    expect(text).toContain("margin: 0.05rem 0 0;");
    expect(text).toContain("font-size: 0.41rem;");
    expect(text).toContain("-webkit-line-clamp: 2;");
    expect(
      normBlock(compact, ".game-page--battle .hand-card .hc-kind {"),
    ).toContain("font-size: 0.34rem;");
    const row = normBlock(compact, ".game-page--battle .hand-card .hc-row {");
    expect(row).toContain(
      "max-width: calc(100% - var(--power-size) - var(--edge) * 2 - 0.02rem);",
    );
    expect(row).toContain("font-size: 0.29rem;");
    expect(row).toContain("word-break: keep-all;");
    const weatherRow = normBlock(
      compact,
      '.game-page--battle .hand-card[data-kind="weather"] .hc-row,',
    );
    expect(weatherRow).toContain("top: calc(var(--edge) + 0.82rem);");
    expect(weatherRow).toContain("max-width: calc(100% - var(--edge) * 2);");
    const clearKind = normBlock(
      compact,
      '.game-page--battle .hand-card[data-kind="clear"] .hc-kind {',
    );
    expect(clearKind).toContain("white-space: nowrap;");
    expect(clearKind).toContain("text-overflow: clip;");
    expect(compact).toContain(
      '.game-page--battle .hand-card[data-kind="clear"] .hc-kind > [aria-hidden="true"] { display: none; }',
    );

    // Детали карты руки остаются видимыми: хвост 6298e83 больше их не прячет.
    expect(
      normBlock(compact, ".game-page--battle .hand-card .hc-ability-icon {"),
    ).toContain("font-size: 0.6rem;");
    expect(
      normBlock(compact, ".game-page--battle .hand-card .hc-ability-name {"),
    ).toContain("font-size: 0.4rem;");
    for (const selector of [
      ".game-page--battle .hand-card .hc-latin {",
      ".game-page--battle .hand-fan .hand-card .hc-text {",
      ".game-page--battle .hand-card .hc-kind {",
      ".game-page--battle .hand-card .hc-row {",
    ]) {
      expect(normBlock(compact, selector), selector).not.toContain(
        "display: none",
      );
    }
    expect(compact).not.toContain("hc-row,\n");
    expect(compact).not.toContain(".hc-row, .hc-latin");
  });

  it("Gwent-иконки в компактном бою: имена скрыты, ряд и способность не меньше 14 px", () => {
    const tailStart = css.lastIndexOf(compactMarker);
    expect(tailStart).toBeGreaterThan(androidStart);
    const tail = norm(cssBlock(css.slice(tailStart), compactMarker));
    expect(tail).toContain(
      ".game-page--battle .battle-table .unit-card .unit-body, .game-page--battle .battle-table .unit-card--ability .unit-body { height: 1.08rem !important; min-height: 1.08rem !important; padding: 0.04rem !important; }",
    );
    expect(
      normBlock(
        tail,
        ".game-page--battle .battle-table .unit-card .unit-icon {",
      ),
    ).toContain("font-size: 0.875rem !important;");
    expect(
      normBlock(tail, ".game-page--battle .hand-card .hc-icon {"),
    ).toContain("font-size: 0.875rem !important;");
    expect(
      normBlock(tail, ".game-page--battle .hand-card .hc-name {"),
    ).toContain("font-size: 0.44rem !important;");

    const gwentTail = css.slice(css.indexOf("/* ---------- Gwent-стиль карт"));
    const gwentNorm = norm(gwentTail);
    expect(
      normBlock(
        gwentNorm,
        ".game-page--battle .battle-table .unit-card .unit-name {",
      ),
    ).toContain("display: none !important;");
    const handName = normBlock(
      gwentNorm,
      ".game-page--battle .hand-card .hc-name {",
    );
    expect(handName).toContain("opacity: 0 !important;");
    expect(handName).toContain("visibility: hidden !important;");
    expect(
      normBlock(
        gwentNorm,
        ".game-page--battle .hand-slot:hover .hand-card .hc-name,",
      ),
    ).toContain("opacity: 1 !important;");
  });

  it("компактный бой на узких экранах: вставка смещается, подсказка и текст лидера прячутся", () => {
    const media760 = norm(
      cssBlock(
        androidCss,
        "@media (orientation: landscape) and (max-height: 520px) and (max-width: 760px) {",
      ),
    );
    expect(media760).toContain(
      ".game-page--battle .center-strip { left: calc(4.8rem + var(--safe-left, 0px)); }",
    );
    expect(media760).toContain(
      ".game-page--battle .center-strip .center-hint { display: none; }",
    );
    expect(media760).toContain(
      ".game-page--battle .battle-table .table-emblem { width: 1rem; height: 1rem; }",
    );

    const media600 = norm(
      cssBlock(
        androidCss,
        "@media (orientation: landscape) and (max-height: 520px) and (max-width: 600px) {",
      ),
    );
    expect(media600).toContain(
      ".game-page--battle .center-strip { left: calc(4.5rem + var(--safe-left, 0px)); gap: 0.16rem; padding: 0 0.2rem; }",
    );
    expect(media600).toContain(
      ".game-page--battle .center-strip .btn-zoom, .game-page--battle .center-strip .btn-pass { padding: 0 0.3rem; font-size: 0.52rem; }",
    );

    const media340 = norm(
      cssBlock(
        androidCss,
        "@media (orientation: landscape) and (max-height: 340px) {",
      ),
    );
    expect(media340).toContain(
      ".game-page--battle .battle-table .leader-kicker, .game-page--battle .battle-table .leader-text { display: none; }",
    );
  });

  it("компактный ландшафт: крупный просмотр и правила помещаются, прокручиваются и закрываются", () => {
    const compact = norm(cssBlock(androidCss, compactMarker));
    const zoomModal = normBlock(compact, ".card-zoom-overlay .card-zoom {");
    expect(zoomModal).toContain(
      "grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.08fr);",
    );
    expect(zoomModal).toContain("grid-template-rows: minmax(0, 1fr);");
    expect(zoomModal).toContain(
      "height: calc(100dvh - 0.8rem - var(--safe-top) - var(--safe-bottom));",
    );
    expect(zoomModal).toContain("min-height: 0 !important;");
    expect(zoomModal).toContain("overflow: hidden !important;");

    const zoomArt = normBlock(compact, ".card-zoom-overlay .cz-art {");
    expect(zoomArt).toContain("height: 100%;");
    expect(zoomArt).toContain("min-height: 0 !important;");
    expect(zoomArt).toContain("border-right: 1px solid #5c4826;");
    expect(zoomArt).toContain("border-bottom: 0;");
    const zoomBody = normBlock(compact, ".card-zoom-overlay .cz-body {");
    expect(zoomBody).toContain("height: 100%;");
    expect(zoomBody).toContain("overflow-y: auto !important;");
    const zoomClose = normBlock(
      compact,
      ".card-zoom-overlay .card-zoom-close {",
    );
    expect(zoomClose).toContain("width: 2.75rem;");
    expect(zoomClose).toContain("height: 2.75rem;");

    const modal = normBlock(compact, ".overlay .modal {");
    expect(modal).toContain(
      "max-height: calc(100dvh - 1rem - var(--safe-top) - var(--safe-bottom));",
    );
    expect(modal).toContain("overflow-y: auto;");
    const rulesModal = normBlock(compact, ".overlay .modal.modal--rules {");
    expect(rulesModal).toContain("display: flex;");
    expect(rulesModal).toContain("flex-direction: column;");
    expect(rulesModal).toContain("overflow: hidden;");
    const rulesClose = normBlock(
      compact,
      ".overlay .modal--rules .modal-close {",
    );
    expect(rulesClose).toContain("width: 2.75rem;");
    expect(rulesClose).toContain("height: 2.75rem;");

    const rulesList = normBlock(
      compact,
      ".overlay .modal--rules .rules-list {",
    );
    expect(rulesList).toContain("display: grid !important;");
    expect(rulesList).toContain(
      "grid-template-columns: repeat(2, minmax(0, 1fr));",
    );
    expect(rulesList).toContain(
      "max-height: calc(100dvh - 8.75rem - var(--safe-top) - var(--safe-bottom));",
    );
    expect(rulesList).toContain("overflow-x: hidden !important;");
    expect(rulesList).toContain("overflow-y: auto !important;");
    expect(rulesList).toContain("columns: auto;");
    expect(rulesList).toContain("list-style: none;");
    expect(
      normBlock(compact, ".overlay .modal--rules .rules-list li {"),
    ).toContain("break-inside: auto;");
    expect(
      normBlock(compact, ".overlay .modal--rules .rules-list li::before {"),
    ).toContain('content: "•";');
    expect(compact).toContain(
      ".overlay .modal--rules > .btn-primary { margin: 0.35rem auto 0; min-height: 2.75rem; }",
    );

    const narrow = norm(cssBlock(androidCss, narrowMarker));
    expect(narrow).toContain(
      ".overlay .modal--rules .rules-list { grid-template-columns: minmax(0, 1fr); }",
    );
    expect(narrow).toContain(
      ".menu-page .rules-panel .rules-list { columns: 1; }",
    );
  });

  it("обычный стол не видит компактных правил: книга статична, лист переворота и стол на месте", () => {
    expect(androidStart).toBeGreaterThan(0);
    const baseCss = css.slice(0, androidStart);
    const baseSpread = norm(cssBlock(baseCss, ".book-spread {"));
    expect(baseSpread).toContain("transform: rotateX(3deg);");
    const baseFlipper = norm(cssBlock(baseCss, ".page-flipper {"));
    expect(baseFlipper).not.toContain("display: none;");

    const compactStart = androidCss.indexOf(compactMarker);
    expect(compactStart).toBeGreaterThan(0);
    const beforeCompact = androidCss.slice(0, compactStart);
    expect(beforeCompact).not.toContain("order: -1");
    expect(beforeCompact).not.toContain("height: 100dvh;");
    expect(beforeCompact).not.toContain(".menu-page .page-flipper");
    expect(beforeCompact).not.toContain(".overlay .modal--rules .rules-list");
    // Компактный бой больше не прячет ряды за вертикальной прокруткой и не липнет order: -1.
    expect(css).not.toContain("order: -1;");
    expect(norm(cssBlock(androidCss, compactMarker))).not.toContain(
      "position: sticky;",
    );
  });

  it("вкладки на телефоне переключаются сразу, на столе остаётся 3D-лист", () => {
    const selectStart = menu.indexOf("const selectTab = (next: MenuTab) => {");
    expect(selectStart).toBeGreaterThanOrEqual(0);
    const selectTab = menu.slice(
      selectStart,
      menu.indexOf("const toggleCard", selectStart),
    );
    expect(selectTab).toContain(
      'window.matchMedia("(prefers-reduced-motion: reduce)")',
    );
    expect(selectTab).toContain("const instantTabs =");
    expect(selectTab).toContain(
      '"(max-width: 760px), (hover: none), (pointer: coarse), (orientation: landscape) and (max-height: 520px)"',
    );
    expect(selectTab).toContain(
      "if (!flipper || reducedMotion || instantTabs) {",
    );
    expect(selectTab).toContain("setTab(next);");
    expect(selectTab).not.toContain("narrowScreen");
    expect(selectTab).toContain("setPendingTab(next);");
    expect(selectTab).toContain('flipper.classList.add("is-active");');
    expect(selectTab).toContain("PAGE_FLIP_MID_MS");
    expect(selectTab).toContain("playPageFlipSound();");
  });

  it("системная кнопка «Назад»: один слушатель, порядок просмотр → выбор → правила → меню → выход", () => {
    expect(board).toContain('import { App } from "@capacitor/app";');
    expect(board.match(/App\.addListener\("backButton"/g)).toHaveLength(1);
    expect(board).toContain(
      "const menuBackRef = useRef<(() => boolean) | null>(null);",
    );
    expect(board).toContain(
      "const backActionRef = useRef<() => void>(() => {});",
    );
    expect(board).toContain("backRef={menuBackRef}");

    const backStart = board.indexOf("backActionRef.current = () => {");
    expect(backStart).toBeGreaterThanOrEqual(0);
    const backEnd = board.indexOf("useEffect(() => {", backStart);
    const backBlock = board.slice(backStart, backEnd);
    let previous = -1;
    for (const step of [
      "if (menuBackRef.current?.()) return;",
      "if (zoom) {",
      "if (selected) {",
      "if (rulesOpen) {",
      "if (setup && game) {",
      "backToMenu();",
      "void App.exitApp();",
    ]) {
      const at = backBlock.indexOf(step);
      expect(at, `шаг ${step}`).toBeGreaterThan(previous);
      previous = at;
    }

    const listenerStart = board.indexOf('App.addListener("backButton"');
    const listenerEnd = board.indexOf("}, []);", listenerStart);
    const listener = board.slice(listenerStart, listenerEnd);
    expect(listener).toContain("() => backActionRef.current()");
    expect(listener).toContain("if (disposed) void handle.remove();");
    expect(listener).toContain("else remove = () => handle.remove();");
    expect(listener).toContain("if (remove) void remove();");

    const backMenuStart = menu.indexOf("if (!backRef) return;");
    const backMenu = menu.slice(
      backMenuStart,
      menu.indexOf("// Q открывает", backMenuStart),
    );
    expect(menu).toContain("backRef?: { current: (() => boolean) | null };");
    expect(backMenu).toContain("if (!backRef) return;");
    expect(backMenu).toContain("if (!zoom) return false;");
    expect(backMenu).toContain("setZoom(null);");
    expect(backMenu).toContain("return true;");
    expect(backMenu).toContain("backRef.current = null;");
    expect(backMenu).toContain("}, [backRef, zoom]);");
  });

  it("фон и крестик закрывают правила и крупный просмотр, крестик есть в разметке", () => {
    const overlayStart = board.indexOf("function Overlay(");
    const rulesStart = board.indexOf("function RulesOverlay", overlayStart);
    expect(overlayStart).toBeGreaterThanOrEqual(0);
    expect(rulesStart).toBeGreaterThan(overlayStart);
    const overlay = board.slice(overlayStart, rulesStart);
    const rulesOverlay = board.slice(
      rulesStart,
      board.indexOf("function ", rulesStart + 10),
    );

    expect(overlay).toContain("onClose?: () => void;");
    expect(overlay).toContain("onClick={(event) => {");
    expect(overlay).toContain(
      "if (event.target === event.currentTarget) onClose?.();",
    );
    expect(overlay).toContain('className="modal-close"');
    expect(overlay).toContain('aria-label="Закрыть окно"');
    expect(overlay).toContain("onClick={onClose}");
    expect(rulesOverlay).toContain("<Overlay wide onClose={onClose}>");
    expect(rulesOverlay).toContain("<RulesList />");

    expect(zoom).toContain("onClick={(event) => {");
    expect(zoom).toContain(
      "if (event.target === event.currentTarget) onClose();",
    );
    expect(zoom).not.toContain("onMouseDown");
    expect(zoom).toContain('className="card-zoom-close"');

    const closeCss = norm(cssBlock(androidCss, ".modal-close {"));
    expect(closeCss).toContain("position: absolute;");
    expect(closeCss).toContain("width: 2.15rem;");
    expect(closeCss).toContain("height: 2.15rem;");
    expect(
      norm(cssBlock(androidCss, ".modal-close:focus-visible {")),
    ).toContain("outline: 2px solid #f0cf7a;");
  });

  it("Android-проект Capacitor остаётся ландшафтным и полноэкранным", () => {
    expect(
      existsSync(join(root, "android/app/src/main/AndroidManifest.xml")),
    ).toBe(true);
    const manifest = read("android/app/src/main/AndroidManifest.xml");
    expect(manifest).toContain('android:screenOrientation="sensorLandscape"');
    const activity = read(
      "android/app/src/main/java/com/game1/mobile/MainActivity.java",
    );
    expect(activity).toContain("EdgeToEdge.enable(this);");
    expect(activity).toContain("BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE");
    expect(activity).toContain(
      "controller.hide(WindowInsetsCompat.Type.systemBars());",
    );
    expect(activity).toContain(
      "getWindow().getDecorView().post(this::hideSystemBars);",
    );
    expect(activity).toContain(
      "public void onWindowFocusChanged(boolean hasFocus)",
    );
    expect(activity).toContain("if (hasFocus) hideSystemBars();");
    expect(activity).toContain("public void onResume()");
  });

  it("Маршруты статического экспорта переживают перезагрузку в APK", () => {
    const activity = read(
      "android/app/src/main/java/com/game1/mobile/MainActivity.java",
    );
    const client = read(
      "android/app/src/main/java/com/game1/mobile/StaticRouteWebViewClient.java",
    );
    const paths = read(
      "android/app/src/main/java/com/game1/mobile/StaticRoutePaths.java",
    );
    expect(activity).toContain("protected void load()");
    expect(activity).toContain(
      "bridge.setWebViewClient(new StaticRouteWebViewClient(bridge));",
    );
    expect(client).toContain("extends BridgeWebViewClient");
    expect(client).toContain("request.isForMainFrame()");
    expect(client).toContain(
      "StaticRoutePaths.documentAssetPath(url.getPath())",
    );
    expect(client).toContain("new MappedRequest(request, mapped)");
    expect(paths).toContain('return base + "/index.html";');
    expect(
      existsSync(
        join(
          root,
          "android/app/src/test/java/com/game1/mobile/StaticRoutePathsTest.java",
        ),
      ),
    ).toBe(true);
  });

  it("муллиган в компактном ландшафте: экран без прокрутки, кнопки не меньше 44×44", () => {
    const tailStart = css.lastIndexOf(compactMarker);
    expect(tailStart).toBeGreaterThan(androidStart);
    const tail = norm(cssBlock(css.slice(tailStart), compactMarker));
    const overlay = normBlock(tail, ".mulligan-overlay {");
    expect(overlay).toContain("var(--safe-top, 0px)");
    expect(overlay).toContain("var(--safe-bottom, 0px)");
    expect(overlay).toContain("overflow: hidden;");
    const panel = normBlock(tail, ".mulligan-panel {");
    expect(panel).toContain("width: min(74rem, 100%);");
    expect(panel).toContain("max-height: 100%;");
    expect(panel).toContain("overflow: hidden;");
    expect(normBlock(tail, ".mulligan-lead {")).toContain("display: none;");
    expect(normBlock(tail, ".mulligan-fan {")).toContain("gap: 0.22rem;");
    const buttons = normBlock(
      tail,
      ".mulligan-actions .btn-primary, .mulligan-actions .btn-ghost {",
    );
    expect(buttons).toContain("min-width: 2.75rem;");
    expect(buttons).toContain("min-height: 2.75rem;");
    expect(board).toContain("mulligan-footer");
    expect(board).toContain("mulligan-counter");
    expect(board).toContain('className="mulligan-overlay"');
    expect(board).toContain('className="mulligan-panel"');
  });

  it("муллиган в компактном ландшафте: анимация обмена и свечение в финальном компактном блоке", () => {
    const tailStart = css.lastIndexOf(compactMarker);
    expect(tailStart).toBeGreaterThan(androidStart);
    const tail = norm(cssBlock(css.slice(tailStart), compactMarker));
    const leaving = normBlock(
      tail,
      '.mulligan-hand .hand-slot[data-mulligan="leaving"] {',
    );
    expect(leaving).toContain("pointer-events: none;");
    expect(leaving).toContain("opacity: 0;");
    expect(leaving).toContain("var(--fly-x, 0px)");
    expect(leaving).toContain("var(--fly-y, 0px)");
    expect(leaving).toContain("var(--fly-rot, 0deg)");
    expect(leaving).toContain("scale(0.55) !important;");
    expect(leaving).toContain("transform 360ms");
    expect(leaving).toContain("opacity 360ms ease !important;");
    const kept = normBlock(
      tail,
      '.mulligan-hand .hand-slot[data-mulligan="kept"] {',
    );
    expect(kept).toContain("translateX(var(--shift-x, 0px)) !important;");
    const settled = normBlock(
      tail,
      '.mulligan-fan[data-mulligan-stage="in"] .hand-slot[data-mulligan="kept"] {',
    );
    expect(settled).toContain("transform: none !important;");
    expect(settled).toContain("transition: none !important;");
    const fresh = normBlock(
      tail,
      '.mulligan-hand .hand-slot[data-mulligan="fresh"] {',
    );
    expect(fresh).toContain("animation: mulligan-card-in 460ms");
    expect(fresh).toContain("var(--enter-delay, 0ms) both !important;");
    expect(tail).not.toContain("filter:");
    expect(board).toContain("planMulliganSwap(");
    expect(board).toContain('className="mulligan-glow"');
    expect(board).toContain("data-mulligan={cardMotion?.state}");
  });

  it("временных заглушек и отладочных хуков в Android-слое нет", () => {
    for (const source of [androidCss, layout, menu, board, zoom, capConfig]) {
      expect(source).not.toContain("ВРЕМЕННО");
      expect(source).not.toMatch(/\b(?:TODO|FIXME|HACK)\b/);
      expect(source).not.toMatch(/__(?:test|android|verify)/);
    }
  });
});
