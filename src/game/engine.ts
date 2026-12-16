import { ROWS, ROW_INFO, SIDE_INFO, SIDES, cardById, deckIds } from "./cards";
import type { Ability, CardDef, Row, Side } from "./cards";

export const HAND_SIZE = 10;

export type Rng = () => number;

export type Unit = {
  uid: string;
  defId: string;
  power: number;
  row: Row;
  ability: Ability;
};

export type PlayerState = {
  side: Side;
  deck: Unit[];
  hand: Unit[];
  discard: Unit[];
  board: Record<Row, Unit[]>;
  passed: boolean;
  roundWins: number;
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

function freshBoard(): Record<Row, Unit[]> {
  return { melee: [], ranged: [], siege: [] };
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

export function rowPower(player: PlayerState, row: Row): number {
  return player.board[row].reduce((sum, unit) => sum + unit.power, 0);
}

export function playerPower(player: PlayerState): number {
  return ROWS.reduce((sum, row) => sum + rowPower(player, row), 0);
}

export function createGame(rng: Rng = Math.random): GameState {
  let nextUid = 1;
  const makePlayer = (side: Side): PlayerState => {
    const cards = shuffle(deckIds(side), rng).map((id) =>
      makeUnit(cardById(id), nextUid++),
    );
    const hand = cards.splice(0, HAND_SIZE);
    return {
      side,
      deck: cards,
      hand,
      discard: [],
      board: freshBoard(),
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

export function playCard(state: GameState, side: Side, uid: string): GameState {
  if (!canPlayCard(state, side, uid)) return state;

  const next = structuredClone(state);
  const player = next.players[side];
  const enemy = next.players[otherSide(side)];
  const index = player.hand.findIndex((unit) => unit.uid === uid);
  const [unit] = player.hand.splice(index, 1);
  if (!unit) return state;

  const name = unitName(unit);
  const sideName = SIDE_INFO[side].name;

  if (unit.ability === "spy") {
    enemy.board[unit.row].push(unit);
    const drawn = drawCards(player, 2);
    pushLog(
      next,
      `${sideName}: «${name}» уходит шпионить к сопернику, вы берёте ${drawn} карт${drawn === 1 ? "у" : "ы"}.`,
      side,
    );
  } else {
    player.board[unit.row].push(unit);
    applyAbility(next, side, unit);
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
  const rowName = ROW_INFO[unit.row].name;

  switch (unit.ability) {
    case "morale": {
      const allies = player.board[unit.row].filter((u) => u.uid !== unit.uid);
      for (const ally of allies) ally.power += 1;
      pushLog(
        state,
        `${sideName}: «${name}» — боевой дух, +1 к своим в ряду «${rowName}»${allies.length === 0 ? " (ряд пуст)" : ""}.`,
        side,
      );
      break;
    }
    case "commander": {
      const allies = player.board[unit.row].filter((u) => u.uid !== unit.uid);
      for (const ally of allies) ally.power *= 2;
      pushLog(
        state,
        `${sideName}: «${name}» — полководец, сила остальных карт в ряду «${rowName}» удвоена.`,
        side,
      );
      break;
    }
    case "volley": {
      const targets = enemy.board[unit.row];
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
        if (candidate.power > target.power) target = candidate;
      }
      const targetName = unitName(target);
      target.power -= 2;
      if (target.power <= 0) {
        enemy.board[unit.row] = targets.filter((u) => u.uid !== target.uid);
        enemy.discard.push(toDiscard(target));
        pushLog(
          state,
          `${sideName}: «${name}» — залп: «${targetName}» (${SIDE_INFO[enemy.side].name}) уничтожен.`,
          side,
        );
      } else {
        pushLog(
          state,
          `${sideName}: «${name}» — залп: «${targetName}» (${SIDE_INFO[enemy.side].name}) теряет 2 силы, осталось ${target.power}.`,
          side,
        );
      }
      break;
    }
    case "heal": {
      const fallen = player.discard;
      if (fallen.length === 0) {
        pushLog(state, `${sideName}: «${name}» — лекарь, но сброс пуст.`, side);
        break;
      }
      let best = fallen[0];
      for (const candidate of fallen) {
        if (candidate.power > best.power) best = candidate;
      }
      const revived: Unit = { ...best, row: unit.row };
      player.discard = fallen.filter((u) => u.uid !== best.uid);
      player.board[unit.row].push(revived);
      pushLog(
        state,
        `${sideName}: «${name}» — лекарь возвращает «${unitName(revived)}» в ряд «${rowName}».`,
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
  const radiant = playerPower(state.players.radiant);
  const dire = playerPower(state.players.dire);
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

  for (const side of SIDES) {
    const player = next.players[side];
    for (const row of ROWS) {
      player.discard.push(...player.board[row].map(toDiscard));
      player.board[row] = [];
    }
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
