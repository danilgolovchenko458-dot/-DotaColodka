"use client";

/* eslint-disable @next/next/no-img-element -- иллюстрации героев — локальные статические JPEG из public/heroes, оптимизатор Next для них не нужен */

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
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
  FACTION_LORE,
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
import {
  getMenuProfileServerSnapshot,
  getMenuProfileSnapshot,
  saveMenuProfile,
  subscribeMenuProfile,
  type MenuProfile,
} from "../../game/menu-profile";
import { CardZoom } from "./card-zoom";
import type { ZoomCard } from "./card-zoom";
import { useMusicPreference } from "./music-toggle";
import { RulesList } from "./rules-list";
import { BestiarySpread } from "./bestiary-spread";
import { MenuHome } from "./menu-home";
import { TavernBackdrop } from "./tavern-backdrop";
import { TravelMap } from "./travel-map";
import { resetTravelState } from "../../game/travel";
import { resetCollectionState } from "../../game/economy";
import { EconomyBookTools } from "./economy-collection";
import { TravelMerchantShop } from "./economy-shop";

type GameMenuProps = {
  side: Side;
  initialDeck?: string[];
  hotkeysDisabled?: boolean;
  initialScreen?: "home" | "travel";
  backRef?: { current: (() => boolean) | null };
  onSideChange: (side: Side) => void;
  onStart: (side: Side, deck: string[]) => void;
  onOpenRules: () => void;
  onStartTravelBattle?: (side: Side, deck: string[], nodeId: string) => void;
};

type MenuTab = "deck" | "bestiary" | "factions" | "rules" | "settings";
type MenuScreen = "home" | "book" | "travel";
type PowerBand = "all" | "1-3" | "4-6" | "7+";
type RowFilter = "all" | Row;
type CatalogSide = "all" | Side;

const MENU_TABS: readonly { id: MenuTab; label: string }[] = [
  { id: "deck", label: "Колода" },
  { id: "bestiary", label: "Бестиарий" },
  { id: "factions", label: "Фракции" },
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
  initialScreen = "home",
  backRef,
  onSideChange,
  onStart,
  onOpenRules,
  onStartTravelBattle,
}: GameMenuProps) {
  const [screen, setScreen] = useState<MenuScreen>("home");
  const screenRef = useRef<MenuScreen>("home");
  const travelInitRef = useRef(false);
  const bookReturnRef = useRef<"home" | "travel">("home");
  const [bookReturn, setBookReturn] = useState<"home" | "travel">("home");
  const profile = useSyncExternalStore(
    subscribeMenuProfile,
    getMenuProfileSnapshot,
    getMenuProfileServerSnapshot,
  );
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
  const [bestiaryId, setBestiaryId] = useState<string | null>(null);
  const flipperRef = useRef<HTMLDivElement>(null);
  const flippingRef = useRef(false);
  const flipCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!backRef) return;
    backRef.current = () => {
      const closeZoom = () => {
        if (!zoom) return false;
        setZoom(null);
        return true;
      };
      if (closeZoom()) return true;
      if (screenRef.current === "book") {
        setHoverCard(null);
        setFocusCard(null);
        const back = bookReturnRef.current === "travel" ? "travel" : "home";
        setScreen(back);
        screenRef.current = back;
        return true;
      }
      if (screenRef.current === "travel") {
        setScreen("home");
        screenRef.current = "home";
        return true;
      }
      return false;
    };
    return () => {
      backRef.current = null;
    };
  }, [backRef, zoom]);

  useEffect(() => {
    if (initialScreen !== "travel" || travelInitRef.current) return;
    travelInitRef.current = true;
    screenRef.current = "travel";
    setScreen("travel");
  }, [initialScreen]);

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

  useEffect(() => () => stopHeroVoice(), []);

  useEffect(
    () => () => {
      flipCleanupRef.current?.();
      flipCleanupRef.current = null;
    },
    [],
  );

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

  const bestiaryIndex = bestiaryCards.findIndex((c) => c.id === bestiaryId);
  const currentBestiary =
    bestiaryIndex >= 0 ? bestiaryCards[bestiaryIndex] : bestiaryCards[0];

  const goBestiary = (delta: number) => {
    if (!bestiaryCards.length) return;
    playPageFlipSound();
    const next =
      ((bestiaryIndex >= 0 ? bestiaryIndex : 0) +
        delta +
        bestiaryCards.length) %
      bestiaryCards.length;
    setBestiaryId(bestiaryCards[next].id);
  };

  const chooseSide = (next: Side) => {
    if (next === side) return;
    stopHeroVoice();
    setHoverCard(null);
    setFocusCard(null);
    setZoom(null);
    onSideChange(next);
    setDeck(defaultDeckIds(next));
  };

  const requestSide = (next: Side) => {
    if (next === side) return;
    const ok = window.confirm("Вы точно хотите перейти на эту сторону?");
    if (ok) chooseSide(next);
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
    const instantTabs =
      typeof window.matchMedia === "function" &&
      window.matchMedia(
        "(max-width: 760px), (hover: none), (pointer: coarse), (orientation: landscape) and (max-height: 520px)",
      ).matches;
    if (!flipper || reducedMotion || instantTabs) {
      setTab(next);
      return;
    }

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

  const changeProfile = (next: MenuProfile) => {
    saveMenuProfile(next);
  };

  const openBook = (nextTab: MenuTab) => {
    setHoverCard(null);
    setFocusCard(null);
    setZoom(null);
    const returnTo = screenRef.current === "travel" ? "travel" : "home";
    bookReturnRef.current = returnTo;
    setBookReturn(returnTo);
    screenRef.current = "book";
    setScreen("book");
    setTab(nextTab);
    setPendingTab(null);
  };

  const openTravel = () => {
    setHoverCard(null);
    setFocusCard(null);
    setZoom(null);
    screenRef.current = "travel";
    setScreen("travel");
  };

  const goHome = () => {
    stopHeroVoice();
    setHoverCard(null);
    setFocusCard(null);
    setZoom(null);
    screenRef.current = "home";
    setScreen("home");
  };

  const leaveBook = () => {
    if (bookReturnRef.current === "travel") {
      openTravel();
    } else {
      goHome();
    }
  };

  const startNewJourney = () => {
    resetTravelState();
    resetCollectionState();
  };

  const startTravelBattle = (nodeId: string) => {
    if (!onStartTravelBattle) return;
    onStartTravelBattle(side, deck, nodeId);
  };

  const buff = SIDE_BUFF_INFO[side];
  const activeTab = pendingTab ?? tab;
  const heroCountLabel = `${selectedHeroes}/${DECK_HERO_COUNT}`;
  const specialCountLabel = `${selectedSpecials}/${DECK_SPECIAL_COUNT}`;
  const searchPlaceholder =
    tab === "bestiary" ? "Поиск по бестиарию..." : "Поиск героя...";

  return (
    <main
      className={`game-page menu-page relative flex min-h-screen flex-col text-zinc-100 ${
        screen === "home"
          ? "menu-page--home"
          : screen === "travel"
            ? "menu-page--travel"
            : "menu-page--book"
      }`}
    >
      <TavernBackdrop />
      {screen === "home" ? (
        <MenuHome
          profile={profile}
          onProfileChange={changeProfile}
          onOpenBook={openBook}
          onOpenTravel={openTravel}
          onNewJourney={startNewJourney}
        />
      ) : screen === "travel" ? (
        <>
          <TravelMap
            profile={profile}
            side={side}
            deck={deck}
            onProfileChange={changeProfile}
            onOpenBook={openBook}
            onGoHome={goHome}
            onStartBattle={startTravelBattle}
          />
          <TravelMerchantShop
            profile={profile}
            onProfileChange={changeProfile}
          />
        </>
      ) : (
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

              <main
                className="book-page page-right"
                id="bookPage"
                role="tabpanel"
                aria-labelledby={`book-tab-${tab}`}
                aria-busy={pendingTab !== null}
                data-view={tab}
              >
                {tab === "deck" ? (
                  <div className="page-inner" data-view="deck">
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
                        </div>
                        <EconomyBookTools
                          profile={profile}
                          onProfileChange={changeProfile}
                        />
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
                              <span aria-hidden="true">
                                {ROW_INFO[row].icon}
                              </span>
                            </button>
                          ))}
                        </div>

                        <div
                          className="filter-group"
                          role="group"
                          aria-label="Сторона"
                        >
                          <span className="filter-label">Сторона</span>
                          {SIDES.map((id) => {
                            const active = side === id;
                            return (
                              <button
                                key={id}
                                type="button"
                                className={`chip chip--side chip--${id} ${active ? "is-active" : ""}`}
                                data-filter="side"
                                data-value={id}
                                aria-pressed={active}
                                onClick={() => requestSide(id)}
                              >
                                {SIDE_INFO[id].name}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </header>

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
                              <span className="pick-shade" aria-hidden="true" />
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
                                <span className="pick-media" aria-hidden="true">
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
                              ) : (
                                <span className="pick-sigil" aria-hidden="true">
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
                            </button>
                          );
                        })}
                      </div>
                    </section>
                  </div>
                ) : null}

                {tab === "bestiary" ? (
                  <div className="page-inner" data-view="bestiary">
                    <div className="bestiary-toolbar">
                      <div className="search-wrap">
                        <span className="search-icon" aria-hidden="true">
                          🔍
                        </span>
                        <input
                          className="search-input"
                          type="search"
                          value={search}
                          onChange={(event) => setSearch(event.target.value)}
                          placeholder="Поиск по бестиарию..."
                          aria-label="Поиск карт"
                        />
                      </div>
                      <div className="deck-counters">
                        <span
                          className="deck-counter deck-counter--done"
                          data-counter="bestiary"
                        >
                          Карт{" "}
                          <strong>
                            {bestiaryCards.length}/{CARDS.length}
                          </strong>
                        </span>
                      </div>
                      <EconomyBookTools
                        profile={profile}
                        onProfileChange={changeProfile}
                      />
                    </div>

                    {currentBestiary ? (
                      <BestiarySpread
                        card={currentBestiary}
                        onPrev={() => goBestiary(-1)}
                        onNext={() => goBestiary(1)}
                      />
                    ) : (
                      <div className="deck-empty">
                        <strong>Ничего не найдено</strong>
                        <span>
                          Попробуйте другое имя, силу, ряд или сторону.
                        </span>
                      </div>
                    )}
                  </div>
                ) : null}

                {tab === "factions" ? (
                  <div className="page-inner" data-view="factions">
                    <div className="faction-cards">
                      {SIDES.map((id) => (
                        <article
                          key={id}
                          className={`faction-card faction-card--${id}`}
                        >
                          <div className="faction-card-art">
                            <img
                              src={
                                id === "radiant"
                                  ? "/table/avatar-radiant.jpg"
                                  : "/table/avatar-dire.jpg"
                              }
                              alt=""
                              draggable={false}
                            />
                          </div>
                          <h2 className="faction-card-name">
                            {SIDE_INFO[id].name}{" "}
                            <span className="faction-card-latin">
                              {SIDE_INFO[id].latin}
                            </span>
                          </h2>
                          <h3 className="faction-card-buff">
                            {SIDE_BUFF_INFO[id].name}
                          </h3>
                          <p className="faction-card-text">
                            {SIDE_BUFF_INFO[id].text}
                          </p>
                          <p className="faction-card-lore">
                            {FACTION_LORE[id]}
                          </p>
                        </article>
                      ))}
                    </div>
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
                          <span
                            className="settings-note-icon"
                            aria-hidden="true"
                          >
                            {musicToggleText(musicEnabled)}
                          </span>
                          {musicEnabled ? "Включена" : "Выключена"}
                        </button>
                      </div>

                      <div className="settings-block">
                        <h3>Горячие клавиши</h3>
                        <ul className="settings-keys">
                          <li>
                            <kbd>Q</kbd> — предыдущая карта в бестиарии.
                          </li>
                          <li>
                            <kbd>E</kbd> — следующая карта в бестиарии.
                          </li>
                          <li>
                            <kbd>Esc</kbd> — закрыть крупный просмотр.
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
                <button
                  type="button"
                  className="btn-ghost book-home-btn"
                  onClick={leaveBook}
                >
                  <span aria-hidden="true">←</span>{" "}
                  {bookReturn === "travel" ? "К карте" : "Главное меню"}
                </button>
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
      )}
      {zoom ? <CardZoom card={zoom} onClose={() => setZoom(null)} /> : null}
    </main>
  );
}
