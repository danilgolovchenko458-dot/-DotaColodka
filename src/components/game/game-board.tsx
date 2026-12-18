"use client";

/* eslint-disable @next/next/no-img-element -- портреты героев — локальные статические PNG из public/heroes, оптимизатор Next для них не нужен */

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { applyAiAction, chooseAiAction } from "../../game/ai";
import {
  ABILITY_INFO,
  ROWS,
  ROW_INFO,
  RUNE_INFO,
  SIDE_BUFF_INFO,
  SIDE_INFO,
  SIDES,
  SPECIAL_INFO,
  SPECIAL_KINDS,
  WEATHER_INFO,
  cardArt,
  cardById,
  cardIcon,
  cardRule,
  cardScope,
} from "../../game/cards";
import type { CardDef, Row, Side } from "../../game/cards";
import {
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
import { startBattleMusic, stopBattleMusic } from "../../game/battle-music";
import { isCardZoomHotkey, isEditableTarget } from "../../game/hotkeys";
import { playHeroVoice, stopHeroVoice, warmHeroVoice } from "../../game/voice";
import { useLiveBackgroundTheme } from "../background-theme";
import { liveThemeForSide } from "../LiveBackground";
import { CardFrame } from "./card-frame";
import { CardZoom } from "./card-zoom";
import type { ZoomCard } from "./card-zoom";
import { GameMenu } from "./game-menu";
import { MusicToggle, useMusicPreference } from "./music-toggle";

const AI_DELAY_MS = 800;
/** Сколько карт рука показывает в веере одновременно; остальные доступны прокруткой окна. */
const HAND_WINDOW = 7;

type MatchSetup = { side: Side; deck: string[] };
type Target = { owner: Side | "any"; rows: Row[] };

/** Снимок карты из руки для крупного просмотра по Q. */
function handZoom(unit: Unit): ZoomCard {
  return {
    defId: unit.defId,
    power: unit.power,
    origin: "hand",
  };
}

/** Куда можно кликнуть, чтобы разыграть выбранную карту. */
function playTarget(unit: Unit, playerSide: Side): Target | null {
  const def = cardById(unit.defId);
  const row = unit.row ?? def.row;
  switch (def.kind) {
    case "hero":
      if (!row) return null;
      return {
        owner: unit.ability === "spy" ? otherSide(playerSide) : playerSide,
        rows: [row],
      };
    case "weather":
      return def.row ? { owner: "any", rows: [def.row] } : null;
    case "rune":
      return def.row ? { owner: playerSide, rows: [def.row] } : null;
    case "banner":
      return { owner: playerSide, rows: ROWS };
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
  const row = unit.row ?? def.row;
  const rowName = row ? ROW_INFO[row].name : "";
  const enemySide = otherSide(playerSide);
  switch (def.kind) {
    case "hero":
      return unit.ability === "spy"
        ? `«${def.name}» → кликните по ряду «${rowName}» на стороне ${SIDE_INFO[enemySide].genitive}`
        : `«${def.name}» → кликните по ряду «${rowName}» на своём поле`;
    case "weather":
      return `«${def.name}» → кликните по ряду «${rowName}» на любом поле`;
    case "rune":
      return `«${def.name}» → кликните по своему ряду «${rowName}»`;
    case "banner":
      return `«${def.name}» → кликните по любому своему ряду`;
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
  const [menuSide, setMenuSide] = useState<Side>("radiant");
  const [selected, setSelected] = useState<string | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [hoverCard, setHoverCard] = useState<ZoomCard | null>(null);
  const [focusCard, setFocusCard] = useState<ZoomCard | null>(null);
  const [zoom, setZoom] = useState<ZoomCard | null>(null);
  const [musicEnabled, setMusicEnabled] = useMusicPreference();

  const playerSide: Side = setup?.side ?? "radiant";
  const enemySide = otherSide(playerSide);
  // Тема живого фона — из того же выбора стороны: в меню следим за выбранной
  // карточкой стороны, в партии — за стороной игрока.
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

  // Реплики героев в руке подгружаются заранее, чтобы первая фраза звучала сразу.
  const handVoiceKey =
    game && setup
      ? game.players[setup.side].hand.map((unit) => unit.defId).join(",")
      : "";
  useEffect(() => {
    if (!handVoiceKey) return;
    for (const id of handVoiceKey.split(",")) warmHeroVoice(id);
  }, [handVoiceKey]);

  // Q открывает и закрывает крупный просмотр карты; Esc закрывает его.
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

  // Ушли со страницы — реплика и боевая музыка замолкают.
  useEffect(
    () => () => {
      stopHeroVoice();
      stopBattleMusic();
    },
    [],
  );
  useEffect(() => {
    if (game && game.phase !== "playing") stopHeroVoice();
  }, [game]);

  const startMatch = (side: Side, deck: string[]) => {
    stopHeroVoice();
    setSetup({ side, deck });
    setGame(createGame(Math.random, { playerSide: side, playerDeck: deck }));
    setSelected(null);
    setRulesOpen(false);
    setHoverCard(null);
    setFocusCard(null);
    setZoom(null);
    if (musicEnabled) startBattleMusic();
    else stopBattleMusic();
  };

  const rematch = () => {
    if (!setup) return;
    stopHeroVoice();
    setGame(
      createGame(Math.random, {
        playerSide: setup.side,
        playerDeck: setup.deck,
      }),
    );
    setSelected(null);
    setHoverCard(null);
    setFocusCard(null);
    setZoom(null);
    if (musicEnabled) startBattleMusic();
    else stopBattleMusic();
  };

  const backToMenu = () => {
    stopHeroVoice();
    stopBattleMusic();
    setGame(null);
    setSelected(null);
    setRulesOpen(false);
    setHoverCard(null);
    setFocusCard(null);
    setZoom(null);
  };

  const toggleMusic = () => {
    const next = !musicEnabled;
    setMusicEnabled(next);
    if (!next) {
      stopBattleMusic();
      return;
    }
    if (setup && game) startBattleMusic();
  };

  if (!setup || !game) {
    return (
      <>
        <GameMenu
          side={menuSide}
          initialDeck={setup?.side === menuSide ? setup.deck : undefined}
          hotkeysDisabled={rulesOpen}
          onSideChange={setMenuSide}
          onStart={startMatch}
          onOpenRules={() => setRulesOpen(true)}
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
    // Ясная погода разыгрывается сразу по клику на карту, без выбора ряда.
    const unit = me.hand.find((item) => item.uid === uid);
    if (!unit) return;
    const def = cardById(unit.defId);
    if (def.kind === "clear") {
      if (!canPlayCard(game, playerSide, uid)) return;
      const next = playCard(game, playerSide, uid);
      if (next !== game) {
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
    const def = cardById(selectedUnit.defId);
    const next =
      def.kind === "banner"
        ? playCard(game, playerSide, selected, row)
        : playCard(game, playerSide, selected);
    if (next === game) return;
    stopHeroVoice();
    setGame(next);
    setSelected(null);
    setHoverCard(null);
    setFocusCard(null);
  };

  const handlePass = () => {
    if (!game || !myTurn) return;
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

  const openZoom = () => {
    if (game.phase !== "playing" || !zoomCandidate) return;
    setZoom(zoomCandidate);
  };

  const lastLog = game.log[game.log.length - 1];
  const handPreviewCard =
    hoverCard?.origin === "hand"
      ? hoverCard
      : focusCard?.origin === "hand"
        ? focusCard
        : null;
  const hint = selectedUnit ? hintFor(selectedUnit, playerSide) : "";
  const target = selectedUnit ? playTarget(selectedUnit, playerSide) : null;
  const winnerInfo =
    game.winner && game.winner !== "draw" ? SIDE_INFO[game.winner] : null;

  const status =
    game.phase === "roundEnd"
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
          <MusicToggle enabled={musicEnabled} onToggle={toggleMusic} />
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
                title="Посмотреть карту крупно (Q)"
              >
                Крупно · Q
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
            targetRows={targetsOnSide(target, playerSide)}
            onRowClick={handleRowClick}
            onHoverCard={setHoverCard}
            onFocusCard={setFocusCard}
          />

          <WeatherStrip weather={game.weather} />
        </section>
      </div>

      <HandFan
        hand={me.hand}
        canAct={canAct}
        selected={selected}
        onSelect={handleSelect}
        onHoverCard={setHoverCard}
        onFocusCard={setFocusCard}
      />

      {/* Крупная копия карты из руки при наведении или фокусе — поверх стола, но под шапкой и модалками. */}
      {!zoom && !rulesOpen && game.phase === "playing" ? (
        <HandPreview card={handPreviewCard} />
      ) : null}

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
          <div className="overlay-actions">
            <button type="button" className="btn-primary" onClick={rematch}>
              Реванш
            </button>
            <button type="button" className="btn-ghost" onClick={backToMenu}>
              В меню
            </button>
          </div>
        </Overlay>
      ) : null}

      {rulesOpen ? <RulesOverlay onClose={() => setRulesOpen(false)} /> : null}
      {zoom ? <CardZoom card={zoom} onClose={() => setZoom(null)} /> : null}
    </main>
  );
}

/** Декоративная рама стола по краю экрана: не ловит клики и скрыта от диктора. */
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

function TableHalf({
  side,
  game,
  targetRows,
  onRowClick,
  onHoverCard,
  onFocusCard,
  top = false,
  isPlayer = false,
}: {
  side: Side;
  game: GameState;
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
        <LeaderCard side={side} />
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
          const protectedRow = player.banners[row];
          const rune = player.runes[row];
          const frozen = isRowWeathered(game, side, row);
          const rowTotal = rowPower(game, side, row);
          const rowClass = [
            "board-row",
            `board-row--${row}`,
            isTarget ? "board-row--target" : "",
            frozen ? "board-row--weather" : "",
            protectedRow ? "board-row--banner" : "",
            rune && !frozen ? "board-row--rune" : "",
          ]
            .filter(Boolean)
            .join(" ");
          const hasEffects = weatherHere || rune || protectedRow;
          return (
            <div
              key={row}
              className={rowClass}
              data-row={row}
              data-owner={side}
              data-icon={ROW_INFO[row].icon}
            >
              <div className="row-plank">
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
                  {hasEffects ? (
                    <span className="row-effects">
                      {weatherHere ? (
                        <span
                          className={`row-badge row-badge--weather ${protectedRow ? "row-badge--blocked" : ""}`}
                          title={
                            protectedRow
                              ? "Погода: не действует — ряд под знаменем"
                              : `Погода: ${WEATHER_INFO[row].name} — сила карт ряда равна 1`
                          }
                        >
                          <span aria-hidden="true">
                            {WEATHER_INFO[row].icon}
                          </span>
                        </span>
                      ) : null}
                      {rune ? (
                        <span
                          className="row-badge row-badge--rune"
                          title={`Руна: ${RUNE_INFO[row].name} — +2 к силе ваших карт в ряду`}
                        >
                          <span aria-hidden="true">{RUNE_INFO[row].icon}</span>
                        </span>
                      ) : null}
                      {protectedRow ? (
                        <span
                          className="row-badge row-badge--banner"
                          title="Знамя: ряд укрыт от погоды"
                        >
                          <span aria-hidden="true">
                            {SPECIAL_INFO.banner.icon}
                          </span>
                        </span>
                      ) : null}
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
                  {units.length === 0 && !isTarget ? (
                    <span className="row-empty">пусто</span>
                  ) : null}
                  {isTarget ? (
                    <button
                      type="button"
                      className="row-pick"
                      onClick={() => onRowClick(side, row)}
                      aria-label={`Положить карту в ряд «${ROW_INFO[row].name}»`}
                    >
                      <span className="row-drop">Сюда →</span>
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <PileGroup side={side} player={player} />
    </section>
  );
}

/** Карта лидера под панелью стороны: портрет стороны и её постоянный бафф без новой механики. */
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
  const buff = SIDE_BUFF_INFO[side];
  const active = game.phase === "playing" && game.turn === side;
  const dawnSpent = side === "radiant" && !player.dawnReady;
  const passed = player.passed && game.phase === "playing";
  const status = passed ? "Пас" : active ? "Ход" : "Ждёт";
  const statusClass = passed
    ? "table-status--pass"
    : active
      ? "table-status--active"
      : "";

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
          <span
            className={`side-buff ${dawnSpent ? "side-buff--spent" : ""}`}
            title={`${buff.name}: ${dawnSpent ? "уже сработало в этом раунде" : buff.text}`}
          >
            <span aria-hidden="true">{buff.icon}</span> {buff.name}
          </span>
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

/** Нижняя полоса погоды: три слота рядов с активной погодой или «Ясно». */
function WeatherStrip({ weather }: { weather: Record<Row, boolean> }) {
  const summary = ROWS.map(
    (row) =>
      `${ROW_INFO[row].name.toLowerCase()} — ${
        weather[row] ? WEATHER_INFO[row].name : "ясно"
      }`,
  ).join(", ");
  return (
    <div
      className="weather-strip"
      role="group"
      aria-label={`Погода: ${summary}`}
    >
      {ROWS.map((row) => {
        const on = weather[row];
        return (
          <span
            key={row}
            className={`weather-slot ${on ? "weather-slot--on" : ""}`}
            title={
              on
                ? `${ROW_INFO[row].name}: ${WEATHER_INFO[row].name}`
                : `${ROW_INFO[row].name}: ясно`
            }
            aria-hidden="true"
          >
            <span className="weather-row-icon">{ROW_INFO[row].icon}</span>
            <span className="weather-row-name">{ROW_INFO[row].name}</span>
            <span className="weather-name">
              {on
                ? `${WEATHER_INFO[row].icon} ${WEATHER_INFO[row].name}`
                : "Ясно"}
            </span>
          </span>
        );
      })}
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
  const row = unit.row ?? def.row;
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
      className={`unit-card unit-card--${owner} ${row ? `unit-card--${row}` : ""} ${frozen ? "unit-card--frozen" : ""}`}
      title={`${def.name} (${def.latin}) — сила ${power}${frozen ? ` (под погодой, запас ${unit.power})` : ""}${ability.name ? ` · ${ability.name}: ${ability.text}` : ""} · Q — крупно`}
      tabIndex={0}
      aria-label={`${def.name} (${def.latin}) — сила ${power}${frozen ? ", под погодой" : ""}${ability.name ? `, ${ability.name}: ${ability.text}` : ""}. Нажмите Q, чтобы рассмотреть карту.`}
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
          {ability.name ? (
            <span
              className="unit-ability"
              title={`${ability.name}: ${ability.text}`}
            >
              <span className="unit-ability-icon" aria-hidden="true">
                {ability.icon}
              </span>
              <span className="unit-ability-name">{ability.name}</span>
            </span>
          ) : null}
        </span>
      </span>
      <span className="unit-body">
        <span className="unit-name">{def.name}</span>
      </span>
      <CardFrame />
    </div>
  );
}

/** Лицевая часть карты руки: та же разметка у веера и у крупной hover-копии. */
function HandCardFace({ def, power }: { def: CardDef; power: number }) {
  const ability = ABILITY_INFO[def.ability];
  const rule = cardRule(def);
  const special = def.kind !== "hero";
  const specialKind = def.kind === "hero" ? null : def.kind;
  const kindInfo = specialKind ? SPECIAL_INFO[specialKind] : null;
  return (
    <>
      <span className={`hc-art hc-art--${def.kind}`}>
        {special ? (
          <>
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
        <span className="hc-art-fade" aria-hidden="true" />
        <span className="hc-top">
          {special && kindInfo ? (
            <span className="hc-kind">
              <span aria-hidden="true">{kindInfo.icon}</span> {kindInfo.name}
            </span>
          ) : (
            <>
              <span className="hc-power">{power}</span>
              {ability.name ? (
                <span className="hc-ability">
                  <span aria-hidden="true">{ability.icon}</span> {ability.name}
                </span>
              ) : null}
            </>
          )}
        </span>
        <span className="hc-row">{cardScope(def)}</span>
      </span>
      <span className="hc-body">
        <span className="hc-name">{def.name}</span>
        <span className="hc-latin">{def.latin}</span>
        <span className="hc-text">{rule}</span>
      </span>
      <CardFrame />
    </>
  );
}

/** Увеличенная некликабельная копия карты из руки по центру экрана. */
function HandPreview({ card }: { card: ZoomCard | null }) {
  if (!card) return null;
  const def = cardById(card.defId);
  return (
    <div className="hand-preview" aria-hidden="true">
      <div className="hand-preview-card">
        <div
          className="hand-card hand-card--preview"
          data-kind={def.kind}
          data-row={def.row ?? undefined}
        >
          <HandCardFace def={def} power={card.power ?? def.power} />
        </div>
      </div>
    </div>
  );
}

function HandFan({
  hand,
  canAct,
  selected,
  onSelect,
  onHoverCard,
  onFocusCard,
}: {
  hand: Unit[];
  canAct: boolean;
  selected: string | null;
  onSelect: (uid: string) => void;
  onHoverCard: (card: ZoomCard | null) => void;
  onFocusCard: (card: ZoomCard | null) => void;
}) {
  const count = hand.length;
  const [windowStart, setWindowStart] = useState(0);
  const lastWheel = useRef(0);
  const maxStart = Math.max(0, count - HAND_WINDOW);
  const start = Math.min(windowStart, maxStart);
  const visible = hand.slice(start, start + HAND_WINDOW);
  const shiftWindow = useCallback(
    (delta: number) => {
      setWindowStart((current) => {
        const bounded = Math.min(current, maxStart);
        return Math.max(0, Math.min(maxStart, bounded + delta));
      });
    },
    [maxStart],
  );

  const revealCard = (index: number) => {
    setWindowStart((current) => {
      const bounded = Math.min(current, maxStart);
      if (index < bounded) return index;
      if (index >= bounded + HAND_WINDOW) {
        return Math.max(0, Math.min(maxStart, index - HAND_WINDOW + 1));
      }
      return bounded;
    });
  };

  return (
    <div className="hand-area relative z-20">
      <div
        className="hand-fan"
        role="group"
        aria-label="Ваша рука"
        onWheel={(event) => {
          if (count <= HAND_WINDOW) return;
          const delta =
            Math.abs(event.deltaX) > Math.abs(event.deltaY)
              ? event.deltaX
              : event.deltaY;
          if (Math.abs(delta) < 4) return;
          const now = Date.now();
          if (now - lastWheel.current < 90) return;
          lastWheel.current = now;
          shiftWindow(delta > 0 ? 1 : -1);
        }}
      >
        {visible.map((unit, visibleIndex) => {
          const index = start + visibleIndex;
          const def = cardById(unit.defId);
          const ability = ABILITY_INFO[def.ability];
          const rule = cardRule(def);
          const specialKind = def.kind === "hero" ? null : def.kind;
          const kindInfo = specialKind ? SPECIAL_INFO[specialKind] : null;
          const isSelected = selected === unit.uid;
          const ariaLabel = kindInfo
            ? `${def.name}, ${kindInfo.name}: ${rule}`
            : `${def.name}, сила ${unit.power}, ${def.row ? ROW_INFO[def.row].name : ""}${ability.name ? `, ${ability.name}: ${rule}` : ""}`;
          return (
            <div
              key={unit.uid}
              className="hand-slot"
              data-selected={isSelected ? "true" : undefined}
            >
              <button
                type="button"
                className="hand-card"
                data-kind={def.kind}
                data-row={def.row ?? undefined}
                data-can-act={canAct ? "true" : "false"}
                aria-pressed={isSelected}
                aria-label={`${ariaLabel}. Нажмите Q, чтобы рассмотреть карту крупно.`}
                title={`${ariaLabel} · Q — крупно`}
                onClick={() => {
                  revealCard(index);
                  onSelect(unit.uid);
                }}
                onMouseEnter={() => onHoverCard(handZoom(unit))}
                onMouseLeave={() => onHoverCard(null)}
                onFocus={(event) => {
                  revealCard(index);
                  if (event.currentTarget.matches(":focus-visible")) {
                    onFocusCard(handZoom(unit));
                  }
                }}
                onBlur={() => onFocusCard(null)}
              >
                <HandCardFace def={def} power={unit.power} />
              </button>
            </div>
          );
        })}
      </div>
      {count > HAND_WINDOW ? (
        <div className="hand-window">
          <button
            type="button"
            className="hand-window-btn"
            onClick={() => shiftWindow(-1)}
            disabled={start <= 0}
            aria-label="Предыдущие карты в руке"
            title="Предыдущие карты"
          >
            ‹
          </button>
          <span className="hand-window-count" aria-live="polite">
            {start + 1}–{start + visible.length} из {count}
          </span>
          <button
            type="button"
            className="hand-window-btn"
            onClick={() => shiftWindow(1)}
            disabled={start >= maxStart}
            aria-label="Следующие карты в руке"
            title="Следующие карты"
          >
            ›
          </button>
        </div>
      ) : null}
      {count === 0 ? <div className="hand-empty">Карт в руке нет</div> : null}
    </div>
  );
}

function Overlay({
  children,
  wide = false,
}: {
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="overlay" role="dialog" aria-modal="true">
      <div className={wide ? "modal modal--rules" : "modal"}>
        <div className="modal-crest" aria-hidden="true">
          ✦
        </div>
        {children}
      </div>
    </div>
  );
}

function RulesOverlay({ onClose }: { onClose: () => void }) {
  const abilities = (
    ["morale", "volley", "heal", "spy", "commander"] as const
  ).map((key) => ({ key, ...ABILITY_INFO[key] }));
  const specials = SPECIAL_KINDS.map((key) => ({
    key,
    ...SPECIAL_INFO[key],
  }));
  const weatherList = ROWS.map(
    (row) =>
      `${WEATHER_INFO[row].icon} «${WEATHER_INFO[row].name}» (${ROW_INFO[row].name.toLowerCase()})`,
  ).join(", ");
  const runeList = ROWS.map(
    (row) => `${RUNE_INFO[row].icon} «${RUNE_INFO[row].name}»`,
  ).join(", ");
  return (
    <Overlay wide>
      <p className="overlay-kicker">Памятка</p>
      <h2 className="overlay-title">Правила партии</h2>
      <ul className="rules-list">
        <li>
          В меню вы выбираете сторону — <strong>Свет</strong> или{" "}
          <strong>Тьму</strong> — и колоду из предложенных карт. Бот играет за
          другую сторону её набором по умолчанию.
        </li>
        {SIDES.map((side) => {
          const buff = SIDE_BUFF_INFO[side];
          return (
            <li key={side}>
              <strong>
                {buff.icon} {SIDE_INFO[side].name} — «{buff.name}»
              </strong>{" "}
              — {buff.text}
            </li>
          );
        })}
        <li>
          Коллекция каждой стороны — 30 карт: 22 героя (8 ближнего боя, 8
          дальнего, 6 осадных) и 8 особых карт — 3 погоды, «Ясная погода», 3
          руны и знамя. В матч идёт выбранная в меню колода из 22 карт: ровно 16
          героев и 6 особых.
        </li>
        <li>
          Первым в первом раунде ходит <strong>Свет</strong>, даже если вы
          выбрали Тьму. Дальше первым ходит победитель прошлого раунда, при
          ничьей — другая сторона. Ходите по очереди: сыграйте карту или скажите
          «Пас». Герой и руна встают только в свой ряд. Спасовавший больше не
          играет в этом раунде; когда спасовали оба, раунд выигрывает тот, у
          кого больше сумма сил на поле с учётом погоды, рун и знамён.
        </li>
        <li>
          Матч идёт до двух побед. Победа в раунде даёт кристалл, при ничьей
          кристалл не получает никто. Перед вторым раундом каждый берёт 2 карты,
          перед третьим — 1. Поле, погода, руны, знамёна и благословение зари
          очищаются перед новым раундом.
        </li>
        {specials.map((item) => (
          <li key={item.key}>
            <strong>
              {item.icon} {item.name}
            </strong>{" "}
            —{" "}
            {item.key === "weather"
              ? `${weatherList}. Сила всех карт этого ряда у обеих сторон становится 1, пока погоду не снимут или ряд не укроет знамя. Разыгрывается кликом по ряду этого типа на любом поле.`
              : item.key === "clear"
                ? "снимает всю погоду со всех рядов; разыгрывается сразу по клику на карту."
                : item.key === "rune"
                  ? `${runeList} — каждая ваша карта в этом ряду получает +2 к силе до конца раунда, включая вышедших позже. Под погодой руна не помогает, пока ряд не укрыт знаменем.`
                  : item.text +
                    ". Кладётся кликом в любой свой ряд; если погода уже бушевала, карты ряда сразу возвращают полную силу."}
          </li>
        ))}
        <li>Особые карты уходят в сброс, Лекарь их не поднимает.</li>
        {abilities.map((item) => (
          <li key={item.key}>
            <strong>
              {item.icon} {item.name}
            </strong>{" "}
            — {item.text}.
          </li>
        ))}
      </ul>
      <button type="button" className="btn-primary mt-5" onClick={onClose}>
        Понятно
      </button>
    </Overlay>
  );
}
