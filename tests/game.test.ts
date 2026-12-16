import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CARDS, cardArt, deckIds } from "../src/game/cards";
import type { Side } from "../src/game/cards";
import { applyAiAction, chooseAiAction } from "../src/game/ai";
import {
  canPlayCard,
  createGame,
  pass,
  playCard,
  playerPower,
  rowPower,
  startNextRound,
} from "../src/game/engine";
import type { GameState, Rng, Unit } from "../src/game/engine";

function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Кладёт карту из колоды (или из руки) первой в руку стороны. */
function giveCard(state: GameState, side: Side, defId: string): Unit {
  const player = state.players[side];
  const deckIndex = player.deck.findIndex((u) => u.defId === defId);
  if (deckIndex >= 0) {
    const [unit] = player.deck.splice(deckIndex, 1);
    player.hand.unshift(unit);
    return unit;
  }
  const inHand = player.hand.find((u) => u.defId === defId);
  if (!inHand) throw new Error(`Карта ${defId} не найдена у ${side}`);
  player.hand = [inHand, ...player.hand.filter((u) => u.uid !== inHand.uid)];
  return inHand;
}

/** Берёт карту из руки и кладёт её на поле в указанный ряд с нужной силой. */
function placeUnit(
  state: GameState,
  side: Side,
  row: "melee" | "ranged" | "siege",
  power: number,
): Unit {
  const player = state.players[side];
  const unit = player.hand.pop();
  if (!unit) throw new Error("Пустая рука");
  unit.row = row;
  unit.power = power;
  player.board[row].push(unit);
  return unit;
}

describe("колода и старт партии", () => {
  it("у каждой стороны 22 героя: 10 в руке, 12 в колоде, 8/8/6 по рядам", () => {
    expect(CARDS).toHaveLength(44);
    expect(deckIds("radiant")).toHaveLength(22);
    expect(deckIds("dire")).toHaveLength(22);
    expect(new Set(CARDS.map((c) => c.id)).size).toBe(44);

    const game = createGame(seededRng(1));
    for (const side of ["radiant", "dire"] as Side[]) {
      const player = game.players[side];
      expect(player.hand).toHaveLength(10);
      expect(player.deck).toHaveLength(12);
      const all = [...player.hand, ...player.deck];
      const counts = { melee: 0, ranged: 0, siege: 0 };
      for (const unit of all) counts[unit.row] += 1;
      expect(counts).toEqual({ melee: 8, ranged: 8, siege: 6 });
      expect(new Set(all.map((u) => u.uid)).size).toBe(22);
    }
    expect(game.round).toBe(1);
    expect(game.turn).toBe("radiant");
    expect(game.phase).toBe("playing");
    expect(game.players.radiant.roundWins).toBe(0);
    expect(game.players.dire.roundWins).toBe(0);
  });
});

describe("портреты героев", () => {
  it("у каждой карты есть портрет 400×250 из public/heroes", () => {
    for (const card of CARDS) {
      expect(cardArt(card.id)).toBe(`/heroes/${card.id}.png`);
      const file = join(process.cwd(), "public", "heroes", `${card.id}.png`);
      expect(existsSync(file), `нет портрета для ${card.id}`).toBe(true);
      const bytes = readFileSync(file);
      expect([...bytes.subarray(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);
      expect(bytes.readUInt32BE(16)).toBe(400);
      expect(bytes.readUInt32BE(20)).toBe(250);
    }
  });
});

describe("ходы и способности", () => {
  it("карта ложится в свой ряд, ход переходит сопернику", () => {
    const game = createGame(seededRng(3));
    const jug = giveCard(game, "radiant", "juggernaut");
    const afterPlay = playCard(game, "radiant", jug.uid);

    expect(afterPlay.players.radiant.board.melee).toHaveLength(1);
    expect(afterPlay.players.radiant.board.melee[0].defId).toBe("juggernaut");
    expect(rowPower(afterPlay.players.radiant, "melee")).toBe(7);
    expect(playerPower(afterPlay.players.radiant)).toBe(7);
    expect(afterPlay.turn).toBe("dire");
    expect(canPlayCard(afterPlay, "radiant", jug.uid)).toBe(false);

    const direCard = afterPlay.players.dire.hand[0];
    expect(canPlayCard(afterPlay, "dire", direCard.uid)).toBe(true);
    const next = playCard(afterPlay, "dire", direCard.uid);
    expect(next.turn).toBe("radiant");
    expect(next.players.dire.hand).toHaveLength(9);
    expect(playerPower(next.players.dire)).toBeGreaterThan(0);
  });

  it("чужой ход и повторная карта отклоняются", () => {
    const game = createGame(seededRng(3));
    const jug = giveCard(game, "radiant", "juggernaut");
    const direCard = game.players.dire.hand[0];
    expect(playCard(game, "dire", direCard.uid)).toBe(game);
    const once = playCard(game, "radiant", jug.uid);
    expect(playCard(once, "radiant", jug.uid)).toBe(once);
  });

  it("боевой дух даёт +1 остальным своим картам только в этом ряду", () => {
    const game = createGame(seededRng(11));
    placeUnit(game, "radiant", "ranged", 5);
    placeUnit(game, "radiant", "melee", 4);
    const cm = giveCard(game, "radiant", "crystal-maiden");
    const next = playCard(game, "radiant", cm.uid);

    const ranged = next.players.radiant.board.ranged;
    expect(ranged.map((u) => u.power)).toEqual([6, 3]);
    expect(rowPower(next.players.radiant, "melee")).toBe(4);
    expect(rowPower(next.players.radiant, "ranged")).toBe(9);
  });

  it("полководец удваивает силу остальных своих карт в ряду", () => {
    const game = createGame(seededRng(12));
    placeUnit(game, "radiant", "melee", 5);
    placeUnit(game, "radiant", "melee", 3);
    const kunkka = giveCard(game, "radiant", "kunkka");
    const next = playCard(game, "radiant", kunkka.uid);

    const powers = next.players.radiant.board.melee.map((u) => u.power);
    expect(powers).toEqual([10, 6, 7]);
  });

  it("залп бьёт сильнейшую карту врага в том же ряду", () => {
    const game = createGame(seededRng(13));
    const strong = placeUnit(game, "dire", "melee", 5);
    const weak = placeUnit(game, "dire", "melee", 3);
    const shaker = giveCard(game, "radiant", "earthshaker");
    const next = playCard(game, "radiant", shaker.uid);

    const targets = next.players.dire.board.melee;
    expect(targets.find((u) => u.uid === strong.uid)?.power).toBe(3);
    expect(targets.find((u) => u.uid === weak.uid)?.power).toBe(3);
    expect(next.players.dire.discard).toHaveLength(0);
  });

  it("залп добивает карту с силой 0 и меньше, она уходит в сброс", () => {
    const game = createGame(seededRng(14));
    const victim = placeUnit(game, "dire", "melee", 2);
    const shaker = giveCard(game, "radiant", "earthshaker");
    const next = playCard(game, "radiant", shaker.uid);

    expect(next.players.dire.board.melee).toHaveLength(0);
    expect(next.players.dire.discard.map((u) => u.uid)).toContain(victim.uid);
    expect(next.players.dire.discard[0].power).toBeGreaterThan(0);
    expect(rowPower(next.players.radiant, "melee")).toBe(6);
  });

  it("лекарь возвращает сильнейшую карту из сброса в свой ряд", () => {
    const game = createGame(seededRng(15));
    const weak = game.players.radiant.hand.pop()!;
    weak.power = 4;
    const strong = game.players.radiant.hand.pop()!;
    strong.power = 8;
    game.players.radiant.discard.push(weak, strong);
    const dazzle = giveCard(game, "radiant", "dazzle");
    const next = playCard(game, "radiant", dazzle.uid);

    const ranged = next.players.radiant.board.ranged;
    expect(ranged.map((u) => u.uid)).toContain(strong.uid);
    expect(ranged.map((u) => u.uid)).not.toContain(weak.uid);
    expect(next.players.radiant.discard.map((u) => u.uid)).toEqual([weak.uid]);
    expect(ranged.find((u) => u.uid === strong.uid)?.row).toBe("ranged");
    expect(rowPower(next.players.radiant, "ranged")).toBe(11);
  });

  it("шпион встаёт к врагу, а сыгравший берёт 2 карты", () => {
    const game = createGame(seededRng(16));
    const spy = giveCard(game, "radiant", "bounty-hunter");
    const handBefore = game.players.radiant.hand.length;
    const deckBefore = game.players.radiant.deck.length;
    const next = playCard(game, "radiant", spy.uid);

    expect(next.players.dire.board.melee.map((u) => u.uid)).toContain(spy.uid);
    expect(next.players.radiant.board.melee).toHaveLength(0);
    expect(next.players.radiant.hand).toHaveLength(handBefore - 1 + 2);
    expect(next.players.radiant.deck).toHaveLength(deckBefore - 2);
    expect(playerPower(next.players.dire)).toBe(2);
    expect(next.turn).toBe("dire");
  });
});

describe("пас и раунды", () => {
  it("после паса соперник ходит подряд, раунд кончается по двум пасам", () => {
    const game = createGame(seededRng(4));
    const first = giveCard(game, "radiant", "juggernaut");
    let state = playCard(game, "radiant", first.uid);

    state = pass(state, "dire");
    expect(state.phase).toBe("playing");
    expect(state.turn).toBe("radiant");
    expect(state.players.dire.passed).toBe(true);

    const second = giveCard(state, "radiant", "timbersaw");
    state = playCard(state, "radiant", second.uid);
    expect(state.phase).toBe("playing");
    expect(state.turn).toBe("radiant");

    state = pass(state, "radiant");
    expect(state.phase).toBe("roundEnd");
    expect(state.roundWinner).toBe("radiant");
    expect(state.players.radiant.roundWins).toBe(1);
    expect(state.players.dire.roundWins).toBe(0);
    expect(playerPower(state.players.radiant)).toBe(15);
  });

  it("пас не в свой ход ничего не меняет", () => {
    const game = createGame(seededRng(4));
    expect(pass(game, "dire")).toBe(game);
  });

  it("пустая рука — автоматический пас", () => {
    const game = createGame(seededRng(5));
    const only = giveCard(game, "radiant", "juggernaut");
    game.players.radiant.hand = [only];
    const next = playCard(game, "radiant", only.uid);

    expect(next.players.radiant.hand).toHaveLength(0);
    expect(next.players.radiant.passed).toBe(true);
    expect(next.phase).toBe("playing");
    expect(next.turn).toBe("dire");
  });

  it("ничья в раунде не даёт кристаллов, следующий раунд начинает другая сторона", () => {
    const game = createGame(seededRng(6));
    let state = pass(game, "radiant");
    state = pass(state, "dire");

    expect(state.phase).toBe("roundEnd");
    expect(state.roundWinner).toBe("draw");
    expect(state.players.radiant.roundWins).toBe(0);
    expect(state.players.dire.roundWins).toBe(0);

    state = startNextRound(state);
    expect(state.round).toBe(2);
    expect(state.starter).toBe("dire");
    expect(state.turn).toBe("dire");
    expect(state.phase).toBe("playing");
    expect(state.players.radiant.hand).toHaveLength(12);
    expect(state.players.dire.hand).toHaveLength(12);
  });

  it("новый раунд очищает поле, добирает карты и начинает победитель раунда", () => {
    const game = createGame(seededRng(7));
    const jug = giveCard(game, "radiant", "juggernaut");
    let state = playCard(game, "radiant", jug.uid);
    state = pass(state, "dire");
    state = pass(state, "radiant");
    expect(state.phase).toBe("roundEnd");

    const handBefore = state.players.radiant.hand.length;
    const deckBefore = state.players.radiant.deck.length;
    const next = startNextRound(state);

    expect(next.round).toBe(2);
    expect(next.starter).toBe("radiant");
    expect(next.turn).toBe("radiant");
    expect(next.phase).toBe("playing");
    expect(next.players.radiant.board.melee).toHaveLength(0);
    expect(next.players.dire.board.melee).toHaveLength(0);
    expect(next.players.radiant.discard.map((u) => u.defId)).toContain(
      "juggernaut",
    );
    expect(next.players.radiant.hand).toHaveLength(handBefore + 2);
    expect(next.players.radiant.deck).toHaveLength(deckBefore - 2);
    expect(next.players.dire.hand).toHaveLength(12);
    expect(next.players.radiant.passed).toBe(false);
    expect(next.players.dire.passed).toBe(false);
  });

  it("матч идёт до двух побед и заканчивается досрочно", () => {
    let state = createGame(seededRng(8));
    const cards = ["juggernaut", "timbersaw"];

    for (let round = 1; round <= 2; round++) {
      const card = giveCard(state, "radiant", cards[round - 1]);
      state = playCard(state, "radiant", card.uid);
      state = pass(state, "dire");
      state = pass(state, "radiant");
      if (round === 1) {
        expect(state.phase).toBe("roundEnd");
        state = startNextRound(state);
        expect(state.round).toBe(2);
      }
    }

    expect(state.phase).toBe("gameOver");
    expect(state.winner).toBe("radiant");
    expect(state.players.radiant.roundWins).toBe(2);
    expect(startNextRound(state)).toBe(state);
  });

  it("после третьего раунда без двух побед матч заканчивается по счёту раундов", () => {
    let state = createGame(seededRng(9));
    // Раунд 1 — за Светом.
    let card = giveCard(state, "radiant", "juggernaut");
    state = playCard(state, "radiant", card.uid);
    state = pass(state, "dire");
    state = pass(state, "radiant");
    state = startNextRound(state);
    // Раунд 2 начинает победитель первого — Свет; Свет пасует, Тьма забирает раунд.
    expect(state.starter).toBe("radiant");
    state = pass(state, "radiant");
    card = giveCard(state, "dire", "pudge");
    state = playCard(state, "dire", card.uid);
    state = pass(state, "dire");
    expect(state.roundWinner).toBe("dire");
    state = startNextRound(state);
    expect(state.round).toBe(3);
    expect(state.starter).toBe("dire");
    // Раунд 3 — ничья, счёт раундов 1:1, матч — ничья.
    state = pass(state, "dire");
    state = pass(state, "radiant");
    expect(state.phase).toBe("gameOver");
    expect(state.winner).toBe("draw");
    expect(state.players.radiant.roundWins).toBe(1);
    expect(state.players.dire.roundWins).toBe(1);
  });
});

describe("бот", () => {
  it("не ходит, когда не его ход", () => {
    const game = createGame(seededRng(20));
    expect(chooseAiAction(game, "dire")).toBeNull();
  });

  it("догоняет после паса игрока, если это укладывается в две карты", () => {
    let state = createGame(seededRng(21));
    placeUnit(state, "radiant", "melee", 1);
    state.players.radiant.passed = true;
    state.turn = "dire";

    for (let step = 0; step < 6 && state.phase === "playing"; step++) {
      const action = chooseAiAction(state, "dire");
      expect(action).not.toBeNull();
      state = applyAiAction(state, "dire", action!);
    }

    expect(state.phase).toBe("roundEnd");
    expect(state.roundWinner).toBe("dire");
    expect(state.players.dire.hand.length).toBeGreaterThanOrEqual(8);
  });

  it("пасует, когда догнать дорого, и бережёт карты", () => {
    let state = createGame(seededRng(22));
    placeUnit(state, "radiant", "melee", 40);
    state.players.radiant.passed = true;
    state.turn = "dire";

    const action = chooseAiAction(state, "dire");
    expect(action).toEqual({ type: "pass" });
    state = applyAiAction(state, "dire", action!);
    expect(state.phase).toBe("roundEnd");
    expect(state.roundWinner).toBe("radiant");
    expect(state.players.dire.hand).toHaveLength(10);
  });

  it("пасует с большим запасом, пока игрок ещё не пасовал", () => {
    const state = createGame(seededRng(23));
    placeUnit(state, "dire", "melee", 20);
    state.turn = "dire";
    expect(chooseAiAction(state, "dire")).toEqual({ type: "pass" });
  });

  it("играет карту, когда игрок не пасовал и запаса нет", () => {
    const state = createGame(seededRng(24));
    state.turn = "dire";
    const action = chooseAiAction(state, "dire");
    expect(action?.type).toBe("play");
    if (action?.type !== "play") return;
    expect(state.players.dire.hand.map((u) => u.uid)).toContain(action.uid);
    const next = applyAiAction(state, "dire", action);
    expect(playerPower(next.players.dire)).toBeGreaterThan(0);
    expect(next.turn).toBe("radiant");
  });

  it("в третьем раунде догоняет, даже если нужно больше двух карт", () => {
    let state = createGame(seededRng(25));
    state.round = 3;
    placeUnit(state, "radiant", "melee", 12);
    state.players.radiant.passed = true;
    state.turn = "dire";

    const action = chooseAiAction(state, "dire");
    expect(action?.type).toBe("play");
    for (let step = 0; step < 10 && state.phase === "playing"; step++) {
      const nextAction = chooseAiAction(state, "dire");
      if (!nextAction) break;
      state = applyAiAction(state, "dire", nextAction);
    }
    expect(state.phase).not.toBe("playing");
    expect(playerPower(state.players.dire)).toBeGreaterThanOrEqual(
      playerPower(state.players.radiant),
    );
  });
});
