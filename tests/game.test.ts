import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CARDS, cardArt, cardById, deckIds } from "../src/game/cards";
import type { Row, Side } from "../src/game/cards";
import { applyAiAction, chooseAiAction } from "../src/game/ai";
import {
  RUNE_BONUS,
  canPlayCard,
  createGame,
  isRowWeathered,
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

/** Берёт из руки карту-героя и кладёт её на поле в указанный ряд с нужной силой. */
function placeUnit(
  state: GameState,
  side: Side,
  row: Row,
  power: number,
): Unit {
  const player = state.players[side];
  const hero = [...player.hand]
    .reverse()
    .find((u) => cardById(u.defId).kind === "hero");
  if (!hero) {
    const deckIndex = player.deck.findIndex(
      (u) => cardById(u.defId).kind === "hero",
    );
    if (deckIndex < 0) throw new Error("В колоде нет героев");
    const [fromDeck] = player.deck.splice(deckIndex, 1);
    if (!fromDeck) throw new Error("В колоде нет героев");
    fromDeck.row = row;
    fromDeck.power = power;
    player.board[row].push(fromDeck);
    return fromDeck;
  }
  const index = player.hand.findIndex((u) => u.uid === hero.uid);
  const [unit] = player.hand.splice(index, 1);
  if (!unit) throw new Error("В руке нет героя");
  unit.row = row;
  unit.power = power;
  player.board[row].push(unit);
  return unit;
}

describe("колода и старт партии", () => {
  it("у каждой стороны 30 карт: 22 героя и 8 особых, 10 в руке, 20 в колоде", () => {
    const heroes = CARDS.filter((card) => card.kind === "hero");
    expect(heroes).toHaveLength(44);
    expect(CARDS).toHaveLength(60);
    expect(new Set(CARDS.map((c) => c.id)).size).toBe(60);
    expect(deckIds("radiant")).toHaveLength(30);
    expect(deckIds("dire")).toHaveLength(30);

    const game = createGame(seededRng(1));
    for (const side of ["radiant", "dire"] as Side[]) {
      const player = game.players[side];
      expect(player.hand).toHaveLength(10);
      expect(player.deck).toHaveLength(20);
      const all = [...player.hand, ...player.deck];
      expect(new Set(all.map((u) => u.uid)).size).toBe(30);

      const rowCounts = { melee: 0, ranged: 0, siege: 0 };
      const kindCounts = {
        hero: 0,
        weather: 0,
        clear: 0,
        rune: 0,
        banner: 0,
      };
      const weatherRows: Row[] = [];
      const runeRows: Row[] = [];
      for (const unit of all) {
        const def = cardById(unit.defId);
        kindCounts[def.kind] += 1;
        if (def.kind === "hero" && def.row) rowCounts[def.row] += 1;
        if (def.kind === "weather" && def.row) weatherRows.push(def.row);
        if (def.kind === "rune" && def.row) runeRows.push(def.row);
      }
      expect(rowCounts).toEqual({ melee: 8, ranged: 8, siege: 6 });
      expect(kindCounts).toEqual({
        hero: 22,
        weather: 3,
        clear: 1,
        rune: 3,
        banner: 1,
      });
      expect([...weatherRows].sort()).toEqual(["melee", "ranged", "siege"]);
      expect([...runeRows].sort()).toEqual(["melee", "ranged", "siege"]);
    }
    expect(game.round).toBe(1);
    expect(game.turn).toBe("radiant");
    expect(game.phase).toBe("playing");
    expect(game.players.radiant.roundWins).toBe(0);
    expect(game.players.dire.roundWins).toBe(0);
    expect(game.weather).toEqual({ melee: false, ranged: false, siege: false });
  });
});

describe("портреты героев", () => {
  it("у каждой карты-героя есть портрет 400×250 из public/heroes", () => {
    const heroes = CARDS.filter((card) => card.kind === "hero");
    expect(heroes).toHaveLength(44);
    for (const card of heroes) {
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
    expect(rowPower(afterPlay, "radiant", "melee")).toBe(7);
    expect(playerPower(afterPlay, "radiant")).toBe(7);
    expect(afterPlay.turn).toBe("dire");
    expect(canPlayCard(afterPlay, "radiant", jug.uid)).toBe(false);

    const direCard = giveCard(afterPlay, "dire", "pudge");
    const direHandBefore = afterPlay.players.dire.hand.length;
    expect(canPlayCard(afterPlay, "dire", direCard.uid)).toBe(true);
    const next = playCard(afterPlay, "dire", direCard.uid);
    expect(next.turn).toBe("radiant");
    expect(next.players.dire.hand).toHaveLength(direHandBefore - 1);
    expect(playerPower(next, "dire")).toBeGreaterThan(0);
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
    expect(rowPower(next, "radiant", "melee")).toBe(4);
    expect(rowPower(next, "radiant", "ranged")).toBe(9);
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
    expect(rowPower(next, "radiant", "melee")).toBe(6);
  });

  it("лекарь возвращает сильнейшую карту из сброса в свой ряд", () => {
    const game = createGame(seededRng(15));
    const player = game.players.radiant;
    const weak = giveCard(game, "radiant", "brewmaster");
    player.hand = player.hand.filter((u) => u.uid !== weak.uid);
    weak.power = 4;
    const strong = giveCard(game, "radiant", "mirana");
    player.hand = player.hand.filter((u) => u.uid !== strong.uid);
    strong.power = 8;
    player.discard.push(weak, strong);
    const dazzle = giveCard(game, "radiant", "dazzle");
    const next = playCard(game, "radiant", dazzle.uid);

    const ranged = next.players.radiant.board.ranged;
    expect(ranged.map((u) => u.uid)).toContain(strong.uid);
    expect(ranged.map((u) => u.uid)).not.toContain(weak.uid);
    expect(next.players.radiant.discard.map((u) => u.uid)).toEqual([weak.uid]);
    expect(ranged.find((u) => u.uid === strong.uid)?.row).toBe("ranged");
    expect(rowPower(next, "radiant", "ranged")).toBe(11);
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
    expect(playerPower(next, "dire")).toBe(2);
    expect(next.turn).toBe("dire");
  });
});

describe("погода, руны и знамёна", () => {
  it("погода опускает силу карт ряда у обеих сторон до 1, включая вышедших позже", () => {
    const game = createGame(seededRng(30));
    placeUnit(game, "radiant", "melee", 6);
    placeUnit(game, "dire", "melee", 8);
    placeUnit(game, "dire", "ranged", 7);
    const frost = giveCard(game, "radiant", "radiant-frost");
    const next = playCard(game, "radiant", frost.uid);

    expect(next.weather.melee).toBe(true);
    expect(rowPower(next, "radiant", "melee")).toBe(1);
    expect(rowPower(next, "dire", "melee")).toBe(1);
    expect(rowPower(next, "dire", "ranged")).toBe(7);
    expect(next.players.radiant.board.melee).toHaveLength(1);
    expect(next.players.radiant.discard.map((u) => u.defId)).toContain(
      "radiant-frost",
    );
    expect(next.turn).toBe("dire");

    const pudge = giveCard(next, "dire", "pudge");
    const later = playCard(next, "dire", pudge.uid);
    expect(later.players.dire.board.melee).toHaveLength(2);
    expect(rowPower(later, "dire", "melee")).toBe(2);
    expect(rowPower(later, "radiant", "melee")).toBe(1);
  });

  it("ясная погода снимает всю погоду со всех рядов и возвращает полную силу", () => {
    const game = createGame(seededRng(31));
    placeUnit(game, "radiant", "melee", 6);
    placeUnit(game, "dire", "melee", 8);
    placeUnit(game, "dire", "ranged", 7);
    let state = playCard(
      game,
      "radiant",
      giveCard(game, "radiant", "radiant-frost").uid,
    );
    state = playCard(state, "dire", giveCard(state, "dire", "dire-fog").uid);
    expect(state.weather).toEqual({ melee: true, ranged: true, siege: false });
    expect(rowPower(state, "radiant", "melee")).toBe(1);

    state = pass(state, "dire");
    const clear = giveCard(state, "radiant", "radiant-clear");
    const cleared = playCard(state, "radiant", clear.uid);

    expect(cleared.weather).toEqual({
      melee: false,
      ranged: false,
      siege: false,
    });
    expect(rowPower(cleared, "radiant", "melee")).toBe(6);
    expect(rowPower(cleared, "dire", "melee")).toBe(8);
    expect(rowPower(cleared, "dire", "ranged")).toBe(7);
    expect(cleared.players.radiant.discard.map((u) => u.defId)).toContain(
      "radiant-clear",
    );
  });

  it("знамя укрывает выбранный свой ряд от погоды, но не чужой и не другие ряды", () => {
    const game = createGame(seededRng(32));
    placeUnit(game, "radiant", "melee", 9);
    placeUnit(game, "radiant", "ranged", 5);
    placeUnit(game, "dire", "melee", 8);
    const state = playCard(
      game,
      "radiant",
      giveCard(game, "radiant", "radiant-frost").uid,
    );
    expect(rowPower(state, "dire", "melee")).toBe(1);

    const banner = giveCard(state, "dire", "dire-banner");
    expect(canPlayCard(state, "dire", banner.uid)).toBe(true);
    expect(playCard(state, "dire", banner.uid)).toBe(state);

    const next = playCard(state, "dire", banner.uid, "melee");
    expect(next.players.dire.banners.melee).toBe(true);
    expect(isRowWeathered(next, "dire", "melee")).toBe(false);
    expect(isRowWeathered(next, "radiant", "melee")).toBe(true);
    expect(rowPower(next, "dire", "melee")).toBe(8);
    expect(rowPower(next, "radiant", "melee")).toBe(1);
    expect(rowPower(next, "radiant", "ranged")).toBe(5);
    expect(next.players.dire.discard.map((u) => u.defId)).toContain(
      "dire-banner",
    );
  });

  it("руна даёт +2 своему ряду, включая вышедших позже; под погодой не помогает, пока ряд не укрыт знаменем", () => {
    const game = createGame(seededRng(33));
    placeUnit(game, "radiant", "melee", 5);
    placeUnit(game, "dire", "melee", 6);
    let state = playCard(
      game,
      "radiant",
      giveCard(game, "radiant", "radiant-rune-melee").uid,
    );
    expect(state.players.radiant.runes.melee).toBe(true);
    expect(rowPower(state, "radiant", "melee")).toBe(5 + RUNE_BONUS);
    expect(rowPower(state, "dire", "melee")).toBe(6);

    state = pass(state, "dire");
    const jug = giveCard(state, "radiant", "juggernaut");
    state = playCard(state, "radiant", jug.uid);
    expect(rowPower(state, "radiant", "melee")).toBe(5 + RUNE_BONUS + 7 + 2);
    expect(rowPower(state, "dire", "melee")).toBe(6);

    state = playCard(
      state,
      "radiant",
      giveCard(state, "radiant", "radiant-frost").uid,
    );
    expect(rowPower(state, "radiant", "melee")).toBe(2);
    expect(rowPower(state, "dire", "melee")).toBe(1);

    const banner = giveCard(state, "radiant", "radiant-banner");
    state = playCard(state, "radiant", banner.uid, "melee");
    expect(state.players.radiant.banners.melee).toBe(true);
    expect(rowPower(state, "radiant", "melee")).toBe(5 + RUNE_BONUS + 7 + 2);
    expect(rowPower(state, "dire", "melee")).toBe(1);
  });

  it("залп под погодой бьёт карту с наибольшим запасом силы", () => {
    const game = createGame(seededRng(34));
    const weak = placeUnit(game, "dire", "melee", 5);
    const strong = placeUnit(game, "dire", "melee", 8);
    let state = playCard(
      game,
      "radiant",
      giveCard(game, "radiant", "radiant-frost").uid,
    );
    state = pass(state, "dire");
    const shaker = giveCard(state, "radiant", "earthshaker");
    state = playCard(state, "radiant", shaker.uid);

    const targets = state.players.dire.board.melee;
    expect(targets.find((u) => u.uid === strong.uid)?.power).toBe(6);
    expect(targets.find((u) => u.uid === weak.uid)?.power).toBe(5);
    expect(rowPower(state, "dire", "melee")).toBe(2);
  });

  it("лекарь не поднимает особые карты из сброса", () => {
    const game = createGame(seededRng(35));
    const player = game.players.radiant;
    const special = player.deck.find((u) => cardById(u.defId).kind !== "hero")!;
    player.deck = player.deck.filter((u) => u.uid !== special.uid);
    player.discard.push({ ...special, power: 9 });
    const dazzle = giveCard(game, "radiant", "dazzle");
    const onlySpecial = playCard(game, "radiant", dazzle.uid);
    expect(onlySpecial.players.radiant.board.ranged.map((u) => u.uid)).toEqual([
      dazzle.uid,
    ]);
    expect(onlySpecial.players.radiant.discard.map((u) => u.uid)).toContain(
      special.uid,
    );

    const second = createGame(seededRng(36));
    const p = second.players.radiant;
    const special2 = p.deck.find((u) => cardById(u.defId).kind !== "hero")!;
    p.deck = p.deck.filter((u) => u.uid !== special2.uid);
    const fallenHero = giveCard(second, "radiant", "mirana");
    p.hand = p.hand.filter((u) => u.uid !== fallenHero.uid);
    p.discard.push({ ...special2 }, { ...fallenHero, power: 4 });
    const d2 = giveCard(second, "radiant", "dazzle");
    const healed = playCard(second, "radiant", d2.uid);
    expect(healed.players.radiant.board.ranged.map((u) => u.uid)).toContain(
      fallenHero.uid,
    );
    expect(healed.players.radiant.board.ranged).toHaveLength(2);
    expect(healed.players.radiant.discard.map((u) => u.uid)).toContain(
      special2.uid,
    );
  });

  it("эффекты ряда сбрасываются с полем перед новым раундом", () => {
    let state = createGame(seededRng(37));
    placeUnit(state, "radiant", "melee", 6);
    placeUnit(state, "dire", "melee", 8);
    state = playCard(
      state,
      "radiant",
      giveCard(state, "radiant", "radiant-rune-melee").uid,
    );
    state = playCard(
      state,
      "dire",
      giveCard(state, "dire", "dire-banner").uid,
      "melee",
    );
    state = playCard(
      state,
      "radiant",
      giveCard(state, "radiant", "radiant-frost").uid,
    );
    expect(state.players.radiant.runes.melee).toBe(true);
    expect(state.players.dire.banners.melee).toBe(true);
    expect(state.weather.melee).toBe(true);
    // Руна Света под погодой не спасает (1), а знамя Тьмы укрывает ряд (8).
    expect(rowPower(state, "radiant", "melee")).toBe(1);
    expect(rowPower(state, "dire", "melee")).toBe(8);

    state = pass(state, "dire");
    state = pass(state, "radiant");
    expect(state.phase).toBe("roundEnd");
    expect(state.roundWinner).toBe("dire");

    state = startNextRound(state);
    expect(state.round).toBe(2);
    expect(state.weather).toEqual({
      melee: false,
      ranged: false,
      siege: false,
    });
    for (const side of ["radiant", "dire"] as Side[]) {
      expect(state.players[side].runes).toEqual({
        melee: false,
        ranged: false,
        siege: false,
      });
      expect(state.players[side].banners).toEqual({
        melee: false,
        ranged: false,
        siege: false,
      });
    }
    // Раунд 2 начинает Тьма; она пасует, и Свет играет героя без старого бонуса руны.
    state = pass(state, "dire");
    const jug = giveCard(state, "radiant", "juggernaut");
    state = playCard(state, "radiant", jug.uid);
    expect(rowPower(state, "radiant", "melee")).toBe(7);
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
    expect(playerPower(state, "radiant")).toBe(15);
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
    expect(playerPower(next, "dire")).toBeGreaterThan(0);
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
    expect(playerPower(state, "dire")).toBeGreaterThanOrEqual(
      playerPower(state, "radiant"),
    );
  });

  it("играет погоду, когда она переворачивает ряд", () => {
    const state = createGame(seededRng(40));
    placeUnit(state, "radiant", "melee", 8);
    placeUnit(state, "radiant", "melee", 7);
    const frost = giveCard(state, "dire", "dire-frost");
    state.players.dire.hand = [frost];
    state.turn = "dire";

    const action = chooseAiAction(state, "dire");
    expect(action).toMatchObject({ type: "play", uid: frost.uid });
    const next = applyAiAction(state, "dire", action!);
    expect(next.weather.melee).toBe(true);
    expect(rowPower(next, "radiant", "melee")).toBe(2);
  });

  it("укрывает знаменем свой ряд, который губит погода", () => {
    const state = createGame(seededRng(41));
    placeUnit(state, "dire", "melee", 10);
    placeUnit(state, "radiant", "melee", 6);
    placeUnit(state, "radiant", "ranged", 5);
    state.weather.melee = true;
    const banner = giveCard(state, "dire", "dire-banner");
    state.players.dire.hand = [banner];
    state.turn = "dire";

    const action = chooseAiAction(state, "dire");
    expect(action).toMatchObject({
      type: "play",
      uid: banner.uid,
      row: "melee",
    });
    const next = applyAiAction(state, "dire", action!);
    expect(next.players.dire.banners.melee).toBe(true);
    expect(rowPower(next, "dire", "melee")).toBe(10);
  });

  it("ставит руну в свой сильный ряд", () => {
    const state = createGame(seededRng(42));
    placeUnit(state, "dire", "melee", 6);
    placeUnit(state, "radiant", "melee", 8);
    const rune = giveCard(state, "dire", "dire-rune-melee");
    state.players.dire.hand = [rune];
    state.turn = "dire";

    const action = chooseAiAction(state, "dire");
    expect(action).toMatchObject({ type: "play", uid: rune.uid });
    const next = applyAiAction(state, "dire", action!);
    expect(rowPower(next, "dire", "melee")).toBe(6 + RUNE_BONUS);
  });
});
