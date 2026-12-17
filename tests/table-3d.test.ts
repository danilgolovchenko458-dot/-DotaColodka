import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const read = (relativePath: string) =>
  readFileSync(join(root, relativePath), "utf8");

const css = read("src/app/globals.css");
const board = read("src/components/game/game-board.tsx");

const MARKER =
  "/* ---------- 3D-стол в духе Gwent: рама, торцы, врезные ряды и стойка карт ---------- */";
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

describe("3D-стол в духе Gwent", () => {
  it("TableShell — декоративная оболочка без интерактива", () => {
    expect(sectionStart).toBeGreaterThanOrEqual(0);

    const tableStart = board.indexOf('<section className="battle-table"');
    const shellStart = board.indexOf("<TableShell />");
    expect(tableStart).toBeGreaterThanOrEqual(0);
    expect(shellStart).toBeGreaterThan(tableStart);
    expect(shellStart).toBeLessThan(board.indexOf("<TableHalf", shellStart));

    const shell = block(board, "function TableShell()");
    expect(shell).toContain('className="table-frame"');
    expect(shell).toContain('aria-hidden="true"');
    expect(shell).toContain('className="table-rim"');
    for (const edge of ["front", "left", "right"]) {
      expect(shell).toContain(`table-edge table-edge--${edge}`);
    }
    expect(shell).not.toMatch(/onClick|onKey|<button|<a\b|tabIndex|role=/);
  });

  it("камера садится ниже, а столешница наклонена глубже", () => {
    const wrap = block(section, ".battle-wrap {");
    expect(wrap).toContain("perspective: 1150px;");
    expect(wrap).toContain("perspective-origin: 50% 36%;");
    expect(wrap).toContain("padding-left: clamp(2.2rem, 6.6vw, 5.25rem);");
    expect(wrap).toContain("padding-right: clamp(2.2rem, 6.6vw, 5.25rem);");

    const table = block(section, ".battle-table {");
    expect(table).toContain("--table-tilt: 22deg;");
    expect(table).toContain("--table-scale: 1;");
    expect(table).toContain("--table-depth: 1.6rem;");
    expect(table).toContain("--rim-w: 0.72rem;");
    expect(table).toContain(
      "--card-stand: calc(-1 * var(--table-tilt) - 6deg);",
    );
    expect(table).toContain("top: -2rem;");
    expect(table).toContain("transform-style: preserve-3d;");
    expect(table).toContain(
      "transform: rotateX(var(--table-tilt)) scale(var(--table-scale));",
    );
    expect(table).toContain("transform-origin: 50% 48%;");
    expect(table).toContain(
      "animation: table-settle 0.7s cubic-bezier(0.2, 0.75, 0.22, 1);",
    );

    const settle = block(section, "@keyframes table-settle");
    expect(settle).toContain("scale(calc(var(--table-scale) * 0.972))");
    expect(settle).toContain("scale(var(--table-scale))");
  });

  it("у стола есть физическая рама и три видимых торца", () => {
    const frame = block(section, ".battle-table > .table-frame {");
    expect(frame).toContain("position: absolute;");
    expect(frame).toContain("inset: calc(-1 * var(--rim-w));");
    expect(frame).toContain("z-index: 0;");
    expect(frame).toContain("pointer-events: none;");
    expect(frame).toContain("transform: translateZ(-4px);");
    expect(frame).toContain("transform-style: preserve-3d;");

    const rim = block(section, ".table-rim {");
    expect(rim).toContain("inset: 0;");
    expect(rim).toContain("border-radius: inherit;");
    expect(rim).toContain("inset 0 0 0 2.5px rgba(214, 170, 96, 0.72)");

    const front = block(section, ".table-edge--front {");
    expect(front).toContain("top: 100%;");
    expect(front).toContain("height: var(--table-depth);");
    expect(front).toContain("transform-origin: 50% 0%;");
    expect(front).toContain(
      "transform: rotateX(calc(-1 * var(--table-tilt) - 4deg));",
    );

    const sides = block(section, ".table-edge--left,");
    expect(sides).toContain("width: var(--table-depth);");

    const left = block(section, ".table-edge--left {");
    expect(left).toContain("right: 100%;");
    expect(left).toContain("transform-origin: 100% 50%;");
    expect(left).toContain("transform: rotateY(-56deg);");

    const right = block(section, ".table-edge--right {\n  left: 100%;");
    expect(right).toContain("left: 100%;");
    expect(right).toContain("transform-origin: 0% 50%;");
    expect(right).toContain("transform: rotateY(56deg);");
  });

  it("ряды — врезные лотки, а карты поля стоят и приподнимаются при наведении и фокусе", () => {
    const chain = block(section, ".table-half,\n.table-rail,");
    expect(chain).toContain(".row-units,");
    expect(chain).toContain("transform-style: preserve-3d;");

    const plank = block(
      section,
      ".battle-table .table-half .board-row .row-plank {",
    );
    expect(plank).toContain("overflow: visible;");
    expect(plank).toContain("isolation: auto;");
    expect(plank).toContain("transform: translateZ(var(--z-plank));");

    const tray = block(
      section,
      ".battle-table .table-half .board-row .row-plank::after {",
    );
    expect(tray).toContain('content: "";');
    expect(tray).toContain("position: absolute;");
    expect(tray).toContain("inset: 0;");
    expect(tray).toContain("pointer-events: none;");
    expect(tray).toContain("inset 0 10px 16px -8px rgba(0, 0, 0, 0.78)");

    const units = block(section, ".battle-table .board-row .row-units {");
    expect(units).toContain("perspective: none;");
    expect(units).toContain("overflow: visible;");

    expect(block(section, ".battle-table .table-player {")).toContain(
      "transform: translateZ(var(--z-panel));",
    );
    expect(block(section, ".battle-table .pile {")).toContain(
      "transform: translateZ(var(--z-pile));",
    );
    expect(block(section, ".battle-table .center-strip {")).toContain(
      "transform: translateZ(var(--z-strip));",
    );

    const card = block(section, ".battle-table .unit-card {");
    expect(card).toContain("transform-origin: 50% 100%;");
    expect(card).toContain(
      "transform: translateZ(var(--z-card)) rotateX(var(--card-stand));",
    );
    expect(card).toContain("transition:");
    expect(card).toContain("animation: unit-in-3d 0.24s ease-out;");

    const hover = block(section, ".battle-table .unit-card:hover,");
    expect(hover).toContain(
      "translateY(-3px) translateZ(calc(var(--z-card) + 14px))",
    );
    expect(hover).toContain("rotateX(var(--card-stand));");
    expect(hover).toContain("filter: brightness(1.06);");

    expect(block(section, "@keyframes unit-in-3d")).toContain(
      "rotateX(var(--card-stand))",
    );
  });

  it("адаптив: планшет, низкие окна, телефон и reduced motion", () => {
    const tablet = block(
      section,
      "@media (max-width: 1100px) and (min-width: 761px)",
    );
    expect(block(tablet, ".battle-table {")).toContain("--table-tilt: 18deg;");

    const low = block(
      section,
      "@media (max-height: 780px) and (min-width: 761px)",
    );
    const lowTable = block(low, ".battle-table {");
    expect(lowTable).toContain("--table-scale: 0.96;");
    expect(lowTable).toContain("top: -1.25rem;");

    const lower = block(
      section,
      "@media (max-height: 760px) and (min-width: 761px)",
    );
    const lowerTable = block(lower, ".battle-table {");
    expect(lowerTable).toContain("--table-tilt: 17deg;");
    expect(lowerTable).toContain("--table-scale: 0.95;");
    expect(lowerTable).toContain("top: -0.9rem;");

    const mobile = block(section, "@media (max-width: 760px)");
    expect(block(mobile, ".battle-wrap {")).toContain("perspective: none;");
    const mobileTable = block(mobile, ".battle-table {");
    expect(mobileTable).toContain("--table-tilt: 0deg;");
    expect(mobileTable).toContain("top: auto;");
    expect(mobileTable).toContain("transform: none;");
    expect(mobileTable).toContain("animation: none;");
    expect(block(mobile, ".battle-table > .table-frame {")).toContain(
      "display: none;",
    );
    expect(block(mobile, ".battle-table .unit-card,")).toContain(
      "animation: unit-in 0.22s ease-out both;",
    );

    const reduced = block(section, "@media (prefers-reduced-motion: reduce)");
    expect(block(reduced, ".battle-table {")).toContain("animation: none;");
    const reducedCard = block(reduced, ".battle-table .unit-card {");
    expect(reducedCard).toContain("animation: none;");
    expect(reducedCard).toContain("transition: none;");

    expect(section.indexOf("@media (max-height: 780px)")).toBeLessThan(
      section.indexOf("@media (max-height: 760px)"),
    );
    expect(section.indexOf("@media (max-width: 760px)")).toBeLessThan(
      section.indexOf("@media (prefers-reduced-motion: reduce)"),
    );
  });

  it("рука остаётся плоской, а 3D-секция её не наклоняет", () => {
    expect(section).not.toMatch(/\.hand-(card|slot|fan)/);
    expect(css).toContain(
      '.hand-card,\n.hand-slot:hover .hand-card,\n.hand-slot:focus-within .hand-card,\n.hand-slot[data-selected="true"] .hand-card {\n  transform: none;\n}',
    );
  });
});
