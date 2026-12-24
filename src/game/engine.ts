import {
  ROWS,
  ROW_INFO,
  SIDE_INFO,
  SIDES,
  cardById,
  cardFitsRow,
  cardRows,
  deckProblem,
  defaultDeckIds,
  weatherPower,
  weatherRule,
} from "./cards";
import type { Ability, CardDef, Row, Side } from "./cards";

export const HAND_SIZE = 10;
export const DAWN_BONUS = 1;
export const HARVEST_BONUS = 1;

export type Rng = () => number;

export type Unit = {
  uid: string;
  defId: string;
  power: number;
  row: Row | null;
  ability: Ability;
};

export type PlayerState = {
  side: Side;
  deck: Unit[];
  hand: Unit[];
  discard: Unit[];
  board: Record<Row, Unit[]>;
  /** Благословение зари (Свет) ещё не израсходовано в этом раунде. */
  dawnReady: boolean;
  passed: boolean;
  roundWins: number;
};

/** Настройки матча из меню: сторона игрока и собранная им колода. */
export type GameSetup = {
  playerSide?: Side;
  playerDeck?: string[];
};

export type Phase = "playing" | "roundEnd" | "gameOver";

export type LogEntry = {
  text: string;
  side?: Side;
};

export type GameState = {
  round: number;
  turn: Side;
  starter: Side;
  phase: Phase;
  players: Record<Side, PlayerState>;
  /** Активная погода по рядам: бьёт по ряду обеих сторон. */
  weather: Record<Row, boolean>;
  /** Сторона, наславшая активную погоду ряда; null — погода не действует или чужая вручную. */
  weatherBy: Record<Row, Side | null>;
  roundWinner: Side | "draw" | null;
  winner: Side | "draw" | null;
  nextUid: number;
  log: LogEntry[];
};

export function otherSide(side: Side): Side {
  return side === "radiant" ? "dire" : "radiant";
}

function shuffle<T>(items: T[], rng: Rng): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function freshRows(): Record<Row, boolean> {
  return { melee: false, ranged: false, siege: false };
}

function freshWeatherBy(): Record<Row, Side | null> {
  return { melee: null, ranged: null, siege: null };
}

function freshBoard(): Record<Row, Unit[]> {
  return { melee: [], ranged: [], siege: [] };
}

function makeUnit(def: CardDef, uid: number): Unit {
  return {
    uid: `u${uid}`,
    defId: def.id,
    power: def.power,
    row: def.row,
    ability: def.ability,
  };
}

export function unitName(unit: Unit): string {
  return cardById(unit.defId).name;
}

function rowOf(def: CardDef): Row {
  if (!def.row) throw new Error(`У карты ${def.id} нет ряда`);
  return def.row;
}

function toDiscard(unit: Unit): Unit {
  const def = cardById(unit.defId);
  return { ...unit, power: def.power, row: def.row };
}

function drawCards(player: PlayerState, count: number): number {
  let drawn = 0;
  for (let i = 0; i < count && player.deck.length > 0; i++) {
    const next = player.deck.pop();
    if (next) {
      player.hand.push(next);
      drawn += 1;
    }
  }
  return drawn;
}

/** Кладёт карту в ряд. */
function placeOnBoard(player: PlayerState, row: Row, unit: Unit): void {
  unit.row = row;
  player.board[row].push(unit);
}

/** Погода действует на ряд. */
export function isRowWeathered(
  state: GameState,
  _side: Side,
  row: Row,
): boolean {
  return state.weather[row];
}

/** Видимая сила карты: под погодой — по правилу ряда и источника, иначе накопленная сила. */
export function unitPower(state: GameState, side: Side, unit: Unit): number {
  if (unit.row && isRowWeathered(state, side, unit.row)) {
    return weatherPower(side, state.weatherBy?.[unit.row] ?? null, unit.row);
  }
  return unit.power;
}

export function rowPower(state: GameState, side: Side, row: Row): number {
  return state.players[side].board[row].reduce(
    (sum, unit) => sum + unitPower(state, side, unit),
    0,
  );
}

export function playerPower(state: GameState, side: Side): number {
  return ROWS.reduce((sum, row) => sum + rowPower(state, side, row), 0);
}

export function createGame(
  rng: Rng = Math.random,
  setup: GameSetup = {},
): GameState {
  const playerSide = setup.playerSide ?? "radiant";
  const enemySide = otherSide(playerSide);
  const decks: Record<Side, string[]> = {
    radiant: defaultDeckIds("radiant"),
    dire: defaultDeckIds("dire"),
  };
  if (setup.playerDeck) {
    const problem = deckProblem(playerSide, setup.playerDeck);
    if (problem) throw new Error(problem);
    decks[playerSide] = [...setup.playerDeck];
  }
  decks[enemySide] = defaultDeckIds(enemySide);

  let nextUid = 1;
  const makePlayer = (side: Side): PlayerState => {
    const cards = shuffle(decks[side], rng).map((id) =>
      makeUnit(cardById(id), nextUid++),
    );
    const hand = cards.splice(0, HAND_SIZE);
    return {
      side,
      deck: cards,
      hand,
      discard: [],
      board: freshBoard(),
      dawnReady: true,
      passed: false,
      roundWins: 0,
    };
  };

  const state: GameState = {
    round: 1,
    turn: "radiant",
    starter: "radiant",
    phase: "playing",
    players: { radiant: makePlayer("radiant"), dire: makePlayer("dire") },
    weather: freshRows(),
    weatherBy: freshWeatherBy(),
    roundWinner: null,
    winner: null,
    nextUid,
    log: [{ text: "Раунд 1. Первым ходит Свет." }],
  };
  settle(state);
  return state;
}

function pushLog(state: GameState, text: string, side?: Side): void {
  state.log.push(side ? { text, side } : { text });
}

export function canPlayCard(
  state: GameState,
  side: Side,
  uid: string,
): boolean {
  if (state.phase !== "playing" || state.turn !== side) return false;
  const player = state.players[side];
  if (player.passed) return false;
  return player.hand.some((unit) => unit.uid === uid);
}

/** Все ряды, куда эту карту можно положить прямо сейчас. */
export function playableRows(state: GameState, side: Side, uid: string): Row[] {
  if (!canPlayCard(state, side, uid)) return [];
  const unit = state.players[side].hand.find((u) => u.uid === uid);
  if (!unit) return [];
  const def = cardById(unit.defId);
  if (def.kind === "hero") return cardRows(def);
  if (def.kind === "weather" && def.row) return [def.row];
  return [];
}

/**
 * Разыгрывает карту из руки.
 * Герой и погода сами знают свой ряд; для героя со вторым рядом
 * (Террорблейд) можно передать targetRow — "melee" или "ranged".
 */
export function playCard(
  state: GameState,
  side: Side,
  uid: string,
  targetRow?: Row,
): GameState {
  if (!canPlayCard(state, side, uid)) return state;
  const pending = state.players[side].hand.find((unit) => unit.uid === uid);
  if (!pending) return state;

  const pendingDef = cardById(pending.defId);

  let plannedHeroRow: Row | null = null;
  if (pendingDef.kind === "hero") {
    const candidate = targetRow ?? pending.row ?? pendingDef.row;
    if (!candidate || !cardFitsRow(pendingDef, candidate)) return state;
    plannedHeroRow = candidate;
  }

  const next = structuredClone(state);
  const player = next.players[side];
  const enemy = next.players[otherSide(side)];
  const index = player.hand.findIndex((unit) => unit.uid === uid);
  const [unit] = player.hand.splice(index, 1);
  if (!unit) return state;

  const def = cardById(unit.defId);
  const name = def.name;
  const sideName = SIDE_INFO[side].name;

  switch (def.kind) {
    case "hero": {
      const row = plannedHeroRow ?? rowOf(def);
      if (unit.ability === "spy") {
        placeOnBoard(enemy, row, unit);
        const drawn = drawCards(player, 2);
        pushLog(
          next,
          `${sideName}: «${name}» уходит шпионить к сопернику, вы берёте ${drawn} карт${drawn === 1 ? "у" : "ы"}.`,
          side,
        );
      } else {
        if (side === "radiant" && player.dawnReady) {
          player.dawnReady = false;
          unit.power += DAWN_BONUS;
          pushLog(
            next,
            `${sideName}: «${name}» получает благословение зари: +${DAWN_BONUS} к силе.`,
            side,
          );
        }
        placeOnBoard(player, row, unit);
        applyAbility(next, side, unit);
      }
      break;
    }
    case "weather": {
      const row = rowOf(def);
      next.weather[row] = true;
      next.weatherBy[row] = side;
      pushLog(
        next,
        `${sideName}: «${name}» — погода в ряду «${ROW_INFO[row].name}»: ${weatherRule(row, side)}.`,
        side,
      );
      player.discard.push(toDiscard(unit));
      break;
    }
    case "clear": {
      next.weather = freshRows();
      next.weatherBy = freshWeatherBy();
      pushLog(next, `${sideName}: «${name}» — вся погода развеялась.`, side);
      player.discard.push(toDiscard(unit));
      break;
    }
  }

  const opponent = next.players[otherSide(side)];
  if (!opponent.passed) {
    next.turn = otherSide(side);
  }
  settle(next);
  return next;
}

function applyAbility(state: GameState, side: Side, unit: Unit): void {
  const player = state.players[side];
  const enemy = state.players[otherSide(side)];
  const name = unitName(unit);
  const sideName = SIDE_INFO[side].name;
  const row = unit.row ?? rowOf(cardById(unit.defId));
  const rowName = ROW_INFO[row].name;

  switch (unit.ability) {
    case "morale": {
      const allies = player.board[row].filter((u) => u.uid !== unit.uid);
      for (const ally of allies) ally.power += 1;
      pushLog(
        state,
        `${sideName}: «${name}» — боевой дух, +1 к своим в ряду «${rowName}»${allies.length === 0 ? " (ряд пуст)" : ""}.`,
        side,
      );
      break;
    }
    case "commander": {
      const allies = player.board[row].filter((u) => u.uid !== unit.uid);
      for (const ally of allies) ally.power *= 2;
      pushLog(
        state,
        `${sideName}: «${name}» — полководец, сила остальных карт в ряду «${rowName}» удвоена.`,
        side,
      );
      break;
    }
    case "volley": {
      const targets = enemy.board[row];
      if (targets.length === 0) {
        pushLog(
          state,
          `${sideName}: «${name}» — залп в пустой ряд «${rowName}».`,
          side,
        );
        break;
      }
      let target = targets[0];
      for (const candidate of targets) {
        const visible = unitPower(state, enemy.side, candidate);
        const bestVisible = unitPower(state, enemy.side, target);
        if (
          visible > bestVisible ||
          (visible === bestVisible && candidate.power > target.power)
        ) {
          target = candidate;
        }
      }
      const targetName = unitName(target);
      target.power -= 2;
      if (target.power <= 0) {
        enemy.board[row] = targets.filter((u) => u.uid !== target.uid);
        if (!cardById(target.defId).token) {
          enemy.discard.push(toDiscard(target));
        }
        pushLog(
          state,
          `${sideName}: «${name}» — залп: «${targetName}» (${SIDE_INFO[enemy.side].name}) уничтожен.`,
          side,
        );
        if (side === "dire") {
          unit.power += HARVEST_BONUS;
          pushLog(
            state,
            `${sideName}: «${name}» — тёмная жатва, +${HARVEST_BONUS} к силе.`,
            side,
          );
        }
      } else {
        pushLog(
          state,
          `${sideName}: «${name}» — залп: «${targetName}» (${SIDE_INFO[enemy.side].name}) теряет 2 силы, осталось ${unitPower(state, enemy.side, target)}.`,
          side,
        );
      }
      break;
    }
    case "heal": {
      const fallen = player.discard.filter((u) => {
        const card = cardById(u.defId);
        return card.kind === "hero" && !card.token && cardFitsRow(card, row);
      });
      if (fallen.length === 0) {
        pushLog(
          state,
          `${sideName}: «${name}» — лекарь, но в сбросе нет героев для ряда «${rowName}».`,
          side,
        );
        break;
      }
      let best = fallen[0];
      for (const candidate of fallen) {
        if (candidate.power > best.power) best = candidate;
      }
      const revived: Unit = { ...best, row };
      player.discard = player.discard.filter((u) => u.uid !== best.uid);
      placeOnBoard(player, row, revived);
      pushLog(
        state,
        `${sideName}: «${name}» — лекарь возвращает «${unitName(revived)}» в ряд «${rowName}».`,
        side,
      );
      break;
    }
    case "mirror": {
      const board = player.board[row];
      const idx = board.findIndex((u) => u.uid === unit.uid);
      if (idx !== -1) {
        const cloneDef = cardById("terrorblade-mirror");
        const left = makeUnit(cloneDef, state.nextUid++);
        left.row = row;
        const right = makeUnit(cloneDef, state.nextUid++);
        right.row = row;
        board.splice(idx, 1, left, unit, right);
      }
      pushLog(
        state,
        `${sideName}: «${name}» — зеркальный раскол, по бокам встают два «Зеркала Терора» (сила 1).`,
        side,
      );
      break;
    }
    case "none":
    case "spy":
      pushLog(state, `${sideName} играет «${name}».`, side);
      break;
  }
}

export function pass(state: GameState, side: Side): GameState {
  if (state.phase !== "playing" || state.turn !== side) return state;
  const player = state.players[side];
  if (player.passed) return state;

  const next = structuredClone(state);
  next.players[side].passed = true;
  pushLog(next, `${SIDE_INFO[side].name} говорит «пас».`, side);
  settle(next);
  return next;
}

/**
 * Достраивает состояние после любого действия: пустая рука — пас,
 * оба спасовали — конец раунда, ход всегда у того, кто ещё не спасовал.
 */
function settle(state: GameState): void {
  if (state.phase !== "playing") return;

  for (const side of SIDES) {
    const player = state.players[side];
    if (!player.passed && player.hand.length === 0) {
      player.passed = true;
      pushLog(state, `${SIDE_INFO[side].name}: карты кончились — пас.`, side);
    }
  }

  if (state.players.radiant.passed && state.players.dire.passed) {
    finishRound(state);
    return;
  }

  if (state.players[state.turn].passed) {
    state.turn = otherSide(state.turn);
  }
}

function finishRound(state: GameState): void {
  const radiant = playerPower(state, "radiant");
  const dire = playerPower(state, "dire");
  const round = state.round;

  if (radiant > dire) {
    state.players.radiant.roundWins += 1;
    state.roundWinner = "radiant";
    pushLog(
      state,
      `Раунд ${round}: Свет ${radiant} : ${dire} Тьма — раунд за Светом.`,
    );
  } else if (dire > radiant) {
    state.players.dire.roundWins += 1;
    state.roundWinner = "dire";
    pushLog(
      state,
      `Раунд ${round}: Свет ${radiant} : ${dire} Тьма — раунд за Тьмой.`,
    );
  } else {
    state.roundWinner = "draw";
    pushLog(state, `Раунд ${round}: Свет ${radiant} : ${dire} Тьма — ничья.`);
  }

  const wins = state.players.radiant.roundWins;
  const losses = state.players.dire.roundWins;

  if (wins >= 2) {
    state.phase = "gameOver";
    state.winner = "radiant";
    pushLog(state, "Матч за Светом!");
  } else if (losses >= 2) {
    state.phase = "gameOver";
    state.winner = "dire";
    pushLog(state, "Матч за Тьмой!");
  } else if (round >= 3) {
    state.phase = "gameOver";
    state.winner = wins > losses ? "radiant" : losses > wins ? "dire" : "draw";
    pushLog(
      state,
      state.winner === "draw"
        ? "Матч окончен вничью."
        : `Матч за ${SIDE_INFO[state.winner].name}ом!`,
    );
  } else {
    state.phase = "roundEnd";
  }
}

export function startNextRound(state: GameState): GameState {
  if (state.phase !== "roundEnd") return state;

  const next = structuredClone(state);
  const previousStarter = next.starter;
  next.round += 1;
  next.weather = freshRows();
  next.weatherBy = freshWeatherBy();

  for (const side of SIDES) {
    const player = next.players[side];
    for (const row of ROWS) {
      const persistent = player.board[row].filter(
        (u) => !cardById(u.defId).token,
      );
      player.discard.push(...persistent.map(toDiscard));
      player.board[row] = [];
    }
    player.dawnReady = true;
    player.passed = false;
    drawCards(player, next.round === 2 ? 2 : 1);
  }

  next.starter =
    next.roundWinner === "radiant" || next.roundWinner === "dire"
      ? next.roundWinner
      : otherSide(previousStarter);
  next.turn = next.starter;
  next.roundWinner = null;
  next.phase = "playing";
  pushLog(
    next,
    `Раунд ${next.round}. Первым ходит ${SIDE_INFO[next.starter].name}.`,
    next.starter,
  );
  settle(next);
  return next;
}
