import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  CARDS,
  DECK_HERO_COUNT,
  DECK_SIZE,
  DECK_SPECIAL_COUNT,
  SIDE_BUFF_INFO,
  SPECIAL_INFO,
  cardArt,
  cardById,
  cardRule,
  deckProblem,
  defaultDeckIds,
  poolIds,
  weatherArt,
  weatherName,
  weatherPower,
  weatherRule,
  zoomArt,
} from "../src/game/cards";
import type { Row, Side } from "../src/game/cards";
import { applyAiAction, chooseAiAction } from "../src/game/ai";
import {
  DAWN_BONUS,
  HARVEST_BONUS,
  canPlayCard,
  createGame,
  isRowWeathered,
  pass,
  playCard,
  playerPower,
  rowPower,
  startNextRound,
  unitPower,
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

/** Р С™Р В»Р В°Р Т‘РЎвЂРЎвЂљ Р С”Р В°РЎР‚РЎвЂљРЎС“ Р С‘Р В· Р С”Р С•Р В»Р С•Р Т‘РЎвЂ№ (Р С‘Р В»Р С‘ Р С‘Р В· РЎР‚РЎС“Р С”Р С‘) Р С—Р ВµРЎР‚Р Р†Р С•Р в„– Р Р† РЎР‚РЎС“Р С”РЎС“ РЎРѓРЎвЂљР С•РЎР‚Р С•Р Р…РЎвЂ№. */
function giveCard(state: GameState, side: Side, defId: string): Unit {
  const player = state.players[side];
  const deckIndex = player.deck.findIndex((u) => u.defId === defId);
  if (deckIndex >= 0) {
    const [unit] = player.deck.splice(deckIndex, 1);
    player.hand.unshift(unit);
    return unit;
  }
  const inHand = player.hand.find((u) => u.defId === defId);
  if (!inHand)
    throw new Error(
      `Р С™Р В°РЎР‚РЎвЂљР В° ${defId} Р Р…Р Вµ Р Р…Р В°Р в„–Р Т‘Р ВµР Р…Р В° РЎС“ ${side}`,
    );
  player.hand = [inHand, ...player.hand.filter((u) => u.uid !== inHand.uid)];
  return inHand;
}

let testUid = 0;

/** Р В Р В°Р В·Р СР ВµРЎР‚РЎвЂ№ JPEG Р С‘Р В· Р СР В°РЎР‚Р С”Р ВµРЎР‚Р В° SOF; null, Р ВµРЎРѓР В»Р С‘ РЎвЂћР В°Р в„–Р В» Р Р…Р Вµ JPEG. */
function jpegSize(bytes: Buffer): [number, number] | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 3 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = bytes[offset + 1];
    if (marker === 0xd8 || marker === 0xd9) {
      offset += 2;
      continue;
    }
    if (offset + 3 >= bytes.length) break;
    const length = bytes.readUInt16BE(offset + 2);
    if (marker >= 0xc0 && marker <= 0xc3) {
      return [bytes.readUInt16BE(offset + 7), bytes.readUInt16BE(offset + 5)];
    }
    if (length < 2) break;
    offset += 2 + length;
  }
  return null;
}

/** Р С™Р В»Р В°Р Т‘РЎвЂРЎвЂљ Р Р…Р В° Р С—Р С•Р В»Р Вµ РЎвЂљР ВµРЎРѓРЎвЂљР С•Р Р†Р С•Р С–Р С• Р С–Р ВµРЎР‚Р С•РЎРЏ Р Р…РЎС“Р В¶Р Р…Р С•Р в„– РЎРѓРЎвЂљР С•РЎР‚Р С•Р Р…РЎвЂ№, Р Р…Р Вµ РЎвЂљРЎР‚Р С•Р С–Р В°РЎРЏ РЎР‚РЎС“Р С”РЎС“ Р С‘ Р С”Р С•Р В»Р С•Р Т‘РЎС“. */
function placeUnit(
  state: GameState,
  side: Side,
  row: Row,
  power: number,
): Unit {
  const heroes = CARDS.filter(
    (card) => card.side === side && card.kind === "hero",
  );
  testUid += 1;
  const def = heroes[testUid % heroes.length];
  if (!def)
    throw new Error(
      "Р СњР ВµРЎвЂљ Р С–Р ВµРЎР‚Р С•Р ВµР Р† Р Т‘Р В»РЎРЏ РЎвЂљР ВµРЎРѓРЎвЂљР В°",
    );
  const unit: Unit = {
    uid: `test-${testUid}`,
    defId: def.id,
    power,
    row,
    ability: def.ability,
  };
  state.players[side].board[row].push(unit);
  return unit;
}

describe("Р С”Р С•Р В»Р В»Р ВµР С”РЎвЂ Р С‘РЎРЏ, Р С”Р С•Р В»Р С•Р Т‘Р В° Р С‘ РЎРѓРЎвЂљР В°РЎР‚РЎвЂљ Р С—Р В°РЎР‚РЎвЂљР С‘Р С‘", () => {
  it("Р С”Р С•Р В»Р В»Р ВµР С”РЎвЂ Р С‘РЎРЏ РЎРѓРЎвЂљР С•РЎР‚Р С•Р Р…РЎвЂ№ РІР‚вЂќ 31 Р С”Р В°РЎР‚РЎвЂљР В° РЎС“ Р РЋР Р†Р ВµРЎвЂљР В° Р С‘ 30 РЎС“ Р СћРЎРЉР СРЎвЂ№, Р В° Р Р…Р В° Р СР В°РЎвЂљРЎвЂЎ Р С‘Р Т‘РЎвЂРЎвЂљ Р С”Р С•Р В»Р С•Р Т‘Р В° Р С‘Р В· 20: 16 Р С–Р ВµРЎР‚Р С•Р ВµР Р† Р С‘ 4 Р С•РЎРѓР С•Р В±РЎвЂ№Р Вµ", () => {
    const heroes = CARDS.filter((card) => card.kind === "hero");
    expect(heroes).toHaveLength(53);
    expect(CARDS).toHaveLength(61);
    expect(new Set(CARDS.map((c) => c.id)).size).toBe(61);

    for (const side of ["radiant", "dire"] as Side[]) {
      const pool = poolIds(side).map(cardById);
      expect(pool).toHaveLength(side === "radiant" ? 31 : 30);
      const rowCounts = { melee: 0, ranged: 0, siege: 0 };
      const kindCounts = {
        hero: 0,
        weather: 0,
        clear: 0,
      };
      const weatherRows: Row[] = [];
      for (const def of pool) {
        kindCounts[def.kind] += 1;
        if (def.kind === "hero" && def.row) rowCounts[def.row] += 1;
        if (def.kind === "weather" && def.row) weatherRows.push(def.row);
      }
      expect(rowCounts).toEqual(
        side === "radiant"
          ? { melee: 11, ranged: 10, siege: 6 }
          : { melee: 10, ranged: 10, siege: 6 },
      );
      expect(kindCounts).toEqual({
        hero: side === "radiant" ? 27 : 26,
        weather: 3,
        clear: 1,
      });
      expect([...weatherRows].sort()).toEqual(["melee", "ranged", "ranged"]);

      const deck = defaultDeckIds(side);
      expect(deck).toHaveLength(DECK_SIZE);
      expect(DECK_SIZE).toBe(20);
      expect(new Set(deck).size).toBe(DECK_SIZE);
      expect(deckProblem(side, deck)).toBeNull();
      const deckDefs = deck.map(cardById);
      const deckHeroes = deckDefs.filter((def) => def.kind === "hero");
      expect(deckHeroes).toHaveLength(DECK_HERO_COUNT);
      expect(deckDefs.length - deckHeroes.length).toBe(DECK_SPECIAL_COUNT);
      expect(deckDefs.every((def) => def.side === side)).toBe(true);
      const deckRows = { melee: 0, ranged: 0, siege: 0 };
      for (const def of deckHeroes) {
        if (def.row) deckRows[def.row] += 1;
      }
      expect(deckRows).toEqual({ melee: 6, ranged: 6, siege: 4 });
      const specialKinds = deckDefs
        .filter((def) => def.kind !== "hero")
        .map((def) => def.kind)
        .sort();
      expect(specialKinds).toEqual(["clear", "weather", "weather", "weather"]);
    }

    const game = createGame(seededRng(1));
    for (const side of ["radiant", "dire"] as Side[]) {
      const player = game.players[side];
      expect(player.hand).toHaveLength(10);
      expect(player.deck).toHaveLength(10);
      const all = [...player.hand, ...player.deck];
      expect(new Set(all.map((u) => u.uid)).size).toBe(20);
      expect(all.map((u) => u.defId).sort()).toEqual(
        [...defaultDeckIds(side)].sort(),
      );
      expect(player.dawnReady).toBe(true);
    }
    expect(game.round).toBe(1);
    expect(game.turn).toBe("radiant");
    expect(game.phase).toBe("playing");
    expect(game.players.radiant.roundWins).toBe(0);
    expect(game.players.dire.roundWins).toBe(0);
    expect(game.weather).toEqual({ melee: false, ranged: false, siege: false });
    expect(game.weatherBy).toEqual({ melee: null, ranged: null, siege: null });
  });

  it("Р Р…Р С•Р Р†РЎвЂ№Р Вµ Р С–Р ВµРЎР‚Р С•Р С‘ Р’В«Р С’Р Т‘Р В°Р С Р СћРЎС“Р СР В°Р Р…Р Р…РЎвЂ№Р в„– РЎР‚РЎвЂ№РЎвЂ Р В°РЎР‚РЎРЉР’В» Р С‘ Р’В«Р С™Р С•РЎР‚Р С•Р В»Р ВµР Р†Р В° Р РЋРЎвЂљРЎР‚Р В°РЎРѓРЎвЂљР С‘Р’В» Р Р†РЎвЂ¦Р С•Р Т‘РЎРЏРЎвЂљ Р Р† Р С—РЎС“Р В»РЎвЂ№ РЎРѓРЎвЂљР С•РЎР‚Р С•Р Р…, Р Р…Р С• Р Р…Р Вµ Р Р† Р Р…Р В°Р В±Р С•РЎР‚РЎвЂ№ Р С—Р С• РЎС“Р СР С•Р В»РЎвЂЎР В°Р Р…Р С‘РЎР‹", () => {
    expect(cardById("adam")).toMatchObject({
      name: "Р С’Р Т‘Р В°Р С Р СћРЎС“Р СР В°Р Р…Р Р…РЎвЂ№Р в„– РЎР‚РЎвЂ№РЎвЂ Р В°РЎР‚РЎРЉ",
      shortName: "Р С’Р Т‘Р В°Р С",
      latin: "Adam, the Mist Knight",
      side: "dire",
      kind: "hero",
      row: "melee",
      power: 6,
      ability: "heal",
    });
    expect(cardById("queen-of-passion")).toMatchObject({
      name: "Р С™Р С•РЎР‚Р С•Р В»Р ВµР Р†Р В° Р РЋРЎвЂљРЎР‚Р В°РЎРѓРЎвЂљР С‘",
      shortName: "Р С™Р С•РЎР‚Р С•Р В»Р ВµР Р†Р В°",
      latin: "Queen of Passion",
      side: "radiant",
      kind: "hero",
      row: "ranged",
      power: 7,
      ability: "volley",
    });
    expect(poolIds("dire")).toContain("adam");
    expect(poolIds("radiant")).toContain("queen-of-passion");
    expect(defaultDeckIds("dire")).not.toContain("adam");
    expect(defaultDeckIds("radiant")).not.toContain("queen-of-passion");
  });

  it("РЎРѓР ВµР СРЎРЉ Р Р…Р С•Р Р†РЎвЂ№РЎвЂ¦ Р С–Р ВµРЎР‚Р С•Р ВµР Р† Р Р†Р В»Р В°Р Т‘Р ВµР В»РЎРЉРЎвЂ Р В° Р С‘Р Т‘РЎС“РЎвЂљ Р С—Р С•Р Т‘РЎР‚РЎРЏР Т‘ Р Р† Р С—РЎР‚Р С‘РЎРѓР В»Р В°Р Р…Р Р…Р С•Р С Р С—Р С•РЎР‚РЎРЏР Т‘Р С”Р Вµ Р С‘ Р Р…Р Вµ Р Р†РЎвЂ¦Р С•Р Т‘РЎРЏРЎвЂљ Р Р† Р Р…Р В°Р В±Р С•РЎР‚РЎвЂ№ Р С—Р С• РЎС“Р СР С•Р В»РЎвЂЎР В°Р Р…Р С‘РЎР‹", () => {
    const expected = [
      {
        id: "anti-mage",
        name: "Р С’Р Р…РЎвЂљР С‘Р СР В°Р С–",
        latin: "Anti-Mage",
        side: "radiant",
        row: "melee",
        power: 7,
        ability: "volley",
      },
      {
        id: "faceless-void",
        name: "Р вЂР ВµР В·Р В»Р С‘Р С”Р С‘Р в„– Р С‘Р В· Р СџРЎС“РЎРѓРЎвЂљР С•РЎвЂљРЎвЂ№",
        latin: "Faceless Void",
        side: "dire",
        row: "melee",
        power: 7,
        ability: "volley",
      },
      {
        id: "child-of-aisrak",
        name: "Р вЂќР С‘РЎвЂљРЎРЏ Р С’Р в„–РЎРѓРЎР‚Р В°Р С”Р В°",
        latin: "Child of Aisrak",
        side: "radiant",
        row: "ranged",
        power: 7,
        ability: "volley",
      },
      {
        id: "rebel-knight",
        name: "Р СљРЎРЏРЎвЂљР ВµР В¶Р Р…РЎвЂ№Р в„– Р В РЎвЂ№РЎвЂ Р В°РЎР‚РЎРЉ",
        latin: "Rebel Knight",
        side: "radiant",
        row: "melee",
        power: 7,
        ability: "morale",
      },
      {
        id: "demon-of-shadow",
        name: "Р вЂќР ВµР СР С•Р Р… Р С‘Р В· Р СћР ВµР Р…Р С‘",
        latin: "Demon of Shadow",
        side: "dire",
        row: "ranged",
        power: 6,
        ability: "heal",
      },
      {
        id: "terrorblade",
        name: "Р СћР ВµРЎР‚Р С•РЎР‚Р вЂР В»Р ВµР в„–Р Т‘",
        latin: "Terrorblade",
        side: "dire",
        row: "ranged",
        power: 8,
        ability: "none",
      },
      {
        id: "magnotaur",
        name: "Р СљР В°Р С–Р Р…Р С•РЎвЂљР В°Р Р†РЎР‚",
        latin: "Magnotaur",
        side: "radiant",
        row: "melee",
        power: 8,
        ability: "none",
      },
    ] as const;
    const tail = CARDS.filter((card) => card.kind === "hero").slice(-7);
    expect(
      tail.map((card) => ({
        id: card.id,
        name: card.name,
        latin: card.latin,
        side: card.side,
        row: card.row,
        power: card.power,
        ability: card.ability,
      })),
    ).toEqual(expected);
    expect(cardById("faceless-void").shortName).toBe(
      "Р вЂР ВµР В·Р В»Р С‘Р С”Р С‘Р в„–",
    );
    expect(cardById("child-of-aisrak").shortName).toBe("Р вЂќР С‘РЎвЂљРЎРЏ");
    expect(cardById("rebel-knight").shortName).toBe(
      "Р СљРЎРЏРЎвЂљР ВµР В¶Р Р…Р С‘Р С”",
    );
    expect(cardById("demon-of-shadow").shortName).toBe("Р вЂќР ВµР СР С•Р Р…");
    for (const hero of expected) {
      expect(poolIds(hero.side)).toContain(hero.id);
      expect(defaultDeckIds(hero.side)).not.toContain(hero.id);
    }
  });

  it("Р С”Р С•Р В»Р С•Р Т‘Р В° Р С‘Р С–РЎР‚Р С•Р С”Р В° Р С‘Р В· Р СР ВµР Р…РЎР‹ Р С—Р С•Р С—Р В°Р Т‘Р В°Р ВµРЎвЂљ Р Р† Р СР В°РЎвЂљРЎвЂЎ, Р В±Р С•РЎвЂљ Р В±Р ВµРЎР‚РЎвЂРЎвЂљ Р Р…Р В°Р В±Р С•РЎР‚ Р С—Р С• РЎС“Р СР С•Р В»РЎвЂЎР В°Р Р…Р С‘РЎР‹", () => {
    const direDeck = defaultDeckIds("dire").map((id) =>
      id === "doom" ? "lycan" : id,
    );
    expect(deckProblem("dire", direDeck)).toBeNull();
    const game = createGame(seededRng(50), {
      playerSide: "dire",
      playerDeck: direDeck,
    });
    expect(game.starter).toBe("radiant");
    expect(game.turn).toBe("radiant");
    const direCards = [...game.players.dire.hand, ...game.players.dire.deck]
      .map((u) => u.defId)
      .sort();
    expect(direCards).toEqual([...direDeck].sort());
    const radiantCards = [
      ...game.players.radiant.hand,
      ...game.players.radiant.deck,
    ]
      .map((u) => u.defId)
      .sort();
    expect(radiantCards).toEqual([...defaultDeckIds("radiant")].sort());
  });

  it("deckProblem Р С•РЎвЂљР С”Р В»Р С•Р Р…РЎРЏР ВµРЎвЂљ Р Р…Р ВµР С—Р С•Р В»Р Р…РЎС“РЎР‹, РЎвЂЎРЎС“Р В¶РЎС“РЎР‹, Р С—Р С•Р Р†РЎвЂљР С•РЎР‚Р Р…РЎС“РЎР‹ Р С‘ Р Р…Р ВµР С‘Р В·Р Р†Р ВµРЎРѓРЎвЂљР Р…РЎС“РЎР‹ Р С”Р В°РЎР‚РЎвЂљРЎС“", () => {
    const deck = defaultDeckIds("radiant");
    const noHero = deck.filter((id) => id !== "juggernaut");
    expect(deckProblem("radiant", noHero)).toContain(
      "16 Р С–Р ВµРЎР‚Р С•Р ВµР Р†",
    );
    const noSpecial = deck.filter((id) => id !== "radiant-frost");
    expect(deckProblem("radiant", noSpecial)).toContain(
      "4 Р С•РЎРѓР С•Р В±РЎвЂ№РЎвЂ¦",
    );
    const spareHero = poolIds("radiant").find(
      (id) =>
        cardById(id).kind === "hero" &&
        cardById(id).row === "melee" &&
        !deck.includes(id),
    );
    expect(spareHero).toBeDefined();
    expect(deckProblem("radiant", [...noHero, spareHero!])).toBeNull();
    expect(
      deckProblem("radiant", [...deck.slice(0, 20), "juggernaut"]),
    ).toContain("Р Т‘Р Р†Р В°Р В¶Р Т‘РЎвЂ№");
    expect(deckProblem("radiant", [...noHero, "pudge"])).toContain(
      "Р Р…Р Вµ Р С‘Р В· Р С”Р С•Р В»Р В»Р ВµР С”РЎвЂ Р С‘Р С‘",
    );
    expect(deckProblem("radiant", [...deck.slice(0, 20), "nope"])).toContain(
      "Р СњР ВµР С‘Р В·Р Р†Р ВµРЎРѓРЎвЂљР Р…Р В°РЎРЏ",
    );
    expect(() =>
      createGame(seededRng(51), { playerSide: "radiant", playerDeck: noHero }),
    ).toThrow();
  });
});

describe("Р С—Р С•РЎР‚РЎвЂљРЎР‚Р ВµРЎвЂљРЎвЂ№ Р С–Р ВµРЎР‚Р С•Р ВµР Р†", () => {
  it("РЎС“ Р С”Р В°Р В¶Р Т‘Р С•Р в„– Р С”Р В°РЎР‚РЎвЂљРЎвЂ№-Р С–Р ВµРЎР‚Р С•РЎРЏ Р ВµРЎРѓРЎвЂљРЎРЉ Р Р†Р ВµРЎР‚РЎвЂљР С‘Р С”Р В°Р В»РЎРЉР Р…Р В°РЎРЏ Р С‘Р В»Р В»РЎР‹РЎРѓРЎвЂљРЎР‚Р В°РЎвЂ Р С‘РЎРЏ 720Р“вЂ”1008 (5:7) Р С‘Р В· public/heroes", () => {
    const heroes = CARDS.filter((card) => card.kind === "hero");
    expect(heroes).toHaveLength(53);
    expect(readdirSync(join(process.cwd(), "public", "heroes")).sort()).toEqual(
      heroes.map((card) => `${card.id}.jpg`).sort(),
    );
    for (const card of heroes) {
      expect(cardArt(card.id)).toBe(`/heroes/${card.id}.jpg`);
      const file = join(process.cwd(), "public", "heroes", `${card.id}.jpg`);
      expect(
        existsSync(file),
        `Р Р…Р ВµРЎвЂљ Р С‘Р В»Р В»РЎР‹РЎРѓРЎвЂљРЎР‚Р В°РЎвЂ Р С‘Р С‘ Р Т‘Р В»РЎРЏ ${card.id}`,
      ).toBe(true);
      const bytes = readFileSync(file);
      expect(
        jpegSize(bytes),
        `Р Р…Р Вµ РЎР‚Р В°Р В·Р С•Р В±РЎР‚Р В°Р Р…Р В° Р С”Р В°РЎР‚РЎвЂљР С‘Р Р…Р С”Р В° ${card.id}`,
      ).toEqual([720, 1008]);
      expect(720 * 7).toBe(1008 * 5);
    }
  });
  it("Р Р†РЎРѓР Вµ 53 Р В°РЎР‚РЎвЂљР В° РЎР‚Р В°Р В·Р В»Р С‘РЎвЂЎР Р…РЎвЂ№, Р В° Р Р…Р С•Р Р†РЎвЂ№Р Вµ Р С–Р ВµРЎР‚Р С•Р С‘, Р С™РЎР‚Р С•Р Р†Р С•Р С‘РЎРѓР С”Р В°РЎвЂљР ВµР В»РЎРЉ, Р вЂ™Р В°РЎР‚Р В»Р С•Р С” Р С‘ Р РЃР В°Р СР В°Р Р… РЎвЂљР ВµР Р…Р ВµР в„– РЎРѓР С•Р Р†Р С—Р В°Р Т‘Р В°РЎР‹РЎвЂљ РЎРѓ Р С—РЎР‚Р С‘РЎРѓР В»Р В°Р Р…Р Р…РЎвЂ№Р СР С‘ РЎвЂћР В°Р в„–Р В»Р В°Р СР С‘ Р Р†Р В»Р В°Р Т‘Р ВµР В»РЎРЉРЎвЂ Р В°", () => {
    const heroes = CARDS.filter((card) => card.kind === "hero");
    const hashes = new Map<string, string>();
    for (const card of heroes) {
      const file = join(process.cwd(), "public", "heroes", `${card.id}.jpg`);
      hashes.set(
        card.id,
        createHash("sha256").update(readFileSync(file)).digest("hex"),
      );
    }
    expect(new Set(hashes.values()).size).toBe(heroes.length);
    expect(hashes.get("adam")).toBe(
      "53245451018272dade5a070f94f14ebbda2a8aefac2e82194b46d6cfb104e4da",
    );
    expect(hashes.get("queen-of-passion")).toBe(
      "b9528683f97bbe152787de7edcdc8e113c48cab4fca1a920b3c6b2f7f29c7030",
    );
    expect(hashes.get("anti-mage")).toBe(
      "01962074ab772a5efbfb947674a9fb3ac261f28870711c58815d9403bd5f4e9c",
    );
    expect(hashes.get("faceless-void")).toBe(
      "64a5273113b09b948eabcfa7303a9921521cd8d038040f93b8f39c19973b583e",
    );
    expect(hashes.get("child-of-aisrak")).toBe(
      "25e591a1887ab5bd59c232d137de6826d380549a87ddf7588a29f04dd73678e3",
    );
    expect(hashes.get("rebel-knight")).toBe(
      "863738f7df377a85c1fefae879bf469f2aa21f52b11dc83ae7c33582c0c458a4",
    );
    expect(hashes.get("demon-of-shadow")).toBe(
      "b684db2764e93d593bda049793a799cd5b3f9be26ac665fcf732f1efbfff5b93",
    );
    expect(hashes.get("terrorblade")).toBe(
      "108a440278b1dab3602b391ee74ffbd4d1a5ff84376a7ba8d4c59d8c230050de",
    );
    expect(hashes.get("magnotaur")).toBe(
      "19619aab05c6f5f6228b387fec6d51a5355e8fffd81f4c7894ba6a98d12ff96d",
    );
    expect(hashes.get("bloodseeker")).toBe(
      "add7a7905df5c54355311b938636484010a276afa83ea5c00d0c395d2d194dd6",
    );
    expect(hashes.get("warlock")).toBe(
      "972e077d6b05e192157444e76823b24895ff7d7aeab5043ececca0c954260332",
    );
    expect(hashes.get("shadow-shaman")).toBe(
      "2953e405992e88d39d0d5c233b0f7327b0f690d259856089fd09c0b37d8c9796",
    );
  });
});

describe("РЎвЂ¦Р С•Р Т‘РЎвЂ№ Р С‘ РЎРѓР С—Р С•РЎРѓР С•Р В±Р Р…Р С•РЎРѓРЎвЂљР С‘", () => {
  it("Р С”Р В°РЎР‚РЎвЂљР В° Р В»Р С•Р В¶Р С‘РЎвЂљРЎРѓРЎРЏ Р Р† РЎРѓР Р†Р С•Р в„– РЎР‚РЎРЏР Т‘, Р С—Р ВµРЎР‚Р Р†РЎвЂ№Р в„– Р С–Р ВµРЎР‚Р С•Р в„– Р РЋР Р†Р ВµРЎвЂљР В° Р С—Р С•Р В»РЎС“РЎвЂЎР В°Р ВµРЎвЂљ Р В±Р В»Р В°Р С–Р С•РЎРѓР В»Р С•Р Р†Р ВµР Р…Р С‘Р Вµ, РЎвЂ¦Р С•Р Т‘ Р С—Р ВµРЎР‚Р ВµРЎвЂ¦Р С•Р Т‘Р С‘РЎвЂљ РЎРѓР С•Р С—Р ВµРЎР‚Р Р…Р С‘Р С”РЎС“", () => {
    const game = createGame(seededRng(3));
    const jug = giveCard(game, "radiant", "juggernaut");
    const afterPlay = playCard(game, "radiant", jug.uid);

    expect(afterPlay.players.radiant.board.melee).toHaveLength(1);
    expect(afterPlay.players.radiant.board.melee[0].defId).toBe("juggernaut");
    expect(rowPower(afterPlay, "radiant", "melee")).toBe(7 + DAWN_BONUS);
    expect(playerPower(afterPlay, "radiant")).toBe(7 + DAWN_BONUS);
    expect(afterPlay.players.radiant.dawnReady).toBe(false);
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

  it("РЎвЂЎРЎС“Р В¶Р С•Р в„– РЎвЂ¦Р С•Р Т‘ Р С‘ Р С—Р С•Р Р†РЎвЂљР С•РЎР‚Р Р…Р В°РЎРЏ Р С”Р В°РЎР‚РЎвЂљР В° Р С•РЎвЂљР С”Р В»Р С•Р Р…РЎРЏРЎР‹РЎвЂљРЎРѓРЎРЏ", () => {
    const game = createGame(seededRng(3));
    const jug = giveCard(game, "radiant", "juggernaut");
    const direCard = game.players.dire.hand[0];
    expect(playCard(game, "dire", direCard.uid)).toBe(game);
    const once = playCard(game, "radiant", jug.uid);
    expect(playCard(once, "radiant", jug.uid)).toBe(once);
  });

  it("Р В±Р С•Р ВµР Р†Р С•Р в„– Р Т‘РЎС“РЎвЂ¦ Р Т‘Р В°РЎвЂРЎвЂљ +1 Р С•РЎРѓРЎвЂљР В°Р В»РЎРЉР Р…РЎвЂ№Р С РЎРѓР Р†Р С•Р С‘Р С Р С”Р В°РЎР‚РЎвЂљР В°Р С РЎвЂљР С•Р В»РЎРЉР С”Р С• Р Р† РЎРЊРЎвЂљР С•Р С РЎР‚РЎРЏР Т‘РЎС“", () => {
    const game = createGame(seededRng(11));
    placeUnit(game, "radiant", "ranged", 5);
    placeUnit(game, "radiant", "melee", 4);
    const cm = giveCard(game, "radiant", "crystal-maiden");
    const next = playCard(game, "radiant", cm.uid);

    const ranged = next.players.radiant.board.ranged;
    // Р С™РЎР‚Р С‘РЎРѓРЎвЂљР В°Р В»РЎРЉР Р…Р В°РЎРЏ Р Т‘Р ВµР Р†Р В° РІР‚вЂќ Р С—Р ВµРЎР‚Р Р†РЎвЂ№Р в„– Р С–Р ВµРЎР‚Р С•Р в„– Р РЋР Р†Р ВµРЎвЂљР В°: 3 + 1 Р С•РЎвЂљ Р В±Р В»Р В°Р С–Р С•РЎРѓР В»Р С•Р Р†Р ВµР Р…Р С‘РЎРЏ Р В·Р В°РЎР‚Р С‘.
    expect(ranged.map((u) => u.power)).toEqual([6, 3 + DAWN_BONUS]);
    expect(rowPower(next, "radiant", "melee")).toBe(4);
    expect(rowPower(next, "radiant", "ranged")).toBe(5 + 4 + 1);
  });

  it("Р С—Р С•Р В»Р С”Р С•Р Р†Р С•Р Т‘Р ВµРЎвЂ  РЎС“Р Т‘Р Р†Р В°Р С‘Р Р†Р В°Р ВµРЎвЂљ РЎРѓР С‘Р В»РЎС“ Р С•РЎРѓРЎвЂљР В°Р В»РЎРЉР Р…РЎвЂ№РЎвЂ¦ РЎРѓР Р†Р С•Р С‘РЎвЂ¦ Р С”Р В°РЎР‚РЎвЂљ Р Р† РЎР‚РЎРЏР Т‘РЎС“", () => {
    const game = createGame(seededRng(12));
    placeUnit(game, "radiant", "melee", 5);
    placeUnit(game, "radiant", "melee", 3);
    const kunkka = giveCard(game, "radiant", "kunkka");
    const next = playCard(game, "radiant", kunkka.uid);

    const powers = next.players.radiant.board.melee.map((u) => u.power);
    // Р С™РЎС“Р Р…Р С”Р В° Р С—Р С•Р В»РЎС“РЎвЂЎР В°Р ВµРЎвЂљ +1 Р С•РЎвЂљ Р В±Р В»Р В°Р С–Р С•РЎРѓР В»Р С•Р Р†Р ВµР Р…Р С‘РЎРЏ Р В·Р В°РЎР‚Р С‘, РЎРѓР С•РЎР‹Р В·Р Р…Р С‘Р С”Р С‘ РЎС“Р Т‘Р Р†Р С•Р ВµР Р…РЎвЂ№.
    expect(powers).toEqual([10, 6, 7 + DAWN_BONUS]);
  });

  it("Р В·Р В°Р В»Р С— Р В±РЎРЉРЎвЂРЎвЂљ РЎРѓР С‘Р В»РЎРЉР Р…Р ВµР в„–РЎв‚¬РЎС“РЎР‹ Р С”Р В°РЎР‚РЎвЂљРЎС“ Р Р†РЎР‚Р В°Р С–Р В° Р Р† РЎвЂљР С•Р С Р В¶Р Вµ РЎР‚РЎРЏР Т‘РЎС“", () => {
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

  it("Р В·Р В°Р В»Р С— Р Т‘Р С•Р В±Р С‘Р Р†Р В°Р ВµРЎвЂљ Р С”Р В°РЎР‚РЎвЂљРЎС“ РЎРѓ РЎРѓР С‘Р В»Р С•Р в„– 0 Р С‘ Р СР ВµР Р…РЎРЉРЎв‚¬Р Вµ, Р С•Р Р…Р В° РЎС“РЎвЂ¦Р С•Р Т‘Р С‘РЎвЂљ Р Р† РЎРѓР В±РЎР‚Р С•РЎРѓ", () => {
    const game = createGame(seededRng(14));
    const victim = placeUnit(game, "dire", "melee", 2);
    const shaker = giveCard(game, "radiant", "earthshaker");
    const next = playCard(game, "radiant", shaker.uid);

    expect(next.players.dire.board.melee).toHaveLength(0);
    expect(next.players.dire.discard.map((u) => u.uid)).toContain(victim.uid);
    expect(next.players.dire.discard[0].power).toBeGreaterThan(0);
    expect(rowPower(next, "radiant", "melee")).toBe(6 + DAWN_BONUS);
  });

  it("Р В»Р ВµР С”Р В°РЎР‚РЎРЉ Р Р†Р С•Р В·Р Р†РЎР‚Р В°РЎвЂ°Р В°Р ВµРЎвЂљ РЎРѓР С‘Р В»РЎРЉР Р…Р ВµР в„–РЎв‚¬РЎС“РЎР‹ Р С”Р В°РЎР‚РЎвЂљРЎС“ Р С‘Р В· РЎРѓР В±РЎР‚Р С•РЎРѓР В° Р Р† РЎРѓР Р†Р С•Р в„– РЎР‚РЎРЏР Т‘", () => {
    const game = createGame(seededRng(15));
    const player = game.players.radiant;
    const weak = giveCard(game, "radiant", "dragon-knight");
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
    // Р вЂќР В°Р В·Р В·Р В» Р С—Р С•Р В»РЎС“РЎвЂЎР В°Р ВµРЎвЂљ Р В±Р В»Р В°Р С–Р С•РЎРѓР В»Р С•Р Р†Р ВµР Р…Р С‘Р Вµ Р В·Р В°РЎР‚Р С‘, Р В° Р Р†Р ВµРЎР‚Р Р…РЎС“Р Р†РЎв‚¬Р В°РЎРЏРЎРѓРЎРЏ Р СљР С‘РЎР‚Р В°Р Р…Р В° РІР‚вЂќ Р Р…Р ВµРЎвЂљ.
    expect(ranged.find((u) => u.uid === strong.uid)?.power).toBe(8);
    expect(ranged.find((u) => u.uid === dazzle.uid)?.power).toBe(
      3 + DAWN_BONUS,
    );
    expect(rowPower(next, "radiant", "ranged")).toBe(8 + 3 + DAWN_BONUS);
  });

  it("РЎв‚¬Р С—Р С‘Р С•Р Р… Р Р†РЎРѓРЎвЂљР В°РЎвЂРЎвЂљ Р С” Р Р†РЎР‚Р В°Р С–РЎС“, Р В° РЎРѓРЎвЂ№Р С–РЎР‚Р В°Р Р†РЎв‚¬Р С‘Р в„– Р В±Р ВµРЎР‚РЎвЂРЎвЂљ 2 Р С”Р В°РЎР‚РЎвЂљРЎвЂ№", () => {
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
    // Р РЃР С—Р С‘Р С•Р Р… Р Р…Р Вµ Р С—Р С•Р В»РЎС“РЎвЂЎР В°Р ВµРЎвЂљ Р С‘ Р Р…Р Вµ РЎР‚Р В°РЎРѓРЎвЂ¦Р С•Р Т‘РЎС“Р ВµРЎвЂљ Р В±Р В»Р В°Р С–Р С•РЎРѓР В»Р С•Р Р†Р ВµР Р…Р С‘Р Вµ Р В·Р В°РЎР‚Р С‘.
    expect(next.players.radiant.dawnReady).toBe(true);
    expect(next.turn).toBe("dire");
  });
});

describe("Р С—Р С•Р С–Р С•Р Т‘Р В° Р С‘ РЎРЏРЎРѓР Р…Р В°РЎРЏ Р С—Р С•Р С–Р С•Р Т‘Р В°", () => {
  it("Р С—Р С•Р С–Р С•Р Т‘Р В° Р С•Р С—РЎС“РЎРѓР С”Р В°Р ВµРЎвЂљ РЎРѓР С‘Р В»РЎС“ Р С”Р В°РЎР‚РЎвЂљ РЎР‚РЎРЏР Т‘Р В° РЎС“ Р С•Р В±Р ВµР С‘РЎвЂ¦ РЎРѓРЎвЂљР С•РЎР‚Р С•Р Р… Р Т‘Р С• 1, Р Р†Р С”Р В»РЎР‹РЎвЂЎР В°РЎРЏ Р Р†РЎвЂ№РЎв‚¬Р ВµР Т‘РЎв‚¬Р С‘РЎвЂ¦ Р С—Р С•Р В·Р В¶Р Вµ", () => {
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

  it("РЎРЏРЎРѓР Р…Р В°РЎРЏ Р С—Р С•Р С–Р С•Р Т‘Р В° РЎРѓР Р…Р С‘Р СР В°Р ВµРЎвЂљ Р Р†РЎРѓРЎР‹ Р С—Р С•Р С–Р С•Р Т‘РЎС“ РЎРѓР С• Р Р†РЎРѓР ВµРЎвЂ¦ РЎР‚РЎРЏР Т‘Р С•Р Р† Р С‘ Р Р†Р С•Р В·Р Р†РЎР‚Р В°РЎвЂ°Р В°Р ВµРЎвЂљ Р С—Р С•Р В»Р Р…РЎС“РЎР‹ РЎРѓР С‘Р В»РЎС“", () => {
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
    expect(state.weatherBy).toEqual({
      melee: "radiant",
      ranged: "dire",
      siege: null,
    });
    expect(rowPower(state, "radiant", "melee")).toBe(1);
    expect(rowPower(state, "dire", "ranged")).toBe(2);

    state = pass(state, "dire");
    const clear = giveCard(state, "radiant", "radiant-clear");
    const cleared = playCard(state, "radiant", clear.uid);

    expect(cleared.weather).toEqual({
      melee: false,
      ranged: false,
      siege: false,
    });
    expect(cleared.weatherBy).toEqual({
      melee: null,
      ranged: null,
      siege: null,
    });
    expect(rowPower(cleared, "radiant", "melee")).toBe(6);
    expect(rowPower(cleared, "dire", "melee")).toBe(8);
    expect(rowPower(cleared, "dire", "ranged")).toBe(7);
    expect(cleared.players.radiant.discard.map((u) => u.defId)).toContain(
      "radiant-clear",
    );
  });

  it("Р В·Р В°Р В»Р С— Р С—Р С•Р Т‘ Р С—Р С•Р С–Р С•Р Т‘Р С•Р в„– Р В±РЎРЉРЎвЂРЎвЂљ Р С”Р В°РЎР‚РЎвЂљРЎС“ РЎРѓ Р Р…Р В°Р С‘Р В±Р С•Р В»РЎРЉРЎв‚¬Р С‘Р С Р В·Р В°Р С—Р В°РЎРѓР С•Р С РЎРѓР С‘Р В»РЎвЂ№", () => {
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

  it("Р В»Р ВµР С”Р В°РЎР‚РЎРЉ Р Р…Р Вµ Р С—Р С•Р Т‘Р Р…Р С‘Р СР В°Р ВµРЎвЂљ Р С•РЎРѓР С•Р В±РЎвЂ№Р Вµ Р С”Р В°РЎР‚РЎвЂљРЎвЂ№ Р С‘Р В· РЎРѓР В±РЎР‚Р С•РЎРѓР В°", () => {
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

  it("РЎРЊРЎвЂћРЎвЂћР ВµР С”РЎвЂљРЎвЂ№ РЎР‚РЎРЏР Т‘Р В° РЎРѓР В±РЎР‚Р В°РЎРѓРЎвЂ№Р Р†Р В°РЎР‹РЎвЂљРЎРѓРЎРЏ РЎРѓ Р С—Р С•Р В»Р ВµР С Р С—Р ВµРЎР‚Р ВµР Т‘ Р Р…Р С•Р Р†РЎвЂ№Р С РЎР‚Р В°РЎС“Р Р…Р Т‘Р С•Р С", () => {
    let state = createGame(seededRng(37));
    placeUnit(state, "radiant", "melee", 6);
    placeUnit(state, "dire", "melee", 8);
    placeUnit(state, "dire", "ranged", 7);
    state = playCard(
      state,
      "radiant",
      giveCard(state, "radiant", "radiant-frost").uid,
    );
    expect(state.weather.melee).toBe(true);
    expect(state.weatherBy.melee).toBe("radiant");
    expect(isRowWeathered(state, "radiant", "melee")).toBe(true);
    expect(isRowWeathered(state, "dire", "melee")).toBe(true);
    // Р СџР С•Р С–Р С•Р Т‘Р В° Р РЋР Р†Р ВµРЎвЂљР В° Р Р…Р Вµ РЎРѓР С—Р В°РЎРѓР В°Р ВµРЎвЂљ Р ВµР С–Р С• Р В±Р В»Р С‘Р В¶Р Р…Р С‘Р в„– РЎР‚РЎРЏР Т‘ (1), Р В° Р Т‘Р В°Р В»РЎРЉР Р…Р С‘Р в„– РЎР‚РЎРЏР Т‘ Р СћРЎРЉР СРЎвЂ№ Р Р…Р Вµ РЎвЂљРЎР‚Р С•Р Р…РЎС“РЎвЂљ (7).
    expect(rowPower(state, "radiant", "melee")).toBe(1);
    expect(rowPower(state, "dire", "melee")).toBe(1);
    expect(rowPower(state, "dire", "ranged")).toBe(7);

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
    expect(state.weatherBy).toEqual({
      melee: null,
      ranged: null,
      siege: null,
    });
    expect(isRowWeathered(state, "radiant", "melee")).toBe(false);
    expect(isRowWeathered(state, "dire", "melee")).toBe(false);
    for (const side of ["radiant", "dire"] as Side[]) {
      expect(state.players[side].dawnReady).toBe(true);
    }
    // Р В Р В°РЎС“Р Р…Р Т‘ 2 Р Р…Р В°РЎвЂЎР С‘Р Р…Р В°Р ВµРЎвЂљ Р СћРЎРЉР СР В°; Р С•Р Р…Р В° Р С—Р В°РЎРѓРЎС“Р ВµРЎвЂљ, Р С‘ Р РЋР Р†Р ВµРЎвЂљ Р С‘Р С–РЎР‚Р В°Р ВµРЎвЂљ Р С–Р ВµРЎР‚Р С•РЎРЏ РЎРѓ РЎвЂЎР С‘РЎРѓРЎвЂљРЎвЂ№Р С Р С—Р С•Р В»Р ВµР С.
    state = pass(state, "dire");
    const jug = giveCard(state, "radiant", "juggernaut");
    state = playCard(state, "radiant", jug.uid);
    expect(rowPower(state, "radiant", "melee")).toBe(7 + DAWN_BONUS);
  });

  it("РЎС“ Р Р†РЎРѓР ВµРЎвЂ¦ Р Р†Р С•РЎРѓРЎРЉР СР С‘ Р С•РЎРѓР С•Р В±РЎвЂ№РЎвЂ¦ Р С”Р В°РЎР‚РЎвЂљ РЎРѓР Р†Р С•Р С‘ Р С‘Р СР ВµР Р…Р В°, Р С—РЎР‚Р В°Р Р†Р С‘Р В»Р В°, РЎР‚Р В°Р СР С•РЎвЂЎР Р…РЎвЂ№Р Вµ Р В°РЎР‚РЎвЂљРЎвЂ№ 1120Р“вЂ”1568 Р С‘ РЎвЂЎР С‘РЎРѓРЎвЂљРЎвЂ№Р Вµ Р С—Р С•Р В»Р Р…Р С•РЎвЂћР С•РЎР‚Р СР В°РЎвЂљР Р…РЎвЂ№Р Вµ Р В°РЎР‚РЎвЂљРЎвЂ№ Р Р†Р В»Р В°Р Т‘Р ВµР В»РЎРЉРЎвЂ Р В°", () => {
    expect(cardById("dire-fog")).toMatchObject({
      name: "Р СћРЎС“Р СР В°Р Р… Р С’Р в„–РЎРѓРЎР‚Р В°Р С”Р В°",
      latin: "Aisrak's Fog",
    });
    expect(cardById("dire-rain")).toMatchObject({
      name: "Р С™Р В°РЎР‚Р В° Р СљР ВµР в„–Р Т‘Р ВµР Р…",
      latin: "Maiden's Bane",
    });
    expect(cardById("radiant-fog")).toMatchObject({
      name: "Р С™РЎР‚Р С•Р СР ВµРЎв‚¬Р Р…РЎвЂ№Р в„– РЎвЂљРЎС“Р СР В°Р Р…",
      latin: "Impenetrable Fog",
    });
    expect(cardById("radiant-rain")).toMatchObject({
      name: "Р РЋР В»Р ВµР Т‘ Р вЂњРЎР‚Р С•Р СР С•Р Р†Р ВµРЎР‚Р В¶РЎвЂ Р В°",
      latin: "Thunderer's Trail",
    });
    expect(cardById("radiant-frost")).toMatchObject({
      name: "Р вЂєР ВµР Т‘РЎРЏР Р…Р С•Р в„– Р РЃР С‘Р С—",
      latin: "Ice Spike",
    });
    expect(cardById("dire-frost")).toMatchObject({
      name: "Р вЂРЎС“РЎР‚РЎРЏ Р С’Р в„–РЎРѓРЎР‚Р С•Р С”Р В°",
      latin: "Aisrok's Storm",
    });
    expect(cardById("radiant-clear")).toMatchObject({
      name: "Р РЋР Р†Р ВµРЎвЂљ Р СџР В°Р Т‘РЎв‚¬Р ВµР С–Р С•",
      latin: "Light of the Fallen",
      kind: "clear",
      row: null,
      fullArt: "/weather/radiant-clear-full.jpeg",
    });
    expect(cardById("dire-clear")).toMatchObject({
      name: "Р вЂ™Р В·Р С–Р В»РЎРЏР Т‘ Р РЋР ВµР В»Р ВµР СР С‘Р Р…РЎвЂ№",
      latin: "Selemine's Gaze",
      kind: "clear",
      row: null,
      fullArt: "/weather/dire-clear-full.jpeg",
    });

    expect(weatherName("ranged", "dire")).toBe(
      "Р СћРЎС“Р СР В°Р Р… Р С’Р в„–РЎРѓРЎР‚Р В°Р С”Р В°",
    );
    expect(weatherName("ranged", "radiant")).toBe(
      "Р С™РЎР‚Р С•Р СР ВµРЎв‚¬Р Р…РЎвЂ№Р в„– РЎвЂљРЎС“Р СР В°Р Р…",
    );
    expect(weatherName("ranged", "dire")).toBe(
      "Р С™Р В°РЎР‚Р В° Р СљР ВµР в„–Р Т‘Р ВµР Р…",
    );
    expect(weatherName("ranged", "radiant")).toBe(
      "Р РЋР В»Р ВµР Т‘ Р вЂњРЎР‚Р С•Р СР С•Р Р†Р ВµРЎР‚Р В¶РЎвЂ Р В°",
    );
    expect(weatherName("melee", "dire")).toBe(
      "Р вЂРЎС“РЎР‚РЎРЏ Р С’Р в„–РЎРѓРЎР‚Р С•Р С”Р В°",
    );
    expect(weatherName("melee", "radiant")).toBe(
      "Р вЂєР ВµР Т‘РЎРЏР Р…Р С•Р в„– Р РЃР С‘Р С—",
    );
    expect(weatherName("melee", null)).toBe("Р СљР С•РЎР‚Р С•Р В·");
    expect(weatherName("ranged", null)).toBe(
      "Р С™РЎР‚Р С•Р СР ВµРЎв‚¬Р Р…РЎвЂ№Р в„– РЎвЂљРЎС“Р СР В°Р Р…",
    );

    expect(cardRule(cardById("dire-fog"))).toBe(
      "Р СћРЎРЉР СР В°: РЎРѓР С‘Р В»Р В° Р С”Р В°РЎР‚РЎвЂљ Р СћРЎРЉР СРЎвЂ№ Р Р† РЎРЊРЎвЂљР С•Р С РЎР‚РЎРЏР Т‘РЎС“ 2, Р Р†РЎР‚Р В°Р С–Р В° РІР‚вЂќ 1",
    );
    expect(cardRule(cardById("dire-rain"))).toBe(
      "Р СћРЎРЉР СР В°: РЎРѓР С‘Р В»Р В° Р С”Р В°РЎР‚РЎвЂљ Р СћРЎРЉР СРЎвЂ№ Р Р† РЎРЊРЎвЂљР С•Р С РЎР‚РЎРЏР Т‘РЎС“ 1, Р Р†РЎР‚Р В°Р С–Р В° РІР‚вЂќ 0",
    );
    for (const id of [
      "radiant-frost",
      "dire-frost",
      "radiant-fog",
      "radiant-rain",
    ]) {
      expect(cardRule(cardById(id))).toBe(SPECIAL_INFO.weather.text);
    }
    expect(weatherRule("ranged", "dire")).toBe(cardRule(cardById("dire-fog")));
    expect(weatherRule("ranged", "dire")).toBe(cardRule(cardById("dire-rain")));
    expect(weatherRule("ranged", null)).toBe(SPECIAL_INFO.weather.text);

    for (const [side, source, row, expected] of [
      ["dire", "dire", "ranged", 2],
      ["radiant", "dire", "ranged", 1],
      ["dire", "dire", "ranged", 1],
      ["radiant", "dire", "ranged", 0],
      ["dire", "dire", "melee", 1],
      ["radiant", "dire", "melee", 1],
      ["dire", "radiant", "ranged", 1],
      ["radiant", "radiant", "ranged", 1],
      ["dire", "radiant", "ranged", 1],
      ["radiant", "radiant", "ranged", 1],
      ["dire", null, "ranged", 1],
      ["radiant", null, "ranged", 1],
    ] as const) {
      expect(weatherPower(side, source, row)).toBe(expected);
    }

    const artIds = [
      "dire-fog",
      "dire-rain",
      "radiant-fog",
      "radiant-rain",
      "radiant-frost",
      "dire-frost",
      "radiant-clear",
      "dire-clear",
    ];
    for (const id of artIds) {
      expect(weatherArt(id)).toBe(`/weather/${id}.jpg`);
      const file = join(process.cwd(), "public", "weather", `${id}.jpg`);
      expect(existsSync(file), `Р Р…Р ВµРЎвЂљ Р В°РЎР‚РЎвЂљР В° ${id}`).toBe(
        true,
      );
      const bytes = readFileSync(file);
      expect(
        jpegSize(bytes),
        `Р Р…Р Вµ РЎР‚Р В°Р В·Р С•Р В±РЎР‚Р В°Р Р…Р В° Р С”Р В°РЎР‚РЎвЂљР С‘Р Р…Р С”Р В° ${id}`,
      ).toEqual([1120, 1568]);
      expect(1120 * 7).toBe(1568 * 5);
    }
    for (const id of artIds) {
      const fullArt = cardById(id).fullArt;
      expect(
        fullArt,
        `Р Р…Р ВµРЎвЂљ РЎвЂЎР С‘РЎРѓРЎвЂљР С•Р С–Р С• Р В°РЎР‚РЎвЂљР В° ${id}`,
      ).toBe(`/weather/${id}-full.jpeg`);
      expect(zoomArt(id)).toBe(fullArt);
      const file = join(process.cwd(), "public", "weather", `${id}-full.jpeg`);
      expect(
        existsSync(file),
        `Р Р…Р ВµРЎвЂљ РЎвЂћР В°Р в„–Р В»Р В° ${id}-full`,
      ).toBe(true);
      const fullSize = jpegSize(readFileSync(file));
      expect(
        fullSize,
        `Р Р…Р Вµ РЎР‚Р В°Р В·Р С•Р В±РЎР‚Р В°Р Р… РЎвЂЎР С‘РЎРѓРЎвЂљРЎвЂ№Р в„– Р В°РЎР‚РЎвЂљ ${id}`,
      ).not.toBeNull();
      const [fullWidth, fullHeight] = fullSize!;
      expect(
        fullWidth,
        `Р Р…РЎС“Р В»Р ВµР Р†Р В°РЎРЏ РЎв‚¬Р С‘РЎР‚Р С‘Р Р…Р В° РЎвЂЎР С‘РЎРѓРЎвЂљР С•Р С–Р С• Р В°РЎР‚РЎвЂљР В° ${id}`,
      ).toBeGreaterThan(0);
      expect(
        fullHeight,
        `Р Р…РЎС“Р В»Р ВµР Р†Р В°РЎРЏ Р Р†РЎвЂ№РЎРѓР С•РЎвЂљР В° РЎвЂЎР С‘РЎРѓРЎвЂљР С•Р С–Р С• Р В°РЎР‚РЎвЂљР В° ${id}`,
      ).toBeGreaterThan(fullWidth);
      if (id.endsWith("-clear")) {
        expect(
          fullSize,
          `Р Р…Р Вµ РЎвЂљР С•РЎвЂљ РЎР‚Р В°Р В·Р СР ВµРЎР‚ РЎвЂЎР С‘РЎРѓРЎвЂљР С•Р С–Р С• Р В°РЎР‚РЎвЂљР В° ${id}`,
        ).toEqual([1120, 1568]);
      }
    }
    expect(zoomArt("axe")).toBe("/heroes/axe.jpg");
    expect(zoomArt("radiant-clear")).toBe("/weather/radiant-clear-full.jpeg");
    expect(zoomArt("dire-clear")).toBe("/weather/dire-clear-full.jpeg");
    expect(weatherArt("radiant-clear")).toBe("/weather/radiant-clear.jpg");
    expect(weatherArt("dire-clear")).toBe("/weather/dire-clear.jpg");
    expect(weatherArt("juggernaut")).toBeNull();
  });

  it("Р’В«Р СћРЎС“Р СР В°Р Р… Р С’Р в„–РЎРѓРЎР‚Р В°Р С”Р В°Р’В» Р СћРЎРЉР СРЎвЂ№ Р Т‘Р В°РЎвЂРЎвЂљ Р С”Р В°РЎР‚РЎвЂљР В°Р С Р СћРЎРЉР СРЎвЂ№ 2, Р В° Р С”Р В°РЎР‚РЎвЂљР В°Р С Р РЋР Р†Р ВµРЎвЂљР В° 1 Р Р† Р Т‘Р В°Р В»РЎРЉР Р…Р ВµР С РЎР‚РЎРЏР Т‘РЎС“ РІР‚вЂќ Р С‘ Р Р†РЎвЂ№РЎв‚¬Р ВµР Т‘РЎв‚¬Р С‘Р С Р С—Р С•Р В·Р В¶Р Вµ", () => {
    const game = createGame(seededRng(70));
    placeUnit(game, "radiant", "ranged", 5);
    placeUnit(game, "dire", "ranged", 6);
    placeUnit(game, "dire", "melee", 7);
    game.turn = "dire";
    const next = playCard(game, "dire", giveCard(game, "dire", "dire-fog").uid);

    expect(next.weather.ranged).toBe(true);
    expect(next.weatherBy.ranged).toBe("dire");
    expect(rowPower(next, "dire", "ranged")).toBe(2);
    expect(rowPower(next, "radiant", "ranged")).toBe(1);
    expect(rowPower(next, "dire", "melee")).toBe(7);
    expect(
      next.log.some((entry) =>
        entry.text.includes(
          "Р СћРЎС“Р СР В°Р Р… Р С’Р в„–РЎРѓРЎР‚Р В°Р С”Р В°",
        ),
      ),
    ).toBe(true);

    const ready = pass(next, "radiant");
    expect(ready.turn).toBe("dire");
    const later = giveCard(ready, "dire", "necrophos");
    const after = playCard(ready, "dire", later.uid);
    const newcomer = after.players.dire.board.ranged.find(
      (unit) => unit.uid === later.uid,
    );
    expect(newcomer).toBeDefined();
    expect(unitPower(after, "dire", newcomer!)).toBe(2);
    expect(rowPower(after, "dire", "ranged")).toBe(4);
    expect(rowPower(after, "radiant", "ranged")).toBe(1);
  });

  it("Р’В«Р С™Р В°РЎР‚Р В° Р СљР ВµР в„–Р Т‘Р ВµР Р…Р’В» Р СћРЎРЉР СРЎвЂ№ Р Т‘Р В°РЎвЂРЎвЂљ Р С”Р В°РЎР‚РЎвЂљР В°Р С Р СћРЎРЉР СРЎвЂ№ 1, Р В° Р С”Р В°РЎР‚РЎвЂљР В°Р С Р РЋР Р†Р ВµРЎвЂљР В° 0 Р Р† Р С•РЎРѓР В°Р Т‘Р Р…Р С•Р С РЎР‚РЎРЏР Т‘РЎС“", () => {
    const game = createGame(seededRng(72));
    placeUnit(game, "radiant", "ranged", 5);
    placeUnit(game, "dire", "ranged", 6);
    placeUnit(game, "radiant", "ranged", 4);
    game.turn = "dire";
    const next = playCard(
      game,
      "dire",
      giveCard(game, "dire", "dire-rain").uid,
    );

    expect(next.weather.ranged).toBe(true);
    expect(next.weatherBy.ranged).toBe("dire");
    expect(rowPower(next, "dire", "ranged")).toBe(1);
    expect(rowPower(next, "radiant", "ranged")).toBe(0);
    expect(rowPower(next, "radiant", "ranged")).toBe(4);
    expect(playerPower(next, "dire")).toBe(1);
    expect(playerPower(next, "radiant")).toBe(4);

    const ready = pass(next, "radiant");
    const later = giveCard(ready, "dire", "pugna");
    const after = playCard(ready, "dire", later.uid);
    const newcomer = after.players.dire.board.ranged.find(
      (unit) => unit.uid === later.uid,
    );
    expect(newcomer).toBeDefined();
    expect(unitPower(after, "dire", newcomer!)).toBe(1);
    expect(rowPower(after, "dire", "ranged")).toBe(2);
    expect(rowPower(after, "radiant", "ranged")).toBe(0);
  });

  it("Р С—Р С•Р С–Р С•Р Т‘Р В° Р РЋР Р†Р ВµРЎвЂљР В° РЎРѓР С‘Р СР СР ВµРЎвЂљРЎР‚Р С‘РЎвЂЎР Р…Р В°: Р’В«Р вЂєР ВµР Т‘РЎРЏР Р…Р С•Р в„– Р РЃР С‘Р С—Р’В», Р’В«Р С™РЎР‚Р С•Р СР ВµРЎв‚¬Р Р…РЎвЂ№Р в„– РЎвЂљРЎС“Р СР В°Р Р…Р’В» Р С‘ Р’В«Р РЋР В»Р ВµР Т‘ Р вЂњРЎР‚Р С•Р СР С•Р Р†Р ВµРЎР‚Р В¶РЎвЂ Р В°Р’В» Р Т‘Р В°РЎР‹РЎвЂљ 1 Р Р†РЎРѓР ВµР С Р С”Р В°РЎР‚РЎвЂљР В°Р С РЎР‚РЎРЏР Т‘Р В°", () => {
    for (const [cardId, row] of [
      ["radiant-frost", "melee"],
      ["radiant-fog", "ranged"],
      ["radiant-rain", "ranged"],
    ] as const) {
      const state = createGame(seededRng(73));
      placeUnit(state, "radiant", row, 6);
      placeUnit(state, "dire", row, 8);
      const next = playCard(
        state,
        "radiant",
        giveCard(state, "radiant", cardId).uid,
      );
      expect(next.weather[row]).toBe(true);
      expect(next.weatherBy[row]).toBe("radiant");
      expect(rowPower(next, "radiant", row)).toBe(1);
      expect(rowPower(next, "dire", row)).toBe(1);
    }
  });

  it("Р’В«Р вЂРЎС“РЎР‚РЎРЏ Р С’Р в„–РЎРѓРЎР‚Р С•Р С”Р В°Р’В» Р СћРЎРЉР СРЎвЂ№ Р С•РЎРѓРЎвЂљР В°РЎвЂРЎвЂљРЎРѓРЎРЏ Р С•Р В±РЎвЂ°Р ВµР в„–: Р Р† Р В±Р В»Р С‘Р В¶Р Р…Р ВµР С РЎР‚РЎРЏР Т‘РЎС“ РЎС“ Р С•Р В±Р ВµР С‘РЎвЂ¦ РЎРѓРЎвЂљР С•РЎР‚Р С•Р Р… 1", () => {
    const state = createGame(seededRng(74));
    placeUnit(state, "radiant", "melee", 6);
    placeUnit(state, "dire", "melee", 8);
    state.turn = "dire";
    const next = playCard(
      state,
      "dire",
      giveCard(state, "dire", "dire-frost").uid,
    );
    expect(next.weatherBy.melee).toBe("dire");
    expect(rowPower(next, "radiant", "melee")).toBe(1);
    expect(rowPower(next, "dire", "melee")).toBe(1);
  });

  it("Р В±Р С•РЎвЂљ Р СћРЎРЉР СРЎвЂ№ Р Р†Р С‘Р Т‘Р С‘РЎвЂљ Р Р†РЎвЂ№Р С–Р С•Р Т‘РЎС“ Р’В«Р СћРЎС“Р СР В°Р Р…Р В° Р С’Р в„–РЎРѓРЎР‚Р В°Р С”Р В°Р’В» Р С‘ Р С—Р С•РЎРѓР В»Р Вµ Р Р…Р ВµР С–Р С• Р Т‘Р С•Р В±Р С‘Р Р†Р В°Р ВµРЎвЂљ Р Т‘Р В°Р В»РЎРЉР Р…Р С‘Р в„– РЎР‚РЎРЏР Т‘ РЎРѓ РЎРѓР С‘Р В»Р С•Р в„– 2", () => {
    const state = createGame(seededRng(75));
    placeUnit(state, "dire", "ranged", 6);
    placeUnit(state, "radiant", "ranged", 8);
    const fog = giveCard(state, "dire", "dire-fog");
    state.players.dire.hand = [fog];
    state.turn = "dire";
    const action = chooseAiAction(state, "dire");
    expect(action).toEqual({ type: "play", uid: fog.uid });
    const next = applyAiAction(state, "dire", action!);
    expect(next.weatherBy.ranged).toBe("dire");
    expect(rowPower(next, "dire", "ranged")).toBe(2);
    expect(rowPower(next, "radiant", "ranged")).toBe(1);
  });
});

describe("Р В±Р В°РЎвЂћРЎвЂћРЎвЂ№ РЎРѓРЎвЂљР С•РЎР‚Р С•Р Р…", () => {
  it("Р РЋР Р†Р ВµРЎвЂљ: Р С—Р ВµРЎР‚Р Р†РЎвЂ№Р в„– Р С–Р ВµРЎР‚Р С•Р в„– Р С‘Р В· РЎР‚РЎС“Р С”Р С‘ Р В·Р В° РЎР‚Р В°РЎС“Р Р…Р Т‘ Р С—Р С•Р В»РЎС“РЎвЂЎР В°Р ВµРЎвЂљ +1, Р Р†РЎвЂљР С•РЎР‚Р С•Р в„– РІР‚вЂќ Р Р…Р ВµРЎвЂљ; Р Р† Р Р…Р С•Р Р†Р С•Р С РЎР‚Р В°РЎС“Р Р…Р Т‘Р Вµ Р В±Р В°РЎвЂћРЎвЂћ Р Р†Р С•Р В·Р Р†РЎР‚Р В°РЎвЂ°Р В°Р ВµРЎвЂљРЎРѓРЎРЏ", () => {
    let state = createGame(seededRng(60));
    const jug = giveCard(state, "radiant", "juggernaut");
    state = playCard(state, "radiant", jug.uid);
    expect(
      state.players.radiant.board.melee.find((u) => u.uid === jug.uid)?.power,
    ).toBe(7 + DAWN_BONUS);
    expect(state.players.radiant.dawnReady).toBe(false);
    expect(
      state.log.some((e) =>
        e.text
          .toLowerCase()
          .includes(SIDE_BUFF_INFO.radiant.name.toLowerCase()),
      ),
    ).toBe(true);

    state = pass(state, "dire");
    const timber = giveCard(state, "radiant", "timbersaw");
    state = playCard(state, "radiant", timber.uid);
    expect(
      state.players.radiant.board.ranged.find((u) => u.uid === timber.uid)
        ?.power,
    ).toBe(8);

    state = pass(state, "radiant");
    expect(state.phase).toBe("roundEnd");
    expect(state.roundWinner).toBe("radiant");
    state = startNextRound(state);
    expect(state.round).toBe(2);
    expect(state.players.radiant.dawnReady).toBe(true);
    expect(state.starter).toBe("radiant");

    const kunkka = giveCard(state, "radiant", "kunkka");
    state = playCard(state, "radiant", kunkka.uid);
    expect(
      state.players.radiant.board.melee.find((u) => u.uid === kunkka.uid)
        ?.power,
    ).toBe(7 + DAWN_BONUS);
  });

  it("Р РЋР Р†Р ВµРЎвЂљ: РЎв‚¬Р С—Р С‘Р С•Р Р… Р Р…Р Вµ РЎР‚Р В°РЎРѓРЎвЂ¦Р С•Р Т‘РЎС“Р ВµРЎвЂљ Р В±Р В»Р В°Р С–Р С•РЎРѓР В»Р С•Р Р†Р ВµР Р…Р С‘Р Вµ Р С‘ Р Р…Р Вµ Р С—Р С•Р В»РЎС“РЎвЂЎР В°Р ВµРЎвЂљ Р ВµР С–Р С•", () => {
    let state = createGame(seededRng(61));
    const spy = giveCard(state, "radiant", "bounty-hunter");
    state = playCard(state, "radiant", spy.uid);
    expect(state.players.radiant.dawnReady).toBe(true);
    const onEnemy = state.players.dire.board.melee.find(
      (u) => u.uid === spy.uid,
    );
    expect(onEnemy?.power).toBe(2);

    state = pass(state, "dire");
    const kunkka = giveCard(state, "radiant", "kunkka");
    state = playCard(state, "radiant", kunkka.uid);
    expect(
      state.players.radiant.board.melee.find((u) => u.uid === kunkka.uid)
        ?.power,
    ).toBe(7 + DAWN_BONUS);
    expect(state.players.radiant.dawnReady).toBe(false);
  });

  it("Р РЋР Р†Р ВµРЎвЂљ: Р С–Р ВµРЎР‚Р С•Р в„–, Р Р†Р С•Р В·Р Р†РЎР‚Р В°РЎвЂ°РЎвЂР Р…Р Р…РЎвЂ№Р в„– Р вЂєР ВµР С”Р В°РЎР‚Р ВµР С, Р В±Р В»Р В°Р С–Р С•РЎРѓР В»Р С•Р Р†Р ВµР Р…Р С‘Р Вµ Р Р…Р Вµ Р С—Р С•Р В»РЎС“РЎвЂЎР В°Р ВµРЎвЂљ", () => {
    const game = createGame(seededRng(62));
    const player = game.players.radiant;
    const fallen = giveCard(game, "radiant", "mirana");
    player.hand = player.hand.filter((u) => u.uid !== fallen.uid);
    fallen.power = 7;
    player.discard.push(fallen);
    const dazzle = giveCard(game, "radiant", "dazzle");
    const next = playCard(game, "radiant", dazzle.uid);
    const ranged = next.players.radiant.board.ranged;
    expect(ranged.find((u) => u.uid === dazzle.uid)?.power).toBe(
      3 + DAWN_BONUS,
    );
    expect(ranged.find((u) => u.uid === fallen.uid)?.power).toBe(7);
  });

  it("Р СћРЎРЉР СР В°: Р В·Р В°Р В»Р С—, РЎС“Р Р…Р С‘РЎвЂЎРЎвЂљР С•Р В¶Р С‘Р Р†РЎв‚¬Р С‘Р в„– Р Р†РЎР‚Р В°Р В¶Р ВµРЎРѓР С”РЎС“РЎР‹ Р С”Р В°РЎР‚РЎвЂљРЎС“, Р Т‘Р В°РЎвЂРЎвЂљ Р С–Р ВµРЎР‚Р С•РЎР‹ +1 Р С” РЎРѓР С‘Р В»Р Вµ", () => {
    let state = createGame(seededRng(63));
    placeUnit(state, "radiant", "melee", 2);
    state = pass(state, "radiant");
    expect(state.turn).toBe("dire");
    const blood = giveCard(state, "dire", "bloodseeker");
    state = playCard(state, "dire", blood.uid);
    expect(state.players.radiant.board.melee).toHaveLength(0);
    expect(
      state.players.dire.board.melee.find((u) => u.uid === blood.uid)?.power,
    ).toBe(6 + HARVEST_BONUS);
    expect(rowPower(state, "dire", "melee")).toBe(6 + HARVEST_BONUS);
    expect(
      state.log.some((e) =>
        e.text.toLowerCase().includes(SIDE_BUFF_INFO.dire.name.toLowerCase()),
      ),
    ).toBe(true);
  });

  it("Р СћРЎРЉР СР В°: Р Р…Р ВµР Т‘Р С•Р В±Р С‘РЎвЂљРЎвЂ№Р в„– Р Р†РЎР‚Р В°Р С– Р С‘ Р С—РЎС“РЎРѓРЎвЂљР С•Р в„– РЎР‚РЎРЏР Т‘ Р В¶Р В°РЎвЂљР Р†РЎС“ Р Р…Р Вµ Р Т‘Р В°РЎР‹РЎвЂљ, Р В° Р РЋР Р†Р ВµРЎвЂљРЎС“ РЎС“Р В±Р С‘Р в„–РЎРѓРЎвЂљР Р†Р С• Р В·Р В°Р В»Р С—Р С•Р С +1 Р Р…Р Вµ Р Т‘Р В°РЎвЂРЎвЂљ", () => {
    let state = createGame(seededRng(64));
    placeUnit(state, "radiant", "melee", 5);
    state = pass(state, "radiant");
    const blood = giveCard(state, "dire", "bloodseeker");
    state = playCard(state, "dire", blood.uid);
    expect(
      state.players.dire.board.melee.find((u) => u.uid === blood.uid)?.power,
    ).toBe(6);
    expect(rowPower(state, "radiant", "melee")).toBe(3);

    let empty = createGame(seededRng(65));
    empty = pass(empty, "radiant");
    const blood2 = giveCard(empty, "dire", "bloodseeker");
    empty = playCard(empty, "dire", blood2.uid);
    expect(
      empty.players.dire.board.melee.find((u) => u.uid === blood2.uid)?.power,
    ).toBe(6);

    let radiant = createGame(seededRng(66));
    radiant.players.radiant.dawnReady = false;
    placeUnit(radiant, "dire", "melee", 2);
    const shaker = giveCard(radiant, "radiant", "earthshaker");
    radiant = playCard(radiant, "radiant", shaker.uid);
    expect(radiant.players.dire.board.melee).toHaveLength(0);
    expect(
      radiant.players.radiant.board.melee.find((u) => u.uid === shaker.uid)
        ?.power,
    ).toBe(6);
  });
});

describe("Р С—Р В°РЎРѓ Р С‘ РЎР‚Р В°РЎС“Р Р…Р Т‘РЎвЂ№", () => {
  it("Р С—Р С•РЎРѓР В»Р Вµ Р С—Р В°РЎРѓР В° РЎРѓР С•Р С—Р ВµРЎР‚Р Р…Р С‘Р С” РЎвЂ¦Р С•Р Т‘Р С‘РЎвЂљ Р С—Р С•Р Т‘РЎР‚РЎРЏР Т‘, РЎР‚Р В°РЎС“Р Р…Р Т‘ Р С”Р С•Р Р…РЎвЂЎР В°Р ВµРЎвЂљРЎРѓРЎРЏ Р С—Р С• Р Т‘Р Р†РЎС“Р С Р С—Р В°РЎРѓР В°Р С", () => {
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
    // Р вЂќР В¶Р В°Р С–Р С–Р ВµРЎР‚Р Р…Р В°РЎС“РЎвЂљ РЎРѓ Р В±Р В»Р В°Р С–Р С•РЎРѓР В»Р С•Р Р†Р ВµР Р…Р С‘Р ВµР С Р В·Р В°РЎР‚Р С‘ (8) + Р вЂєР ВµРЎРѓР С•РЎР‚РЎС“Р В± (8).
    expect(playerPower(state, "radiant")).toBe(16);
  });

  it("Р С—Р В°РЎРѓ Р Р…Р Вµ Р Р† РЎРѓР Р†Р С•Р в„– РЎвЂ¦Р С•Р Т‘ Р Р…Р С‘РЎвЂЎР ВµР С–Р С• Р Р…Р Вµ Р СР ВµР Р…РЎРЏР ВµРЎвЂљ", () => {
    const game = createGame(seededRng(4));
    expect(pass(game, "dire")).toBe(game);
  });

  it("Р С—РЎС“РЎРѓРЎвЂљР В°РЎРЏ РЎР‚РЎС“Р С”Р В° РІР‚вЂќ Р В°Р Р†РЎвЂљР С•Р СР В°РЎвЂљР С‘РЎвЂЎР ВµРЎРѓР С”Р С‘Р в„– Р С—Р В°РЎРѓ", () => {
    const game = createGame(seededRng(5));
    const only = giveCard(game, "radiant", "juggernaut");
    game.players.radiant.hand = [only];
    const next = playCard(game, "radiant", only.uid);

    expect(next.players.radiant.hand).toHaveLength(0);
    expect(next.players.radiant.passed).toBe(true);
    expect(next.phase).toBe("playing");
    expect(next.turn).toBe("dire");
  });

  it("Р Р…Р С‘РЎвЂЎРЎРЉРЎРЏ Р Р† РЎР‚Р В°РЎС“Р Р…Р Т‘Р Вµ Р Р…Р Вµ Р Т‘Р В°РЎвЂРЎвЂљ Р С”РЎР‚Р С‘РЎРѓРЎвЂљР В°Р В»Р В»Р С•Р Р†, РЎРѓР В»Р ВµР Т‘РЎС“РЎР‹РЎвЂ°Р С‘Р в„– РЎР‚Р В°РЎС“Р Р…Р Т‘ Р Р…Р В°РЎвЂЎР С‘Р Р…Р В°Р ВµРЎвЂљ Р Т‘РЎР‚РЎС“Р С–Р В°РЎРЏ РЎРѓРЎвЂљР С•РЎР‚Р С•Р Р…Р В°", () => {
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

  it("Р Р…Р С•Р Р†РЎвЂ№Р в„– РЎР‚Р В°РЎС“Р Р…Р Т‘ Р С•РЎвЂЎР С‘РЎвЂ°Р В°Р ВµРЎвЂљ Р С—Р С•Р В»Р Вµ, Р Т‘Р С•Р В±Р С‘РЎР‚Р В°Р ВµРЎвЂљ Р С”Р В°РЎР‚РЎвЂљРЎвЂ№ Р С‘ Р Р…Р В°РЎвЂЎР С‘Р Р…Р В°Р ВµРЎвЂљ Р С—Р С•Р В±Р ВµР Т‘Р С‘РЎвЂљР ВµР В»РЎРЉ РЎР‚Р В°РЎС“Р Р…Р Т‘Р В°", () => {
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

  it("Р СР В°РЎвЂљРЎвЂЎ Р С‘Р Т‘РЎвЂРЎвЂљ Р Т‘Р С• Р Т‘Р Р†РЎС“РЎвЂ¦ Р С—Р С•Р В±Р ВµР Т‘ Р С‘ Р В·Р В°Р С”Р В°Р Р…РЎвЂЎР С‘Р Р†Р В°Р ВµРЎвЂљРЎРѓРЎРЏ Р Т‘Р С•РЎРѓРЎР‚Р С•РЎвЂЎР Р…Р С•", () => {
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

  it("Р С—Р С•РЎРѓР В»Р Вµ РЎвЂљРЎР‚Р ВµРЎвЂљРЎРЉР ВµР С–Р С• РЎР‚Р В°РЎС“Р Р…Р Т‘Р В° Р В±Р ВµР В· Р Т‘Р Р†РЎС“РЎвЂ¦ Р С—Р С•Р В±Р ВµР Т‘ Р СР В°РЎвЂљРЎвЂЎ Р В·Р В°Р С”Р В°Р Р…РЎвЂЎР С‘Р Р†Р В°Р ВµРЎвЂљРЎРѓРЎРЏ Р С—Р С• РЎРѓРЎвЂЎРЎвЂРЎвЂљРЎС“ РЎР‚Р В°РЎС“Р Р…Р Т‘Р С•Р Р†", () => {
    let state = createGame(seededRng(9));
    // Р В Р В°РЎС“Р Р…Р Т‘ 1 РІР‚вЂќ Р В·Р В° Р РЋР Р†Р ВµРЎвЂљР С•Р С.
    let card = giveCard(state, "radiant", "juggernaut");
    state = playCard(state, "radiant", card.uid);
    state = pass(state, "dire");
    state = pass(state, "radiant");
    state = startNextRound(state);
    // Р В Р В°РЎС“Р Р…Р Т‘ 2 Р Р…Р В°РЎвЂЎР С‘Р Р…Р В°Р ВµРЎвЂљ Р С—Р С•Р В±Р ВµР Т‘Р С‘РЎвЂљР ВµР В»РЎРЉ Р С—Р ВµРЎР‚Р Р†Р С•Р С–Р С• РІР‚вЂќ Р РЋР Р†Р ВµРЎвЂљ; Р РЋР Р†Р ВµРЎвЂљ Р С—Р В°РЎРѓРЎС“Р ВµРЎвЂљ, Р СћРЎРЉР СР В° Р В·Р В°Р В±Р С‘РЎР‚Р В°Р ВµРЎвЂљ РЎР‚Р В°РЎС“Р Р…Р Т‘.
    expect(state.starter).toBe("radiant");
    state = pass(state, "radiant");
    card = giveCard(state, "dire", "pudge");
    state = playCard(state, "dire", card.uid);
    state = pass(state, "dire");
    expect(state.roundWinner).toBe("dire");
    state = startNextRound(state);
    expect(state.round).toBe(3);
    expect(state.starter).toBe("dire");
    // Р В Р В°РЎС“Р Р…Р Т‘ 3 РІР‚вЂќ Р Р…Р С‘РЎвЂЎРЎРЉРЎРЏ, РЎРѓРЎвЂЎРЎвЂРЎвЂљ РЎР‚Р В°РЎС“Р Р…Р Т‘Р С•Р Р† 1:1, Р СР В°РЎвЂљРЎвЂЎ РІР‚вЂќ Р Р…Р С‘РЎвЂЎРЎРЉРЎРЏ.
    state = pass(state, "dire");
    state = pass(state, "radiant");
    expect(state.phase).toBe("gameOver");
    expect(state.winner).toBe("draw");
    expect(state.players.radiant.roundWins).toBe(1);
    expect(state.players.dire.roundWins).toBe(1);
  });
});

describe("Р В±Р С•РЎвЂљ", () => {
  it("Р Р…Р Вµ РЎвЂ¦Р С•Р Т‘Р С‘РЎвЂљ, Р С”Р С•Р С–Р Т‘Р В° Р Р…Р Вµ Р ВµР С–Р С• РЎвЂ¦Р С•Р Т‘", () => {
    const game = createGame(seededRng(20));
    expect(chooseAiAction(game, "dire")).toBeNull();
  });

  it("Р Т‘Р С•Р С–Р С•Р Р…РЎРЏР ВµРЎвЂљ Р С—Р С•РЎРѓР В»Р Вµ Р С—Р В°РЎРѓР В° Р С‘Р С–РЎР‚Р С•Р С”Р В°, Р ВµРЎРѓР В»Р С‘ РЎРЊРЎвЂљР С• РЎС“Р С”Р В»Р В°Р Т‘РЎвЂ№Р Р†Р В°Р ВµРЎвЂљРЎРѓРЎРЏ Р Р† Р Т‘Р Р†Р Вµ Р С”Р В°РЎР‚РЎвЂљРЎвЂ№", () => {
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

  it("Р С—Р В°РЎРѓРЎС“Р ВµРЎвЂљ, Р С”Р С•Р С–Р Т‘Р В° Р Т‘Р С•Р С–Р Р…Р В°РЎвЂљРЎРЉ Р Т‘Р С•РЎР‚Р С•Р С–Р С•, Р С‘ Р В±Р ВµРЎР‚Р ВµР В¶РЎвЂРЎвЂљ Р С”Р В°РЎР‚РЎвЂљРЎвЂ№", () => {
    let state = createGame(seededRng(22));
    // Р вЂ™ РЎРЊРЎвЂљР С•Р в„– РЎР‚Р В°Р В·Р Т‘Р В°РЎвЂЎР Вµ Р В±Р С•РЎвЂљРЎС“ Р С—РЎР‚Р С‘РЎв‚¬Р В»Р С‘ Р СР С•РЎР‚Р С•Р В· Р С‘ РЎРЏРЎРѓР Р…Р В°РЎРЏ Р С—Р С•Р С–Р С•Р Т‘Р В°: Р СР С•РЎР‚Р С•Р В· РЎС“Р Т‘Р ВµРЎв‚¬Р ВµР Р†Р В»РЎРЏР ВµРЎвЂљ Р Т‘Р С•Р С–Р С•Р Р…
    // (40 РІвЂ вЂ™ 1 Р С‘ Р С•Р Т‘Р Р…Р В° Р С”Р В°РЎР‚РЎвЂљР В°), Р С—Р С•РЎРЊРЎвЂљР С•Р СРЎС“ Р В·Р В°Р СР ВµР Р…РЎРЏР ВµР С Р С•РЎРѓР С•Р В±РЎвЂ№Р Вµ Р Р…Р В° Р С–Р ВµРЎР‚Р С•Р ВµР Р† Р С‘Р В· Р С”Р С•Р В»Р С•Р Т‘РЎвЂ№.
    state.players.dire.hand = state.players.dire.hand.map((unit) => {
      if (cardById(unit.defId).kind === "hero") return unit;
      const index = state.players.dire.deck.findIndex(
        (card) => cardById(card.defId).kind === "hero",
      );
      return state.players.dire.deck.splice(index, 1)[0] ?? unit;
    });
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

  it("Р С—Р В°РЎРѓРЎС“Р ВµРЎвЂљ РЎРѓ Р В±Р С•Р В»РЎРЉРЎв‚¬Р С‘Р С Р В·Р В°Р С—Р В°РЎРѓР С•Р С, Р С—Р С•Р С”Р В° Р С‘Р С–РЎР‚Р С•Р С” Р ВµРЎвЂ°РЎвЂ Р Р…Р Вµ Р С—Р В°РЎРѓР С•Р Р†Р В°Р В»", () => {
    const state = createGame(seededRng(23));
    placeUnit(state, "dire", "melee", 20);
    state.turn = "dire";
    expect(chooseAiAction(state, "dire")).toEqual({ type: "pass" });
  });

  it("Р С‘Р С–РЎР‚Р В°Р ВµРЎвЂљ Р С”Р В°РЎР‚РЎвЂљРЎС“, Р С”Р С•Р С–Р Т‘Р В° Р С‘Р С–РЎР‚Р С•Р С” Р Р…Р Вµ Р С—Р В°РЎРѓР С•Р Р†Р В°Р В» Р С‘ Р В·Р В°Р С—Р В°РЎРѓР В° Р Р…Р ВµРЎвЂљ", () => {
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

  it("Р Р† РЎвЂљРЎР‚Р ВµРЎвЂљРЎРЉР ВµР С РЎР‚Р В°РЎС“Р Р…Р Т‘Р Вµ Р Т‘Р С•Р С–Р С•Р Р…РЎРЏР ВµРЎвЂљ, Р Т‘Р В°Р В¶Р Вµ Р ВµРЎРѓР В»Р С‘ Р Р…РЎС“Р В¶Р Р…Р С• Р В±Р С•Р В»РЎРЉРЎв‚¬Р Вµ Р Т‘Р Р†РЎС“РЎвЂ¦ Р С”Р В°РЎР‚РЎвЂљ", () => {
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

  it("Р С‘Р С–РЎР‚Р В°Р ВµРЎвЂљ Р С—Р С•Р С–Р С•Р Т‘РЎС“, Р С”Р С•Р С–Р Т‘Р В° Р С•Р Р…Р В° Р С—Р ВµРЎР‚Р ВµР Р†Р С•РЎР‚Р В°РЎвЂЎР С‘Р Р†Р В°Р ВµРЎвЂљ РЎР‚РЎРЏР Т‘", () => {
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

  it("Р В±Р С•РЎвЂљ Р В·Р В° Р РЋР Р†Р ВµРЎвЂљ Р С—Р С•Р В»РЎС“РЎвЂЎР В°Р ВµРЎвЂљ Р В±Р В»Р В°Р С–Р С•РЎРѓР В»Р С•Р Р†Р ВµР Р…Р С‘Р Вµ Р В·Р В°РЎР‚Р С‘ Р С‘ РЎвЂ¦Р С•Р Т‘Р С‘РЎвЂљ Р С—Р ВµРЎР‚Р Р†РЎвЂ№Р С Р Р† Р С—Р ВµРЎР‚Р Р†Р С•Р С РЎР‚Р В°РЎС“Р Р…Р Т‘Р Вµ", () => {
    let state = createGame(seededRng(43), { playerSide: "dire" });
    expect(state.turn).toBe("radiant");
    const jug = giveCard(state, "radiant", "juggernaut");
    state.players.radiant.hand = [jug];
    const action = chooseAiAction(state, "radiant");
    expect(action).toMatchObject({ type: "play", uid: jug.uid });
    state = applyAiAction(state, "radiant", action!);
    expect(rowPower(state, "radiant", "melee")).toBe(7 + DAWN_BONUS);
  });
});
