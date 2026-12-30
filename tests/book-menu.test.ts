import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const read = (relativePath: string) =>
  readFileSync(join(root, relativePath), "utf8");

const css = read("src/app/globals.css");
const menu = read("src/components/game/game-menu.tsx");
const board = read("src/components/game/game-board.tsx");
const bestiary = read("src/components/game/bestiary-spread.tsx");
const engine = read("src/game/engine.ts");

const BATTLE_MARKER =
  "/* ---------- Деревянный стол в духе Gwent: доски, медальоны, лидер, погода и рука ---------- */";
const MENU_MARKER =
  "/* ---------- Меню-книга: тёмный стол, разворот, закладки, сетка карт 5 / 7 ---------- */";
const menuStart = css.indexOf(MENU_MARKER);
const battleStart = css.indexOf(BATTLE_MARKER);
const menuCss =
  menuStart >= 0 && battleStart > menuStart
    ? css.slice(menuStart, battleStart)
    : "";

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

function fnBlock(source: string, name: string): string {
  const start = source.indexOf(`function ${name}(`);
  expect(start, `нет функции ${name}`).toBeGreaterThanOrEqual(0);
  const bodyOpen = source.indexOf(") {", start);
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

describe("Меню-книга", () => {
  it("тёмный стол, разворот книги, страницы и корешок собраны в CSS меню", () => {
    expect(menuStart).toBeGreaterThanOrEqual(0);
    expect(battleStart).toBeGreaterThan(menuStart);

    const scene = cssBlock(menuCss, ".book-scene {");
    expect(scene).toContain("perspective:");
    expect(scene).toContain("height: min(960px, 95vh);");

    const spread = cssBlock(menuCss, ".book-spread {");
    expect(spread).toContain("--left-page: 300px;");
    expect(spread).toContain(
      "grid-template-columns: var(--left-page) minmax(0, 1fr);",
    );
    expect(spread).toContain("width: min(1720px, 97vw);");
    expect(spread).toContain("height: min(960px, 95vh);");
    expect(spread).toContain("transform: rotateX(3deg);");
    expect(spread).toContain("overflow: hidden;");

    expect(menuCss).toContain(".book-spine {");
    expect(menuCss).toContain(".book-footer {");
    expect(menuCss).toContain(".page-left {");
    expect(menuCss).toContain(".page-right {");

    const leftWidth = Number(spread.match(/--left-page:\s*(\d+)px/)?.[1]);
    expect(leftWidth).toBeGreaterThanOrEqual(280);
    expect(leftWidth).toBeLessThanOrEqual(320);

    const narrow = cssBlock(menuCss, "@media (max-width: 1080px) {");
    expect(narrow).toContain("--left-page: 260px;");

    for (const className of [
      "book-scene",
      "book-props",
      "book-spread",
      "book-tabs",
      "book-spine",
      "page-right",
      "page-flipper",
      "book-footer",
    ]) {
      expect(menu, `нет класса ${className}`).toContain(className);
    }
  });

  it("книга стоит статично с лёгким наклоном rotateX(3deg), без слежения за мышью", () => {
    const spread = cssBlock(menuCss, ".book-spread {");
    expect(spread).toContain("transform: rotateX(3deg);");
    expect(menu).not.toContain("pointermove");
    expect(menu).not.toContain("setTilt");
    expect(menu).not.toContain('spread.style.setProperty("--ry"');
    expect(menu).not.toContain('spread.style.setProperty("--rx"');

    const reduced = cssBlock(
      menuCss,
      "@media (prefers-reduced-motion: reduce) {",
    );
    expect(reduced).toContain("transform: none !important;");
    expect(menuCss).toContain('.pick-card[data-selected="true"] {');
    expect(menuCss).toContain(".pick-card:disabled {");
  });

  it("пять закладок-вкладок и переключатель музыки в настройках", () => {
    const tabs = [
      ...menu.matchAll(
        /\{ id: "(?:deck|bestiary|factions|rules|settings)", label: "([^"]+)" \}/g,
      ),
    ].map((match) => match[1]);
    expect(tabs).toEqual([
      "Колода",
      "Бестиарий",
      "Фракции",
      "Правила",
      "Настройки",
    ]);
    expect(menu).toContain('role="tablist"');
    expect(menu).toContain('role="tab"');
    expect(menu).toContain("aria-selected={active}");
    expect(menu).toContain("className={`book-tab");
    expect(menu).toContain(
      'import { useMusicPreference } from "./music-toggle";',
    );
    expect(menu).toContain(
      "const [musicEnabled, setMusicEnabled] = useMusicPreference();",
    );
    expect(menu).not.toContain("<MusicToggle");
    expect(menu).toContain("className={`settings-toggle");
    expect(menu).toContain("onClick={() => setMusicEnabled(!musicEnabled)}");
    expect(menu.indexOf('tab === "settings"')).toBeGreaterThan(
      menu.indexOf('tab === "rules"'),
    );
    expect(menu).toContain("лор и правило");
  });

  it("стороны и фракции: смена стороны с подтверждением, карточки фракций с баффом и лором", () => {
    expect(menu).toContain("SIDES.map");
    expect(menu).toContain("SIDE_INFO");
    expect(menu).toContain("SIDE_BUFF_INFO");
    expect(menu).toContain("FACTION_LORE");
    expect(menu).toContain("faction-card");
    expect(menu).toContain("faction-card-art");
    expect(menu).toContain("faction-card-name");
    expect(menu).toContain("faction-card-latin");
    expect(menu).toContain("faction-card-buff");
    expect(menu).toContain("faction-card-text");
    expect(menu).toContain("faction-card-lore");
    expect(menu).toContain("/table/avatar-radiant.jpg");
    expect(menu).toContain("/table/avatar-dire.jpg");
    expect(menu).not.toContain("leader-name");
    expect(menu).not.toContain("btn-reset");

    const chooseSide = fnBlock(menu, "GameMenu");
    expect(chooseSide).toContain("const chooseSide = (next: Side) =>");
    expect(chooseSide).toContain("if (next === side) return;");
    expect(chooseSide).toContain("stopHeroVoice();");
    expect(chooseSide).toContain("onSideChange(next)");
    expect(chooseSide).toContain("setDeck(defaultDeckIds(next))");
    expect(chooseSide).toContain("const requestSide = (next: Side) =>");
    expect(chooseSide).toContain(
      'window.confirm("Вы точно хотите перейти на эту сторону?")',
    );
    expect(chooseSide).toContain("if (ok) chooseSide(next);");
  });

  it("вкладка «Колода»: поиск, фильтры, счётчики и прежние лимиты колоды", () => {
    expect(menu).toContain("Поиск героя...");
    expect(menu).toContain('type="search"');
    for (const label of ["Все", "1–3", "4–6", "7+"]) {
      expect(menu).toContain(`label: "${label}"`);
    }
    expect(menu).toContain('data-filter="power"');
    expect(menu).toContain('data-filter="row"');
    expect(menu).toContain('data-filter="side"');
    expect(menu).toContain("Герои <strong>{heroCountLabel}</strong>");
    expect(menu).toContain("Особые <strong>{specialCountLabel}</strong>");
    expect(menu).toContain("·");
    expect(menu).toContain("DECK_HERO_COUNT");
    expect(menu).toContain("DECK_SPECIAL_COUNT");
    expect(menu).toContain(
      'const limit = card.kind === "hero" ? DECK_HERO_COUNT : DECK_SPECIAL_COUNT;',
    );
    expect(menu).toContain(
      'if ((card.kind === "hero" ? heroesInDeck : specialsInDeck) >= limit) return;',
    );
    expect(menu).toContain("disabled={locked}");
    expect(menu).toContain("const locked = !selected && heroesFull;");
    expect(menu).toContain("const locked = !selected && specialsFull;");
    expect(menu).toContain("if (problem === null) onStart(side, deck);");
    expect(menu).toContain("deckProblem(side, deck)");

    const toggleCard = fnBlock(menu, "GameMenu");
    expect(toggleCard).toContain("if (deck.includes(card.id))");
    expect(toggleCard).toContain("setDeck([...deck, card.id])");
  });

  it("сетка героев: 5 колонок, карта 5 / 7, арт cover и только имя, сила, ряд и галочка", () => {
    const grid = cssBlock(menuCss, ".card-grid {");
    expect(grid).toContain("grid-template-columns: repeat(5, minmax(0, 1fr));");
    expect(grid).toContain("grid-auto-rows: max-content;");
    expect(grid).toContain("overflow-y: auto;");
    expect(grid).toContain("overflow-x: hidden;");

    const rightInner = cssBlock(menuCss, ".page-right .page-inner {");
    expect(rightInner).toContain("overflow: hidden;");

    const wide = cssBlock(menuCss, "@media (max-width: 1400px) {");
    expect(wide).toContain("grid-template-columns: repeat(4, minmax(0, 1fr));");

    const hero = cssBlock(menuCss, ".pick-card--hero {");
    expect(hero).toContain("height: auto;");
    expect(hero).toContain("aspect-ratio: 5 / 7;");

    const face = cssBlock(menuCss, ".pick-face {");
    expect(face).toContain("position: absolute;");
    expect(face).toContain("width: 100%;");
    expect(face).toContain("height: 100%;");
    expect(face).toContain("object-fit: cover;");

    expect(css).toContain(".pick-card::after");
    expect(css).not.toContain(".pick-card .card-frame");
    expect(css).not.toContain(".pick-card--special .card-frame");
    expect(css).not.toContain(".card-frame");
    expect(menu).not.toContain("<CardFrame");

    expect(menu).toContain('className="card-grid card-grid--heroes"');
    expect(menu).toContain('className="pick-card pick-card--hero"');
    expect(menu).toContain('className="pick-face"');
    expect(menu).toContain('className="pick-power"');
    expect(menu).toContain('className="pick-row-badge"');
    expect(menu).toContain('className="pick-name"');
    expect(menu).toContain('className="pick-check"');
    expect(menu).not.toContain("pick-desc");
    expect(menu).not.toContain("pick-rule");
  });

  it("галочка выбора героя стоит внизу плашки имени и не перекрывает значок ряда", () => {
    const check = cssBlock(menuCss, ".pick-card.pick-card--hero .pick-check {");
    expect(check).toContain("top: auto;");
    expect(check).toContain("right: 0.86rem;");
    expect(check).toContain("bottom: 0.82rem;");
    expect(check).not.toMatch(/\btop:\s*[\d.]/);

    const badge = cssBlock(menuCss, ".pick-row-badge {");
    expect(badge).toContain("top: 0.72rem;");
    expect(badge).toContain("right: 0.72rem;");
    expect(badge).not.toContain("bottom:");

    const mobile = cssBlock(menuCss, "@media (max-width: 760px) {");
    const mobileCheck = cssBlock(
      mobile,
      ".pick-card.pick-card--hero .pick-check {",
    );
    expect(mobileCheck).toContain("bottom: 0.62rem;");
  });

  it("особые карты — компактная полоса .special-strip с внутренним скроллом", () => {
    const strip = cssBlock(menuCss, ".special-strip {");
    expect(strip).toContain("display: flex;");
    expect(strip).toContain("border-top:");
    const row = cssBlock(menuCss, ".special-row {");
    expect(row).toContain("overflow-x: auto;");
    expect(row).toContain("display: flex;");
    const special = cssBlock(menuCss, ".pick-card--special {");
    expect(special).toContain("display: inline-flex;");
    expect(special).toContain("min-height: 2.75rem;");

    expect(menu).toContain('className="special-strip"');
    expect(menu).toContain('className="strip-label"');
    expect(menu).toContain('className="special-row"');
    expect(menu).toContain("pick-card--special");
    expect(menu).toContain("pick-sigil");
    expect(menu).toContain("pick-special-name");
    const specialRow = menu.slice(
      menu.indexOf('className="special-row"'),
      menu.indexOf("</section>", menu.indexOf('className="special-row"')),
    );
    expect(specialRow).toContain("weatherArt(card.id)");
    expect(specialRow).toContain("pick-card--art");
    expect(specialRow).toContain("pick-art-img");
    expect(specialRow).toContain("pick-art-shade");
    expect(specialRow).toContain('data-art={art ? "true" : undefined}');
    expect(specialRow).toContain("src={art}");
    expect(specialRow).not.toContain("<CardFrame");
  });

  it("фракции: две ограниченные по высоте карточки с артом в пропорции, лором и прокруткой", () => {
    const cards = cssBlock(menuCss, ".faction-cards {");
    expect(cards).toContain("display: grid;");
    expect(cards).toContain(
      "grid-template-columns: repeat(2, minmax(0, 1fr));",
    );
    expect(cards).toContain("grid-auto-rows: max-content;");
    expect(cards).toContain("align-content: start;");
    expect(cards).toContain("height: auto;");
    expect(cards).toContain("max-height: 100%;");
    expect(cards).toContain("min-height: 0;");
    expect(cards).toContain("overflow-x: hidden;");
    expect(cards).toContain("overflow-y: auto;");
    expect(cards).toContain("overscroll-behavior: contain;");

    const card = cssBlock(menuCss, ".faction-cards .faction-card {");
    expect(card).toContain("gap: 0;");
    expect(card).toContain("width: 100%;");
    expect(card).toContain("height: auto;");
    expect(card).toContain("padding: 0;");
    expect(card).toContain("cursor: default;");
    expect(card).toContain("overflow: hidden;");
    expect(card).toContain("transition: none;");
    expect(card).toContain("transform: none;");
    expect(cssBlock(menuCss, ".faction-cards .faction-card:hover {")).toContain(
      "transform: none;",
    );

    const art = cssBlock(menuCss, ".faction-cards .faction-card-art {");
    expect(art).toContain("aspect-ratio: 16 / 9;");
    expect(art).toContain("max-height: clamp(7.5rem, 26vh, 20rem);");
    expect(art).toContain("overflow: hidden;");
    const artImg = cssBlock(menuCss, ".faction-cards .faction-card-art img {");
    expect(artImg).toContain("width: 100%;");
    expect(artImg).toContain("height: 100%;");
    expect(artImg).toContain("object-fit: cover;");
    expect(cssBlock(menuCss, ".faction-cards .faction-card-name {")).toContain(
      "font-size: 1.15rem;",
    );
    expect(cssBlock(menuCss, ".faction-cards .faction-card-latin {")).toContain(
      "letter-spacing: 0.16em;",
    );
    expect(cssBlock(menuCss, ".faction-cards .faction-card-buff {")).toContain(
      "font-size: 0.8rem;",
    );
    const text = cssBlock(menuCss, ".faction-cards .faction-card-text,");
    expect(text).toContain(".faction-cards .faction-card-lore");
    expect(text).toContain("line-height: 1.4;");
    expect(menuCss).toContain(
      ".faction-cards .faction-card-lore {\n  margin-bottom: 0.7rem;",
    );

    const mobile = cssBlock(menuCss, "@media (max-width: 760px) {");
    const mobileCards = cssBlock(mobile, ".faction-cards {");
    expect(mobileCards).toContain("grid-template-columns: minmax(0, 1fr);");
    expect(mobileCards).toContain("max-height: none;");
    expect(mobileCards).toContain("overflow-y: visible;");
    expect(cssBlock(mobile, ".faction-cards .faction-card-art {")).toContain(
      "max-height: 7rem;",
    );
    expect(cssBlock(mobile, ".faction-cards .faction-card-name {")).toContain(
      "font-size: 1rem;",
    );

    // Дублирующего хвоста «Фракций» в CSS больше нет.
    expect((css.match(/^\s*\.faction-cards\s*\{/gm) ?? []).length).toBe(2);
    expect(css).not.toContain("width: 4.2rem !important");
    expect(menu).toContain('className="faction-cards"');
    expect(menu).toContain('className="faction-card-art"');
    expect(menu).toContain('className="faction-card-name"');
    expect(menu).toContain('className="faction-card-latin"');
    expect(menu).toContain('className="faction-card-buff"');
    expect(menu).toContain('className="faction-card-text"');
    expect(menu).toContain('className="faction-card-lore"');
  });

  it("погодные и особые карты с готовым артом в полосе особых и бестиарии идут от края до края без общей рамы", () => {
    const special = cssBlock(menuCss, ".pick-card--special.pick-card--art {");
    expect(special).toContain("border: 0;");
    expect(special).toContain("background: #0d0b08;");
    const pickImg = cssBlock(menuCss, ".pick-art-img {");
    expect(pickImg).toContain("position: absolute;");
    expect(pickImg).toContain("inset: 0;");
    expect(pickImg).toContain("object-fit: cover;");
    expect(cssBlock(menuCss, ".pick-art-shade {")).toContain(
      "linear-gradient(",
    );

    expect(menu).toContain("const art = weatherArt(card.id);");
    expect(menu).not.toContain("<CardFrame");
    const specialRow = menu.slice(
      menu.indexOf('className="special-row"'),
      menu.indexOf("</section>", menu.indexOf('className="special-row"')),
    );
    expect(specialRow).toContain("weatherArt(card.id)");
    expect(specialRow).toContain("pick-card--art");
    expect(specialRow).toContain("pick-art-img");

    expect(menu).toContain("<BestiarySpread");
    expect(bestiary).toContain("const art = zoomArt(card.id);");
    expect(bestiary).toContain('objectFit: "cover"');
    expect(bestiary).toContain("src={art}");
    expect(bestiary).toContain("<img");
    expect(bestiary).not.toContain("weatherArt");
    expect(bestiary).not.toContain("<CardFrame");
  });

  it("бестиарий показывает все 61 карту с фильтрами и открывает CardZoom по клику, ПКМ и Q", () => {
    expect(menu).toContain("CARDS.filter(");
    expect(menu).toContain("catalogSide");
    expect(menu).toContain("bestiaryCards.length}/{CARDS.length");
    expect(menu).toContain('tab === "bestiary"');
    expect(menu).toContain("<BestiarySpread");
    expect(menu).toContain("card={currentBestiary}");
    expect(menu).toContain("onPrev={() => goBestiary(-1)}");
    expect(menu).toContain("onNext={() => goBestiary(1)}");
    expect(menu).toContain("const goBestiary = (delta: number) => {");
    expect(menu).toContain("playPageFlipSound();");
    expect(menu).toContain("setBestiaryId(bestiaryCards[next].id);");
    expect(bestiary).toContain('window.addEventListener("keydown", onKey)');
    expect(bestiary).toContain('e.key === "q"');
    expect(bestiary).toContain('e.key === "e"');
    expect(bestiary).toContain("onPrev()");
    expect(bestiary).toContain("onNext()");
    expect(menu).toContain("onContextMenu={(event) => {");
    expect(menu).toContain("event.preventDefault();");
    expect(menu).toContain("openZoom(card);");
    expect(menu).toContain("isCardZoomHotkey(event, {");
    expect(menu).toContain("const candidate = hoverCard ?? focusCard;");
    expect(menu).toContain("if (candidate) setZoom(candidate);");
    expect(menu).toContain('if (event.key === "Escape")');
    expect(menu).toContain("<CardZoom card={zoom}");
    expect(menu).toContain('origin: "collection"');

    const hotkeys = menu.slice(menu.indexOf("const onKeyDown"));
    expect(hotkeys).toContain("if (zoom) {");
    expect(hotkeys).toContain("setZoom(null);");
  });

  it("наведение в коллекции анимирует только transform и opacity: свечение — статичный слой", () => {
    const pick = cssBlock(menuCss, ".pick-card {");
    expect(pick).toContain("will-change: transform;");
    expect(pick).toContain("transition:");
    expect(pick).not.toContain("box-shadow 0.16s");
    expect(pick).not.toContain("filter");

    const pickGlow = cssBlock(menuCss, ".pick-card::after {");
    expect(pickGlow).toContain("opacity: 0;");
    expect(pickGlow).toContain("transition: opacity 0.16s ease;");
    expect(pickGlow).toContain("box-shadow:");
    expect(
      cssBlock(
        menuCss,
        '.pick-card:hover:not(:disabled):not([data-selected="true"])::after {',
      ),
    ).toContain("opacity: 1;");
    expect(
      cssBlock(menuCss, '.pick-card[data-selected="true"]::after {'),
    ).toContain("opacity: 1;");

    const pickMedia = cssBlock(menuCss, ".pick-media {");
    expect(pickMedia).toContain("overflow: hidden;");
    expect(pickMedia).toContain("border-radius: inherit;");
    expect(cssBlock(menuCss, ".pick-media::after {")).toContain(
      "transition: opacity 0.2s ease;",
    );

    const face = cssBlock(menuCss, ".pick-face {");
    expect(face).toContain("transition: transform 0.25s ease;");
    expect(face).not.toContain("filter");
    const hoverFace = cssBlock(
      menuCss,
      ".pick-card--hero:hover:not(:disabled) .pick-face {",
    );
    expect(hoverFace).toContain("transform: scale(1.045);");
    expect(hoverFace).not.toContain("filter:");

    expect(menu).toContain('className="pick-media"');
    expect(menu).not.toContain("beast-card");
    expect(bestiary).toContain("zoomArt(card.id)");
    expect(bestiary).not.toContain("filter");
    expect(css).not.toContain("ВРЕМЕННО");
    expect(css).not.toMatch(
      /^\s*\.(?:hc-latin|beast-latin|pick-latin|cz-latin)[^{}]*\{[^}]*display:\s*none/m,
    );
    expect(css).not.toMatch(
      /\.page-flipper\s*\{[^}]*display:\s*none\s*!important/,
    );
  });

  it("правила и настройки: общий RulesList, музыка, горячие клавиши и заметка о reduced motion", () => {
    expect(existsSync(join(root, "src/components/game/rules-list.tsx"))).toBe(
      true,
    );
    const rulesList = read("src/components/game/rules-list.tsx");
    expect(rulesList).toContain("export function RulesList()");
    expect(rulesList).toContain('className="rules-list"');

    expect(menu).toContain('from "./rules-list"');
    expect(menu).toContain("<RulesList />");
    expect(board).toContain('from "./rules-list"');
    const overlay = board.slice(board.indexOf("function RulesOverlay"));
    expect(overlay).toContain("<RulesList />");
    expect(board).not.toContain('className="rules-list"');

    expect(menu).toContain('tab === "rules"');
    expect(menu).toContain('tab === "settings"');
    expect(menu).toContain('className="page-panel settings-panel"');
    expect(menu).toContain("settings-toggle");
    expect(menu).toContain("<h3>Музыка меню</h3>");
    expect(menu).toContain("musicToggleText(musicEnabled)");
    expect(menu).toContain("aria-pressed={musicEnabled}");
    expect(menu).toContain("setMusicEnabled(!musicEnabled)");
    expect(menu).toContain("<kbd>Q</kbd>");
    expect(menu).toContain("<kbd>E</kbd>");
    expect(menu).toContain("<kbd>Esc</kbd>");
    expect(menu).toContain("предыдущая карта в бестиарии");
    expect(menu).toContain("следующая карта в бестиарии");
    expect(menu).toContain("закрыть крупный просмотр");
    expect(menu).not.toContain("ПКМ");
    expect(menu).toContain("уменьшении движения");
  });

  it("подвал книги показывает статус «Колода готова · …» или проблему и кнопку «В БОЙ!»", () => {
    const footer = cssBlock(menuCss, ".book-footer {");
    expect(footer).toContain("display: flex;");
    expect(footer).toContain("grid-area: footer;");
    const fight = cssBlock(menuCss, ".btn-fight {");
    expect(fight).toContain("min-width: 9.5rem;");

    expect(menu).toContain("className={`deck-status");
    expect(menu).toContain('role="status"');
    expect(menu).toContain("problem ?? `Колода готова · ${buff.name}`");
    expect(menu).toContain("disabled={problem !== null}");
    expect(menu).toContain("В БОЙ!");
    expect(menu).toContain("onStart(side, deck)");
  });

  it("прежняя логика сохранена: реплики героев, осмотр Q, рука 10 карт, framer-motion для анимаций и без gsap", () => {
    expect(menu).toContain("playHeroVoice, stopHeroVoice, warmHeroVoice");
    expect(menu).toContain("warmHeroVoice(id)");
    expect(menu).toContain("playHeroVoice(card.id)");
    expect(menu).toContain("stopHeroVoice()");
    expect(menu).toContain("isCardZoomHotkey, isEditableTarget");
    expect(menu).toContain("hotkeysDisabled");
    expect(menu).toContain("useEffect(() => () => stopHeroVoice(), [])");
    expect(engine).toContain("export const HAND_SIZE = 10;");

    const pkg = JSON.parse(read("package.json")) as {
      dependencies: Record<string, string>;
    };
    expect(Object.keys(pkg.dependencies).sort()).toEqual(
      expect.arrayContaining(["next", "react", "react-dom"]),
    );
    expect(pkg.dependencies).toHaveProperty("framer-motion");
    expect(pkg.dependencies).not.toHaveProperty("gsap");
  });

  it("переворот страницы: лист над правой страницей, смена вида в середине, звук и защита от быстрых кликов", () => {
    const sound = read("src/game/page-flip-sound.ts");
    expect(menu).toContain(
      'import { playPageFlipSound } from "../../game/page-flip-sound";',
    );
    expect(menu).toContain("playPageFlipSound();");
    expect(sound).toContain(
      'export const PAGE_FLIP_SOUND_URL = "/sound/page-flip.wav";',
    );
    expect(sound).toContain("export function playPageFlipSound(): void");
    expect(sound).toContain("new Audio(PAGE_FLIP_SOUND_URL)");
    expect(sound).toContain("audio.currentTime = 0;");
    expect(sound).toContain("audio.play()");
    expect(sound).toContain("catch {");
    expect(sound).not.toContain("AudioContext");
    expect(sound).not.toContain("createBuffer");
    const wav = readFileSync(join(root, "public", "sound", "page-flip.wav"));
    expect(wav.subarray(0, 4).toString("ascii")).toBe("RIFF");
    expect(wav.subarray(8, 12).toString("ascii")).toBe("WAVE");
    expect(wav.readUInt16LE(20)).toBe(1);
    expect(wav.readUInt16LE(22)).toBe(2);
    expect(wav.readUInt32LE(24)).toBe(48000);
    expect(wav.readUInt16LE(34)).toBe(16);
    expect(wav.length).toBe(230516);

    expect(menu).toContain("const PAGE_FLIP_MID_MS = 270;");
    expect(menu).toContain("const PAGE_FLIP_FALLBACK_MS = 850;");
    expect(menu).toContain('className="page-flipper"');
    expect(menu).toContain('id="pageFlipper"');
    expect(menu).toContain('className="flipper-face flipper-front"');
    expect(menu).toContain('className="flipper-face flipper-back"');
    expect(menu).toContain("ref={flipperRef}");
    expect(menu).toContain(
      "const [pendingTab, setPendingTab] = useState<MenuTab | null>(null);",
    );
    expect(menu).toContain("const activeTab = pendingTab ?? tab;");
    expect(menu).toContain("const active = activeTab === item.id;");
    expect(menu).toContain("aria-busy={pendingTab !== null}");
    expect(menu).toContain('data-view="rules"');
    expect(menu).toContain('data-view="settings"');

    const selectStart = menu.indexOf("const selectTab = (next: MenuTab) => {");
    expect(selectStart).toBeGreaterThanOrEqual(0);
    const selectTab = menu.slice(
      selectStart,
      menu.indexOf("const toggleCard", selectStart),
    );
    expect(selectTab).toContain(
      "if (next === tab || flippingRef.current) return;",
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
    expect(selectTab).toContain("setPendingTab(next);");
    expect(selectTab).toContain('flipper.classList.add("is-active");');
    expect(selectTab).toContain("void flipper.offsetWidth;");
    expect(selectTab).toContain('flipper.classList.add("is-flipping");');
    expect(selectTab).toContain("PAGE_FLIP_MID_MS");
    expect(selectTab).toContain("PAGE_FLIP_FALLBACK_MS");
    expect(selectTab).toContain(
      'flipper.addEventListener("transitionend", onEnd);',
    );
    expect(selectTab).toContain('event.propertyName !== "transform"');
    expect(selectTab).toContain(
      'flipper.classList.remove("is-flipping", "is-active");',
    );
    expect(menu).toContain("flipCleanupRef.current?.();");

    const flipper = cssBlock(menuCss, ".page-flipper {");
    expect(flipper).toContain("position: absolute;");
    expect(flipper).toContain("left: calc(16px + var(--left-page));");
    expect(flipper).toContain("right: 16px;");
    expect(flipper).toContain("top: 2.7rem;");
    expect(flipper).toContain("bottom: 3.8rem;");
    expect(flipper).toContain("transform-origin: left center;");
    expect(flipper).toContain("transform-style: preserve-3d;");
    expect(flipper).toContain("opacity: 0;");
    expect(flipper).toContain("visibility: hidden;");
    expect(flipper).toContain("pointer-events: none;");

    const active = cssBlock(menuCss, ".page-flipper.is-active {");
    expect(active).toContain("opacity: 1;");
    expect(active).toContain("visibility: visible;");
    expect(active).toContain("0.54s cubic-bezier(0.42, 0, 0.58, 1)");

    const flipping = cssBlock(menuCss, ".page-flipper.is-flipping {");
    expect(flipping).toContain("transform: rotateY(-176deg) rotateZ(2deg);");

    const face = cssBlock(menuCss, ".flipper-face {");
    expect(face).toContain("position: absolute;");
    expect(face).toContain("backface-visibility: hidden;");

    const back = cssBlock(menuCss, ".flipper-back {");
    expect(back).toContain("transform: rotateY(180deg);");

    const left = cssBlock(menuCss, ".page-left {");
    expect(left).toContain("z-index: 3;");
    const right = cssBlock(menuCss, ".page-right {");
    expect(right).toContain("z-index: 1;");

    const mobile = cssBlock(menuCss, "@media (max-width: 760px) {");
    const hiddenOnMobile = cssBlock(mobile, ".book-spine,");
    expect(hiddenOnMobile).toContain(".page-flipper");
    expect(hiddenOnMobile).toContain("display: none;");

    const reduced = cssBlock(
      menuCss,
      "@media (prefers-reduced-motion: reduce) {",
    );
    const reducedFlipper = cssBlock(reduced, ".page-flipper,");
    expect(reducedFlipper).toContain("transition: none;");
    expect(reduced).toContain(".pick-art-img,");
    expect(reduced).toContain(
      ".pick-card--art:hover:not(:disabled) .pick-art-img",
    );
  });

  it("мобильная раскладка ≤760px складывает книгу в колонку и оставляет сетке внутренний скролл", () => {
    const mobile = cssBlock(menuCss, "@media (max-width: 760px) {");
    const spread = cssBlock(mobile, ".book-spread {");
    expect(spread).toContain("grid-template-columns: minmax(0, 1fr);");
    expect(spread).toContain("transform: none !important;");
    expect(spread).toContain("height: auto;");

    const grid = cssBlock(mobile, ".card-grid {");
    expect(grid).toContain("max-height: 54vh;");
    expect(grid).toContain("grid-template-columns: repeat(2, minmax(0, 1fr));");

    expect(mobile).toContain(".page-right .page-inner {");
    expect(mobile).toContain("height: auto;");
    expect(mobile).toContain(".btn-fight {");
    expect(mobile).toContain("width: 100%;");
  });

  it("книга на всю ширину: одна колонка без левой страницы, auto-fill сетка и вертикальные карты 5 / 7", () => {
    const fullMarker =
      "/* ---------- Меню-книга на всю ширину: одна колонка, без левой страницы ---------- */";
    const mulliganMarker =
      "/* ---------- Замена карт перед первым боем: муллиган ---------- */";
    const fullStart = css.indexOf(fullMarker);
    expect(fullStart).toBeGreaterThan(battleStart);
    const fullCss = css.slice(
      fullStart,
      css.indexOf(mulliganMarker, fullStart),
    );
    const flat = fullCss.replace(/\s+/g, " ");

    expect(flat).toContain(
      ".book-stage, .book-scene { width: 100% !important; max-width: none !important; margin: 0 !important;",
    );
    expect(flat).toContain("padding-left: var(--safe-left, 0px) !important;");
    expect(flat).toContain("padding-right: var(--safe-right, 0px) !important;");

    const spread = cssBlock(fullCss, ".book-spread {");
    expect(spread).toContain("width: 100% !important;");
    expect(spread).toContain("max-width: none !important;");
    expect(spread).toContain("grid-template-columns: 1fr !important;");
    expect(spread.replace(/\s+/g, " ")).toContain(
      'grid-template-areas: "tabs" "right" "footer" !important;',
    );
    expect(spread).toContain("transform: none !important;");

    const hidden = cssBlock(fullCss, ".book-page.page-left,");
    expect(hidden).toContain(".book-spine {");
    expect(hidden).toContain("display: none !important;");

    const right = cssBlock(fullCss, ".book-page.page-right {");
    expect(right).toContain("width: 100% !important;");
    expect(right).toContain("grid-column: 1 / -1;");

    const flipper = cssBlock(fullCss, ".book-spread .page-flipper {");
    expect(flipper).toContain("right: 16px;");
    expect(flipper).toContain("left: 16px;");
    expect(flipper).not.toContain("display: none");

    const gridMedia = cssBlock(
      fullCss,
      "@media (min-width: 761px) and (min-height: 521px) {",
    );
    const grid = cssBlock(gridMedia, ".menu-page .card-grid {");
    expect(grid).toContain(
      "grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)) !important;",
    );

    const cards = cssBlock(
      gridMedia,
      ".menu-page .card-grid--heroes .pick-card--hero,",
    );
    expect(cards).toContain(".menu-page .card-grid--bestiary .beast-card");
    expect(cards).toContain("width: 100% !important;");
    expect(cards).toContain("max-width: 190px !important;");
    expect(cards).toContain("aspect-ratio: 5 / 7 !important;");
    expect(cards).toContain("justify-self: center;");

    const wide = cssBlock(fullCss, "@media (min-width: 1700px) {");
    expect(wide).toContain(
      "grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)) !important;",
    );
  });
});
