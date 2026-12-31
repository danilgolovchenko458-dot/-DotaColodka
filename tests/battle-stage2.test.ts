import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  BATTLE_RARITIES,
  BATTLE_TYPES,
  BOSS_CONFIGS,
  BOSS_DIFFICULTIES,
  BOSS_STYLE_TO_ID,
  CARD_KEYWORDS,
  CARD_PARAMS,
  CARD_RARITY_NAMES,
  CARD_SCHOOLS,
  CARD_TYPE_NAMES,
  KEYWORD_ORDER,
  KEYWORDS,
  SCHOOL_NAMES,
  battleCardParams,
  bossById,
  bossForStyle,
  keywordForCard,
  schoolForCard,
} from "../src/game/bosses";
import type { BossId } from "../src/game/bosses";
import {
  CARDS,
  TOKEN_CARDS,
  cardById,
  deckProblem,
  defaultDeckIds,
} from "../src/game/cards";
import type { CardDef, Row, Side } from "../src/game/cards";
import { applyAiAction, chooseAiAction } from "../src/game/ai";
import {
  CURSE_CHAIN_LIMIT,
  createGame,
  mulliganSwap,
  pass,
  playCard,
  startNextRound,
} from "../src/game/engine";
import type { GameSetup, GameState, Rng, Unit } from "../src/game/engine";

const root = process.cwd();
const read = (relativePath: string) =>
  readFileSync(join(root, relativePath), "utf8");

const SIDES: Side[] = ["radiant", "dire"];
const BOSS_IDS: BossId[] = ["druid", "vampire", "merchant"];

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

/** Новая партия, где обе стороны пропустили замену: сразу раунд 1 с разданными руками. */
function startedGame(
  rng: Rng = seededRng(1),
  setup: GameSetup = {},
): GameState {
  const game = createGame(rng, setup);
  return mulliganSwap(mulliganSwap(game, "radiant", []), "dire", []);
}

let testUid = 0;

/** Карта для теста: ключевое слово и сила не назначаются автоматически. */
function craftUnit(defId: string, overrides: Partial<Unit> = {}): Unit {
  const def = cardById(defId);
  testUid += 1;
  return {
    uid: `stage2-${testUid}`,
    defId: def.id,
    power: def.power,
    row: def.row,
    ability: def.ability,
    ...overrides,
  };
}

function putOnBoard(state: GameState, side: Side, row: Row, unit: Unit): Unit {
  unit.row = row;
  state.players[side].board[row].push(unit);
  return unit;
}

/** Достаёт карту из руки или колоды стороны и кладёт первой в руку. */
function moveToHand(state: GameState, side: Side, defId: string): Unit {
  const player = state.players[side];
  const inHand = player.hand.find((unit) => unit.defId === defId);
  if (inHand) return inHand;
  const index = player.deck.findIndex((unit) => unit.defId === defId);
  if (index < 0) throw new Error(`Карта ${defId} не найдена у ${side}`);
  const [unit] = player.deck.splice(index, 1);
  if (!unit) throw new Error(`Карта ${defId} не найдена у ${side}`);
  player.hand.unshift(unit);
  return unit;
}

describe("каталог боссов, колоды и параметры карт", () => {
  it("каталог боссов: три стиля, школы, пассивки, ульты и портреты", () => {
    expect(Object.keys(BOSS_CONFIGS).sort()).toEqual([...BOSS_IDS].sort());
    expect(BOSS_STYLE_TO_ID).toEqual({
      forest: "druid",
      night: "vampire",
      gamble: "merchant",
    });
    for (const style of ["forest", "night", "gamble"] as const) {
      expect(bossForStyle(style)).toBe(BOSS_CONFIGS[BOSS_STYLE_TO_ID[style]]);
    }
    expect(bossById("druid")).toMatchObject({
      name: "Друид",
      title: "Хранитель рощи",
      style: "forest",
      styleName: "Лес",
      school: "forest",
      schoolName: "Лес",
      portrait: "/heroes/natures-prophet.jpg",
    });
    expect(bossById("vampire")).toMatchObject({
      name: "Вампир",
      title: "Алый лорд",
      style: "night",
      styleName: "Ночь",
      school: "night",
      schoolName: "Ночь",
      portrait: "/heroes/night-stalker.jpg",
    });
    expect(bossById("merchant")).toMatchObject({
      name: "Тёмный купец",
      title: "Хозяин ставки",
      style: "gamble",
      styleName: "Ставка",
      school: "gamble",
      schoolName: "Ставка",
      portrait: "/heroes/chaos-knight.jpg",
    });

    expect(bossById("druid").passive.name).toBe("Живая роща");
    expect(bossById("druid").ultimate.name).toBe("Пробуждение рощи");
    expect(bossById("vampire").passive.name).toBe("Алая жажда");
    expect(bossById("vampire").ultimate.name).toBe("Кровавая луна");
    expect(bossById("merchant").passive.name).toBe("Барыш");
    expect(bossById("merchant").ultimate.name).toBe("Двойная ставка");

    for (const boss of Object.values(BOSS_CONFIGS)) {
      expect(boss.passive.icon).toBeTruthy();
      expect(boss.passive.text.length).toBeGreaterThan(10);
      expect(boss.ultimate.icon).toBeTruthy();
      expect(boss.ultimate.text.length).toBeGreaterThan(10);
      expect(existsSync(join(root, "public", boss.portrait))).toBe(true);
    }
    expect(() => bossById("nobody" as BossId)).toThrow();
  });

  it("колоды боссов: 16 героев и 4 особые карты выбранной стороны, без дублей и с deckProblem === null", () => {
    for (const boss of Object.values(BOSS_CONFIGS)) {
      for (const side of SIDES) {
        const ids = boss.deckIds[side];
        expect(ids).toHaveLength(20);
        expect(new Set(ids).size).toBe(20);
        expect(deckProblem(side, ids)).toBeNull();
        const defs = ids.map(cardById);
        expect(defs.every((def) => def.side === side)).toBe(true);
        const heroes = defs.filter((def) => def.kind === "hero");
        expect(heroes).toHaveLength(16);
        expect(defs.length - heroes.length).toBe(4);
        expect(defs.filter((def) => def.kind === "weather")).toHaveLength(3);
        expect(defs.filter((def) => def.kind === "clear")).toHaveLength(1);
      }
    }
  });

  it("сложности босса: старт и максимум заряда, шаг и бюджет догона", () => {
    expect(BOSS_DIFFICULTIES.wanderer).toMatchObject({
      name: "Странник",
      startGauge: 0,
      maxGauge: 4,
      step: 1,
      catchUpCards: 2,
    });
    expect(BOSS_DIFFICULTIES.hunter).toMatchObject({
      name: "Охотник",
      startGauge: 1,
      maxGauge: 3,
      step: 1,
      catchUpCards: 2,
    });
    expect(BOSS_DIFFICULTIES.arbiter).toMatchObject({
      name: "Арбитр",
      startGauge: 2,
      maxGauge: 3,
      step: 1,
      catchUpCards: 3,
    });
  });

  it("базовые параметры карт: стоимость, тип, редкость и характеристики существа", () => {
    expect(BATTLE_TYPES.map((item) => item.name)).toEqual([
      "Существо",
      "Заклинание",
      "Артефакт",
      "Ловушка-Ставка",
    ]);
    expect(BATTLE_RARITIES.map((item) => item.name)).toEqual([
      "Обычная",
      "Редкая",
      "Эпическая",
      "Легендарная",
    ]);
    expect(CARD_TYPE_NAMES).toEqual({
      creature: "Существо",
      spell: "Заклинание",
      artifact: "Артефакт",
      trap: "Ловушка-Ставка",
    });
    expect(CARD_RARITY_NAMES).toEqual({
      common: "Обычная",
      rare: "Редкая",
      epic: "Эпическая",
      legendary: "Легендарная",
    });
    expect(SCHOOL_NAMES).toEqual({
      forest: "Лес",
      night: "Ночь",
      gamble: "Ставка",
    });

    const allCards: CardDef[] = [...CARDS, ...TOKEN_CARDS];
    expect(CARDS).toHaveLength(61);
    expect(Object.keys(CARD_PARAMS).sort()).toEqual(
      allCards.map((def) => def.id).sort(),
    );
    const typeIds = BATTLE_TYPES.map((item) => item.id);
    const rarityIds = BATTLE_RARITIES.map((item) => item.id);
    for (const def of allCards) {
      const params = battleCardParams(def.id);
      expect(Number.isInteger(params.cost)).toBe(true);
      expect(params.cost).toBeGreaterThanOrEqual(1);
      expect(typeIds).toContain(params.type);
      expect(rarityIds).toContain(params.rarity);
      expect(params.attack).toBeGreaterThanOrEqual(0);
      expect(params.health).toBeGreaterThanOrEqual(0);
      expect(params.armor).toBeGreaterThanOrEqual(0);
      expect(params.speed).toBeGreaterThanOrEqual(0);
      if (def.kind === "hero") {
        expect(params.type).toBe("creature");
        expect(params.attack).toBe(def.power);
      } else {
        expect(params.type).toBe("spell");
        expect(params.attack).toBe(0);
      }
    }
    const copy = battleCardParams("kunkka");
    copy.cost = 999;
    expect(battleCardParams("kunkka").cost).not.toBe(999);
    expect(battleCardParams("terrorblade-mirror").attack).toBe(1);
    expect(() => battleCardParams("nope")).toThrow();
  });

  it("ключевые слова и школы: каталог, назначения и помощники", () => {
    expect(KEYWORD_ORDER).toEqual([
      "vampirism",
      "overgrowth",
      "bark",
      "curse",
      "wager",
      "absorb",
    ]);
    expect(Object.keys(KEYWORDS).sort()).toEqual([...KEYWORD_ORDER].sort());
    for (const id of KEYWORD_ORDER) {
      const keyword = KEYWORDS[id];
      expect(keyword.id).toBe(id);
      expect(keyword.name).toBeTruthy();
      expect(keyword.icon).toBeTruthy();
      expect(keyword.text.length).toBeGreaterThan(10);
    }
    expect(KEYWORDS.vampirism.name).toBe("Кровопийца");
    expect(KEYWORDS.overgrowth.name).toBe("Разрастание");
    expect(KEYWORDS.bark.name).toBe("Шипы и кора");
    expect(KEYWORDS.curse.name).toBe("Проклятие");
    expect(KEYWORDS.wager.name).toBe("Ставка");
    expect(KEYWORDS.absorb.name).toBe("Поглощение");

    const heroIds = CARDS.filter((def) => def.kind === "hero").map(
      (def) => def.id,
    );
    expect(Object.keys(CARD_SCHOOLS).sort()).toEqual([...heroIds].sort());
    const allIds = new Set(CARDS.map((def) => def.id));
    for (const [id, keyword] of Object.entries(CARD_KEYWORDS)) {
      expect(allIds.has(id)).toBe(true);
      expect(cardById(id).kind).toBe("hero");
      expect(KEYWORD_ORDER).toContain(keyword);
      expect(keywordForCard(id)).toBe(keyword);
    }
    expect(new Set(Object.values(CARD_KEYWORDS))).toEqual(
      new Set(KEYWORD_ORDER),
    );
    expect(keywordForCard("lina")).toBeUndefined();
    expect(keywordForCard("radiant-frost")).toBeUndefined();
    expect(keywordForCard("terrorblade-mirror")).toBeUndefined();
    for (const id of heroIds) {
      expect(["forest", "night", "gamble"]).toContain(schoolForCard(id));
    }
    expect(schoolForCard("kunkka")).toBe("gamble");
    expect(schoolForCard("pudge")).toBe("night");
    expect(schoolForCard("dazzle")).toBe("forest");
    expect(schoolForCard("radiant-frost")).toBeNull();
    expect(schoolForCard("terrorblade-mirror")).toBeNull();
  });
});

describe("createGame с боссом и обычный матч", () => {
  it("без босса поведение и журнал прежние: boss null, ключевых слов нет", () => {
    const game = createGame(seededRng(130));
    expect(game.boss).toBeNull();
    const started = mulliganSwap(mulliganSwap(game, "radiant", []), "dire", []);
    expect(started.boss).toBeNull();
    expect(started.log.map((entry) => entry.text).slice(-3)).toEqual([
      "Свет пропустил замену карт.",
      "Тьма пропустила замену карт.",
      "Раунд 1. Первым ходит Свет.",
    ]);
    for (const side of SIDES) {
      const all = [
        ...started.players[side].hand,
        ...started.players[side].deck,
      ];
      expect(all).toHaveLength(20);
      expect(all.every((unit) => !("keyword" in unit))).toBe(true);
    }
    const afterPass = pass(started, "radiant");
    expect(afterPass.boss).toBeNull();
    expect(
      afterPass.log.some(
        (entry) =>
          entry.text.includes("«Кровопийца»") ||
          entry.text.includes("«Разрастание»") ||
          entry.text.includes("«Пробуждение рощи»"),
      ),
    ).toBe(false);
  });

  it("с боссом: сторона босса, его колода 16+4, заряд сложности и ключевые слова у героев", () => {
    for (const bossId of BOSS_IDS) {
      for (const playerSide of SIDES) {
        for (const difficulty of ["wanderer", "hunter", "arbiter"] as const) {
          const game = createGame(seededRng(7), {
            playerSide,
            bossId,
            difficulty,
          });
          const enemySide = playerSide === "radiant" ? "dire" : "radiant";
          const info = BOSS_DIFFICULTIES[difficulty];
          expect(game.boss).toEqual({
            id: bossId,
            side: enemySide,
            gauge: info.startGauge,
            maxGauge: info.maxGauge,
            uses: 0,
            difficulty,
          });
          const enemyAll = [
            ...game.players[enemySide].hand,
            ...game.players[enemySide].deck,
          ];
          expect(enemyAll).toHaveLength(20);
          expect(enemyAll.map((unit) => unit.defId).sort()).toEqual(
            [...BOSS_CONFIGS[bossId].deckIds[enemySide]].sort(),
          );
          const playerAll = [
            ...game.players[playerSide].hand,
            ...game.players[playerSide].deck,
          ];
          expect(playerAll.map((unit) => unit.defId).sort()).toEqual(
            [...defaultDeckIds(playerSide)].sort(),
          );
          for (const unit of [...enemyAll, ...playerAll]) {
            const keyword = keywordForCard(unit.defId);
            if (cardById(unit.defId).kind === "hero" && keyword) {
              expect(unit.keyword).toBe(keyword);
            } else {
              expect(unit.keyword).toBeUndefined();
            }
          }
        }
      }
    }
    const custom = defaultDeckIds("radiant");
    const game = createGame(seededRng(8), {
      playerSide: "radiant",
      playerDeck: custom,
      bossId: "vampire",
      difficulty: "hunter",
    });
    expect(
      [...game.players.radiant.hand, ...game.players.radiant.deck]
        .map((unit) => unit.defId)
        .sort(),
    ).toEqual([...custom].sort());
    expect(game.boss?.side).toBe("dire");
    expect(
      [...game.players.dire.hand, ...game.players.dire.deck]
        .map((unit) => unit.defId)
        .sort(),
    ).toEqual([...BOSS_CONFIGS.vampire.deckIds.dire].sort());

    const fallback = createGame(seededRng(9), { bossId: "druid" });
    expect(fallback.boss?.difficulty).toBe("wanderer");
    expect(fallback.boss).toMatchObject({ gauge: 0, maxGauge: 4 });
  });
});

describe("заряд, ультимативные способности и пассивки боссов", () => {
  it("Друид: заряд растёт в начале хода босса, ульта даёт +2 всем его картам и сбрасывает заряд", () => {
    const state = startedGame(seededRng(11), {
      playerSide: "radiant",
      bossId: "druid",
      difficulty: "hunter",
    });
    expect(state.turn).toBe("radiant");
    expect(state.boss).toMatchObject({
      id: "druid",
      side: "dire",
      gauge: 1,
      maxGauge: 3,
      uses: 0,
      difficulty: "hunter",
    });
    const bossUnit = putOnBoard(
      state,
      "dire",
      "melee",
      craftUnit("night-stalker", { power: 3, ability: "none" }),
    );

    const afterPass = pass(state, "radiant");
    expect(afterPass.turn).toBe("dire");
    expect(afterPass.boss).toMatchObject({ gauge: 2, uses: 0 });
    expect(afterPass.players.dire.board.melee[0]?.power).toBe(3);

    const clear = moveToHand(afterPass, "dire", "dire-clear");
    const next = playCard(afterPass, "dire", clear.uid);
    expect(next.boss).toMatchObject({ gauge: 0, uses: 1 });
    expect(
      next.players.dire.board.melee.find((unit) => unit.uid === bossUnit.uid)
        ?.power,
    ).toBe(5);
    const ultLogs = next.log.filter((entry) =>
      entry.text.includes("Пробуждение рощи"),
    );
    expect(ultLogs).toHaveLength(1);
    expect(ultLogs[0]?.text).toContain("+2");
  });

  it("Вампир: «Кровавая луна» снимает 1 силу врагам, уничтожает слабых, а своим даёт +1; пассивка добивает сильнейшего", () => {
    const state = startedGame(seededRng(13), {
      playerSide: "radiant",
      bossId: "vampire",
      difficulty: "arbiter",
    });
    expect(state.boss).toMatchObject({
      id: "vampire",
      side: "dire",
      gauge: 2,
      maxGauge: 3,
      uses: 0,
    });
    putOnBoard(
      state,
      "radiant",
      "melee",
      craftUnit("mirana", { power: 1, ability: "none" }),
    );
    putOnBoard(
      state,
      "radiant",
      "ranged",
      craftUnit("lina", { power: 3, ability: "none" }),
    );
    const bossUnit = putOnBoard(
      state,
      "dire",
      "melee",
      craftUnit("night-stalker", { power: 5, ability: "none" }),
    );

    const next = pass(state, "radiant");
    expect(next.boss).toMatchObject({ gauge: 0, uses: 1 });
    expect(next.players.radiant.board.melee).toHaveLength(0);
    expect(next.players.radiant.discard.map((unit) => unit.defId)).toContain(
      "mirana",
    );
    expect(next.players.radiant.board.ranged[0]?.power).toBe(2);
    expect(
      next.players.dire.board.melee.find((unit) => unit.uid === bossUnit.uid)
        ?.power,
    ).toBe(7);
    const texts = next.log.map((entry) => entry.text);
    expect(texts.some((text) => text.includes("Кровавая луна"))).toBe(true);
    expect(
      texts.some(
        (text) =>
          text.includes("«Алая жажда»") &&
          text.includes("«Ночной охотник»") &&
          text.includes("+1"),
      ),
    ).toBe(true);
  });

  it("Тёмный купец: при отставании ульта даёт +3, иначе +1; пассивка «Барыш» идёт после ульты", () => {
    const behind = startedGame(seededRng(14), {
      playerSide: "radiant",
      bossId: "merchant",
      difficulty: "arbiter",
    });
    putOnBoard(
      behind,
      "dire",
      "melee",
      craftUnit("tidehunter", { power: 2, ability: "none" }),
    );
    putOnBoard(
      behind,
      "radiant",
      "melee",
      craftUnit("juggernaut", { power: 10, ability: "none" }),
    );
    const afterBehind = pass(behind, "radiant");
    expect(afterBehind.boss).toMatchObject({ gauge: 0, uses: 1 });
    expect(afterBehind.players.dire.board.melee[0]?.power).toBe(6);
    const behindTexts = afterBehind.log.map((entry) => entry.text);
    expect(
      behindTexts.some(
        (text) => text.includes("Двойная ставка") && text.includes("+3"),
      ),
    ).toBe(true);
    expect(
      behindTexts.some(
        (text) => text.includes("«Барыш»") && text.includes("+1"),
      ),
    ).toBe(true);

    const ahead = startedGame(seededRng(15), {
      playerSide: "radiant",
      bossId: "merchant",
      difficulty: "arbiter",
    });
    putOnBoard(
      ahead,
      "dire",
      "melee",
      craftUnit("tidehunter", { power: 2, ability: "none" }),
    );
    putOnBoard(
      ahead,
      "radiant",
      "melee",
      craftUnit("juggernaut", { power: 1, ability: "none" }),
    );
    const afterAhead = pass(ahead, "radiant");
    expect(afterAhead.players.dire.board.melee[0]?.power).toBe(3);
    const aheadTexts = afterAhead.log.map((entry) => entry.text);
    expect(
      aheadTexts.some(
        (text) => text.includes("Двойная ставка") && text.includes("+1"),
      ),
    ).toBe(true);
    expect(aheadTexts.some((text) => text.includes("«Барыш»"))).toBe(false);
  });

  it("Тёмный купец: пассивка «Барыш» в начале своего хода без ульты усиливает сильнейшую карту только при отставании", () => {
    const behind = startedGame(seededRng(16), {
      playerSide: "radiant",
      bossId: "merchant",
      difficulty: "wanderer",
    });
    putOnBoard(
      behind,
      "dire",
      "melee",
      craftUnit("tidehunter", { power: 3, ability: "none" }),
    );
    const strong = putOnBoard(
      behind,
      "dire",
      "ranged",
      craftUnit("warlock", { power: 5, ability: "none" }),
    );
    putOnBoard(
      behind,
      "radiant",
      "melee",
      craftUnit("juggernaut", { power: 10, ability: "none" }),
    );
    const afterBehind = pass(behind, "radiant");
    expect(afterBehind.boss).toMatchObject({ gauge: 1, uses: 0 });
    expect(
      afterBehind.players.dire.board.ranged.find(
        (unit) => unit.uid === strong.uid,
      )?.power,
    ).toBe(6);
    expect(afterBehind.players.dire.board.melee[0]?.power).toBe(3);
    expect(
      afterBehind.log.some((entry) => entry.text.includes("«Барыш»")),
    ).toBe(true);

    const ahead = startedGame(seededRng(17), {
      playerSide: "radiant",
      bossId: "merchant",
      difficulty: "wanderer",
    });
    putOnBoard(
      ahead,
      "dire",
      "melee",
      craftUnit("tidehunter", { power: 6, ability: "none" }),
    );
    putOnBoard(
      ahead,
      "radiant",
      "melee",
      craftUnit("juggernaut", { power: 2, ability: "none" }),
    );
    const afterAhead = pass(ahead, "radiant");
    expect(afterAhead.players.dire.board.melee[0]?.power).toBe(6);
    expect(afterAhead.log.some((entry) => entry.text.includes("«Барыш»"))).toBe(
      false,
    );
  });

  it("заряд и число использований ульты сохраняются между раундами", () => {
    let state = startedGame(seededRng(12), {
      playerSide: "radiant",
      bossId: "druid",
      difficulty: "hunter",
    });
    putOnBoard(
      state,
      "radiant",
      "melee",
      craftUnit("mirana", { power: 2, ability: "none" }),
    );
    state = pass(state, "radiant");
    expect(state.turn).toBe("dire");
    expect(state.boss).toMatchObject({ gauge: 2, uses: 0 });
    state = pass(state, "dire");
    expect(state.phase).toBe("roundEnd");
    expect(state.boss).toMatchObject({ gauge: 2, uses: 0 });
    const next = startNextRound(state);
    expect(next.round).toBe(2);
    expect(next.turn).toBe("radiant");
    expect(next.boss).toEqual(state.boss);
  });
});

describe("ключевые слова, вход, уничтожение и синергия школы", () => {
  it("«Ставка»: +3 при отставании и +1 иначе; сравнение идёт после бонусов входа", () => {
    const tie = startedGame(seededRng(21), {
      playerSide: "radiant",
      bossId: "druid",
      difficulty: "wanderer",
    });
    putOnBoard(
      tie,
      "radiant",
      "melee",
      craftUnit("mirana", { power: 8, ability: "none" }),
    );
    const juggernaut = craftUnit("juggernaut", {
      keyword: keywordForCard("juggernaut"),
    });
    tie.players.dire.hand.unshift(juggernaut);
    tie.turn = "dire";
    const afterTie = playCard(tie, "dire", juggernaut.uid);
    expect(
      afterTie.players.dire.board.melee.find(
        (unit) => unit.uid === juggernaut.uid,
      )?.power,
    ).toBe(9);
    expect(
      afterTie.log.some((entry) => entry.text.includes("«Ставка»: +1 к силе")),
    ).toBe(true);

    const behind = startedGame(seededRng(22), {
      playerSide: "radiant",
      bossId: "druid",
      difficulty: "wanderer",
    });
    putOnBoard(
      behind,
      "radiant",
      "melee",
      craftUnit("mirana", { power: 10, ability: "none" }),
    );
    const juggernautBehind = craftUnit("juggernaut", {
      keyword: keywordForCard("juggernaut"),
    });
    behind.players.dire.hand.unshift(juggernautBehind);
    behind.turn = "dire";
    const afterBehind = playCard(behind, "dire", juggernautBehind.uid);
    expect(
      afterBehind.players.dire.board.melee.find(
        (unit) => unit.uid === juggernautBehind.uid,
      )?.power,
    ).toBe(11);
    expect(
      afterBehind.log.some((entry) =>
        entry.text.includes("«Ставка»: +3 к силе (свои отстают)"),
      ),
    ).toBe(true);

    const playerBehind = startedGame(seededRng(23), {
      playerSide: "radiant",
      bossId: "vampire",
      difficulty: "wanderer",
    });
    playerBehind.players.radiant.dawnReady = false;
    putOnBoard(
      playerBehind,
      "dire",
      "melee",
      craftUnit("pudge", { power: 10, ability: "none" }),
    );
    const juggernautPlayer = craftUnit("juggernaut", { keyword: "wager" });
    playerBehind.players.radiant.hand.unshift(juggernautPlayer);
    const afterPlayer = playCard(playerBehind, "radiant", juggernautPlayer.uid);
    expect(
      afterPlayer.players.radiant.board.melee.find(
        (unit) => unit.uid === juggernautPlayer.uid,
      )?.power,
    ).toBe(10);
  });

  it("Друид: «Живая роща» даёт +1 картам с ключевым словом на его поле; карта без слова бонус не получает", () => {
    const withKeyword = startedGame(seededRng(24), {
      playerSide: "dire",
      bossId: "druid",
      difficulty: "wanderer",
    });
    expect(withKeyword.turn).toBe("radiant");
    withKeyword.players.radiant.dawnReady = false;
    const prophet = moveToHand(withKeyword, "radiant", "natures-prophet");
    const afterProphet = playCard(withKeyword, "radiant", prophet.uid);
    expect(
      afterProphet.players.radiant.board.ranged.find(
        (unit) => unit.defId === "natures-prophet",
      )?.power,
    ).toBe(8);
    expect(
      afterProphet.log.some((entry) => entry.text.includes("«Живая роща»")),
    ).toBe(true);
    expect(
      afterProphet.log.some((entry) => entry.text.includes("синергия школы")),
    ).toBe(false);

    const withoutKeyword = startedGame(seededRng(25), {
      playerSide: "dire",
      bossId: "druid",
      difficulty: "wanderer",
    });
    withoutKeyword.players.radiant.dawnReady = false;
    const lina = moveToHand(withoutKeyword, "radiant", "lina");
    const afterLina = playCard(withoutKeyword, "radiant", lina.uid);
    expect(
      afterLina.players.radiant.board.ranged.find(
        (unit) => unit.defId === "lina",
      )?.power,
    ).toBe(6);
    expect(
      afterLina.log.some((entry) => entry.text.includes("«Живая роща»")),
    ).toBe(false);
  });

  it("синергия школы: карта школы босса на его поле получает +1 при другой карте той же школы; у игрока — нет", () => {
    const state = startedGame(seededRng(26), {
      playerSide: "radiant",
      bossId: "druid",
      difficulty: "wanderer",
    });
    putOnBoard(
      state,
      "dire",
      "ranged",
      craftUnit("venomancer", { power: 2, ability: "none" }),
    );
    const undying = moveToHand(state, "dire", "undying");
    state.turn = "dire";
    const next = playCard(state, "dire", undying.uid);
    expect(
      next.players.dire.board.melee.find((unit) => unit.uid === undying.uid)
        ?.power,
    ).toBe(7);
    expect(
      next.log.filter((entry) => entry.text.includes("синергия школы «Лес»")),
    ).toHaveLength(1);
    expect(next.log.some((entry) => entry.text.includes("«Живая роща»"))).toBe(
      true,
    );

    const player = startedGame(seededRng(27), {
      playerSide: "radiant",
      bossId: "druid",
      difficulty: "wanderer",
    });
    player.players.radiant.dawnReady = false;
    putOnBoard(
      player,
      "radiant",
      "melee",
      craftUnit("earthshaker", { power: 2, ability: "none" }),
    );
    const prophet = craftUnit("natures-prophet", { ability: "none" });
    player.players.radiant.hand.unshift(prophet);
    const afterProphet = playCard(player, "radiant", prophet.uid);
    expect(
      afterProphet.players.radiant.board.ranged.find(
        (unit) => unit.uid === prophet.uid,
      )?.power,
    ).toBe(7);
    expect(
      afterProphet.log.some((entry) => entry.text.includes("синергия школы")),
    ).toBe(false);
  });

  it("«Поглощение»: берёт слабейшую другую союзную карту (при равенстве — ближний ряд и левее), без предсмертных эффектов", () => {
    const state = startedGame(seededRng(28), {
      playerSide: "radiant",
      bossId: "druid",
      difficulty: "wanderer",
    });
    const ranged = putOnBoard(
      state,
      "dire",
      "ranged",
      craftUnit("lich", { power: 4, ability: "none" }),
    );
    const meleeLeft = putOnBoard(
      state,
      "dire",
      "melee",
      craftUnit("doom", { power: 4, ability: "none" }),
    );
    const meleeRight = putOnBoard(
      state,
      "dire",
      "melee",
      craftUnit("adam", { power: 4, ability: "none" }),
    );
    const pudge = moveToHand(state, "dire", "pudge");
    state.turn = "dire";
    const next = playCard(state, "dire", pudge.uid);
    expect(
      next.players.dire.board.melee.find((unit) => unit.uid === pudge.uid)
        ?.power,
    ).toBe(13);
    expect(
      next.players.dire.board.melee.some((unit) => unit.uid === meleeLeft.uid),
    ).toBe(false);
    expect(
      next.players.dire.board.melee.some((unit) => unit.uid === meleeRight.uid),
    ).toBe(true);
    expect(
      next.players.dire.board.ranged.some((unit) => unit.uid === ranged.uid),
    ).toBe(true);
    expect(next.players.dire.discard.map((unit) => unit.defId)).toContain(
      "doom",
    );

    const weak = startedGame(seededRng(29), {
      playerSide: "radiant",
      bossId: "druid",
      difficulty: "wanderer",
    });
    const fragile = putOnBoard(
      weak,
      "dire",
      "melee",
      craftUnit("lich", { power: 2, ability: "none", keyword: "curse" }),
    );
    putOnBoard(
      weak,
      "dire",
      "ranged",
      craftUnit("mirana", { power: 5, ability: "none" }),
    );
    putOnBoard(
      weak,
      "radiant",
      "melee",
      craftUnit("juggernaut", { power: 3, ability: "none" }),
    );
    const pudgeWeak = moveToHand(weak, "dire", "pudge");
    weak.turn = "dire";
    const afterWeak = playCard(weak, "dire", pudgeWeak.uid);
    expect(
      afterWeak.players.dire.board.melee.find(
        (unit) => unit.uid === pudgeWeak.uid,
      )?.power,
    ).toBe(11);
    expect(
      afterWeak.players.dire.board.melee.some(
        (unit) => unit.uid === fragile.uid,
      ),
    ).toBe(false);
    expect(afterWeak.players.dire.discard.map((unit) => unit.defId)).toContain(
      "lich",
    );
    expect(afterWeak.players.radiant.board.melee[0]?.power).toBe(3);
    expect(
      afterWeak.log.some((entry) => entry.text.includes("«Проклятие»")),
    ).toBe(false);

    const solo = startedGame(seededRng(30), {
      playerSide: "radiant",
      bossId: "druid",
      difficulty: "wanderer",
    });
    const pudgeSolo = moveToHand(solo, "dire", "pudge");
    solo.turn = "dire";
    const afterSolo = playCard(solo, "dire", pudgeSolo.uid);
    expect(
      afterSolo.players.dire.board.melee.find(
        (unit) => unit.uid === pudgeSolo.uid,
      )?.power,
    ).toBe(9);
    expect(
      afterSolo.log.some((entry) =>
        entry.text.includes("нет других союзных карт"),
      ),
    ).toBe(true);
  });

  it("шпион при выходе к сопернику не запускает способность, бонусы поля и слово входа", () => {
    const state = startedGame(seededRng(31), {
      playerSide: "radiant",
      bossId: "druid",
      difficulty: "wanderer",
    });
    const spy = craftUnit("bounty-hunter", {
      ability: "spy",
      keyword: "wager",
    });
    state.players.radiant.hand.unshift(spy);
    const next = playCard(state, "radiant", spy.uid);
    const placed = next.players.dire.board.melee.find(
      (unit) => unit.uid === spy.uid,
    );
    expect(placed?.power).toBe(2);
    expect(next.log.some((entry) => entry.text.includes("«Ставка»"))).toBe(
      false,
    );
    expect(next.log.some((entry) => entry.text.includes("«Живая роща»"))).toBe(
      false,
    );
    expect(
      next.log.some((entry) => entry.text.includes("уходит шпионить")),
    ).toBe(true);
  });

  it("«Кровопийца»: +1 за уничтожение врага, а залп-убийца получает +2 вместо +1", () => {
    const state = startedGame(seededRng(32), {
      playerSide: "radiant",
      bossId: "vampire",
      difficulty: "wanderer",
    });
    state.players.radiant.dawnReady = false;
    const queen = craftUnit("queen-of-passion", { keyword: "vampirism" });
    state.players.radiant.hand.unshift(queen);
    const rebel = putOnBoard(
      state,
      "radiant",
      "melee",
      craftUnit("rebel-knight", { power: 5, keyword: "vampirism" }),
    );
    putOnBoard(
      state,
      "dire",
      "ranged",
      craftUnit("mirana", { power: 2, ability: "none" }),
    );
    const next = playCard(state, "radiant", queen.uid);
    expect(
      next.players.radiant.board.ranged.find((unit) => unit.uid === queen.uid)
        ?.power,
    ).toBe(9);
    expect(
      next.players.radiant.board.melee.find((unit) => unit.uid === rebel.uid)
        ?.power,
    ).toBe(6);
    const texts = next.log.map((entry) => entry.text);
    expect(
      texts.filter((text) => text.includes("«Кровопийца»: +2 к силе")),
    ).toHaveLength(1);
    expect(
      texts.filter((text) => text.includes("«Кровопийца»: +1 к силе")),
    ).toHaveLength(1);

    const second = startedGame(seededRng(33), {
      playerSide: "radiant",
      bossId: "vampire",
      difficulty: "wanderer",
    });
    second.players.radiant.dawnReady = false;
    const sniper = craftUnit("sniper", { keyword: "wager" });
    second.players.radiant.hand.unshift(sniper);
    const rebel2 = putOnBoard(
      second,
      "radiant",
      "melee",
      craftUnit("rebel-knight", { power: 5, keyword: "vampirism" }),
    );
    putOnBoard(
      second,
      "dire",
      "ranged",
      craftUnit("mirana", { power: 2, ability: "none" }),
    );
    const afterSniper = playCard(second, "radiant", sniper.uid);
    expect(
      afterSniper.players.radiant.board.melee.find(
        (unit) => unit.uid === rebel2.uid,
      )?.power,
    ).toBe(6);
    expect(
      afterSniper.players.radiant.board.ranged.find(
        (unit) => unit.uid === sniper.uid,
      )?.power,
    ).toBe(5);
    expect(
      afterSniper.log.some((entry) => entry.text.includes("«Кровопийца»: +2")),
    ).toBe(false);
  });

  it("Вампир: пассивка «Алая жажда» усиливает сильнейшую карту босса, когда уничтожен враг", () => {
    const state = startedGame(seededRng(39), {
      playerSide: "radiant",
      bossId: "vampire",
      difficulty: "wanderer",
    });
    const weak = putOnBoard(
      state,
      "dire",
      "melee",
      craftUnit("tidehunter", { power: 3, ability: "none" }),
    );
    const strong = putOnBoard(
      state,
      "dire",
      "melee",
      craftUnit("axe", { power: 5, ability: "none" }),
    );
    putOnBoard(
      state,
      "radiant",
      "melee",
      craftUnit("mirana", { power: 2, ability: "none" }),
    );
    const shooter = craftUnit("bloodseeker", { power: 1, ability: "volley" });
    state.players.dire.hand.unshift(shooter);
    state.turn = "dire";
    const next = playCard(state, "dire", shooter.uid);
    expect(next.players.radiant.board.melee).toHaveLength(0);
    expect(
      next.players.dire.board.melee.find((unit) => unit.uid === strong.uid)
        ?.power,
    ).toBe(6);
    expect(
      next.players.dire.board.melee.find((unit) => unit.uid === weak.uid)
        ?.power,
    ).toBe(3);
    expect(
      next.log.some((entry) =>
        entry.text.includes("«Алая жажда» — «Экс» получает +1 к силе"),
      ),
    ).toBe(true);
  });

  it("«Разрастание»: в начале своего хода карта получает +1, включая повторный ход после паса соперника", () => {
    const state = startedGame(seededRng(34), {
      playerSide: "radiant",
      bossId: "druid",
      difficulty: "wanderer",
    });
    const wind = putOnBoard(
      state,
      "radiant",
      "ranged",
      craftUnit("windranger", { power: 5, keyword: "overgrowth" }),
    );
    const venom = putOnBoard(
      state,
      "dire",
      "ranged",
      craftUnit("venomancer", { power: 5, keyword: "overgrowth" }),
    );
    const radiantClear = moveToHand(state, "radiant", "radiant-clear");
    let next = playCard(state, "radiant", radiantClear.uid);
    expect(next.turn).toBe("dire");
    expect(
      next.players.dire.board.ranged.find((unit) => unit.uid === venom.uid)
        ?.power,
    ).toBe(6);
    expect(
      next.players.radiant.board.ranged.find((unit) => unit.uid === wind.uid)
        ?.power,
    ).toBe(5);

    const direClear = moveToHand(next, "dire", "dire-clear");
    next = playCard(next, "dire", direClear.uid);
    expect(next.turn).toBe("radiant");
    expect(
      next.players.radiant.board.ranged.find((unit) => unit.uid === wind.uid)
        ?.power,
    ).toBe(6);
    expect(
      next.players.dire.board.ranged.find((unit) => unit.uid === venom.uid)
        ?.power,
    ).toBe(6);

    next = pass(next, "radiant");
    expect(next.turn).toBe("dire");
    expect(next.boss?.gauge).toBe(2);
    expect(
      next.players.dire.board.ranged.find((unit) => unit.uid === venom.uid)
        ?.power,
    ).toBe(7);

    const fog = moveToHand(next, "dire", "dire-fog");
    next = playCard(next, "dire", fog.uid, "ranged");
    expect(
      next.players.dire.board.ranged.find((unit) => unit.uid === venom.uid)
        ?.power,
    ).toBe(8);
    expect(
      next.players.radiant.board.ranged.find((unit) => unit.uid === wind.uid)
        ?.power,
    ).toBe(6);
  });

  it("«Проклятие»: 2 урона сильнейшему врагу в том же ряду; при равной видимой силе — по запасу силы", () => {
    const state = startedGame(seededRng(35), {
      playerSide: "radiant",
      bossId: "druid",
      difficulty: "wanderer",
    });
    putOnBoard(
      state,
      "radiant",
      "melee",
      craftUnit("crystal-maiden", {
        power: 1,
        ability: "none",
        keyword: "curse",
      }),
    );
    const big = putOnBoard(
      state,
      "dire",
      "melee",
      craftUnit("pudge", { power: 6, ability: "none" }),
    );
    const small = putOnBoard(
      state,
      "dire",
      "melee",
      craftUnit("doom", { power: 4, ability: "none" }),
    );
    state.weather.melee = true;
    state.weatherBy.melee = "radiant";
    state.weatherCard.melee = "radiant-frost";
    const shooter = craftUnit("bloodseeker", { power: 1, ability: "volley" });
    state.players.dire.hand.unshift(shooter);
    state.turn = "dire";
    const next = playCard(state, "dire", shooter.uid);
    expect(next.players.radiant.board.melee).toHaveLength(0);
    expect(next.players.radiant.discard.map((unit) => unit.defId)).toContain(
      "crystal-maiden",
    );
    expect(
      next.players.dire.board.melee.find((unit) => unit.uid === big.uid)?.power,
    ).toBe(4);
    expect(
      next.players.dire.board.melee.find((unit) => unit.uid === small.uid)
        ?.power,
    ).toBe(4);
    expect(
      next.log.some((entry) =>
        entry.text.includes("«Проклятие»: «Пудж» теряет 2 силы"),
      ),
    ).toBe(true);
  });

  it("«Проклятие»: цепочка ограничена шестью шагами, смерть от проклятия запускает эффекты уничтожения", () => {
    expect(CURSE_CHAIN_LIMIT).toBe(6);
    const state = startedGame(seededRng(36), {
      playerSide: "radiant",
      bossId: "druid",
      difficulty: "wanderer",
    });
    const radiantOrder = ["crystal-maiden", "drow-ranger", "mirana", "lich"];
    const direOrder = ["pudge", "doom", "bane", "adam"];
    for (const defId of radiantOrder) {
      putOnBoard(
        state,
        "radiant",
        "melee",
        craftUnit(defId, {
          power: 2,
          ability: "none",
          keyword: "curse",
        }),
      );
    }
    for (const defId of direOrder) {
      putOnBoard(
        state,
        "dire",
        "melee",
        craftUnit(defId, {
          power: 2,
          ability: "none",
          keyword: "curse",
        }),
      );
    }
    const shooter = craftUnit("bloodseeker", { power: 1, ability: "volley" });
    state.players.dire.hand.unshift(shooter);
    state.turn = "dire";
    const next = playCard(state, "dire", shooter.uid);
    expect(next.players.radiant.board.melee).toHaveLength(0);
    expect(next.players.dire.board.melee.map((unit) => unit.defId)).toEqual([
      "adam",
      "bloodseeker",
    ]);
    expect(
      next.players.radiant.discard.map((unit) => unit.defId).sort(),
    ).toEqual([...radiantOrder].sort());
    expect(next.players.dire.discard.map((unit) => unit.defId).sort()).toEqual([
      "bane",
      "doom",
      "pudge",
    ]);
    expect(
      next.log.filter((entry) => entry.text.includes("«Проклятие»")),
    ).toHaveLength(6);
  });

  it("«Шипы и кора»: залп по цели наносит 1 вместо 2, стрелок теряет 1 силу; смерть стрелка — уничтожение", () => {
    const state = startedGame(seededRng(37), {
      playerSide: "radiant",
      bossId: "druid",
      difficulty: "wanderer",
    });
    state.players.radiant.dawnReady = false;
    const bark = putOnBoard(
      state,
      "dire",
      "melee",
      craftUnit("tidehunter", { power: 3, keyword: "bark" }),
    );
    const shooter = craftUnit("earthshaker", {
      power: 5,
      ability: "volley",
    });
    state.players.radiant.hand.unshift(shooter);
    const next = playCard(state, "radiant", shooter.uid);
    expect(
      next.players.dire.board.melee.find((unit) => unit.uid === bark.uid)
        ?.power,
    ).toBe(2);
    expect(
      next.players.radiant.board.melee.find((unit) => unit.uid === shooter.uid)
        ?.power,
    ).toBe(4);
    expect(
      next.log.filter((entry) => entry.text.includes("«Шипы и кора»")),
    ).toHaveLength(2);
    expect(
      next.log.some((entry) => entry.text.includes("наносит 1 урон вместо 2")),
    ).toBe(true);
    expect(
      next.log.some((entry) => entry.text.includes("стрелок теряет 1 силу")),
    ).toBe(true);

    const lethal = startedGame(seededRng(38), {
      playerSide: "radiant",
      bossId: "druid",
      difficulty: "wanderer",
    });
    lethal.players.radiant.dawnReady = false;
    putOnBoard(
      lethal,
      "dire",
      "melee",
      craftUnit("tidehunter", { power: 1, keyword: "bark" }),
    );
    putOnBoard(
      lethal,
      "dire",
      "melee",
      craftUnit("mirana", { power: 1, ability: "none" }),
    );
    const vamp = putOnBoard(
      lethal,
      "dire",
      "ranged",
      craftUnit("night-stalker", {
        power: 6,
        ability: "none",
        keyword: "vampirism",
      }),
    );
    const doomedShooter = craftUnit("earthshaker", {
      power: 1,
      ability: "volley",
      keyword: "curse",
    });
    lethal.players.radiant.hand.unshift(doomedShooter);
    const after = playCard(lethal, "radiant", doomedShooter.uid);
    expect(after.players.dire.board.melee).toHaveLength(0);
    expect(after.players.radiant.board.melee).toHaveLength(0);
    expect(
      after.players.dire.board.ranged.find((unit) => unit.uid === vamp.uid)
        ?.power,
    ).toBe(7);
    expect(after.players.radiant.discard.map((unit) => unit.defId)).toContain(
      "earthshaker",
    );
    expect(after.players.dire.discard.map((unit) => unit.defId).sort()).toEqual(
      ["mirana", "tidehunter"],
    );
    const texts = after.log.map((entry) => entry.text);
    expect(
      texts.some((text) =>
        text.includes(
          "«Шипы и кора»: залп по «Тидахантер» наносит 1 урон вместо 2",
        ),
      ),
    ).toBe(true);
    expect(
      texts.some((text) =>
        text.includes("«Шипы и кора»: стрелок теряет 1 силу и уничтожен"),
      ),
    ).toBe(true);
    expect(texts.some((text) => text.includes("«Кровопийца»: +1 к силе"))).toBe(
      true,
    );
    expect(
      texts.some((text) => text.includes("«Проклятие»: «Мирана» уничтожен")),
    ).toBe(true);
  });

  it("Лекарь: возвращённая карта получает бонусы входа и слово входа, но не запускает основную способность", () => {
    const state = startedGame(seededRng(40), {
      playerSide: "dire",
      bossId: "druid",
      difficulty: "wanderer",
    });
    expect(state.turn).toBe("radiant");
    state.players.radiant.dawnReady = false;
    putOnBoard(
      state,
      "radiant",
      "melee",
      craftUnit("earthshaker", { power: 2, ability: "none" }),
    );
    state.players.radiant.discard = [
      craftUnit("windranger", { keyword: "overgrowth" }),
    ];
    const target = putOnBoard(
      state,
      "dire",
      "ranged",
      craftUnit("mirana", { power: 6, ability: "none" }),
    );
    const dazzle = moveToHand(state, "radiant", "dazzle");
    const next = playCard(state, "radiant", dazzle.uid);
    expect(
      next.players.radiant.board.ranged.find((unit) => unit.defId === "dazzle")
        ?.power,
    ).toBe(5);
    const revived = next.players.radiant.board.ranged.find(
      (unit) => unit.defId === "windranger",
    );
    expect(revived?.power).toBe(7);
    expect(
      next.players.dire.board.ranged.find((unit) => unit.uid === target.uid)
        ?.power,
    ).toBe(6);
    expect(
      next.log.some((entry) =>
        entry.text.includes("лекарь возвращает «Ветряная лучница»"),
      ),
    ).toBe(true);
    expect(next.log.some((entry) => entry.text.includes("залп"))).toBe(false);

    const wagerState = startedGame(seededRng(41), {
      playerSide: "radiant",
      bossId: "druid",
      difficulty: "wanderer",
    });
    putOnBoard(
      wagerState,
      "dire",
      "ranged",
      craftUnit("venomancer", { power: 2, ability: "none" }),
    );
    putOnBoard(
      wagerState,
      "radiant",
      "melee",
      craftUnit("mirana", { power: 20, ability: "none" }),
    );
    wagerState.players.dire.discard = [
      craftUnit("juggernaut", {
        power: 7,
        ability: "none",
        keyword: "wager",
      }),
    ];
    const undying = moveToHand(wagerState, "dire", "undying");
    wagerState.turn = "dire";
    const afterUndying = playCard(wagerState, "dire", undying.uid);
    expect(
      afterUndying.players.dire.board.melee.find(
        (unit) => unit.uid === undying.uid,
      )?.power,
    ).toBe(7);
    const revivedJuggernaut = afterUndying.players.dire.board.melee.find(
      (unit) => unit.defId === "juggernaut",
    );
    expect(revivedJuggernaut?.power).toBe(11);
    expect(
      afterUndying.log.some((entry) =>
        entry.text.includes("«Ставка»: +3 к силе"),
      ),
    ).toBe(true);
  });

  it("Зеркала Терора: клоны без синергии школы и ключевого слова, оригинал получает синергию и «Ставку»", () => {
    const state = startedGame(seededRng(42), {
      playerSide: "radiant",
      bossId: "merchant",
      difficulty: "wanderer",
    });
    putOnBoard(
      state,
      "dire",
      "melee",
      craftUnit("tidehunter", { power: 6, ability: "none" }),
    );
    const terrorblade = moveToHand(state, "dire", "terrorblade");
    state.turn = "dire";
    const next = playCard(state, "dire", terrorblade.uid);
    const board = next.players.dire.board.melee;
    const original = board.find((unit) => unit.uid === terrorblade.uid);
    const clones = board.filter((unit) => unit.defId === "terrorblade-mirror");
    expect(clones).toHaveLength(2);
    expect(clones.map((unit) => unit.power)).toEqual([1, 1]);
    expect(clones.every((unit) => unit.keyword === undefined)).toBe(true);
    expect(original?.power).toBe(10);
    expect(
      next.log.filter((entry) =>
        entry.text.includes("синергия школы «Ставка»"),
      ),
    ).toHaveLength(1);
  });
});

describe("бюджет добора бота по сложности босса", () => {
  /** Три карты по 4 силы против 16 у Света: догон ровно за 3 карты. */
  function catchUpState(
    bossId: BossId | null,
    difficulty?: "wanderer" | "hunter" | "arbiter",
  ): GameState {
    const setup: GameSetup = bossId
      ? { playerSide: "radiant", bossId, difficulty }
      : { playerSide: "radiant" };
    const state = startedGame(seededRng(50), setup);
    state.players.dire.hand = [
      craftUnit("mirana", { power: 4, ability: "none" }),
      craftUnit("mirana", { power: 4, ability: "none" }),
      craftUnit("mirana", { power: 4, ability: "none" }),
    ];
    state.players.dire.deck = [];
    putOnBoard(
      state,
      "radiant",
      "melee",
      craftUnit("pudge", { power: 16, ability: "none" }),
    );
    state.players.radiant.passed = true;
    state.turn = "dire";
    return state;
  }

  it("без босса бюджет догона — 2 карты: три карты не играет", () => {
    const state = startedGame(seededRng(51));
    state.players.dire.hand = [
      craftUnit("mirana", { power: 4, ability: "none" }),
      craftUnit("mirana", { power: 4, ability: "none" }),
      craftUnit("mirana", { power: 4, ability: "none" }),
    ];
    state.players.dire.deck = [];
    putOnBoard(
      state,
      "radiant",
      "melee",
      craftUnit("pudge", { power: 10, ability: "none" }),
    );
    state.players.radiant.passed = true;
    state.turn = "dire";
    expect(chooseAiAction(state, "dire")).toEqual({ type: "pass" });
  });

  it("Охотник (2 карты) пасует, Арбитр (3 карты) играет; в третьем раунде Охотник догоняет без бюджета", () => {
    const hunter = catchUpState("merchant", "hunter");
    expect(chooseAiAction(hunter, "dire")).toEqual({ type: "pass" });

    const arbiter = catchUpState("merchant", "arbiter");
    const action = chooseAiAction(arbiter, "dire");
    expect(action?.type).toBe("play");
    if (action?.type === "play") {
      expect(arbiter.players.dire.hand.map((unit) => unit.uid)).toContain(
        action.uid,
      );
      const applied = applyAiAction(arbiter, "dire", action);
      expect(applied.players.dire.hand).toHaveLength(2);
    }

    const mustWin = catchUpState("merchant", "hunter");
    mustWin.round = 3;
    expect(chooseAiAction(mustWin, "dire")?.type).toBe("play");
  });
});

describe("интерфейс, правила, CSS и документация этапа 2", () => {
  const board = read("src/components/game/game-board.tsx");
  const rules = read("src/components/game/rules-list.tsx");
  const css = read("src/app/globals.css");
  const engineSource = read("src/game/engine.ts");
  const BATTLE_MARKER =
    "/* ---------- Карточный бой этапа 2: босс, заряд ульты и ключевые слова ---------- */";
  const MULLIGAN_MARKER =
    "/* ---------- Замена карт перед первым боем: муллиган ---------- */";

  it("PlayerCard показывает панель босса со шкалой, MatchSetup хранит bossId и difficulty", () => {
    expect(board).toContain("readMenuProfile");
    expect(board).toContain("bossForStyle");
    expect(board).toContain("bossById");
    expect(board).toContain("bossId: boss.id");
    expect(board).toContain("bossId: setup.bossId");
    expect(board).toContain("difficulty: setup.difficulty");
    expect(board).toContain("game.boss.side === side");
    expect(board).toContain('className="boss-panel"');
    expect(board).toContain('className="boss-portrait"');
    expect(board).toContain("bossConfig.portrait");
    expect(board).toContain('className="boss-gauge"');
    expect(board).toContain('className="boss-gauge-fill"');
    expect(board).toContain('role="progressbar"');
    expect(board).toContain("scaleX(${gaugeRatio.toFixed(3)})");
    expect(board).toContain("bossConfig.passive.name");
    expect(board).toContain("bossConfig.ultimate.name");
    expect(board).toContain("{boss.gauge} / {boss.maxGauge}");
    expect(engineSource).toContain("export type BossState");
    expect(engineSource).toContain("boss: BossState | null");
    expect(engineSource).toContain("keyword?: BossKeyword");
  });

  it("ключевые слова показываются на поле и в руке иконкой и подсказкой", () => {
    expect(board).toContain("unit.keyword ? KEYWORDS[unit.keyword] : null");
    expect(board).toContain('className="unit-icon unit-icon--keyword"');
    expect(board).toContain('className="hc-icon hc-icon--keyword"');
    expect(board).toContain("data-keyword={keyword.id}");
    expect(board).toContain("keyword.name");
    expect(board).toContain("keyword.text");
    expect(board).toContain("keyword={keyword}");
    expect(board).toContain("keyword?: KeywordInfo | null");
    expect(board).toContain("keywordLabel");
  });

  it("CSS боя этапа 2 лежит перед муллиганом, двигает только transform/opacity и уважает reduced motion и компакт", () => {
    const battleStart = css.indexOf(BATTLE_MARKER);
    const mulliganStart = css.indexOf(MULLIGAN_MARKER);
    expect(battleStart).toBeGreaterThanOrEqual(0);
    expect(mulliganStart).toBeGreaterThan(battleStart);
    const battleCss = css.slice(battleStart, mulliganStart);
    expect(battleCss).toContain(".boss-panel");
    expect(battleCss).toContain(".boss-portrait");
    expect(battleCss).toContain(".boss-gauge");
    expect(battleCss).toContain(".boss-gauge-fill");
    expect(battleCss).toContain(".unit-icon--keyword");
    expect(battleCss).toContain(".hc-icon--keyword");
    expect(battleCss).toContain("transition: transform");
    expect(battleCss).toContain("prefers-reduced-motion: reduce");
    expect(battleCss).toContain("transition: none");
    expect(battleCss).not.toContain("filter:");
    expect(battleCss).not.toContain("backdrop-filter");
    expect(battleCss).not.toContain("100dvh");
    expect(battleCss).toContain(
      "@media (orientation: landscape) and (max-height: 520px)",
    );
    const transitions = [...battleCss.matchAll(/transition\s*:\s*([^;]+);/g)];
    expect(transitions.length).toBeGreaterThan(0);
    for (const match of transitions) {
      const value = (match[1] ?? "").replace(/\s+/g, " ").trim();
      expect(value).toMatch(/^(transform|opacity|none)\b/);
    }
  });

  it("RulesList: исправленные правила коллекции, единая погода, «Зеркала Терора», боссы и ключевые слова", () => {
    const normalized = rules.replace(/\s+/g, " ");
    expect(rules).toContain("export function RulesList()");
    expect(rules).toContain('className="rules-list"');
    expect(normalized).toContain(
      "Свет — 27 героев: 11 ближнего и 16 дальнего боя, и 4 особые карты.",
    );
    expect(normalized).toContain(
      "Тьма — 26 героев: 11 ближнего и 15 дальнего боя, и 4 особые карты.",
    );
    expect(normalized).toContain("Осадного ряда нет.");
    expect(normalized).toContain(
      "видимая сила карт задетых рядов равна 1 у обеих сторон",
    );
    expect(rules).toContain('"mirror"');
    expect(rules).toContain("BOSS_CONFIGS");
    expect(rules).toContain("KEYWORD_ORDER");
    expect(rules).toContain("KEYWORDS");
    expect(rules).toContain("boss.passive");
    expect(rules).toContain("boss.ultimate");
    expect(rules).toContain("boss.schoolName");
  });

  it("документация этапа 2 на месте", () => {
    const battleDoc = read("docs/battle.md");
    expect(battleDoc).toContain("## Базовые параметры карт");
    expect(battleDoc).toContain("## Ключевые слова");
    expect(battleDoc).toContain("## Интерфейс");
    expect(read("docs/README.md")).toContain("[battle.md](battle.md)");
    expect(read("docs/journal.md")).toContain("⚖️ battle-stage2");
  });
});
