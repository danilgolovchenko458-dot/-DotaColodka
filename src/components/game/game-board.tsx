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
  RUNE_INFO,
  SIDE_INFO,
  SPECIAL_INFO,
  SPECIAL_KINDS,
  WEATHER_INFO,
  cardArt,
  cardById,
  cardIcon,
  cardRule,
  cardScope,
} from "../../game/cards";
import type { Row, Side } from "../../game/cards";
import {
  canPlayCard,
  createGame,
  isRowWeathered,
  pass,
  playCard,
  playerPower,
  rowPower,
  startNextRound,
  unitPower,
} from "../../game/engine";
import type { GameState, Unit } from "../../game/engine";

const AI_DELAY_MS = 800;

type Target = { owner: Side | "any"; rows: Row[] };

/** Куда можно кликнуть, чтобы разыграть выбранную карту. */
function playTarget(unit: Unit): Target | null {
  const def = cardById(unit.defId);
  const row = unit.row ?? def.row;
  switch (def.kind) {
    case "hero":
      if (!row) return null;
      return {
        owner: unit.ability === "spy" ? "dire" : "radiant",
        rows: [row],
      };
    case "weather":
      return def.row ? { owner: "any", rows: [def.row] } : null;
    case "rune":
      return def.row ? { owner: "radiant", rows: [def.row] } : null;
    case "banner":
      return { owner: "radiant", rows: ROWS };
    case "clear":
      return null;
  }
}

function targetsOnSide(target: Target | null, side: Side): Row[] {
  if (!target) return [];
  if (target.owner !== "any" && target.owner !== side) return [];
  return target.rows;
}

function hintFor(unit: Unit): string {
  const def = cardById(unit.defId);
  const row = unit.row ?? def.row;
  const rowName = row ? ROW_INFO[row].name : "";
  switch (def.kind) {
    case "hero":
      return unit.ability === "spy"
        ? `«${def.name}» → кликните по ряду «${rowName}» на стороне Тьмы`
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
    // Ясная погода разыгрывается сразу по клику на карту, без выбора ряда.
    const unit = me.hand.find((item) => item.uid === uid);
    if (unit && cardById(unit.defId).kind === "clear") {
      if (!canPlayCard(game, "radiant", uid)) return;
      const next = playCard(game, "radiant", uid);
      if (next !== game) {
        setGame(next);
        setSelected(null);
      }
      return;
    }
    setSelected((current) => (current === uid ? null : uid));
  };

  const handleRowClick = (owner: Side, row: Row) => {
    if (!game || !selectedUnit || !selected) return;
    const def = cardById(selectedUnit.defId);
    if (!targetsOnSide(playTarget(selectedUnit), owner).includes(row)) return;
    if (!canPlayCard(game, "radiant", selected)) return;
    const next =
      def.kind === "banner"
        ? playCard(game, "radiant", selected, row)
        : playCard(game, "radiant", selected);
    if (next === game) return;
    setGame(next);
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
  const hint = selectedUnit ? hintFor(selectedUnit) : "";
  const target = selectedUnit ? playTarget(selectedUnit) : null;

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
          targetRows={targetsOnSide(target, "dire")}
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
          targetRows={targetsOnSide(target, "radiant")}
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
            Свет {playerPower(game, "radiant")} : {playerPower(game, "dire")}{" "}
            Тьма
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
  targetRows,
  onRowClick,
}: {
  side: Side;
  game: GameState;
  targetRows: Row[];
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
            <span className="side-power-num">{playerPower(game, side)}</span>
            <span className="side-power-label">сила</span>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        {rows.map((row) => {
          const units = player.board[row];
          const isTarget = targetRows.includes(row);
          const weatherHere = game.weather[row];
          const protectedRow = player.banners[row];
          const rune = player.runes[row];
          const frozen = isRowWeathered(game, side, row);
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
            >
              <div className="row-label">
                <div className="row-label-top">
                  <span className="row-icon" aria-hidden="true">
                    {ROW_INFO[row].icon}
                  </span>
                  <span className="row-name">{ROW_INFO[row].name}</span>
                  <span className="row-power" title="Сила ряда">
                    {rowPower(game, side, row)}
                  </span>
                </div>
                {hasEffects ? (
                  <div className="row-effects">
                    {weatherHere ? (
                      <span
                        className={`row-badge row-badge--weather ${protectedRow ? "row-badge--blocked" : ""}`}
                        title={
                          protectedRow
                            ? "Погода: не действует — ряд под знаменем"
                            : `Погода: ${WEATHER_INFO[row].name} — сила карт ряда равна 1`
                        }
                      >
                        <span aria-hidden="true">{WEATHER_INFO[row].icon}</span>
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
                  </div>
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
          );
        })}
      </div>
    </section>
  );
}

function BoardUnit({
  unit,
  owner,
  power,
  frozen,
}: {
  unit: Unit;
  owner: Side;
  power: number;
  frozen: boolean;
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
  return (
    <div
      className={`unit-card unit-card--${owner} ${row ? `unit-card--${row}` : ""} ${frozen ? "unit-card--frozen" : ""}`}
      title={`${def.name} (${def.latin}) — сила ${power}${frozen ? ` (под погодой, запас ${unit.power})` : ""}${ability.name ? ` · ${ability.name}: ${ability.text}` : ""}`}
    >
      <span className={powerClass}>{power}</span>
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
          const rule = cardRule(def);
          const specialKind = def.kind === "hero" ? null : def.kind;
          const special = specialKind !== null;
          const offset = index - (count - 1) / 2;
          const angle = offset * step;
          const lift = offset * offset * 0.35;
          const isSelected = selected === unit.uid;
          const style = {
            "--angle": `${angle}deg`,
            "--lift": `${lift}px`,
          } as CSSProperties;
          const kindInfo = specialKind ? SPECIAL_INFO[specialKind] : null;
          const ariaLabel = kindInfo
            ? `${def.name}, ${kindInfo.name}: ${rule}`
            : `${def.name}, сила ${unit.power}, ${def.row ? ROW_INFO[def.row].name : ""}${ability.name ? `, ${ability.name}: ${rule}` : ""}`;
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
                data-kind={def.kind}
                data-row={def.row ?? undefined}
                data-can-act={canAct ? "true" : "false"}
                aria-pressed={isSelected}
                aria-label={ariaLabel}
                onClick={() => onSelect(unit.uid)}
              >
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
                        <span aria-hidden="true">{kindInfo.icon}</span>{" "}
                        {kindInfo.name}
                      </span>
                    ) : (
                      <>
                        <span className="hc-power">{unit.power}</span>
                        {ability.name ? (
                          <span className="hc-ability">
                            <span aria-hidden="true">{ability.icon}</span>{" "}
                            {ability.name}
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
      <div className="modal">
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
    <Overlay>
      <p className="overlay-kicker">Памятка</p>
      <h2 className="overlay-title">Правила партии</h2>
      <ul className="rules-list">
        <li>
          Вы — <strong>Свет</strong>, бот — <strong>Тьма</strong>. У каждого
          своя колода из 30 карт: 22 героя (8 ближнего боя, 8 дальнего, 6
          осадных) и 8 особых карт — 3 погоды, «Ясная погода», 3 руны и знамя.
        </li>
        <li>
          Ходите по очереди: сыграйте карту или скажите «Пас». Герой и руна
          встают только в свой ряд. Спасовавший больше не играет в этом раунде;
          когда спасовали оба, раунд выигрывает тот, у кого больше сумма сил на
          поле с учётом погоды, рун и знамён.
        </li>
        <li>
          Матч идёт до двух побед. Перед вторым раундом каждый берёт 2 карты,
          перед третьим — 1. Поле, погода, руны и знамёна очищаются перед новым
          раундом.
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
