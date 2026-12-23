"use client";

/* eslint-disable @next/next/no-img-element -- иллюстрации героев — локальные статические JPEG из public/heroes, оптимизатор Next для них не нужен */

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  musicToggleText,
  startMenuMusic,
  stopMenuMusic,
} from "../../game/menu-music";
import {
  ABILITY_INFO,
  CARDS,
  DECK_HERO_COUNT,
  DECK_SPECIAL_COUNT,
  ROWS,
  ROW_INFO,
  SIDE_BUFF_INFO,
  SIDE_INFO,
  SIDES,
  SPECIAL_INFO,
  cardArt,
  cardById,
  cardIcon,
  cardRule,
  deckProblem,
  defaultDeckIds,
  weatherArt,
} from "../../game/cards";
import type { CardDef, Row, Side } from "../../game/cards";
import { isCardZoomHotkey, isEditableTarget } from "../../game/hotkeys";
import { playPageFlipSound } from "../../game/page-flip-sound";
import { playHeroVoice, stopHeroVoice, warmHeroVoice } from "../../game/voice";
import { CardFrame } from "./card-frame";
import { CardZoom } from "./card-zoom";
import type { ZoomCard } from "./card-zoom";
import { MusicToggle, useMusicPreference } from "./music-toggle";
import { RulesList } from "./rules-list";

type GameMenuProps = {
  side: Side;
  initialDeck?: string[];
  hotkeysDisabled?: boolean;
  backRef?: { current: (() => boolean) | null };
  onSideChange: (side: Side) => void;
  onStart: (side: Side, deck: string[]) => void;
  onOpenRules: () => void;
};

type MenuTab = "deck" | "bestiary" | "rules" | "settings";
type PowerBand = "all" | "1-3" | "4-6" | "7+";
type RowFilter = "all" | Row;
type CatalogSide = "all" | Side;

const MENU_TABS: readonly { id: MenuTab; label: string }[] = [
  { id: "deck", label: "Колода" },
  { id: "bestiary", label: "Бестиарий" },
  { id: "rules", label: "Правила" },
  { id: "settings", label: "Настройки" },
];

const PAGE_FLIP_MID_MS = 270;
const PAGE_FLIP_FALLBACK_MS = 850;

const POWER_BANDS: readonly {
  id: PowerBand;
  label: string;
  test: (power: number) => boolean;
}[] = [
  { id: "all", label: "Все", test: () => true },
  { id: "1-3", label: "1–3", test: (power) => power >= 1 && power <= 3 },
  { id: "4-6", label: "4–6", test: (power) => power >= 4 && power <= 6 },
  { id: "7+", label: "7+", test: (power) => power >= 7 },
];

function startingDeck(side: Side, initialDeck?: string[]): string[] {
  if (initialDeck && deckProblem(side, initialDeck) === null) {
    return [...initialDeck];
  }
  return defaultDeckIds(side);
}

function menuZoomCard(card: CardDef): ZoomCard {
  return {
    defId: card.id,
    power: card.kind === "hero" ? card.power : undefined,
    origin: "collection",
  };
}

function menuSearchText(card: CardDef): string {
  const kind =
    card.kind === "hero"
      ? ABILITY_INFO[card.ability].name
      : `${SPECIAL_INFO[card.kind].name} ${card.row ? ROW_INFO[card.row].name : ""}`;
  return `${card.name} ${card.latin} ${kind} ${SIDE_INFO[card.side].name}`.toLowerCase();
}

export function GameMenu({
  side,
  initialDeck,
  hotkeysDisabled = false,
  backRef,
  onSideChange,
  onStart,
  onOpenRules,
}: GameMenuProps) {
  const [deck, setDeck] = useState<string[]>(() =>
    startingDeck(side, initialDeck),
  );
  const [tab, setTab] = useState<MenuTab>("deck");
  const [pendingTab, setPendingTab] = useState<MenuTab | null>(null);
  const [search, setSearch] = useState("");
  const [powerFilter, setPowerFilter] = useState<PowerBand>("all");
  const [rowFilter, setRowFilter] = useState<RowFilter>("all");
  const [catalogSide, setCatalogSide] = useState<CatalogSide>("all");
  const [hoverCard, setHoverCard] = useState<ZoomCard | null>(null);
  const [focusCard, setFocusCard] = useState<ZoomCard | null>(null);
  const [zoom, setZoom] = useState<ZoomCard | null>(null);
  const [musicEnabled, setMusicEnabled] = useMusicPreference();
  const flipperRef = useRef<HTMLDivElement>(null);
  const flippingRef = useRef(false);
  const flipCleanupRef = useRef<(() => void) | null>(null);

  // Системная «Назад» в меню сначала закрывает крупный просмотр из бестиария.
  useEffect(() => {
    if (!backRef) return;
    backRef.current = () => {
      if (!zoom) return false;
      setZoom(null);
      return true;
    };
    return () => {
      backRef.current = null;
    };
  }, [backRef, zoom]);

  // Музыка меню звучит, пока открыта книга; уход в бой ставит её на паузу.
  useEffect(() => {
    if (musicEnabled) startMenuMusic();
    else stopMenuMusic();
  }, [musicEnabled]);

  useEffect(
    () => () => {
      stopMenuMusic();
    },
    [],
  );

  // Q открывает крупный просмотр карты под курсором или в фокусе; Esc закрывает.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (zoom) setZoom(null);
        return;
      }
      if (
        hotkeysDisabled ||
        !isCardZoomHotkey(event, {
          ctrlKey: event.ctrlKey,
          metaKey: event.metaKey,
          altKey: event.altKey,
          repeat: event.repeat,
          editable: isEditableTarget(event.target),
        })
      ) {
        return;
      }
      event.preventDefault();
      if (zoom) {
        setZoom(null);
        return;
      }
      const candidate = hoverCard ?? focusCard;
      if (candidate) setZoom(candidate);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [hotkeysDisabled, hoverCard, focusCard, zoom]);

  // Ушли из меню — реплика замолкает.
  useEffect(() => () => stopHeroVoice(), []);

  // Ушли из меню во время переворота — снимаем таймеры и слушатель.
  useEffect(
    () => () => {
      flipCleanupRef.current?.();
      flipCleanupRef.current = null;
    },
    [],
  );

  // Реплики героев из колоды подгружаются заранее.
  useEffect(() => {
    for (const id of deck) warmHeroVoice(id);
  }, [deck]);

  const pool = useMemo(
    () => CARDS.filter((card) => card.side === side),
    [side],
  );
  const heroes = useMemo(
    () => pool.filter((card) => card.kind === "hero"),
    [pool],
  );
  const specials = useMemo(
    () => pool.filter((card) => card.kind !== "hero"),
    [pool],
  );

  const selectedHeroes = deck.filter(
    (id) => cardById(id).kind === "hero",
  ).length;
  const selectedSpecials = deck.length - selectedHeroes;
  const heroesFull = selectedHeroes >= DECK_HERO_COUNT;
  const specialsFull = selectedSpecials >= DECK_SPECIAL_COUNT;
  const problem = deckProblem(side, deck);

  const query = search.trim().toLowerCase();
  const band =
    POWER_BANDS.find((item) => item.id === powerFilter) ?? POWER_BANDS[0];
  const matchesFilters = (card: CardDef) => {
    if (query && !menuSearchText(card).includes(query)) return false;
    if (band.id !== "all" && (card.kind !== "hero" || !band.test(card.power))) {
      return false;
    }
    if (rowFilter !== "all" && card.row !== rowFilter) return false;
    return true;
  };

  const visibleHeroes = heroes.filter(matchesFilters);
  const bestiaryCards = CARDS.filter(
    (card) =>
      (catalogSide === "all" || card.side === catalogSide) &&
      matchesFilters(card),
  );

  const chooseSide = (next: Side) => {
    if (next === side) return;
    stopHeroVoice();
    setHoverCard(null);
    setFocusCard(null);
    setZoom(null);
    onSideChange(next);
    setDeck(defaultDeckIds(next));
  };

  const selectTab = (next: MenuTab) => {
    if (next === tab || flippingRef.current) return;
    setHoverCard(null);
    setFocusCard(null);
    setZoom(null);

    const flipper = flipperRef.current;
    const reducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // На телефоне и в коротком ландшафте вкладки переключаются сразу, без 3D-листа.
    const instantTabs =
      typeof window.matchMedia === "function" &&
      window.matchMedia(
        "(max-width: 760px), (hover: none), (pointer: coarse), (orientation: landscape) and (max-height: 520px)",
      ).matches;
    if (!flipper || reducedMotion || instantTabs) {
      setTab(next);
      return;
    }

    // Подсветка вкладки переходит сразу, а содержимое — в середине переворота.
    flippingRef.current = true;
    setPendingTab(next);
    playPageFlipSound();

    let swapped = false;
    let finished = false;
    let midTimer: number | null = null;
    let fallbackTimer: number | null = null;
    let onEnd: ((event: TransitionEvent) => void) | null = null;

    const swap = () => {
      if (swapped) return;
      swapped = true;
      setTab(next);
    };

    const cleanup = () => {
      if (midTimer !== null) window.clearTimeout(midTimer);
      if (fallbackTimer !== null) window.clearTimeout(fallbackTimer);
      midTimer = null;
      fallbackTimer = null;
      if (onEnd) flipper.removeEventListener("transitionend", onEnd);
      flipper.classList.remove("is-flipping", "is-active");
      flippingRef.current = false;
      flipCleanupRef.current = null;
    };

    const finish = () => {
      if (finished) return;
      finished = true;
      swap();
      cleanup();
      setPendingTab(null);
    };

    onEnd = (event: TransitionEvent) => {
      if (event.target !== flipper || event.propertyName !== "transform") {
        return;
      }
      finish();
    };

    flipCleanupRef.current = cleanup;
    midTimer = window.setTimeout(() => {
      midTimer = null;
      swap();
    }, PAGE_FLIP_MID_MS);
    fallbackTimer = window.setTimeout(finish, PAGE_FLIP_FALLBACK_MS);
    flipper.addEventListener("transitionend", onEnd);

    // Сначала показываем лист, затем запускаем transition после reflow.
    flipper.classList.add("is-active");
    void flipper.offsetWidth;
    flipper.classList.add("is-flipping");
  };

  const toggleCard = (card: CardDef) => {
    if (deck.includes(card.id)) {
      stopHeroVoice();
      setDeck(deck.filter((id) => id !== card.id));
      return;
    }
    const heroesInDeck = deck.filter(
      (id) => cardById(id).kind === "hero",
    ).length;
    const specialsInDeck = deck.length - heroesInDeck;
    const limit = card.kind === "hero" ? DECK_HERO_COUNT : DECK_SPECIAL_COUNT;
    if ((card.kind === "hero" ? heroesInDeck : specialsInDeck) >= limit) return;
    if (card.kind === "hero") playHeroVoice(card.id);
    else stopHeroVoice();
    setDeck([...deck, card.id]);
  };

  const cardHover = (card: CardDef) => {
    const cardZoom = menuZoomCard(card);
    return {
      onMouseEnter: () => setHoverCard(cardZoom),
      onMouseLeave: () => setHoverCard(null),
      onFocus: () => setFocusCard(cardZoom),
      onBlur: () => setFocusCard(null),
    };
  };

  const openZoom = (card: CardDef) => setZoom(menuZoomCard(card));

  const buff = SIDE_BUFF_INFO[side];
  const activeTab = pendingTab ?? tab;
  const heroCountLabel = `${selectedHeroes}/${DECK_HERO_COUNT}`;
  const specialCountLabel = `${selectedSpecials}/${DECK_SPECIAL_COUNT}`;
  const searchPlaceholder =
    tab === "bestiary" ? "Поиск по бестиарию..." : "Поиск героя...";

  return (
    <main className="game-page menu-page relative flex min-h-screen flex-col text-zinc-100">
      <header className="relative z-10 flex items-center justify-between gap-3 px-4 py-3 md:px-8">
        <Link href="/" className="game-title">
          Game 1 <span className="game-title-sub">· карточная партия</span>
        </Link>
        <div className="flex items-center gap-2">
          <MusicToggle
            enabled={musicEnabled}
            onToggle={() => setMusicEnabled(!musicEnabled)}
          />
          <button type="button" className="btn-ghost" onClick={onOpenRules}>
            Правила
          </button>
        </div>
      </header>

      <div className="book-stage">
        <div className="book-scene">
          <div className="book-props" aria-hidden="true" />

          <div className="book-spread" id="bookSpread">
            <nav
              className="book-tabs"
              role="tablist"
              aria-label="Разделы книги"
            >
              {MENU_TABS.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    id={`book-tab-${item.id}`}
                    aria-selected={active}
                    aria-controls="bookPage"
                    className={`book-tab ${active ? "is-active" : ""}`}
                    data-tab={item.id}
                    onClick={() => selectTab(item.id)}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>

            <div className="book-spine" aria-hidden="true" />

            <aside className="book-page page-left">
              <div className="page-inner">
                <p className="menu-kicker">Свет против Тьмы</p>
                <h1 className="page-title">Меню партии</h1>

                <div
                  className="faction-list"
                  role="radiogroup"
                  aria-label="Сторона"
                >
                  {SIDES.map((id) => {
                    const info = SIDE_INFO[id];
                    const sideBuff = SIDE_BUFF_INFO[id];
                    const active = id === side;
                    return (
                      <button
                        key={id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        className={`faction-card faction-card--${id} ${active ? "is-selected" : ""}`}
                        data-faction={id}
                        data-side={id}
                        onClick={() => chooseSide(id)}
                      >
                        <span className="faction-head">
                          <span className="faction-icon" aria-hidden="true">
                            {sideBuff.icon}
                          </span>
                          <span className="faction-name">{info.name}</span>
                          <span className="faction-latin">{info.latin}</span>
                          {active ? (
                            <span className="faction-tag">Выбрано</span>
                          ) : null}
                        </span>
                        <span className="leader-name">{sideBuff.name}</span>
                        <span className="leader-desc">{sideBuff.text}</span>
                      </button>
                    );
                  })}
                </div>

                <p className="page-note">
                  Бот играет за другую сторону её набором по умолчанию. Первым в
                  первом раунде ходит Свет.
                </p>

                <div className="left-footer">
                  <button
                    type="button"
                    className="btn-reset"
                    onClick={() => setDeck(defaultDeckIds(side))}
                  >
                    Сбросить
                  </button>
                  <span className="left-deck-note">
                    Колода {selectedHeroes + selectedSpecials}/21
                  </span>
                </div>
              </div>
            </aside>

            <main
              className="book-page page-right"
              id="bookPage"
              role="tabpanel"
              aria-labelledby={`book-tab-${tab}`}
              aria-busy={pendingTab !== null}
              data-view={tab}
            >
              {tab === "deck" || tab === "bestiary" ? (
                <div className="page-inner" data-view={tab}>
                  <header className="deck-toolbar">
                    <div className="toolbar-top">
                      <div className="search-wrap">
                        <span className="search-icon" aria-hidden="true">
                          🔍
                        </span>
                        <input
                          className="search-input"
                          type="search"
                          value={search}
                          onChange={(event) => setSearch(event.target.value)}
                          placeholder={searchPlaceholder}
                          aria-label="Поиск карт"
                        />
                      </div>

                      <div className="deck-counters">
                        {tab === "deck" ? (
                          <>
                            <span
                              className={`deck-counter ${selectedHeroes === DECK_HERO_COUNT ? "deck-counter--done" : ""}`}
                              data-counter="heroes"
                            >
                              Герои <strong>{heroCountLabel}</strong>
                            </span>
                            <span className="counter-sep" aria-hidden="true">
                              ·
                            </span>
                            <span
                              className={`deck-counter ${selectedSpecials === DECK_SPECIAL_COUNT ? "deck-counter--done" : ""}`}
                              data-counter="specials"
                            >
                              Особые <strong>{specialCountLabel}</strong>
                            </span>
                          </>
                        ) : (
                          <span
                            className="deck-counter deck-counter--done"
                            data-counter="bestiary"
                          >
                            Карт{" "}
                            <strong>
                              {bestiaryCards.length}/{CARDS.length}
                            </strong>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="filter-row">
                      <div
                        className="filter-group"
                        role="group"
                        aria-label="Сила"
                      >
                        <span className="filter-label">Сила</span>
                        {POWER_BANDS.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            className={`chip ${powerFilter === item.id ? "is-active" : ""}`}
                            data-filter="power"
                            data-value={item.id}
                            aria-pressed={powerFilter === item.id}
                            onClick={() => setPowerFilter(item.id)}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>

                      <div
                        className="filter-group"
                        role="group"
                        aria-label="Ряд"
                      >
                        <span className="filter-label">Ряд</span>
                        <button
                          type="button"
                          className={`chip ${rowFilter === "all" ? "is-active" : ""}`}
                          data-filter="row"
                          data-value="all"
                          aria-pressed={rowFilter === "all"}
                          onClick={() => setRowFilter("all")}
                        >
                          Все
                        </button>
                        {ROWS.map((row) => (
                          <button
                            key={row}
                            type="button"
                            className={`chip chip--row ${rowFilter === row ? "is-active" : ""}`}
                            data-filter="row"
                            data-value={row}
                            aria-pressed={rowFilter === row}
                            aria-label={ROW_INFO[row].name}
                            title={ROW_INFO[row].name}
                            onClick={() => setRowFilter(row)}
                          >
                            <span aria-hidden="true">{ROW_INFO[row].icon}</span>
                          </button>
                        ))}
                      </div>

                      <div
                        className="filter-group"
                        role="group"
                        aria-label="Сторона"
                      >
                        <span className="filter-label">Сторона</span>
                        {tab === "bestiary" ? (
                          <button
                            type="button"
                            className={`chip ${catalogSide === "all" ? "is-active" : ""}`}
                            data-filter="side"
                            data-value="all"
                            aria-pressed={catalogSide === "all"}
                            onClick={() => setCatalogSide("all")}
                          >
                            Все
                          </button>
                        ) : null}
                        {SIDES.map((id) => {
                          const active =
                            tab === "bestiary"
                              ? catalogSide === id
                              : side === id;
                          return (
                            <button
                              key={id}
                              type="button"
                              className={`chip chip--side chip--${id} ${active ? "is-active" : ""}`}
                              data-filter="side"
                              data-value={id}
                              aria-pressed={active}
                              onClick={() => {
                                if (tab === "bestiary") setCatalogSide(id);
                                else chooseSide(id);
                              }}
                            >
                              {SIDE_INFO[id].name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </header>

                  {tab === "deck" ? (
                    <>
                      <div
                        className="card-grid card-grid--heroes"
                        id="heroGrid"
                        aria-label="Герои выбранной стороны"
                      >
                        {visibleHeroes.length === 0 ? (
                          <div className="deck-empty">
                            <strong>Ничего не найдено</strong>
                            <span>
                              Снимите фильтры силы или ряда — в коллекции есть
                              другие герои.
                            </span>
                          </div>
                        ) : null}
                        {visibleHeroes.map((card) => {
                          const selected = deck.includes(card.id);
                          const locked = !selected && heroesFull;
                          const ability = ABILITY_INFO[card.ability];
                          const rowInfo = card.row ? ROW_INFO[card.row] : null;
                          const rowName = rowInfo?.name ?? "";
                          const label = `${card.name}, сила ${card.power}, ${rowName}${ability.name ? `, ${ability.name}: ${cardRule(card)}` : ""}`;
                          return (
                            <button
                              key={card.id}
                              type="button"
                              className="pick-card pick-card--hero"
                              data-kind="hero"
                              data-row={card.row ?? undefined}
                              data-side={card.side}
                              data-selected={selected ? "true" : "false"}
                              data-locked={locked ? "true" : "false"}
                              aria-pressed={selected}
                              aria-label={label}
                              title={`${label}${selected ? " · в колоде" : locked ? " · лимит героев заполнен" : ""} · Q — крупно: лор и правило`}
                              disabled={locked}
                              onClick={() => toggleCard(card)}
                              onContextMenu={(event) => {
                                event.preventDefault();
                                openZoom(card);
                              }}
                              {...cardHover(card)}
                            >
                              <span className="pick-media" aria-hidden="true">
                                <img
                                  className="pick-face"
                                  src={cardArt(card.id)}
                                  alt=""
                                  draggable={false}
                                />
                                <span
                                  className="pick-shade"
                                  aria-hidden="true"
                                />
                              </span>
                              <span className="pick-power">{card.power}</span>
                              {rowInfo ? (
                                <span
                                  className="pick-row-badge"
                                  aria-hidden="true"
                                  title={rowName}
                                >
                                  {rowInfo.icon}
                                </span>
                              ) : null}
                              <span className="pick-name">{card.name}</span>
                              <span className="pick-check" aria-hidden="true">
                                ✓
                              </span>
                              <CardFrame />
                            </button>
                          );
                        })}
                      </div>

                      <section
                        className="special-strip"
                        aria-label="Особые карты"
                      >
                        <div className="strip-label">
                          Особые карты{" "}
                          <span>
                            {selectedSpecials}/{DECK_SPECIAL_COUNT}
                          </span>
                        </div>
                        <div className="special-row">
                          {specials.map((card) => {
                            const selected = deck.includes(card.id);
                            const locked = !selected && specialsFull;
                            const specialKind =
                              card.kind === "hero" ? null : card.kind;
                            const kindInfo = specialKind
                              ? SPECIAL_INFO[specialKind]
                              : null;
                            const art = weatherArt(card.id);
                            const label = `${card.name}, ${kindInfo?.name ?? ""}: ${cardRule(card)}`;
                            return (
                              <button
                                key={card.id}
                                type="button"
                                className={`pick-card pick-card--special pick-card--${card.kind} ${art ? "pick-card--art" : ""}`}
                                data-kind={card.kind}
                                data-row={card.row ?? undefined}
                                data-side={card.side}
                                data-art={art ? "true" : undefined}
                                data-selected={selected ? "true" : "false"}
                                data-locked={locked ? "true" : "false"}
                                aria-pressed={selected}
                                aria-label={label}
                                title={`${label}${selected ? " · в колоде" : locked ? " · лимит особых карт заполнен" : ""} · Q — крупно: лор и правило`}
                                disabled={locked}
                                onClick={() => toggleCard(card)}
                                onContextMenu={(event) => {
                                  event.preventDefault();
                                  openZoom(card);
                                }}
                                {...cardHover(card)}
                              >
                                {art ? (
                                  <>
                                    <span
                                      className="pick-media"
                                      aria-hidden="true"
                                    >
                                      <img
                                        className="pick-art-img"
                                        src={art}
                                        alt=""
                                        draggable={false}
                                      />
                                      <span
                                        className="pick-art-shade"
                                        aria-hidden="true"
                                      />
                                    </span>
                                  </>
                                ) : (
                                  <span
                                    className="pick-sigil"
                                    aria-hidden="true"
                                  >
                                    {cardIcon(card)}
                                  </span>
                                )}
                                <span className="pick-special-body">
                                  <span className="pick-special-name">
                                    {card.name}
                                  </span>
                                </span>
                                <span className="pick-check" aria-hidden="true">
                                  ✓
                                </span>
                                {art ? null : <CardFrame />}
                              </button>
                            );
                          })}
                        </div>
                      </section>
                    </>
                  ) : (
                    <div
                      className="card-grid card-grid--bestiary"
                      id="heroGrid"
                      aria-label="Бестиарий всех карт"
                    >
                      {bestiaryCards.length === 0 ? (
                        <div className="deck-empty">
                          <strong>Ничего не найдено</strong>
                          <span>
                            Попробуйте другое имя, силу, ряд или сторону.
                          </span>
                        </div>
                      ) : null}
                      {bestiaryCards.map((card) => {
                        const hero = card.kind === "hero";
                        const ability = ABILITY_INFO[card.ability];
                        const rowInfo = card.row ? ROW_INFO[card.row] : null;
                        const kindInfo =
                          card.kind === "hero" ? null : SPECIAL_INFO[card.kind];
                        const art = weatherArt(card.id);
                        const label = hero
                          ? `${card.name}, ${SIDE_INFO[card.side].name}, сила ${card.power}, ${rowInfo?.name ?? ""}${ability.name ? `, ${ability.name}: ${cardRule(card)}` : ""}`
                          : `${card.name}, ${SIDE_INFO[card.side].name}, ${kindInfo?.name ?? ""}: ${cardRule(card)}`;
                        return (
                          <button
                            key={card.id}
                            type="button"
                            className={`beast-card ${hero ? "beast-card--hero" : "beast-card--special"} ${art ? "beast-card--art" : ""}`}
                            data-kind={card.kind}
                            data-row={card.row ?? undefined}
                            data-side={card.side}
                            data-art={art ? "true" : undefined}
                            aria-label={label}
                            title={`${label} · нажмите, ПКМ или Q — лор и правило`}
                            onClick={() => openZoom(card)}
                            onContextMenu={(event) => {
                              event.preventDefault();
                              openZoom(card);
                            }}
                            {...cardHover(card)}
                          >
                            <span className="beast-media" aria-hidden="true">
                              {hero ? (
                                <img
                                  className="beast-art"
                                  src={cardArt(card.id)}
                                  alt=""
                                  draggable={false}
                                />
                              ) : art ? (
                                <img
                                  className="beast-art beast-art--photo"
                                  src={art}
                                  alt=""
                                  draggable={false}
                                />
                              ) : (
                                <span
                                  className={`beast-art beast-art--${card.kind}`}
                                  aria-hidden="true"
                                >
                                  <span className="beast-sigil">
                                    {cardIcon(card)}
                                  </span>
                                </span>
                              )}
                              <span
                                className="beast-shade"
                                aria-hidden="true"
                              />
                            </span>
                            {hero ? (
                              <span className="beast-power">{card.power}</span>
                            ) : (
                              <span className="beast-kind">
                                {kindInfo?.name}
                              </span>
                            )}
                            <span className="beast-row" aria-hidden="true">
                              {rowInfo ? rowInfo.icon : cardIcon(card)}
                            </span>
                            <span className="beast-meta">
                              <span className="beast-side">
                                {SIDE_INFO[card.side].name}
                              </span>
                              <span className="beast-name">{card.name}</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : null}

              {tab === "rules" ? (
                <div
                  className="page-inner page-inner--scroll"
                  data-view="rules"
                >
                  <div className="page-panel rules-panel">
                    <div className="panel-head">
                      <p className="panel-kicker">Памятка</p>
                      <h2 className="panel-title">Правила партии</h2>
                    </div>
                    <RulesList />
                  </div>
                </div>
              ) : null}

              {tab === "settings" ? (
                <div
                  className="page-inner page-inner--scroll"
                  data-view="settings"
                >
                  <div className="page-panel settings-panel">
                    <div className="panel-head">
                      <p className="panel-kicker">Настройки</p>
                      <h2 className="panel-title">Звук и управление</h2>
                    </div>

                    <div className="settings-row">
                      <div>
                        <h3>Музыка меню</h3>
                        <p>
                          Зацикленный трек звучит только в меню и приглушается
                          под реплики героев. В бою музыки нет. Выбор
                          запоминается в браузере.
                        </p>
                      </div>
                      <button
                        type="button"
                        className={`settings-toggle ${musicEnabled ? "is-on" : ""}`}
                        aria-pressed={musicEnabled}
                        onClick={() => setMusicEnabled(!musicEnabled)}
                      >
                        <span className="settings-note-icon" aria-hidden="true">
                          {musicToggleText(musicEnabled)}
                        </span>
                        {musicEnabled ? "Включена" : "Выключена"}
                      </button>
                    </div>

                    <div className="settings-block">
                      <h3>Горячие клавиши</h3>
                      <ul className="settings-keys">
                        <li>
                          <kbd>Q</kbd> — крупный просмотр карты под курсором или
                          в фокусе: лор и правило; повторное нажатие закрывает.
                        </li>
                        <li>
                          <kbd>Esc</kbd> — закрыть крупный просмотр.
                        </li>
                        <li>
                          <span className="settings-mouse">ПКМ</span> — открыть
                          карту в сетке колоды или бестиария.
                        </li>
                      </ul>
                    </div>

                    <p className="settings-note">
                      При включённом в браузере «уменьшении движения» анимации
                      отключаются.
                    </p>
                  </div>
                </div>
              ) : null}
            </main>

            <div
              className="page-flipper"
              id="pageFlipper"
              aria-hidden="true"
              ref={flipperRef}
            >
              <div className="flipper-face flipper-front" />
              <div className="flipper-face flipper-back" />
            </div>

            <footer className="book-footer">
              <span
                className={`deck-status ${problem ? "deck-status--wait" : ""}`}
                role="status"
              >
                {problem ?? `Колода готова · ${buff.name}`}
              </span>
              <button
                type="button"
                className="btn-primary btn-fight"
                disabled={problem !== null}
                onClick={() => {
                  if (problem === null) onStart(side, deck);
                }}
              >
                В БОЙ!
              </button>
            </footer>
          </div>
        </div>
      </div>
      {zoom ? <CardZoom card={zoom} onClose={() => setZoom(null)} /> : null}
    </main>
  );
}
