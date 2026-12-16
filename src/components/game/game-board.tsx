"use client";

/* eslint-disable @next/next/no-img-element -- портреты героев — локальные статические PNG из public/heroes, оптимизатор Next для них не нужен */

import Link from "next/link";
import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { applyAiAction, chooseAiAction } from "../../game/ai";
import {
  ABILITY_INFO,
  ROWS,
  ROW_INFO,
  SIDE_INFO,
  cardArt,
  cardById,
} from "../../game/cards";
import type { Row, Side } from "../../game/cards";
import {
  canPlayCard,
  createGame,
  pass,
  playCard,
  playerPower,
  rowPower,
  startNextRound,
} from "../../game/engine";
import type { GameState, Unit } from "../../game/engine";

const AI_DELAY_MS = 800;

export function GameBoard() {
  const [game, setGame] = useState<GameState | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setGame(createGame()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!game || game.phase !== "playing" || game.turn !== "dire") return;
    const timer = window.setTimeout(() => {
      setGame((current) => {
        if (
          !current ||
          current.phase !== "playing" ||
          current.turn !== "dire"
        ) {
          return current;
        }
        const action = chooseAiAction(current, "dire");
        if (!action) return current;
        return applyAiAction(current, "dire", action);
      });
    }, AI_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [game]);

  const selectedUnit = useMemo(
    () =>
      game?.players.radiant.hand.find((unit) => unit.uid === selected) ?? null,
    [game, selected],
  );

  const newGame = () => {
    setGame(createGame());
    setSelected(null);
    setRulesOpen(false);
  };

  if (!game) {
    return (
      <main className="game-page flex min-h-screen items-center justify-center">
        <p className="text-sm tracking-widest text-zinc-400 uppercase">
          Раздача карт…
        </p>
      </main>
    );
  }

  const me = game.players.radiant;
  const enemy = game.players.dire;
  const canAct =
    game.phase === "playing" && game.turn === "radiant" && !me.passed;
  const myTurn =
    game.phase === "playing" && game.turn === "radiant" && !me.passed;

  const handleSelect = (uid: string) => {
    if (!canAct) return;
    setSelected((current) => (current === uid ? null : uid));
  };

  const handleRowClick = (owner: Side, row: Row) => {
    if (!game || !selectedUnit || !selected) return;
    const targetOwner: Side =
      selectedUnit.ability === "spy" ? "dire" : "radiant";
    if (owner !== targetOwner || row !== selectedUnit.row) return;
    if (!canPlayCard(game, "radiant", selected)) return;
    setGame(playCard(game, "radiant", selected));
    setSelected(null);
  };

  const handlePass = () => {
    if (!game || !myTurn) return;
    setGame(pass(game, "radiant"));
    setSelected(null);
  };

  const handleNextRound = () => {
    if (!game || game.phase !== "roundEnd") return;
    setGame(startNextRound(game));
    setSelected(null);
  };

  const lastLog = game.log[game.log.length - 1];
  const hint = selectedUnit
    ? `«${cardById(selectedUnit.defId).name}» → кликните по ряду «${ROW_INFO[selectedUnit.row].name}» ${selectedUnit.ability === "spy" ? "на стороне Тьмы" : "на своём поле"}`
    : "";

  const status =
    game.phase === "roundEnd"
      ? "Раунд завершён"
      : game.phase === "gameOver"
        ? "Матч завершён"
        : game.turn === "dire"
          ? "Ход Тьмы…"
          : me.passed
            ? "Вы спасовали — Тьма продолжает"
            : enemy.passed
              ? "Тьма спасовала — ваш ход"
              : "Ваш ход";

  const sabotageRow = selectedUnit
    ? selectedUnit.ability === "spy"
      ? selectedUnit.row
      : null
    : null;
  const ownTargetRow = selectedUnit
    ? selectedUnit.ability !== "spy"
      ? selectedUnit.row
      : null
    : null;

  return (
    <main className="game-page relative flex min-h-screen flex-col text-zinc-100">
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
          <button type="button" className="btn-ghost" onClick={newGame}>
            Заново
          </button>
        </div>
      </header>

      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col gap-2 px-3 pb-2 md:px-6">
        <SideBoard
          side="dire"
          game={game}
          targetRow={sabotageRow}
          onRowClick={handleRowClick}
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
          <button
            type="button"
            className="btn-pass"
            onClick={handlePass}
            disabled={!myTurn}
          >
            Пас
          </button>
        </div>

        <SideBoard
          side="radiant"
          game={game}
          targetRow={ownTargetRow}
          onRowClick={handleRowClick}
        />
      </div>

      <HandFan
        hand={me.hand}
        canAct={canAct}
        selected={selected}
        onSelect={handleSelect}
      />

      {game.phase === "roundEnd" ? (
        <Overlay>
          <p className="overlay-kicker">Раунд {game.round} завершён</p>
          <h2 className="overlay-title">
            {game.roundWinner === "radiant"
              ? "Раунд за Светом!"
              : game.roundWinner === "dire"
                ? "Раунд за Тьмой"
                : "Ничья в раунде"}
          </h2>
          <p className="overlay-score">
            Свет {playerPower(me)} : {playerPower(enemy)} Тьма
          </p>
          <p className="overlay-line">
            Счёт раундов: Свет {me.roundWins} : {enemy.roundWins} Тьма
          </p>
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
            {game.winner === "radiant"
              ? "Победа Света!"
              : game.winner === "dire"
                ? "Победа Тьмы"
                : "Ничья"}
          </h2>
          <p className="overlay-score">
            Счёт раундов: Свет {me.roundWins} : {enemy.roundWins} Тьма
          </p>
          <p className="overlay-line">
            {game.winner === "radiant"
              ? "Тьма признаёт поражение. Ещё партию?"
              : game.winner === "dire"
                ? "На этот раз Тьма оказалась сильнее. Отыграйся!"
                : "Никто не уступил. Ещё партию?"}
          </p>
          <button type="button" className="btn-primary mt-5" onClick={newGame}>
            Новая партия
          </button>
        </Overlay>
      ) : null}

      {rulesOpen ? <RulesOverlay onClose={() => setRulesOpen(false)} /> : null}
    </main>
  );
}

function Crystals({ wins }: { wins: number }) {
  return (
    <div
      className="flex items-center gap-1.5"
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

function SideBoard({
  side,
  game,
  targetRow,
  onRowClick,
}: {
  side: Side;
  game: GameState;
  targetRow: Row | null;
  onRowClick: (owner: Side, row: Row) => void;
}) {
  const player = game.players[side];
  const info = SIDE_INFO[side];
  const active = game.phase === "playing" && game.turn === side;
  const rows = side === "dire" ? [...ROWS].reverse() : ROWS;

  return (
    <section
      className={`side-panel side-panel--${side} ${active ? "side-panel--active" : ""}`}
      aria-label={`Поле: ${info.name}`}
    >
      <div className="side-head">
        <div className="flex items-baseline gap-2">
          <span className="side-name">{info.name}</span>
          <span className="side-latin">{info.latin}</span>
          {player.passed && game.phase === "playing" ? (
            <span className="pass-tag">пас</span>
          ) : null}
        </div>
        <div className="flex items-center gap-3">
          <Crystals wins={player.roundWins} />
          <div className="side-power" title="Сумма сил на поле">
            <span className="side-power-num">{playerPower(player)}</span>
            <span className="side-power-label">сила</span>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        {rows.map((row) => {
          const units = player.board[row];
          const isTarget = targetRow === row;
          return (
            <div
              key={row}
              className={`board-row board-row--${row} ${isTarget ? "board-row--target" : ""}`}
              data-row={row}
              data-owner={side}
            >
              <div className="row-label">
                <span className="row-icon" aria-hidden="true">
                  {ROW_INFO[row].icon}
                </span>
                <span className="row-name">{ROW_INFO[row].name}</span>
                <span className="row-power" title="Сила ряда">
                  {rowPower(player, row)}
                </span>
              </div>
              <div className="row-units">
                {units.map((unit) => (
                  <BoardUnit key={unit.uid} unit={unit} owner={side} />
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
          );
        })}
      </div>
    </section>
  );
}

function BoardUnit({ unit, owner }: { unit: Unit; owner: Side }) {
  const def = cardById(unit.defId);
  const ability = ABILITY_INFO[unit.ability];
  const powerClass =
    unit.power > def.power
      ? "unit-power unit-power--buffed"
      : unit.power < def.power
        ? "unit-power unit-power--hurt"
        : "unit-power";
  return (
    <div
      className={`unit-card unit-card--${owner} unit-card--${def.row}`}
      title={`${def.name} (${def.latin}) — сила ${unit.power}${ability.name ? ` · ${ability.name}: ${ability.text}` : ""}`}
    >
      <span className={powerClass}>{unit.power}</span>
      <img
        className="unit-face"
        src={cardArt(def.id)}
        alt=""
        draggable={false}
      />
      <span className="unit-body">
        <span className="unit-name">{def.name}</span>
        <span className="unit-latin">{def.latin}</span>
      </span>
      {unit.ability !== "none" ? (
        <span className="unit-ability" aria-hidden="true">
          {ability.icon}
        </span>
      ) : null}
    </div>
  );
}

function HandFan({
  hand,
  canAct,
  selected,
  onSelect,
}: {
  hand: Unit[];
  canAct: boolean;
  selected: string | null;
  onSelect: (uid: string) => void;
}) {
  const count = hand.length;
  const step = count > 1 ? Math.min(3.2, 16 / (count - 1)) : 0;

  return (
    <div className="hand-area relative z-20">
      <div className="hand-fan" role="group" aria-label="Ваша рука">
        {hand.map((unit, index) => {
          const def = cardById(unit.defId);
          const ability = ABILITY_INFO[def.ability];
          const offset = index - (count - 1) / 2;
          const angle = offset * step;
          const lift = offset * offset * 0.35;
          const isSelected = selected === unit.uid;
          const style = {
            "--angle": `${angle}deg`,
            "--lift": `${lift}px`,
          } as CSSProperties;
          return (
            <div
              key={unit.uid}
              className="hand-slot"
              style={style}
              data-selected={isSelected ? "true" : undefined}
            >
              <button
                type="button"
                className="hand-card"
                data-row={def.row}
                data-can-act={canAct ? "true" : "false"}
                aria-pressed={isSelected}
                aria-label={`${def.name}, сила ${unit.power}, ${ROW_INFO[def.row].name}${ability.name ? `, ${ability.name}: ${ability.text}` : ""}`}
                onClick={() => onSelect(unit.uid)}
              >
                <span className="hc-art">
                  <img
                    className="hc-art-img"
                    src={cardArt(def.id)}
                    alt=""
                    draggable={false}
                  />
                  <span className="hc-art-fade" aria-hidden="true" />
                  <span className="hc-top">
                    <span className="hc-power">{unit.power}</span>
                    {ability.name ? (
                      <span className="hc-ability">
                        <span aria-hidden="true">{ability.icon}</span>{" "}
                        {ability.name}
                      </span>
                    ) : null}
                  </span>
                  <span className="hc-row">
                    <span aria-hidden="true">{ROW_INFO[def.row].icon}</span>{" "}
                    {ROW_INFO[def.row].name}
                  </span>
                </span>
                <span className="hc-body">
                  <span className="hc-name">{def.name}</span>
                  <span className="hc-latin">{def.latin}</span>
                  <span className="hc-text">{ability.text}</span>
                </span>
              </button>
            </div>
          );
        })}
      </div>
      {count === 0 ? <div className="hand-empty">Карт в руке нет</div> : null}
    </div>
  );
}

function Overlay({ children }: { children: ReactNode }) {
  return (
    <div className="overlay" role="dialog" aria-modal="true">
      <div className="modal">{children}</div>
    </div>
  );
}

function RulesOverlay({ onClose }: { onClose: () => void }) {
  const abilities = (
    ["morale", "volley", "heal", "spy", "commander"] as const
  ).map((key) => ({ key, ...ABILITY_INFO[key] }));
  return (
    <Overlay>
      <p className="overlay-kicker">Памятка</p>
      <h2 className="overlay-title">Правила партии</h2>
      <ul className="rules-list">
        <li>
          Вы — <strong>Свет</strong>, бот — <strong>Тьма</strong>. У каждого
          своя колода из 22 героев: 8 ближнего боя, 8 дальнего, 6 осадных.
        </li>
        <li>
          Ходите по очереди: сыграйте карту в её ряд или скажите «Пас». Карта
          встаёт только в свой ряд.
        </li>
        <li>
          Спасовавший больше не играет в этом раунде, соперник ходит, пока тоже
          не спасёт. Когда спасовали оба, раунд выигрывает тот, у кого больше
          сумма сил на поле.
        </li>
        <li>
          Матч идёт до двух побед. Перед вторым раундом каждый берёт 2 карты,
          перед третьим — 1.
        </li>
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
