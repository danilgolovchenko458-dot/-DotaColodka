"use client";

/* eslint-disable @next/next/no-img-element -- иллюстрации героев — локальные статические JPEG из public/heroes, оптимизатор Next для них не нужен */

import { App } from "@capacitor/app";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { applyAiAction, chooseAiAction } from "../../game/ai";
import { KEYWORDS, bossById, bossForStyle } from "../../game/bosses";
import type { BossId, KeywordInfo } from "../../game/bosses";
import type { CardDef, Row, Side } from "../../game/cards";
import {
  ABILITY_INFO,
  ROWS,
  ROW_INFO,
  SIDE_BUFF_INFO,
  SIDE_INFO,
  SPECIAL_INFO,
  WEATHER_INFO,
  cardArt,
  cardById,
  cardIcon,
  cardRowLabel,
  cardRows,
  cardRule,
  weatherArt,
  weatherCardId,
  weatherName,
  weatherRule,
} from "../../game/cards";
import {
  MULLIGAN_LIMIT,
  applyMulligan,
  canPlayCard,
  createGame,
  isRowWeathered,
  otherSide,
  pass,
  playCard,
  playerPower,
  rowPower,
  startNextRound,
  unitPower,
} from "../../game/engine";
import type { GameState, PlayerState, Unit } from "../../game/engine";
import { isCardZoomHotkey, isEditableTarget } from "../../game/hotkeys";
import { readMenuProfile, saveMenuProfile } from "../../game/menu-profile";
import type { MenuDifficulty } from "../../game/menu-profile";
import {
  mergeBattleUpgrades,
  readCollection,
  refreshShopForProgress,
} from "../../game/economy";
import {
  getTravelNode,
  isBattleNode,
  readTravelState,
  resolveTravelBattle,
  saveTravelState,
  type TravelBattleResult,
} from "../../game/travel";
import { playHeroVoice, stopHeroVoice, warmHeroVoice } from "../../game/voice";
import { ease } from "../../lib/motion";
import { playSfx } from "../../lib/sfx";
import { useLiveBackgroundTheme } from "../background-theme";
import { liveThemeForSide } from "../LiveBackground";
import { CardZoom } from "./card-zoom";
import type { ZoomCard } from "./card-zoom";
import { GameMenu } from "./game-menu";
import { RulesList } from "./rules-list";
import { RowWeather, WeatherScene } from "./weather-scene";
import type { WeatherKind } from "./weather-scene";

const AI_DELAY_MS = 800;
// Муллиган: выбранные карты летят к колоде, затем из колоды выезжают новые.
const MULLIGAN_FLY_MS = 360;
const MULLIGAN_DRAW_MS = 460;
const MULLIGAN_DRAW_STAGGER_MS = 45;

type MulliganStage = "leaving" | "in";

type MulliganLeave = { x: number; y: number; rot: number };
type MulliganEnter = { x: number; y: number; rot: number; delay: number };

type MulliganSwapPlan = {
  next: GameState;
  leaving: Record<string, MulliganLeave>;
  kept: Record<string, number>;
  fresh: Record<string, MulliganEnter>;
};

type MulliganCardMotion = {
  state: "leaving" | "kept" | "fresh";
  style: CSSProperties;
};

type LayoutBox = { left: number; top: number; width: number; height: number };

/** Прямоугольник элемента без учёта transform: подъём и наклон выбранной карты не сбивают замер. */
function layoutBox(element: HTMLElement): LayoutBox {
  const parent = element.offsetParent as HTMLElement | null;
  if (!parent) {
    const rect = element.getBoundingClientRect();
    return {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
    };
  }
  const rect = parent.getBoundingClientRect();
  return {
    left: rect.left + parent.clientLeft + element.offsetLeft,
    top: rect.top + parent.clientTop + element.offsetTop,
    width: element.offsetWidth,
    height: element.offsetHeight,
  };
}

/**
 * Считает замену карт один раз и замеряет сетку `.mulligan-fan` и колоду
 * `.pile--deck.pile--<сторона> .pile-stack`: выбранные карты летят к колоде,
 * оставшиеся сдвигаются на освободившиеся колонки, новые выезжают из колоды.
 */
function planMulliganSwap(
  overlay: HTMLElement | null,
  game: GameState,
  playerSide: Side,
  selected: string[],
  rng: () => number = Math.random,
): MulliganSwapPlan | null {
  const next = applyMulligan(game, playerSide, selected, rng);
  if (next === game) return null;

  const hand = game.players[playerSide].hand;
  const nextHand = next.players[playerSide].hand;
  const chosen = new Set(selected);
  const keptUnits = hand.filter((unit) => !chosen.has(unit.uid));
  const keptUids = new Set(keptUnits.map((unit) => unit.uid));
  const finalIndex = new Map(keptUnits.map((unit, index) => [unit.uid, index]));

  const boxes = new Map<string, LayoutBox>();
  if (overlay) {
    for (const slot of overlay.querySelectorAll<HTMLElement>(
      ".mulligan-fan .hand-slot",
    )) {
      const uid = slot.dataset.uid;
      if (uid) boxes.set(uid, layoutBox(slot));
    }
  }
  const orderedBoxes = hand
    .map((unit) => boxes.get(unit.uid))
    .filter((box): box is LayoutBox => Boolean(box));
  const first = orderedBoxes[0];
  const second = orderedBoxes[1];
  const columnStep = first && second ? second.left - first.left : 0;
  const firstCx = first ? first.left + first.width / 2 : 0;
  const rowCy = first ? first.top + first.height / 2 : 0;
  const columnCx = (column: number) => firstCx + column * columnStep;

  const doc =
    overlay?.ownerDocument ??
    (typeof document !== "undefined" ? document : null);
  const deck =
    doc?.querySelector<HTMLElement>(
      `.pile--deck.pile--${playerSide} .pile-stack`,
    ) ?? null;
  const deckRect = deck?.getBoundingClientRect();
  const overlayRect = overlay?.getBoundingClientRect();
  const deckCx = deckRect
    ? deckRect.left + deckRect.width / 2
    : overlayRect
      ? overlayRect.left + overlayRect.width / 2
      : firstCx;
  const deckCy = deckRect
    ? deckRect.top + deckRect.height / 2
    : overlayRect
      ? overlayRect.top + overlayRect.height + 48
      : rowCy;

  const mid = (hand.length - 1) / 2;
  const leaving: Record<string, MulliganLeave> = {};
  const kept: Record<string, number> = {};
  const fresh: Record<string, MulliganEnter> = {};

  hand.forEach((unit, index) => {
    const box = boxes.get(unit.uid);
    const cx = box ? box.left + box.width / 2 : columnCx(index);
    const cy = box ? box.top + box.height / 2 : rowCy;
    if (chosen.has(unit.uid)) {
      leaving[unit.uid] = {
        x: Math.round(deckCx - cx),
        y: Math.round(deckCy - cy),
        rot: Math.round((index - mid) * 3),
      };
      return;
    }
    const target = finalIndex.get(unit.uid) ?? index;
    kept[unit.uid] = Math.round((target - index) * columnStep);
  });

  nextHand.forEach((unit, index) => {
    if (keptUids.has(unit.uid)) return;
    fresh[unit.uid] = {
      x: Math.round(deckCx - columnCx(index)),
      y: Math.round(deckCy - rowCy),
      rot: Math.round((index - mid) * 3),
      delay: Object.keys(fresh).length * MULLIGAN_DRAW_STAGGER_MS,
    };
  });

  return { next, leaving, kept, fresh };
}

/** Превращает план обмена в CSS-переменные слота для текущего этапа анимации. */
function buildMulliganMotion(
  hand: Unit[],
  displayHand: Unit[],
  plan: MulliganSwapPlan | null,
  stage: MulliganStage | undefined,
): Record<string, MulliganCardMotion> {
  const motion: Record<string, MulliganCardMotion> = {};
  if (!plan || !stage) return motion;

  if (stage === "leaving") {
    for (const unit of hand) {
      const leave = plan.leaving[unit.uid];
      if (leave) {
        motion[unit.uid] = {
          state: "leaving",
          style: {
            "--fly-x": `${leave.x}px`,
            "--fly-y": `${leave.y}px`,
            "--fly-rot": `${leave.rot}deg`,
          } as CSSProperties,
        };
        continue;
      }
      motion[unit.uid] = {
        state: "kept",
        style: {
          "--shift-x": `${plan.kept[unit.uid] ?? 0}px`,
        } as CSSProperties,
      };
    }
    return motion;
  }

  for (const unit of displayHand) {
    if (plan.kept[unit.uid] !== undefined) {
      motion[unit.uid] = {
        state: "kept",
        style: { "--shift-x": "0px" } as CSSProperties,
      };
      continue;
    }
    const enter = plan.fresh[unit.uid];
    if (enter) {
      motion[unit.uid] = {
        state: "fresh",
        style: {
          "--enter-x": `${enter.x}px`,
          "--enter-y": `${enter.y}px`,
          "--enter-rot": `${enter.rot}deg`,
          "--enter-delay": `${enter.delay}ms`,
        } as CSSProperties,
      };
    }
  }
  return motion;
}

// Нижние иконки карт в духе Gwent: ряд слева, способность рядом справа.
// «Осада» пока не входит в Row и ростер, но значок готов для будущего ряда.
const ROW_ICONS: Record<Row | "siege", string> = {
  melee: "⚔",
  ranged: "🏹",
  siege: "🏰",
};

type MatchSetup = {
  side: Side;
  deck: string[];
  bossId: BossId;
  difficulty: MenuDifficulty;
  travelNodeId?: string;
  upgrades?: Record<string, number>;
};
type Target = { owner: Side | "any"; rows: Row[] };

function handZoom(unit: Unit): ZoomCard {
  return {
    defId: unit.defId,
    power: unit.power,
    origin: "hand",
  };
}

function playTarget(unit: Unit, playerSide: Side): Target | null {
  const def = cardById(unit.defId);
  switch (def.kind) {
    case "hero": {
      const rows = cardRows(def);
      if (rows.length === 0) return null;
      return {
        owner: unit.ability === "spy" ? otherSide(playerSide) : playerSide,
        rows,
      };
    }
    case "weather":
      return def.row ? { owner: "any", rows: [def.row] } : null;
    case "clear":
      return null;
  }
}

function targetsOnSide(target: Target | null, side: Side): Row[] {
  if (!target) return [];
  if (target.owner !== "any" && target.owner !== side) return [];
  return target.rows;
}

function hintFor(unit: Unit, playerSide: Side): string {
  const def = cardById(unit.defId);
  const rowName = cardRowLabel(def);
  const enemySide = otherSide(playerSide);
  switch (def.kind) {
    case "hero":
      return unit.ability === "spy"
        ? `«${def.name}» → кликните по ряду «${rowName}» на стороне ${SIDE_INFO[enemySide].genitive}`
        : `«${def.name}» → кликните по ряду «${rowName}» на своём поле`;
    case "weather":
      return def.row
        ? `«${def.name}» → кликните по ряду «${rowName}» на любом поле`
        : `«${def.name}» разыгрывается сразу по клику на карту`;
    case "clear":
      return `«${def.name}» разыгрывается сразу по клику на карту`;
  }
}

function winsLine(game: GameState): string {
  const radiant = game.players.radiant.roundWins;
  const dire = game.players.dire.roundWins;
  return `Счёт раундов: Свет ${radiant} : ${dire} Тьма`;
}

function powerLine(game: GameState): string {
  return `Свет ${playerPower(game, "radiant")} : ${playerPower(game, "dire")} Тьма`;
}

export function GameBoard() {
  const [setup, setSetup] = useState<MatchSetup | null>(null);
  const [game, setGame] = useState<GameState | null>(null);
  const [matchId, setMatchId] = useState(0);
  const [menuSide, setMenuSide] = useState<Side>("radiant");
  const [selected, setSelected] = useState<string | null>(null);
  const [mulliganSelected, setMulliganSelected] = useState<string[]>([]);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [hoverCard, setHoverCard] = useState<ZoomCard | null>(null);
  const [focusCard, setFocusCard] = useState<ZoomCard | null>(null);
  const [zoom, setZoom] = useState<ZoomCard | null>(null);
  const [menuResume, setMenuResume] = useState<"home" | "travel">("home");
  const [travelReport, setTravelReport] = useState<string | null>(null);
  const travelResolvedRef = useRef<string | null>(null);
  const shopRefreshedRef = useRef<string | null>(null);

  const playerSide: Side = setup?.side ?? "radiant";
  const enemySide = otherSide(playerSide);
  const activeSide: Side = game && setup ? setup.side : menuSide;
  useLiveBackgroundTheme(liveThemeForSide(activeSide));

  useEffect(() => {
    if (!game || game.phase !== "playing" || game.turn !== enemySide) return;
    const timer = window.setTimeout(() => {
      setGame((current) => {
        if (
          !current ||
          current.phase !== "playing" ||
          current.turn !== enemySide
        ) {
          return current;
        }
        const action = chooseAiAction(current, enemySide);
        if (!action) return current;
        return applyAiAction(current, enemySide, action);
      });
    }, AI_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [game, enemySide]);

  const selectedUnit = useMemo(
    () =>
      game?.players[playerSide].hand.find((unit) => unit.uid === selected) ??
      null,
    [game, selected, playerSide],
  );
  const selectedZoom = selectedUnit ? handZoom(selectedUnit) : null;
  const zoomCandidate = hoverCard ?? focusCard ?? selectedZoom;

  const handVoiceKey =
    game && setup
      ? game.players[setup.side].hand.map((unit) => unit.defId).join(",")
      : "";
  useEffect(() => {
    if (!handVoiceKey) return;
    for (const id of handVoiceKey.split(",")) warmHeroVoice(id);
  }, [handVoiceKey]);

  useEffect(() => {
    if (!setup || !game) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (zoom) setZoom(null);
        return;
      }
      if (
        rulesOpen ||
        game.phase !== "playing" ||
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
      const candidate =
        hoverCard ??
        focusCard ??
        (selectedUnit ? handZoom(selectedUnit) : null);
      if (candidate) setZoom(candidate);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setup, game, rulesOpen, zoom, hoverCard, focusCard, selectedUnit]);

  useEffect(
    () => () => {
      stopHeroVoice();
    },
    [],
  );
  useEffect(() => {
    if (game && game.phase !== "playing") stopHeroVoice();
  }, [game]);

  const startMatch = (side: Side, deck: string[]) => {
    playSfx("draw");
    stopHeroVoice();
    const profile = readMenuProfile();
    const boss = bossForStyle(profile.style);
    const difficulty = profile.difficulty;
    const upgrades = mergeBattleUpgrades(undefined, readCollection(), deck);
    setSetup({ side, deck, bossId: boss.id, difficulty, upgrades });
    setGame(
      createGame(Math.random, {
        playerSide: side,
        playerDeck: deck,
        bossId: boss.id,
        difficulty,
        upgrades,
      }),
    );
    setMatchId((id) => id + 1);
    setSelected(null);
    setMulliganSelected([]);
    setRulesOpen(false);
    setHoverCard(null);
    setFocusCard(null);
    setZoom(null);
    setMenuResume("home");
    setTravelReport(null);
  };

  const startTravelMatch = (side: Side, deck: string[], nodeId: string) => {
    const node = getTravelNode(nodeId);
    if (!node || !isBattleNode(node)) return;
    playSfx("draw");
    stopHeroVoice();
    const profile = readMenuProfile();
    const travel = readTravelState();
    const boss = node.bossId
      ? bossById(node.bossId)
      : bossForStyle(profile.style);
    const difficulty = profile.difficulty;
    const upgrades = travel.upgrades;
    const mergedUpgrades = mergeBattleUpgrades(
      upgrades,
      readCollection(),
      deck,
    );
    setSetup({
      side,
      deck,
      bossId: boss.id,
      difficulty,
      travelNodeId: nodeId,
      upgrades: mergedUpgrades,
    });
    setGame(
      createGame(Math.random, {
        playerSide: side,
        playerDeck: deck,
        bossId: boss.id,
        difficulty,
        upgrades: mergedUpgrades,
      }),
    );
    setMatchId((id) => id + 1);
    setSelected(null);
    setMulliganSelected([]);
    setRulesOpen(false);
    setHoverCard(null);
    setFocusCard(null);
    setZoom(null);
    setMenuResume("home");
    setTravelReport(null);
  };

  const rematch = () => {
    if (!setup) return;
    playSfx("draw");
    stopHeroVoice();
    setGame(
      createGame(Math.random, {
        playerSide: setup.side,
        playerDeck: setup.deck,
        bossId: setup.bossId,
        difficulty: setup.difficulty,
        upgrades: setup.upgrades,
      }),
    );
    setMatchId((id) => id + 1);
    setSelected(null);
    setMulliganSelected([]);
    setHoverCard(null);
    setFocusCard(null);
    setZoom(null);
    setTravelReport(null);
  };

  const backToMenu = () => {
    stopHeroVoice();
    setMenuResume(setup?.travelNodeId ? "travel" : "home");
    setGame(null);
    setSelected(null);
    setMulliganSelected([]);
    setRulesOpen(false);
    setHoverCard(null);
    setFocusCard(null);
    setZoom(null);
  };

  useEffect(() => {
    if (!game || game.phase !== "gameOver" || !setup?.travelNodeId) return;
    const key = `${matchId}:${setup.travelNodeId}`;
    if (travelResolvedRef.current === key) return;
    travelResolvedRef.current = key;
    const result: TravelBattleResult =
      game.winner === "draw"
        ? "draw"
        : game.winner === setup.side
          ? "victory"
          : "defeat";
    const resolved = resolveTravelBattle(
      readTravelState(),
      setup.travelNodeId,
      result,
      readMenuProfile(),
    );
    if (resolved.ok) {
      saveTravelState(resolved.state);
      saveMenuProfile(resolved.profile);
    }
    setTravelReport(resolved.message);
  }, [game, setup, matchId]);

  useEffect(() => {
    if (!game || game.phase !== "gameOver") return;
    const key = `${matchId}`;
    if (shopRefreshedRef.current === key) return;
    shopRefreshedRef.current = key;
    refreshShopForProgress();
  }, [game, matchId]);

  const menuBackRef = useRef<(() => boolean) | null>(null);
  const backActionRef = useRef<() => void>(() => {});
  useEffect(() => {
    backActionRef.current = () => {
      if (menuBackRef.current?.()) return;
      if (zoom) {
        setZoom(null);
        return;
      }
      if (mulliganSelected.length > 0) {
        stopHeroVoice();
        setMulliganSelected([]);
        setHoverCard(null);
        setFocusCard(null);
        return;
      }
      if (selected) {
        stopHeroVoice();
        setSelected(null);
        setHoverCard(null);
        setFocusCard(null);
        return;
      }
      if (rulesOpen) {
        setRulesOpen(false);
        return;
      }
      if (setup && game) {
        backToMenu();
        return;
      }
      void App.exitApp();
    };
  });

  useEffect(() => {
    let disposed = false;
    let remove: (() => Promise<void>) | undefined;
    void App.addListener("backButton", () => backActionRef.current()).then(
      (handle) => {
        if (disposed) void handle.remove();
        else remove = () => handle.remove();
      },
    );
    return () => {
      disposed = true;
      if (remove) void remove();
    };
  }, []);

  if (!setup || !game) {
    return (
      <>
        <GameMenu
          side={menuSide}
          initialDeck={setup?.side === menuSide ? setup.deck : undefined}
          hotkeysDisabled={rulesOpen}
          initialScreen={menuResume}
          backRef={menuBackRef}
          onSideChange={setMenuSide}
          onStart={startMatch}
          onOpenRules={() => setRulesOpen(true)}
          onStartTravelBattle={startTravelMatch}
        />
        {rulesOpen ? (
          <RulesOverlay onClose={() => setRulesOpen(false)} />
        ) : null}
      </>
    );
  }

  const me = game.players[playerSide];
  const enemy = game.players[enemySide];
  const canAct =
    game.phase === "playing" && game.turn === playerSide && !me.passed;
  const myTurn = canAct;

  const handleSelect = (uid: string) => {
    if (!canAct) return;
    const unit = me.hand.find((item) => item.uid === uid);
    if (!unit) return;
    const def = cardById(unit.defId);

    if (selected !== uid) playSfx("grab");

    if (def.kind === "clear" || (def.kind === "weather" && !def.row)) {
      if (!canPlayCard(game, playerSide, uid)) return;
      const next = playCard(game, playerSide, uid);
      if (next !== game) {
        playSfx("drop");
        stopHeroVoice();
        setGame(next);
        setSelected(null);
        setHoverCard(null);
        setFocusCard(null);
      }
      return;
    }
    if (selected === uid) {
      stopHeroVoice();
      setSelected(null);
      return;
    }
    setSelected(uid);
    if (def.kind === "hero") playHeroVoice(def.id);
    else stopHeroVoice();
  };

  const handleRowClick = (owner: Side, row: Row) => {
    if (!game || !selectedUnit || !selected) return;
    if (
      !targetsOnSide(playTarget(selectedUnit, playerSide), owner).includes(row)
    )
      return;
    if (!canPlayCard(game, playerSide, selected)) return;
    const next = playCard(game, playerSide, selected, row);
    if (next === game) return;
    playSfx("drop");
    stopHeroVoice();
    setGame(next);
    setSelected(null);
    setHoverCard(null);
    setFocusCard(null);
  };

  const handlePass = () => {
    if (!game || !myTurn) return;
    playSfx("pass");
    stopHeroVoice();
    setGame(pass(game, playerSide));
    setSelected(null);
    setHoverCard(null);
    setFocusCard(null);
  };

  const handleNextRound = () => {
    if (!game || game.phase !== "roundEnd") return;
    stopHeroVoice();
    setGame(startNextRound(game));
    setSelected(null);
    setHoverCard(null);
    setFocusCard(null);
  };

  const finishMulligan = (next: GameState) => {
    if (!game || game.phase !== "mulligan") return;
    stopHeroVoice();
    setGame(next);
    setMulliganSelected([]);
    setSelected(null);
    setHoverCard(null);
    setFocusCard(null);
  };

  const toggleMulliganCard = (uid: string) => {
    if (!game || game.phase !== "mulligan") return;
    if (!me.hand.some((unit) => unit.uid === uid)) return;
    setMulliganSelected((current) => {
      if (current.includes(uid)) {
        return current.filter((id) => id !== uid);
      }
      if (current.length >= MULLIGAN_LIMIT) return current;
      return [...current, uid];
    });
  };

  const openZoom = () => {
    if (game.phase !== "playing" || !zoomCandidate) return;
    setZoom(zoomCandidate);
  };

  const lastLog = game.log[game.log.length - 1];
  const hint = selectedUnit ? hintFor(selectedUnit, playerSide) : "";
  const target = selectedUnit ? playTarget(selectedUnit, playerSide) : null;
  const winnerInfo =
    game.winner && game.winner !== "draw" ? SIDE_INFO[game.winner] : null;

  const status =
    game.phase === "mulligan"
      ? "Замена карт"
      : game.phase === "roundEnd"
        ? "Раунд завершён"
        : game.phase === "gameOver"
          ? "Матч завершён"
          : game.turn === enemySide
            ? `Ход ${SIDE_INFO[game.turn].genitive}…`
            : me.passed
              ? `Вы спасовали — ${SIDE_INFO[enemySide].name} продолжает`
              : enemy.passed
                ? `${SIDE_INFO[enemySide].name}: пас — ваш ход`
                : "Ваш ход";

  return (
    <main className="game-page game-page--battle relative flex min-h-screen flex-col text-zinc-100">
      <header className="relative z-10 flex items-center justify-between gap-3 px-4 py-3 md:px-8">
        <Link href="/" className="game-title">
          Game 1 <span className="game-title-sub">· карточная партия</span>
        </Link>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="btn-ghost"
            onClick={() => setRulesOpen(true)}
          >
            Правила
          </button>
          <button type="button" className="btn-ghost" onClick={rematch}>
            Заново
          </button>
          <button
            type="button"
            className="btn-close"
            onClick={backToMenu}
            aria-label="В меню"
            title="В меню"
          >
            ×
          </button>
        </div>
      </header>

      <div className="battle-wrap relative z-10 mx-auto flex w-full max-w-[82rem] flex-1 flex-col px-2 pb-1 md:px-4">
        <section className="battle-table" aria-label="Стол партии">
          <TableShell />
          <TableHalf
            side={enemySide}
            game={game}
            top
            targeting={Boolean(target)}
            targetRows={targetsOnSide(target, enemySide)}
            onRowClick={handleRowClick}
            onHoverCard={setHoverCard}
            onFocusCard={setFocusCard}
          />

          <div className="center-strip">
            <div className="min-w-0">
              <div className="round-label">
                Раунд {game.round} <span className="opacity-50">из 3</span>
              </div>
              <div className="round-status">{status}</div>
            </div>
            <div className="center-hint" aria-live="polite">
              {hint ? (
                <span className="text-amber-200">{hint}</span>
              ) : (
                <span className="text-zinc-400">{lastLog?.text ?? ""}</span>
              )}
            </div>
            <div className="center-actions">
              <button
                type="button"
                className="btn-zoom"
                onClick={openZoom}
                disabled={game.phase !== "playing" || !zoomCandidate}
                title="Посмотреть карту крупно"
              >
                🔍 Осмотр
              </button>
              <button
                type="button"
                className="btn-pass"
                onClick={handlePass}
                disabled={!myTurn}
              >
                Пас
              </button>
            </div>
          </div>

          <TableHalf
            side={playerSide}
            game={game}
            isPlayer
            targeting={Boolean(target)}
            targetRows={targetsOnSide(target, playerSide)}
            onRowClick={handleRowClick}
            onHoverCard={setHoverCard}
            onFocusCard={setFocusCard}
          />
        </section>
      </div>

      {game.phase === "mulligan" ? (
        <MulliganOverlay
          key={matchId}
          game={game}
          playerSide={playerSide}
          selected={mulliganSelected}
          onToggle={toggleMulliganCard}
          onFinish={finishMulligan}
          onHoverCard={setHoverCard}
          onFocusCard={setFocusCard}
        />
      ) : (
        <HandFan
          hand={me.hand}
          canAct={canAct}
          selected={selected}
          onSelect={handleSelect}
          onHoverCard={setHoverCard}
          onFocusCard={setFocusCard}
        />
      )}

      {game.phase === "roundEnd" ? (
        <Overlay>
          <p className="overlay-kicker">Раунд {game.round} завершён</p>
          <h2 className="overlay-title">
            {game.roundWinner === "radiant"
              ? "Раунд за Светом!"
              : game.roundWinner === "dire"
                ? "Раунд за Тьмой!"
                : "Ничья в раунде"}
          </h2>
          <p className="overlay-score">{powerLine(game)}</p>
          <p className="overlay-line">{winsLine(game)}</p>
          <button
            type="button"
            className="btn-primary mt-5"
            onClick={handleNextRound}
          >
            Следующий раунд →
          </button>
        </Overlay>
      ) : null}

      {game.phase === "gameOver" ? (
        <Overlay>
          <p className="overlay-kicker">Матч завершён</p>
          <h2 className="overlay-title">
            {winnerInfo ? `Победа ${winnerInfo.genitive}!` : "Ничья"}
          </h2>
          <p className="overlay-score">{winsLine(game)}</p>
          <p className="overlay-line">
            {game.winner === playerSide
              ? `${SIDE_INFO[enemySide].name} признаёт поражение. Ещё партию?`
              : game.winner === enemySide
                ? `На этот раз ${SIDE_INFO[enemySide].name} берёт верх. Отыграйся!`
                : "Никто не уступил. Ещё партию?"}
          </p>
          {setup?.travelNodeId && travelReport ? (
            <p className="overlay-line overlay-travel-report" role="status">
              {travelReport}
            </p>
          ) : null}
          <div className="overlay-actions">
            <button type="button" className="btn-primary" onClick={rematch}>
              Реванш
            </button>
            <button type="button" className="btn-ghost" onClick={backToMenu}>
              {setup?.travelNodeId ? "К карте" : "В меню"}
            </button>
          </div>
        </Overlay>
      ) : null}

      {rulesOpen ? <RulesOverlay onClose={() => setRulesOpen(false)} /> : null}
      {zoom ? <CardZoom card={zoom} onClose={() => setZoom(null)} /> : null}
    </main>
  );
}

function TableShell() {
  return <div className="table-frame" aria-hidden="true" />;
}

function Crystals({ wins }: { wins: number }) {
  return (
    <div
      className="crystals flex items-center gap-1.5"
      aria-label={`Кристаллы раундов: ${wins} из 2`}
    >
      {[0, 1].map((index) => (
        <span
          key={index}
          className={index < wins ? "crystal crystal--on" : "crystal"}
        />
      ))}
    </div>
  );
}

function BoardRowWave({ trigger }: { trigger: number }) {
  return (
    <AnimatePresence>
      {trigger > 0 ? (
        <motion.span
          key={trigger}
          className="row-land-wave"
          initial={{ x: "-100%", opacity: 0.35 }}
          animate={{ x: "100%", opacity: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35, ease: ease.out }}
        />
      ) : null}
    </AnimatePresence>
  );
}

function TableHalf({
  side,
  game,
  targeting = false,
  targetRows,
  onRowClick,
  onHoverCard,
  onFocusCard,
  top = false,
  isPlayer = false,
}: {
  side: Side;
  game: GameState;
  targeting?: boolean;
  targetRows: Row[];
  onRowClick: (owner: Side, row: Row) => void;
  onHoverCard: (card: ZoomCard | null) => void;
  onFocusCard: (card: ZoomCard | null) => void;
  top?: boolean;
  isPlayer?: boolean;
}) {
  const player = game.players[side];
  const info = SIDE_INFO[side];
  const active = game.phase === "playing" && game.turn === side;
  const rows = top ? [...ROWS].reverse() : ROWS;

  return (
    <section
      className={`table-half table-half--${side} ${active ? "table-half--active" : ""}`}
      aria-label={`Поле: ${info.name}`}
      data-side={side}
    >
      <div className="table-side">
        <PlayerCard
          side={side}
          player={player}
          game={game}
          isPlayer={isPlayer}
        />
        <div className="table-side-bottom">
          <LeaderCard side={side} />
          <WeatherSlot side={side} game={game} />
        </div>
      </div>

      <div
        className="table-rows"
        role="group"
        aria-label={`Ряды: ${info.name}`}
      >
        {rows.map((row) => {
          const units = player.board[row];
          const isTarget = targetRows.includes(row);
          const weatherHere = game.weather[row];
          const weatherSource = weatherHere
            ? (game.weatherBy[row] ?? null)
            : null;
          const weatherCard = weatherHere
            ? (game.weatherCard[row] ?? null)
            : null;
          const weatherKind: WeatherKind | undefined =
            weatherCard === "radiant-rain" || weatherCard === "dire-rain"
              ? "rain"
              : undefined;
          const frozen = isRowWeathered(game, side, row);
          const rowTotal = rowPower(game, side, row);
          const rowClass = [
            "board-row",
            `board-row--${row}`,
            isTarget ? "board-row--target" : "",
            targeting && !isTarget ? "board-row--invalid" : "",
            frozen ? "board-row--weather" : "",
          ]
            .filter(Boolean)
            .join(" ");
          return (
            <div
              key={row}
              className={rowClass}
              data-row={row}
              data-owner={side}
              data-count={units.length}
              data-icon={ROW_INFO[row].icon}
              onClick={isTarget ? () => onRowClick(side, row) : undefined}
              onKeyDown={
                isTarget
                  ? (event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onRowClick(side, row);
                      }
                    }
                  : undefined
              }
              role={isTarget ? "button" : undefined}
              tabIndex={isTarget ? 0 : undefined}
              aria-label={
                isTarget
                  ? `Положить карту в ряд «${ROW_INFO[row].name}»`
                  : undefined
              }
              style={isTarget ? { cursor: "pointer" } : undefined}
            >
              <div className="row-plank">
                <BoardRowWave trigger={units.length} />
                <span className="row-bg" aria-hidden="true" />
                <span
                  className="row-score"
                  title={`Сила ряда «${ROW_INFO[row].name}»: ${rowTotal}`}
                  aria-label={`Сила ряда «${ROW_INFO[row].name}»: ${rowTotal}`}
                >
                  {rowTotal}
                </span>
                <div className="row-emblem">
                  <span className="row-icon" aria-hidden="true">
                    {ROW_INFO[row].icon}
                  </span>
                  <span className="row-name">{ROW_INFO[row].name}</span>
                  {weatherHere ? (
                    <span className="row-effects">
                      <span
                        className="row-badge row-badge--weather"
                        title={`Погода: ${weatherName(row, weatherSource, weatherCard)} — ${weatherRule(row, weatherSource, weatherCard)}`}
                      >
                        <span aria-hidden="true">{WEATHER_INFO[row].icon}</span>
                      </span>
                    </span>
                  ) : null}
                </div>
                <div className="row-units">
                  {units.map((unit) => (
                    <BoardUnit
                      key={unit.uid}
                      unit={unit}
                      owner={side}
                      power={unitPower(game, side, unit)}
                      frozen={frozen}
                      onHoverCard={onHoverCard}
                      onFocusCard={onFocusCard}
                    />
                  ))}
                </div>
                {frozen ? (
                  <RowWeather
                    row={row}
                    source={weatherSource}
                    kind={weatherKind}
                  />
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      <PileGroup side={side} player={player} />
    </section>
  );
}

function LeaderCard({ side }: { side: Side }) {
  const info = SIDE_INFO[side];
  const buff = SIDE_BUFF_INFO[side];
  const label = `Лидер ${info.name}: «${buff.name}» — ${buff.text}`;
  return (
    <div
      className={`leader-card leader-card--${side}`}
      title={label}
      aria-label={label}
    >
      <span className="leader-art" aria-hidden="true">
        <img
          className="leader-face"
          src={
            side === "radiant"
              ? "/table/avatar-radiant.jpg"
              : "/table/avatar-dire.jpg"
          }
          alt=""
          draggable={false}
        />
        <span className="leader-art-fade" aria-hidden="true" />
      </span>
      <span className="leader-body">
        <span className="leader-kicker">Лидер</span>
        <span className="leader-name">{buff.name}</span>
        <span className="leader-text">{buff.short}</span>
      </span>
    </div>
  );
}

/** Все активные погодные карты — лежат рядом с лидером, пока активны (как в Gwent). */
function WeatherSlot({ side, game }: { side: Side; game: GameState }) {
  // Собираем все активные погоды (уникальные по id карты)
  const seen = new Set<string>();
  const active: { id: string; row: Row; source: Side | null }[] = [];
  for (const row of ROWS) {
    if (!game.weather[row]) continue;
    const id = game.weatherCard[row];
    if (id && !seen.has(id)) {
      seen.add(id);
      active.push({ id, row, source: game.weatherBy[row] ?? null });
    }
  }

  if (active.length === 0) {
    return <div className="weather-slot-empty" aria-hidden="true" />;
  }

  return (
    <div
      className={`weather-leader-stack weather-leader-stack--${side}`}
      aria-label={`Погода стороны ${SIDE_INFO[side].name}`}
    >
      {active.map(({ id, row, source }) => {
        const def = cardById(id);
        // арт: сначала по id карты, потом по строке+источнику (как файлы в public/weather)
        const art =
          weatherArt(id) ??
          (source
            ? `/weather/${weatherCardId(row, source)}-full.jpeg`
            : null) ??
          `/weather/${weatherCardId(row, side)}-full.jpeg`;
        return (
          <div
            key={id}
            className={`weather-leader-card weather-leader-card--${side}`}
            title={`Погода: ${def.name} — ${cardRule(def)}`}
            aria-label={`Погода: ${def.name}`}
          >
            <span className="leader-art" aria-hidden="true">
              <img className="leader-face" src={art} alt="" draggable={false} />
              <span className="leader-art-fade" aria-hidden="true" />
            </span>
            <span className="leader-body">
              <span className="leader-kicker">Погода</span>
              <span className="leader-name">{def.name}</span>
              <span className="leader-text">{cardRule(def)}</span>
            </span>
          </div>
        );
      })}
    </div>
  );
}

function PlayerCard({
  side,
  player,
  game,
  isPlayer,
}: {
  side: Side;
  player: PlayerState;
  game: GameState;
  isPlayer: boolean;
}) {
  const info = SIDE_INFO[side];
  const active = game.phase === "playing" && game.turn === side;
  const passed = player.passed && game.phase === "playing";
  const status = passed ? "Пас" : active ? "Ход" : "Ждёт";
  const statusClass = passed
    ? "table-status--pass"
    : active
      ? "table-status--active"
      : "";
  const boss = game.boss && game.boss.side === side ? game.boss : null;
  const bossConfig = boss ? bossById(boss.id) : null;
  const gaugeRatio =
    boss && boss.maxGauge > 0
      ? Math.min(1, Math.max(0, boss.gauge / boss.maxGauge))
      : 0;

  return (
    <div
      className={`table-player table-player--${side} ${active ? "table-player--active" : ""}`}
    >
      <div className="table-player-main">
        <div className="table-player-id">
          <span className="table-emblem" aria-hidden="true">
            <img
              className="table-avatar"
              src={
                side === "radiant"
                  ? "/table/avatar-radiant.jpg"
                  : "/table/avatar-dire.jpg"
              }
              alt=""
              draggable={false}
            />
          </span>
          <span className="table-player-name">
            <span className="side-name">{info.name}</span>
            <span className="table-player-sub">
              <span className="side-latin">{info.latin}</span>
              <span
                className={`side-tag ${isPlayer ? "side-tag--you" : ""}`}
                title={isPlayer ? "Ваша сторона" : "Соперник — бот"}
              >
                {isPlayer ? "вы" : "соперник"}
              </span>
            </span>
          </span>
        </div>
        <div className="table-player-tags">
          <span className={`table-status ${statusClass}`}>{status}</span>
        </div>
        <div className="table-player-meta">
          <span
            className="table-hand-count"
            title={`Карт в руке: ${player.hand.length}`}
          >
            <span className="table-hand-num">{player.hand.length}</span>
            <span className="table-hand-label">в руке</span>
          </span>
          <Crystals wins={player.roundWins} />
        </div>
      </div>
      <div
        className="table-score"
        title="Сумма сил на поле"
        aria-label={`Общая сила: ${playerPower(game, side)}`}
      >
        <span className="table-score-num">{playerPower(game, side)}</span>
        <span className="table-score-label">сила</span>
      </div>
      {boss && bossConfig ? (
        <div
          className="boss-panel"
          title={`Босс ${bossConfig.name} «${bossConfig.title}» · ${bossConfig.passive.name}: ${bossConfig.passive.text} · ${bossConfig.ultimate.name}: ${bossConfig.ultimate.text}`}
        >
          <span className="boss-portrait" aria-hidden="true">
            <img
              className="boss-face"
              src={bossConfig.portrait}
              alt=""
              draggable={false}
            />
          </span>
          <span className="boss-info">
            <span className="boss-name">
              {bossConfig.name}{" "}
              <span className="boss-title">«{bossConfig.title}»</span>
            </span>
            <span className="boss-passive">
              {bossConfig.passive.icon} {bossConfig.passive.name} —{" "}
              {bossConfig.passive.text}
            </span>
            <span className="boss-ultimate-row">
              <span className="boss-ultimate-name">
                {bossConfig.ultimate.icon} {bossConfig.ultimate.name}
              </span>
              <span
                className="boss-gauge"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={boss.maxGauge}
                aria-valuenow={boss.gauge}
                aria-label={`Заряд ультимативной способности: ${boss.gauge} из ${boss.maxGauge}`}
              >
                <span
                  className="boss-gauge-fill"
                  style={{ transform: `scaleX(${gaugeRatio.toFixed(3)})` }}
                />
              </span>
              <span className="boss-gauge-text">
                {boss.gauge} / {boss.maxGauge}
              </span>
            </span>
          </span>
        </div>
      ) : null}
    </div>
  );
}

function PileGroup({ side, player }: { side: Side; player: PlayerState }) {
  const info = SIDE_INFO[side];
  const topDiscard = player.discard[player.discard.length - 1];
  const topDiscardDef = topDiscard ? cardById(topDiscard.defId) : null;
  const topDiscardFace =
    topDiscardDef?.kind === "hero" ? topDiscardDef.id : undefined;
  return (
    <div
      className={`piles piles--${side}`}
      aria-label={`Карты стороны «${info.name}»: в руке ${player.hand.length}, в колоде ${player.deck.length}, в сбросе ${player.discard.length}`}
    >
      <Pile
        kind="deck"
        side={side}
        count={player.deck.length}
        label="колода"
        title={`Карт в колоде: ${player.deck.length}`}
      />
      <Pile
        kind="discard"
        side={side}
        count={player.discard.length}
        label="сброс"
        title={`Карт в сбросе: ${player.discard.length}`}
        faceId={topDiscardFace}
      />
    </div>
  );
}

function Pile({
  kind,
  side,
  count,
  label,
  title,
  faceId,
}: {
  kind: "deck" | "discard";
  side: Side;
  count: number;
  label: string;
  title: string;
  faceId?: string;
}) {
  return (
    <div
      className={`pile pile--${kind} pile--${side} ${count === 0 ? "pile--empty" : ""}`}
      title={title}
    >
      <span className="pile-stack" aria-hidden="true">
        {faceId ? (
          <img className="pile-face" src={cardArt(faceId)} alt="" />
        ) : (
          <span className="pile-sigil">{side === "radiant" ? "☀" : "☾"}</span>
        )}
        <span className="pile-count">{count}</span>
      </span>
      <span className="pile-label">{label}</span>
    </div>
  );
}

function BoardUnit({
  unit,
  owner,
  power,
  frozen,
  onHoverCard,
  onFocusCard,
}: {
  unit: Unit;
  owner: Side;
  power: number;
  frozen: boolean;
  onHoverCard: (card: ZoomCard | null) => void;
  onFocusCard: (card: ZoomCard | null) => void;
}) {
  const def = cardById(unit.defId);
  const ability = ABILITY_INFO[unit.ability];
  const keyword = unit.keyword ? KEYWORDS[unit.keyword] : null;
  const row = unit.row ?? def.row;
  const rowIcon = row ? ROW_ICONS[row] : null;
  const powerClass = frozen
    ? "unit-power unit-power--frozen"
    : power > def.power
      ? "unit-power unit-power--buffed"
      : power < def.power
        ? "unit-power unit-power--hurt"
        : "unit-power";
  const zoomCard: ZoomCard = {
    defId: unit.defId,
    power,
    owner,
    frozen,
    origin: "board",
  };
  const hover = () => onHoverCard(zoomCard);
  const leave = () => onHoverCard(null);
  const focus = () => onFocusCard(zoomCard);
  const blur = () => onFocusCard(null);

  return (
    <div
      className={`unit-card unit-card--${owner} ${row ? `unit-card--${row}` : ""} ${frozen ? "unit-card--frozen" : ""} ${ability.name ? "unit-card--ability" : ""}`}
      title={`${def.name} (${def.latin}) — сила ${power}${frozen ? ` (под погодой, запас ${unit.power})` : ""}${ability.name ? ` · ${ability.name}: ${ability.text}` : ""}${keyword ? ` · ${keyword.name}: ${keyword.text}` : ""} · Q — крупно`}
      tabIndex={0}
      aria-label={`${def.name} (${def.latin}) — сила ${power}${frozen ? ", под погодой" : ""}${ability.name ? `, ${ability.name}: ${ability.text}` : ""}${keyword ? `, ${keyword.name}: ${keyword.text}` : ""}. Нажмите Q, чтобы рассмотреть карту.`}
      onMouseEnter={hover}
      onMouseLeave={leave}
      onFocus={focus}
      onBlur={blur}
    >
      <span className="unit-art">
        <img
          className="unit-face"
          src={cardArt(def.id)}
          alt=""
          draggable={false}
        />
        <span className="unit-art-fade" aria-hidden="true" />
        <span className="unit-top">
          <span className={powerClass}>{power}</span>
        </span>
      </span>
      <span className="unit-body">
        <span className="unit-icons">
          {rowIcon ? (
            <span
              className="unit-icon unit-icon--row"
              data-icon={row ?? undefined}
              aria-hidden="true"
            >
              {rowIcon}
            </span>
          ) : null}
          {ability.icon ? (
            <span
              className="unit-icon unit-icon--ability"
              data-ability={unit.ability}
              aria-hidden="true"
            >
              {ability.icon}
            </span>
          ) : null}
          {keyword ? (
            <span
              className="unit-icon unit-icon--keyword"
              data-keyword={keyword.id}
              title={`${keyword.name}: ${keyword.text}`}
              aria-label={`${keyword.name}: ${keyword.text}`}
            >
              {keyword.icon}
            </span>
          ) : null}
        </span>
        <span className="unit-name">{def.shortName ?? def.name}</span>
      </span>
    </div>
  );
}

function HandCardFace({
  def,
  power,
  keyword = null,
}: {
  def: CardDef;
  power: number;
  keyword?: KeywordInfo | null;
}) {
  const special = def.kind !== "hero";
  const art = weatherArt(def.id);
  const rowIcon = def.row ? ROW_ICONS[def.row] : null;
  const abilityIcon = special ? cardIcon(def) : ABILITY_INFO[def.ability].icon;
  const iconKind = special ? def.kind : def.ability;
  return (
    <>
      <span className={`hc-art hc-art--${def.kind}`}>
        {art ? (
          <img
            className="hc-art-img hc-art-img--weather"
            src={art}
            alt=""
            draggable={false}
          />
        ) : special ? (
          <>
            <WeatherScene def={def} />
            <span className="hc-special-bg" aria-hidden="true" />
            <span className="hc-sigil" aria-hidden="true">
              {cardIcon(def)}
            </span>
          </>
        ) : (
          <img
            className="hc-art-img"
            src={cardArt(def.id)}
            alt=""
            draggable={false}
          />
        )}
        {art ? null : <span className="hc-art-fade" aria-hidden="true" />}
      </span>

      {!special ? (
        <span className="hc-power" title="Сила карты">
          {power}
        </span>
      ) : null}

      <span className="hc-body">
        <span className="hc-icons">
          {rowIcon ? (
            <span
              className="hc-icon hc-icon--row"
              data-icon={def.row ?? undefined}
              aria-hidden="true"
            >
              {rowIcon}
            </span>
          ) : null}
          {abilityIcon ? (
            <span
              className="hc-icon hc-icon--ability"
              data-ability={iconKind}
              aria-hidden="true"
            >
              {abilityIcon}
            </span>
          ) : null}
          {keyword ? (
            <span
              className="hc-icon hc-icon--keyword"
              data-keyword={keyword.id}
              title={`${keyword.name}: ${keyword.text}`}
              aria-label={`${keyword.name}: ${keyword.text}`}
            >
              {keyword.icon}
            </span>
          ) : null}
        </span>
        <span className="hc-name">{def.shortName ?? def.name}</span>
      </span>
    </>
  );
}

function HandFan({
  hand,
  canAct,
  selected,
  selectedUids,
  mulligan = false,
  mulliganStage,
  mulliganMotion,
  onSelect,
  onHoverCard,
  onFocusCard,
}: {
  hand: Unit[];
  canAct: boolean;
  selected: string | null;
  selectedUids?: string[];
  mulligan?: boolean;
  mulliganStage?: MulliganStage;
  mulliganMotion?: Record<string, MulliganCardMotion>;
  onSelect: (uid: string) => void;
  onHoverCard: (card: ZoomCard | null) => void;
  onFocusCard: (card: ZoomCard | null) => void;
}) {
  const count = hand.length;
  const mid = (count - 1) / 2;
  const maxOffset = Math.max(1, mid);

  return (
    <div className={mulligan ? "mulligan-hand" : "hand-area relative z-20"}>
      <div
        className={mulligan ? "mulligan-fan" : "hand-fan"}
        data-mulligan-stage={mulligan ? mulliganStage : undefined}
        role="group"
        aria-label={mulligan ? "Рука для замены" : "Ваша рука"}
      >
        {hand.map((unit, index) => {
          const def = cardById(unit.defId);
          const ability = ABILITY_INFO[def.ability];
          const keyword = unit.keyword ? KEYWORDS[unit.keyword] : null;
          const rule = cardRule(def);
          const specialKind = def.kind === "hero" ? null : def.kind;
          const kindInfo = specialKind ? SPECIAL_INFO[specialKind] : null;
          const isSelected = mulligan
            ? (selectedUids ?? []).includes(unit.uid)
            : selected === unit.uid;
          const cardMotion = mulligan ? mulliganMotion?.[unit.uid] : undefined;
          const offset = index - mid;
          const arc = maxOffset > 0 ? (offset / maxOffset) ** 2 : 0;
          const keywordLabel = keyword
            ? `, ${keyword.name}: ${keyword.text}`
            : "";
          const ariaLabel = kindInfo
            ? `${def.name}, ${kindInfo.name}: ${rule}`
            : `${def.name}, сила ${unit.power}, ${cardRowLabel(def)}${ability.name ? `, ${ability.name}: ${rule}` : ""}${keywordLabel}`;
          return (
            <motion.div
              key={unit.uid}
              layoutId={mulligan ? undefined : `card-${unit.uid}`}
              className="hand-slot"
              data-uid={unit.uid}
              data-selected={isSelected ? "true" : undefined}
              data-mulligan={cardMotion?.state}
              style={
                {
                  "--i": String(index),
                  "--offset": String(offset),
                  "--arc": arc.toFixed(3),
                  ...(cardMotion?.style ?? {}),
                } as CSSProperties
              }
              whileTap={mulligan ? undefined : { scale: 0.97 }}
            >
              <button
                type="button"
                className="hand-card"
                data-kind={def.kind}
                data-row={def.row ?? undefined}
                data-art={weatherArt(def.id) ? "true" : undefined}
                data-ability={ability.name ? "true" : "false"}
                data-can-act={canAct ? "true" : "false"}
                aria-pressed={isSelected}
                aria-label={`${ariaLabel}. Нажмите Q, чтобы рассмотреть карту крупно.`}
                title={`${ariaLabel} · Q — крупно`}
                onClick={() => onSelect(unit.uid)}
                onMouseEnter={() => onHoverCard(handZoom(unit))}
                onMouseLeave={() => onHoverCard(null)}
                onFocus={(event) => {
                  if (event.currentTarget.matches(":focus-visible")) {
                    onFocusCard(handZoom(unit));
                  }
                }}
                onBlur={() => onFocusCard(null)}
              >
                <HandCardFace def={def} power={unit.power} keyword={keyword} />
              </button>
              {mulligan ? (
                <span className="mulligan-glow" aria-hidden="true" />
              ) : null}
            </motion.div>
          );
        })}
      </div>
      {!mulligan && count === 0 ? (
        <div className="hand-empty">Карт в руке нет</div>
      ) : null}
    </div>
  );
}

function MulliganOverlay({
  game,
  playerSide,
  selected,
  onToggle,
  onFinish,
  onHoverCard,
  onFocusCard,
}: {
  game: GameState;
  playerSide: Side;
  selected: string[];
  onToggle: (uid: string) => void;
  onFinish: (next: GameState) => void;
  onHoverCard: (card: ZoomCard | null) => void;
  onFocusCard: (card: ZoomCard | null) => void;
}) {
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const reducedMotion = Boolean(useReducedMotion());
  const [swap, setSwap] = useState<{
    plan: MulliganSwapPlan;
    stage: MulliganStage;
  } | null>(null);
  const finishRef = useRef(onFinish);

  useEffect(() => {
    finishRef.current = onFinish;
  });

  useEffect(() => {
    if (!swap) return;
    const { plan, stage } = swap;
    if (stage === "leaving") {
      const timer = window.setTimeout(() => {
        playSfx("draw");
        setSwap({ plan, stage: "in" });
      }, MULLIGAN_FLY_MS);
      return () => window.clearTimeout(timer);
    }
    const freshCount = Object.keys(plan.fresh).length;
    const timer = window.setTimeout(
      () => {
        finishRef.current(plan.next);
      },
      MULLIGAN_DRAW_MS + Math.max(0, freshCount - 1) * MULLIGAN_DRAW_STAGGER_MS,
    );
    return () => window.clearTimeout(timer);
  }, [swap]);

  const finishImmediate = (uids: string[]) => {
    const next = applyMulligan(game, playerSide, uids);
    if (next === game) return;
    playSfx("drop");
    onHoverCard(null);
    onFocusCard(null);
    onFinish(next);
  };

  const confirmSwap = () => {
    if (swap) return;
    if (selected.length === 0 || reducedMotion) {
      finishImmediate(selected);
      return;
    }
    const plan = planMulliganSwap(
      overlayRef.current,
      game,
      playerSide,
      selected,
    );
    if (!plan) return;
    playSfx("drop");
    onHoverCard(null);
    onFocusCard(null);
    setSwap({ plan, stage: "leaving" });
  };

  const skipSwap = () => {
    if (swap) return;
    finishImmediate([]);
  };

  const handleToggle = (uid: string) => {
    if (swap) return;
    onToggle(uid);
  };

  const stage = swap?.stage;
  const plan = swap?.plan ?? null;
  const locked = swap !== null;
  const hand = game.players[playerSide].hand;
  const displayHand =
    stage === "in" && plan ? plan.next.players[playerSide].hand : hand;
  const motionMap = buildMulliganMotion(hand, displayHand, plan, stage);

  return (
    <div
      ref={overlayRef}
      className="mulligan-overlay"
      data-animating={locked ? "true" : undefined}
      role="dialog"
      aria-modal="true"
      aria-busy={locked || undefined}
      aria-labelledby="mulligan-title"
    >
      <div className="mulligan-panel">
        <div className="mulligan-head">
          <p className="overlay-kicker">Перед первым раундом</p>
          <h2 className="overlay-title" id="mulligan-title">
            Замена карт
          </h2>
          <p className="mulligan-lead">
            Выберите до 3 карт, которые хотите заменить. Остальные останутся в
            руке, а новые карты придут из колоды.
          </p>
        </div>
        <div className="mulligan-hand-wrap">
          <HandFan
            hand={displayHand}
            canAct
            mulligan
            mulliganStage={stage}
            mulliganMotion={motionMap}
            selected={null}
            selectedUids={stage === "in" ? [] : selected}
            onSelect={handleToggle}
            onHoverCard={onHoverCard}
            onFocusCard={onFocusCard}
          />
        </div>
        <div className="mulligan-footer">
          <div className="mulligan-counter" aria-live="polite">
            выбрано {selected.length}/{MULLIGAN_LIMIT}
          </div>
          <div className="mulligan-actions">
            <button
              type="button"
              className="btn-primary mulligan-confirm"
              onClick={confirmSwap}
              disabled={locked}
            >
              Подтвердить
            </button>
            <button
              type="button"
              className="btn-ghost mulligan-skip"
              onClick={skipSwap}
              disabled={locked}
            >
              Пропустить
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Overlay({
  children,
  wide = false,
  onClose,
}: {
  children: ReactNode;
  wide?: boolean;
  onClose?: () => void;
}) {
  return (
    <div
      className="overlay"
      role="dialog"
      aria-modal="true"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div className={wide ? "modal modal--rules" : "modal"}>
        {onClose ? (
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label="Закрыть окно"
            title="Закрыть"
          >
            ✕
          </button>
        ) : null}
        <div className="modal-crest" aria-hidden="true">
          ✦
        </div>
        {children}
      </div>
    </div>
  );
}

function RulesOverlay({ onClose }: { onClose: () => void }) {
  return (
    <Overlay wide onClose={onClose}>
      <p className="overlay-kicker">Памятка</p>
      <h2 className="overlay-title">Правила партии</h2>
      <RulesList />
      <button type="button" className="btn-primary mt-5" onClick={onClose}>
        Понятно
      </button>
    </Overlay>
  );
}
