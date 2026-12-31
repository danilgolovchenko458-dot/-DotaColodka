import { BOSS_DIFFICULTIES } from "./bosses";
import { cardById } from "./cards";
import type { Row, Side } from "./cards";
import { otherSide, pass, playCard, playerPower } from "./engine";
import type { GameState } from "./engine";

export type AiAction = { type: "play"; uid: string } | { type: "pass" };

type PlayChoice = { uid: string };

/** Погода ряда разыгрывается только с целевым рядом, совпадающим с её типом. */
function weatherTargetRow(
  state: GameState,
  side: Side,
  uid: string,
): Row | undefined {
  const unit = state.players[side].hand.find((u) => u.uid === uid);
  if (!unit) return undefined;
  const def = cardById(unit.defId);
  return def.kind === "weather" && def.row ? def.row : undefined;
}

/** Одна карта в руке «стоит» немного больше своей силы: карты — запас на раунды. */
const CARD_ADVANTAGE = 2.5;

function evaluate(state: GameState, side: Side): number {
  const opponent = otherSide(side);
  const me = state.players[side];
  const them = state.players[opponent];
  return (
    playerPower(state, side) -
    playerPower(state, opponent) +
    CARD_ADVANTAGE * (me.hand.length - them.hand.length)
  );
}

function bestPlay(
  state: GameState,
  side: Side,
): { choice: PlayChoice; next: GameState; score: number } | null {
  let best: { choice: PlayChoice; next: GameState; score: number } | null =
    null;
  for (const unit of state.players[side].hand) {
    const next = playCard(
      state,
      side,
      unit.uid,
      weatherTargetRow(state, side, unit.uid),
    );
    if (next === state) continue;
    const score = evaluate(next, side);
    if (!best || score > best.score) {
      best = { choice: { uid: unit.uid }, next, score };
    }
  }
  return best;
}

/** Жадно подбирает карты, пока своя сила не станет больше чужой. */
function planToOvertake(state: GameState, side: Side): PlayChoice[] | null {
  const opponent = otherSide(side);
  let sim = state;
  const plan: PlayChoice[] = [];

  for (let step = 0; step < 20; step++) {
    const mine = playerPower(sim, side);
    const theirs = playerPower(sim, opponent);
    if (mine > theirs) return plan;
    if (sim.phase !== "playing" || sim.turn !== side) break;
    const play = bestPlay(sim, side);
    if (!play) break;
    plan.push(play.choice);
    sim = play.next;
  }

  const mine = playerPower(sim, side);
  const theirs = playerPower(sim, opponent);
  return plan.length > 0 && mine > theirs ? plan : null;
}

/**
 * Решение бота на его ход. Ничего не меняет в state: возвращает,
 * какую карту сыграть или что пора пасовать.
 */
export function chooseAiAction(state: GameState, side: Side): AiAction | null {
  if (state.phase !== "playing" || state.turn !== side) return null;
  const me = state.players[side];
  const opponent = state.players[otherSide(side)];
  if (me.passed) return null;
  if (me.hand.length === 0) return { type: "pass" };

  const myPower = playerPower(state, side);
  const theirPower = playerPower(state, otherSide(side));
  const mustWin = state.round === 3 || opponent.roundWins === 1;

  if (opponent.passed) {
    if (myPower > theirPower) return { type: "pass" };
    const plan = planToOvertake(state, side);
    if (!plan) return { type: "pass" };
    const budget = mustWin
      ? Number.POSITIVE_INFINITY
      : state.boss
        ? BOSS_DIFFICULTIES[state.boss.difficulty].catchUpCards
        : 2;
    const first = plan[0];
    return plan.length <= budget && first
      ? { type: "play", uid: first.uid }
      : { type: "pass" };
  }

  // Соперник ещё не пасовал: с большим запасом выгодно отдать ему раунд.
  if (!mustWin && myPower - theirPower >= 10 && me.hand.length >= 3) {
    return { type: "pass" };
  }

  const play = bestPlay(state, side);
  if (!play) return { type: "pass" };
  return { type: "play", uid: play.choice.uid };
}

export function applyAiAction(
  state: GameState,
  side: Side,
  action: AiAction,
): GameState {
  if (action.type === "pass") return pass(state, side);
  return playCard(
    state,
    side,
    action.uid,
    weatherTargetRow(state, side, action.uid),
  );
}
