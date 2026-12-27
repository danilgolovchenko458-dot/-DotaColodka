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
  TOKEN_CARDS,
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
  MULLIGAN_LIMIT,
  applyMulligan,
  botMulliganUids,
  canPlayCard,
  createGame,
  isRowWeathered,
  mulliganSwap,
  pass,
  playCard,
  playerPower,
  rowPower,
  startNextRound,
  unitPower,
} from "../src/game/engine";
import type { GameSetup, GameState, Rng, Unit } from "../src/game/engine";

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

let testUid = 0;

/** Размеры JPEG из маркера SOF; null, если файл не JPEG. */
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

function giveNewCard(state: GameState, side: Side, defId: string): Unit {
  const def = cardById(defId);
  testUid += 1;
  const unit: Unit = {
    uid: `new-${testUid}`,
    defId: def.id,
    power: def.power,
    row: def.row,
    ability: def.ability,
  };
  state.players[side].hand.unshift(unit);
  return unit;
}

/** Кладёт на поле тестового героя нужной стороны, не трогая руку и колоду. */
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
  if (!def) throw new Error("Нет героев для теста");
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

describe("коллекция, колода и старт партии", () => {
  it("коллекция стороны — 31 карта у Света и 30 у Тьмы, а на матч идёт колода из 20: 16 героев и 4 особые", () => {
    const heroes = CARDS.filter((card) => card.kind === "hero");
    expect(heroes).toHaveLength(53);
    expect(CARDS).toHaveLength(61);
    expect(new Set(CARDS.map((c) => c.id)).size).toBe(61);

    for (const side of ["radiant", "dire"] as Side[]) {
      const pool = poolIds(side).map(cardById);
      expect(pool).toHaveLength(side === "radiant" ? 31 : 30);
      const rowCounts = { melee: 0, ranged: 0 };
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
          ? { melee: 11, ranged: 16 }
          : { melee: 11, ranged: 15 },
      );
      expect(kindCounts).toEqual({
        hero: side === "radiant" ? 27 : 26,
        weather: 3,
        clear: 1,
      });
      expect([...weatherRows].sort()).toEqual(["melee", "ranged"]);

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
      const deckRows = { melee: 0, ranged: 0 };
      for (const def of deckHeroes) {
        if (def.row) deckRows[def.row] += 1;
      }
      expect(deckRows).toEqual({ melee: 6, ranged: 10 });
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
    expect(game.phase).toBe("mulligan");
    expect(game.mulliganUsed).toEqual({ radiant: false, dire: false });
    expect(game.log[0]?.text).toMatch(/замените до 3 карт/i);
    expect(game.players.radiant.roundWins).toBe(0);
    expect(game.players.dire.roundWins).toBe(0);
    expect(game.weather).toEqual({ melee: false, ranged: false });
    expect(game.weatherBy).toEqual({ melee: null, ranged: null });
    expect(game.weatherCard).toEqual({ melee: null, ranged: null });

    const started = mulliganSwap(mulliganSwap(game, "radiant", []), "dire", []);
    expect(started.phase).toBe("playing");
    expect(started.turn).toBe("radiant");
    expect(started.starter).toBe("radiant");
    expect(started.players.radiant.hand.map((u) => u.uid)).toEqual(
      game.players.radiant.hand.map((u) => u.uid),
    );
    expect(started.players.dire.hand.map((u) => u.uid)).toEqual(
      game.players.dire.hand.map((u) => u.uid),
    );
  });

  it("новые герои «Адам Туманный рыцарь» и «Королева Страсти» входят в пулы сторон, но не в наборы по умолчанию", () => {
    expect(cardById("adam")).toMatchObject({
      name: "Адам Туманный рыцарь",
      shortName: "Адам",
      latin: "Adam, the Mist Knight",
      side: "dire",
      kind: "hero",
      row: "melee",
      power: 6,
      ability: "heal",
    });
    expect(cardById("queen-of-passion")).toMatchObject({
      name: "Королева Страсти",
      shortName: "Королева",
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

  it("семь новых героев владельца идут подряд в присланном порядке и не входят в наборы по умолчанию", () => {
    const expected = [
      {
        id: "anti-mage",
        name: "Антимаг",
        latin: "Anti-Mage",
        side: "radiant",
        row: "melee",
        altRow: null,
        power: 7,
        ability: "volley",
      },
      {
        id: "faceless-void",
        name: "Безликий из Пустоты",
        latin: "Faceless Void",
        side: "dire",
        row: "melee",
        altRow: null,
        power: 7,
        ability: "volley",
      },
      {
        id: "child-of-aisrak",
        name: "Дитя Айсрака",
        latin: "Child of Aisrak",
        side: "radiant",
        row: "ranged",
        altRow: null,
        power: 7,
        ability: "volley",
      },
      {
        id: "rebel-knight",
        name: "Мятежный Рыцарь",
        latin: "Rebel Knight",
        side: "radiant",
        row: "melee",
        altRow: null,
        power: 7,
        ability: "morale",
      },
      {
        id: "demon-of-shadow",
        name: "Демон из Тени",
        latin: "Demon of Shadow",
        side: "dire",
        row: "ranged",
        altRow: null,
        power: 6,
        ability: "heal",
      },
      {
        id: "terrorblade",
        name: "ТерорБлейд",
        latin: "Terrorblade",
        side: "dire",
        row: "melee",
        altRow: "ranged",
        power: 8,
        ability: "mirror",
      },
      {
        id: "magnotaur",
        name: "Магнотавр",
        latin: "Magnotaur",
        side: "radiant",
        row: "melee",
        altRow: null,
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
        altRow: card.altRow ?? null,
        power: card.power,
        ability: card.ability,
      })),
    ).toEqual(expected);
    expect(cardById("faceless-void").shortName).toBe("Безликий");
    expect(cardById("child-of-aisrak").shortName).toBe("Дитя");
    expect(cardById("rebel-knight").shortName).toBe("Мятежник");
    expect(cardById("demon-of-shadow").shortName).toBe("Демон");
    for (const hero of expected) {
      expect(poolIds(hero.side)).toContain(hero.id);
      expect(defaultDeckIds(hero.side)).not.toContain(hero.id);
    }
  });

  it("колода игрока из меню попадает в матч, бот берёт набор по умолчанию", () => {
    const direDeck = defaultDeckIds("dire").map((id) =>
      id === "doom" ? "lycan" : id,
    );
    expect(deckProblem("dire", direDeck)).toBeNull();
    const game = startedGame(seededRng(50), {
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

  it("deckProblem отклоняет неполную, чужую, повторную и неизвестную карту", () => {
    const deck = defaultDeckIds("radiant");
    const noHero = deck.filter((id) => id !== "juggernaut");
    expect(deckProblem("radiant", noHero)).toContain("16 героев");
    const noSpecial = deck.filter((id) => id !== "radiant-frost");
    expect(deckProblem("radiant", noSpecial)).toContain("4 особых");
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
    ).toContain("дважды");
    expect(deckProblem("radiant", [...noHero, "pudge"])).toContain(
      "не из коллекции",
    );
    expect(deckProblem("radiant", [...deck.slice(0, 20), "nope"])).toContain(
      "Неизвестная",
    );
    expect(() =>
      startedGame(seededRng(51), { playerSide: "radiant", playerDeck: noHero }),
    ).toThrow();
  });
});

describe("портреты героев", () => {
  it("у каждой карты-героя есть вертикальная иллюстрация из public/heroes, а у зеркала Терора — свой отдельный арт", () => {
    const heroes = CARDS.filter((card) => card.kind === "hero");
    expect(heroes).toHaveLength(53);
    expect(TOKEN_CARDS.map((card) => card.id)).toEqual(["terrorblade-mirror"]);
    // Токен зеркала не входит в коллекцию, пул и наборы по умолчанию, но
    // картинка у него своя — не копия портрета ТерорБлейда.
    expect(CARDS.some((card) => card.id === "terrorblade-mirror")).toBe(false);
    expect(poolIds("dire")).not.toContain("terrorblade-mirror");
    expect(defaultDeckIds("dire")).not.toContain("terrorblade-mirror");
    expect(cardArt("terrorblade-mirror")).toBe(
      "/heroes/terrorblade-mirror.jpg",
    );
    expect(readdirSync(join(process.cwd(), "public", "heroes")).sort()).toEqual(
      [
        ...heroes.map((card) => `${card.id}.jpg`),
        "terrorblade-mirror.jpg",
      ].sort(),
    );
    for (const card of [...heroes, ...TOKEN_CARDS]) {
      const file = join(process.cwd(), "public", "heroes", `${card.id}.jpg`);
      expect(existsSync(file), `нет иллюстрации для ${card.id}`).toBe(true);
      const bytes = readFileSync(file);
      const ownerArt =
        card.id === "terrorblade" || card.id === "terrorblade-mirror";
      // 52 героя — 720×1008 (5:7); присланный арт ТерорБлейда и его зеркала — 1248×2048.
      expect(jpegSize(bytes), `не разобрана картинка ${card.id}`).toEqual(
        ownerArt ? [1248, 2048] : [720, 1008],
      );
      expect(ownerArt || 720 * 7 === 1008 * 5).toBe(true);
    }
    for (const card of heroes) {
      expect(cardArt(card.id)).toBe(`/heroes/${card.id}.jpg`);
    }
  });
  it("все 53 арта различны, а новые герои, Кровоискатель, Варлок, Шаман теней и зеркало Терора совпадают с присланными файлами владельца", () => {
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
      "ac5240fbdbe7c3dca4f8604c9599c8a05eb121266f4abf997f9f44d3c0ea8401",
    );
    const mirrorHash = createHash("sha256")
      .update(
        readFileSync(
          join(process.cwd(), "public", "heroes", "terrorblade-mirror.jpg"),
        ),
      )
      .digest("hex");
    expect(mirrorHash).toBe(
      "ffffa04868cd5cf9b442d6cd4bebc3963c40d4f6e45df0b8478ab16ace3c2383",
    );
    expect(hashes.has("terrorblade-mirror")).toBe(false);
    expect(new Set([...hashes.values(), mirrorHash]).size).toBe(
      heroes.length + 1,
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

describe("ходы и способности", () => {
  it("карта ложится в свой ряд, первый герой Света получает благословение, ход переходит сопернику", () => {
    const game = startedGame(seededRng(3));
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

  it("чужой ход и повторная карта отклоняются", () => {
    const game = startedGame(seededRng(3));
    const jug = giveCard(game, "radiant", "juggernaut");
    const direCard = game.players.dire.hand[0];
    expect(playCard(game, "dire", direCard.uid)).toBe(game);
    const once = playCard(game, "radiant", jug.uid);
    expect(playCard(once, "radiant", jug.uid)).toBe(once);
  });

  it("боевой дух даёт +1 остальным своим картам только в этом ряду", () => {
    const game = startedGame(seededRng(11));
    placeUnit(game, "radiant", "ranged", 5);
    placeUnit(game, "radiant", "melee", 4);
    const cm = giveCard(game, "radiant", "crystal-maiden");
    const next = playCard(game, "radiant", cm.uid);

    const ranged = next.players.radiant.board.ranged;
    // Кристальная дева — первый герой Света: 3 + 1 от благословения зари.
    expect(ranged.map((u) => u.power)).toEqual([6, 3 + DAWN_BONUS]);
    expect(rowPower(next, "radiant", "melee")).toBe(4);
    expect(rowPower(next, "radiant", "ranged")).toBe(5 + 4 + 1);
  });

  it("полководец удваивает силу остальных своих карт в ряду", () => {
    const game = startedGame(seededRng(12));
    placeUnit(game, "radiant", "melee", 5);
    placeUnit(game, "radiant", "melee", 3);
    const kunkka = giveCard(game, "radiant", "kunkka");
    const next = playCard(game, "radiant", kunkka.uid);

    const powers = next.players.radiant.board.melee.map((u) => u.power);
    // Кунка получает +1 от благословения зари, союзники удвоены.
    expect(powers).toEqual([10, 6, 7 + DAWN_BONUS]);
  });

  it("залп бьёт сильнейшую карту врага в том же ряду", () => {
    const game = startedGame(seededRng(13));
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
    const game = startedGame(seededRng(14));
    const victim = placeUnit(game, "dire", "melee", 2);
    const shaker = giveCard(game, "radiant", "earthshaker");
    const next = playCard(game, "radiant", shaker.uid);

    expect(next.players.dire.board.melee).toHaveLength(0);
    expect(next.players.dire.discard.map((u) => u.uid)).toContain(victim.uid);
    expect(next.players.dire.discard[0].power).toBeGreaterThan(0);
    expect(rowPower(next, "radiant", "melee")).toBe(6 + DAWN_BONUS);
  });

  it("лекарь возвращает сильнейшую карту из сброса в свой ряд", () => {
    const game = startedGame(seededRng(15));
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
    // Даззл получает благословение зари, а вернувшаяся Мирана — нет.
    expect(ranged.find((u) => u.uid === strong.uid)?.power).toBe(8);
    expect(ranged.find((u) => u.uid === dazzle.uid)?.power).toBe(
      3 + DAWN_BONUS,
    );
    expect(rowPower(next, "radiant", "ranged")).toBe(8 + 3 + DAWN_BONUS);
  });

  it("шпион встаёт к врагу, а сыгравший берёт 2 карты", () => {
    const game = startedGame(seededRng(16));
    const spy = giveCard(game, "radiant", "bounty-hunter");
    const handBefore = game.players.radiant.hand.length;
    const deckBefore = game.players.radiant.deck.length;
    const next = playCard(game, "radiant", spy.uid);

    expect(next.players.dire.board.melee.map((u) => u.uid)).toContain(spy.uid);
    expect(next.players.radiant.board.melee).toHaveLength(0);
    expect(next.players.radiant.hand).toHaveLength(handBefore - 1 + 2);
    expect(next.players.radiant.deck).toHaveLength(deckBefore - 2);
    expect(playerPower(next, "dire")).toBe(2);
    // Шпион не получает и не расходует благословение зари.
    expect(next.players.radiant.dawnReady).toBe(true);
    expect(next.turn).toBe("dire");
  });

  it("ТерорБлейд ставит зеркала по бокам в выбранном ряду — и в ближнем, и в дальнем", () => {
    const game = startedGame(seededRng(17));
    game.turn = "dire";
    const tb = giveNewCard(game, "dire", "terrorblade");
    const melee = playCard(game, "dire", tb.uid);
    const meleeRow = melee.players.dire.board.melee;
    expect(meleeRow.map((u) => u.defId)).toEqual([
      "terrorblade-mirror",
      "terrorblade",
      "terrorblade-mirror",
    ]);
    expect(meleeRow[1].uid).toBe(tb.uid);
    expect(meleeRow.map((u) => u.power)).toEqual([1, 8, 1]);
    for (const clone of [meleeRow[0], meleeRow[2]]) {
      expect(clone.row).toBe("melee");
      expect(clone.ability).toBe("none");
      expect(cardById(clone.defId).token).toBe(true);
    }
    expect(melee.players.dire.board.ranged).toHaveLength(0);
    expect(rowPower(melee, "dire", "melee")).toBe(10);
    expect(
      melee.log.some((entry) => entry.text.includes("зеркальный раскол")),
    ).toBe(true);

    const alt = startedGame(seededRng(18));
    alt.turn = "dire";
    const tbAlt = giveNewCard(alt, "dire", "terrorblade");
    const ranged = playCard(alt, "dire", tbAlt.uid, "ranged");
    expect(ranged.players.dire.board.melee).toHaveLength(0);
    const rangedRow = ranged.players.dire.board.ranged;
    expect(rangedRow.map((u) => u.defId)).toEqual([
      "terrorblade-mirror",
      "terrorblade",
      "terrorblade-mirror",
    ]);
    expect(rangedRow[1].uid).toBe(tbAlt.uid);
    expect(rangedRow.every((u) => u.row === "ranged")).toBe(true);
    expect(rowPower(ranged, "dire", "ranged")).toBe(10);
  });

  it("Зеркала Терора исчезают с поля в новом раунде и не попадают в сброс", () => {
    let state = startedGame(seededRng(19));
    state.turn = "dire";
    const tb = giveNewCard(state, "dire", "terrorblade");
    state = playCard(state, "dire", tb.uid);
    state = pass(state, "radiant");
    state = pass(state, "dire");
    expect(state.phase).toBe("roundEnd");
    state = startNextRound(state);
    expect(state.players.dire.board.melee).toHaveLength(0);
    expect(state.players.dire.board.ranged).toHaveLength(0);
    const discardIds = state.players.dire.discard.map((u) => u.defId);
    expect(discardIds).toContain("terrorblade");
    expect(discardIds).not.toContain("terrorblade-mirror");
    expect(
      state.players.dire.discard.some((u) => cardById(u.defId).token),
    ).toBe(false);
  });
});

describe("погода и ясная погода", () => {
  it("погода опускает силу карт ряда у обеих сторон до 1, включая вышедших позже", () => {
    const game = startedGame(seededRng(30));
    placeUnit(game, "radiant", "melee", 6);
    placeUnit(game, "dire", "melee", 8);
    placeUnit(game, "dire", "ranged", 7);
    const frost = giveCard(game, "radiant", "radiant-frost");
    const next = playCard(game, "radiant", frost.uid, "melee");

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

  it("погода с рядом не разыгрывается без ряда или с чужим рядом, а с подходящим обновляет погоду, журнал, сброс и ход", () => {
    for (const [cardId, side, row, otherRow] of [
      ["radiant-frost", "radiant", "melee", "ranged"],
      ["dire-fog", "dire", "ranged", "melee"],
    ] as const) {
      const game = startedGame(seededRng(77));
      game.turn = side;
      const card = giveCard(game, side, cardId);
      const handBefore = game.players[side].hand.map((u) => u.uid);
      const enemy = side === "radiant" ? "dire" : "radiant";

      expect(playCard(game, side, card.uid)).toBe(game);
      expect(playCard(game, side, card.uid, otherRow)).toBe(game);
      expect(game.weather).toEqual({ melee: false, ranged: false });
      expect(game.weatherBy).toEqual({ melee: null, ranged: null });
      expect(game.weatherCard).toEqual({ melee: null, ranged: null });
      expect(game.players[side].hand.map((u) => u.uid)).toEqual(handBefore);
      expect(game.players[side].discard).toHaveLength(0);
      expect(game.turn).toBe(side);

      const logBefore = game.log.length;
      const next = playCard(game, side, card.uid, row);
      expect(next).not.toBe(game);
      expect(next.weather[row]).toBe(true);
      expect(next.weather[otherRow]).toBe(false);
      expect(next.weatherBy[row]).toBe(side);
      expect(next.weatherCard[row]).toBe(cardId);
      expect(next.players[side].hand.map((u) => u.uid)).not.toContain(card.uid);
      expect(next.players[side].discard.map((u) => u.defId)).toContain(cardId);
      expect(next.log.length).toBeGreaterThan(logBefore);
      expect(
        next.log.some((entry) => entry.text.includes("погода в ряду")),
      ).toBe(true);
      expect(next.turn).toBe(enemy);
    }
  });

  it("глобальный ливень и ясная погода разыгрываются сразу по карте, без выбора ряда", () => {
    const game = startedGame(seededRng(78));
    placeUnit(game, "radiant", "melee", 6);
    placeUnit(game, "dire", "melee", 8);
    const rain = giveCard(game, "radiant", "radiant-rain");
    const storm = playCard(game, "radiant", rain.uid);
    expect(storm).not.toBe(game);
    expect(storm.weather).toEqual({ melee: true, ranged: true });
    expect(storm.weatherCard).toEqual({
      melee: "radiant-rain",
      ranged: "radiant-rain",
    });
    expect(storm.players.radiant.discard.map((u) => u.defId)).toContain(
      "radiant-rain",
    );
    expect(storm.turn).toBe("dire");

    const answered = pass(storm, "dire");
    const clear = giveCard(answered, "radiant", "radiant-clear");
    const cleared = playCard(answered, "radiant", clear.uid);
    expect(cleared).not.toBe(answered);
    expect(cleared.weather).toEqual({ melee: false, ranged: false });
    expect(cleared.players.radiant.discard.map((u) => u.defId)).toContain(
      "radiant-clear",
    );
  });

  it("ясная погода снимает всю погоду со всех рядов и возвращает полную силу", () => {
    const game = startedGame(seededRng(31));
    placeUnit(game, "radiant", "melee", 6);
    placeUnit(game, "dire", "melee", 8);
    placeUnit(game, "dire", "ranged", 7);
    let state = playCard(
      game,
      "radiant",
      giveCard(game, "radiant", "radiant-frost").uid,
      "melee",
    );
    state = playCard(
      state,
      "dire",
      giveCard(state, "dire", "dire-fog").uid,
      "ranged",
    );
    expect(state.weather).toEqual({ melee: true, ranged: true });
    expect(state.weatherBy).toEqual({ melee: "radiant", ranged: "dire" });
    expect(state.weatherCard).toEqual({
      melee: "radiant-frost",
      ranged: "dire-fog",
    });
    expect(rowPower(state, "radiant", "melee")).toBe(1);
    expect(rowPower(state, "dire", "melee")).toBe(1);
    expect(rowPower(state, "dire", "ranged")).toBe(1);

    state = pass(state, "dire");
    const clear = giveCard(state, "radiant", "radiant-clear");
    const cleared = playCard(state, "radiant", clear.uid);

    expect(cleared.weather).toEqual({ melee: false, ranged: false });
    expect(cleared.weatherBy).toEqual({ melee: null, ranged: null });
    expect(cleared.weatherCard).toEqual({ melee: null, ranged: null });
    expect(rowPower(cleared, "radiant", "melee")).toBe(6);
    expect(rowPower(cleared, "dire", "melee")).toBe(8);
    expect(rowPower(cleared, "dire", "ranged")).toBe(7);
    expect(cleared.players.radiant.discard.map((u) => u.defId)).toContain(
      "radiant-clear",
    );
  });

  it("залп под погодой бьёт карту с наибольшим запасом силы", () => {
    const game = startedGame(seededRng(34));
    const weak = placeUnit(game, "dire", "melee", 5);
    const strong = placeUnit(game, "dire", "melee", 8);
    let state = playCard(
      game,
      "radiant",
      giveCard(game, "radiant", "radiant-frost").uid,
      "melee",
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
    const game = startedGame(seededRng(35));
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

    const second = startedGame(seededRng(36));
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
    let state = startedGame(seededRng(37));
    placeUnit(state, "radiant", "melee", 6);
    placeUnit(state, "dire", "melee", 8);
    placeUnit(state, "dire", "ranged", 7);
    state = playCard(
      state,
      "radiant",
      giveCard(state, "radiant", "radiant-frost").uid,
      "melee",
    );
    expect(state.weather.melee).toBe(true);
    expect(state.weatherBy.melee).toBe("radiant");
    expect(isRowWeathered(state, "radiant", "melee")).toBe(true);
    expect(isRowWeathered(state, "dire", "melee")).toBe(true);
    // Погода Света не спасает его ближний ряд (1), а дальний ряд Тьмы не тронут (7).
    expect(rowPower(state, "radiant", "melee")).toBe(1);
    expect(rowPower(state, "dire", "melee")).toBe(1);
    expect(rowPower(state, "dire", "ranged")).toBe(7);

    state = pass(state, "dire");
    state = pass(state, "radiant");
    expect(state.phase).toBe("roundEnd");
    expect(state.roundWinner).toBe("dire");

    state = startNextRound(state);
    expect(state.round).toBe(2);
    expect(state.weather).toEqual({ melee: false, ranged: false });
    expect(state.weatherBy).toEqual({ melee: null, ranged: null });
    expect(state.weatherCard).toEqual({ melee: null, ranged: null });
    expect(isRowWeathered(state, "radiant", "melee")).toBe(false);
    expect(isRowWeathered(state, "dire", "melee")).toBe(false);
    for (const side of ["radiant", "dire"] as Side[]) {
      expect(state.players[side].dawnReady).toBe(true);
    }
    // Раунд 2 начинает Тьма; она пасует, и Свет играет героя с чистым полем.
    state = pass(state, "dire");
    const jug = giveCard(state, "radiant", "juggernaut");
    state = playCard(state, "radiant", jug.uid);
    expect(rowPower(state, "radiant", "melee")).toBe(7 + DAWN_BONUS);
  });

  it("у всех восьми особых карт свои имена, правила, рамочные арты 1120×1568 и чистые полноформатные арты владельца", () => {
    expect(cardById("dire-fog")).toMatchObject({
      name: "Туман Айсрака",
      latin: "Aisrak's Fog",
    });
    expect(cardById("dire-rain")).toMatchObject({
      name: "Кара Мейден",
      latin: "Maiden's Bane",
    });
    expect(cardById("radiant-fog")).toMatchObject({
      name: "Кромешный туман",
      latin: "Impenetrable Fog",
    });
    expect(cardById("radiant-rain")).toMatchObject({
      name: "След Громовержца",
      latin: "Thunderer's Trail",
    });
    expect(cardById("radiant-frost")).toMatchObject({
      name: "Ледяной Шип",
      latin: "Ice Spike",
    });
    expect(cardById("dire-frost")).toMatchObject({
      name: "Буря Айсрока",
      latin: "Aisrok's Storm",
    });
    expect(cardById("radiant-clear")).toMatchObject({
      name: "Свет Падшего",
      latin: "Light of the Fallen",
      kind: "clear",
      row: null,
      fullArt: "/weather/radiant-clear-full.jpeg",
    });
    expect(cardById("dire-clear")).toMatchObject({
      name: "Взгляд Селемины",
      latin: "Selemine's Gaze",
      kind: "clear",
      row: null,
      fullArt: "/weather/dire-clear-full.jpeg",
    });

    expect(weatherName("ranged", "dire")).toBe("Туман Айсрака");
    expect(weatherName("ranged", "radiant")).toBe("Кромешный туман");
    expect(weatherName("melee", "dire")).toBe("Буря Айсрока");
    expect(weatherName("melee", "radiant")).toBe("Ледяной Шип");
    expect(weatherName("melee", null)).toBe("Мороз");
    expect(weatherName("ranged", null)).toBe("Туман");
    // Глобальный ливень называется по своей карте в любом ряду.
    expect(weatherName("melee", "dire", "dire-rain")).toBe("Кара Мейден");
    expect(weatherName("ranged", "dire", "dire-rain")).toBe("Кара Мейден");
    expect(weatherName("melee", "radiant", "radiant-rain")).toBe(
      "След Громовержца",
    );
    expect(weatherName("ranged", "radiant", "radiant-rain")).toBe(
      "След Громовержца",
    );

    expect(cardRule(cardById("dire-fog"))).toBe(SPECIAL_INFO.weather.text);
    expect(cardRule(cardById("dire-rain"))).toBe(SPECIAL_INFO.weather.text);
    for (const id of [
      "radiant-frost",
      "dire-frost",
      "radiant-fog",
      "dire-fog",
      "radiant-rain",
      "dire-rain",
    ]) {
      expect(cardRule(cardById(id))).toBe(SPECIAL_INFO.weather.text);
    }
    expect(cardRule(cardById("radiant-clear"))).toBe(SPECIAL_INFO.clear.text);
    expect(cardRule(cardById("dire-clear"))).toBe(SPECIAL_INFO.clear.text);
    expect(weatherRule("ranged", "dire")).toBe(SPECIAL_INFO.weather.text);
    expect(weatherRule("melee", "dire", "dire-rain")).toBe(
      SPECIAL_INFO.weather.text,
    );
    expect(weatherRule("ranged", null)).toBe(SPECIAL_INFO.weather.text);

    for (const [side, source, row] of [
      ["dire", "dire", "ranged"],
      ["radiant", "dire", "ranged"],
      ["dire", "dire", "melee"],
      ["radiant", "dire", "melee"],
      ["dire", "radiant", "ranged"],
      ["radiant", "radiant", "ranged"],
      ["dire", "radiant", "melee"],
      ["radiant", "radiant", "melee"],
      ["dire", null, "ranged"],
      ["radiant", null, "melee"],
    ] as const) {
      expect(weatherPower(side, source, row)).toBe(1);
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
      expect(existsSync(file), `нет арта ${id}`).toBe(true);
      const bytes = readFileSync(file);
      expect(jpegSize(bytes), `не разобрана картинка ${id}`).toEqual([
        1120, 1568,
      ]);
      expect(1120 * 7).toBe(1568 * 5);
    }
    for (const id of artIds) {
      const fullArt = cardById(id).fullArt;
      expect(fullArt, `нет чистого арта ${id}`).toBe(
        `/weather/${id}-full.jpeg`,
      );
      expect(zoomArt(id)).toBe(fullArt);
      const file = join(process.cwd(), "public", "weather", `${id}-full.jpeg`);
      expect(existsSync(file), `нет файла ${id}-full`).toBe(true);
      const fullSize = jpegSize(readFileSync(file));
      expect(fullSize, `не разобран чистый арт ${id}`).not.toBeNull();
      const [fullWidth, fullHeight] = fullSize!;
      expect(fullWidth, `нулевая ширина чистого арта ${id}`).toBeGreaterThan(0);
      expect(fullHeight, `нулевая высота чистого арта ${id}`).toBeGreaterThan(
        fullWidth,
      );
      if (id.endsWith("-clear")) {
        expect(fullSize, `не тот размер чистого арта ${id}`).toEqual([
          1120, 1568,
        ]);
      }
    }
    expect(zoomArt("axe")).toBe("/heroes/axe.jpg");
    expect(zoomArt("radiant-clear")).toBe("/weather/radiant-clear-full.jpeg");
    expect(zoomArt("dire-clear")).toBe("/weather/dire-clear-full.jpeg");
    expect(weatherArt("radiant-clear")).toBe("/weather/radiant-clear.jpg");
    expect(weatherArt("dire-clear")).toBe("/weather/dire-clear.jpg");
    expect(weatherArt("juggernaut")).toBeNull();
  });

  it("«Туман Айсрака» Тьмы опускает карты обеих сторон в дальнем ряду до 1 — и вышедших позже", () => {
    const game = startedGame(seededRng(70));
    placeUnit(game, "radiant", "ranged", 5);
    placeUnit(game, "dire", "ranged", 6);
    placeUnit(game, "dire", "melee", 7);
    game.turn = "dire";
    const next = playCard(
      game,
      "dire",
      giveCard(game, "dire", "dire-fog").uid,
      "ranged",
    );

    expect(next.weather.ranged).toBe(true);
    expect(next.weather.melee).toBe(false);
    expect(next.weatherBy.ranged).toBe("dire");
    expect(next.weatherCard.ranged).toBe("dire-fog");
    expect(rowPower(next, "dire", "ranged")).toBe(1);
    expect(rowPower(next, "radiant", "ranged")).toBe(1);
    expect(rowPower(next, "dire", "melee")).toBe(7);
    expect(next.log.some((entry) => entry.text.includes("Туман Айсрака"))).toBe(
      true,
    );

    const ready = pass(next, "radiant");
    expect(ready.turn).toBe("dire");
    const later = giveCard(ready, "dire", "necrophos");
    const after = playCard(ready, "dire", later.uid);
    const newcomer = after.players.dire.board.ranged.find(
      (unit) => unit.uid === later.uid,
    );
    expect(newcomer).toBeDefined();
    expect(unitPower(after, "dire", newcomer!)).toBe(1);
    expect(rowPower(after, "dire", "ranged")).toBe(2);
    expect(rowPower(after, "radiant", "ranged")).toBe(1);
  });

  it("«Кара Мейден» Тьмы — ливень на всё поле: все карты обоих рядов бьют на 1", () => {
    const game = startedGame(seededRng(72));
    placeUnit(game, "radiant", "melee", 5);
    placeUnit(game, "dire", "melee", 6);
    placeUnit(game, "radiant", "ranged", 4);
    placeUnit(game, "dire", "ranged", 3);
    game.turn = "dire";
    const next = playCard(
      game,
      "dire",
      giveCard(game, "dire", "dire-rain").uid,
    );

    expect(next.weather).toEqual({ melee: true, ranged: true });
    expect(next.weatherBy).toEqual({ melee: "dire", ranged: "dire" });
    expect(next.weatherCard).toEqual({
      melee: "dire-rain",
      ranged: "dire-rain",
    });
    expect(rowPower(next, "dire", "melee")).toBe(1);
    expect(rowPower(next, "radiant", "melee")).toBe(1);
    expect(rowPower(next, "dire", "ranged")).toBe(1);
    expect(rowPower(next, "radiant", "ranged")).toBe(1);
    expect(playerPower(next, "dire")).toBe(2);
    expect(playerPower(next, "radiant")).toBe(2);
    expect(
      next.log.some((entry) => entry.text.includes("ливень на всё поле")),
    ).toBe(true);

    const ready = pass(next, "radiant");
    expect(ready.turn).toBe("dire");
    const later = giveCard(ready, "dire", "pugna");
    const after = playCard(ready, "dire", later.uid);
    const newcomer = after.players.dire.board.ranged.find(
      (unit) => unit.uid === later.uid,
    );
    expect(newcomer).toBeDefined();
    expect(unitPower(after, "dire", newcomer!)).toBe(1);
    expect(rowPower(after, "dire", "ranged")).toBe(2);
    expect(rowPower(after, "radiant", "melee")).toBe(1);
    expect(rowPower(after, "radiant", "ranged")).toBe(1);
  });

  it("погода Света симметрична: «Ледяной Шип» и «Кромешный туман» бьют по 1 в своём ряду, а «След Громовержца» — ливень на всё поле", () => {
    for (const [cardId, row, otherRow] of [
      ["radiant-frost", "melee", "ranged"],
      ["radiant-fog", "ranged", "melee"],
    ] as const) {
      const state = startedGame(seededRng(73));
      placeUnit(state, "radiant", row, 6);
      placeUnit(state, "dire", row, 8);
      const next = playCard(
        state,
        "radiant",
        giveCard(state, "radiant", cardId).uid,
        row,
      );
      expect(next.weather[row]).toBe(true);
      expect(next.weather[otherRow]).toBe(false);
      expect(next.weatherBy[row]).toBe("radiant");
      expect(next.weatherCard[row]).toBe(cardId);
      expect(rowPower(next, "radiant", row)).toBe(1);
      expect(rowPower(next, "dire", row)).toBe(1);
    }

    const state = startedGame(seededRng(76));
    placeUnit(state, "radiant", "melee", 6);
    placeUnit(state, "dire", "melee", 8);
    placeUnit(state, "radiant", "ranged", 4);
    placeUnit(state, "dire", "ranged", 3);
    const next = playCard(
      state,
      "radiant",
      giveCard(state, "radiant", "radiant-rain").uid,
    );
    expect(next.weather).toEqual({ melee: true, ranged: true });
    expect(next.weatherBy).toEqual({ melee: "radiant", ranged: "radiant" });
    expect(next.weatherCard).toEqual({
      melee: "radiant-rain",
      ranged: "radiant-rain",
    });
    for (const row of ["melee", "ranged"] as const) {
      expect(rowPower(next, "radiant", row)).toBe(1);
      expect(rowPower(next, "dire", row)).toBe(1);
    }
  });

  it("«Буря Айсрока» Тьмы остаётся общей: в ближнем ряду у обеих сторон 1", () => {
    const state = startedGame(seededRng(74));
    placeUnit(state, "radiant", "melee", 6);
    placeUnit(state, "dire", "melee", 8);
    state.turn = "dire";
    const next = playCard(
      state,
      "dire",
      giveCard(state, "dire", "dire-frost").uid,
      "melee",
    );
    expect(next.weatherBy.melee).toBe("dire");
    expect(rowPower(next, "radiant", "melee")).toBe(1);
    expect(rowPower(next, "dire", "melee")).toBe(1);
  });

  it("бот Тьмы видит выгоду «Тумана Айсрака» и опускает дальний ряд обеих сторон до 1", () => {
    const state = startedGame(seededRng(75));
    placeUnit(state, "dire", "ranged", 6);
    placeUnit(state, "radiant", "ranged", 8);
    const fog = giveCard(state, "dire", "dire-fog");
    state.players.dire.hand = [fog];
    state.turn = "dire";
    const action = chooseAiAction(state, "dire");
    expect(action).toEqual({ type: "play", uid: fog.uid });
    const next = applyAiAction(state, "dire", action!);
    expect(next.weatherBy.ranged).toBe("dire");
    expect(next.weatherCard.ranged).toBe("dire-fog");
    expect(rowPower(next, "dire", "ranged")).toBe(1);
    expect(rowPower(next, "radiant", "ranged")).toBe(1);
  });
});

describe("баффы сторон", () => {
  it("Свет: первый герой из руки за раунд получает +1, второй — нет; в новом раунде бафф возвращается", () => {
    let state = startedGame(seededRng(60));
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

  it("Свет: шпион не расходует благословение и не получает его", () => {
    let state = startedGame(seededRng(61));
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

  it("Свет: герой, возвращённый Лекарем, благословение не получает", () => {
    const game = startedGame(seededRng(62));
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

  it("Тьма: залп, уничтоживший вражескую карту, даёт герою +1 к силе", () => {
    let state = startedGame(seededRng(63));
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

  it("Тьма: недобитый враг и пустой ряд жатву не дают, а Свету убийство залпом +1 не даёт", () => {
    let state = startedGame(seededRng(64));
    placeUnit(state, "radiant", "melee", 5);
    state = pass(state, "radiant");
    const blood = giveCard(state, "dire", "bloodseeker");
    state = playCard(state, "dire", blood.uid);
    expect(
      state.players.dire.board.melee.find((u) => u.uid === blood.uid)?.power,
    ).toBe(6);
    expect(rowPower(state, "radiant", "melee")).toBe(3);

    let empty = startedGame(seededRng(65));
    empty = pass(empty, "radiant");
    const blood2 = giveCard(empty, "dire", "bloodseeker");
    empty = playCard(empty, "dire", blood2.uid);
    expect(
      empty.players.dire.board.melee.find((u) => u.uid === blood2.uid)?.power,
    ).toBe(6);

    let radiant = startedGame(seededRng(66));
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

describe("пас и раунды", () => {
  it("после паса соперник ходит подряд, раунд кончается по двум пасам", () => {
    const game = startedGame(seededRng(4));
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
    // Джаггернаут с благословением зари (8) + Лесоруб (8).
    expect(playerPower(state, "radiant")).toBe(16);
  });

  it("пас не в свой ход ничего не меняет", () => {
    const game = startedGame(seededRng(4));
    expect(pass(game, "dire")).toBe(game);
  });

  it("пустая рука — автоматический пас", () => {
    const game = startedGame(seededRng(5));
    const only = giveCard(game, "radiant", "juggernaut");
    game.players.radiant.hand = [only];
    const next = playCard(game, "radiant", only.uid);

    expect(next.players.radiant.hand).toHaveLength(0);
    expect(next.players.radiant.passed).toBe(true);
    expect(next.phase).toBe("playing");
    expect(next.turn).toBe("dire");
  });

  it("ничья в раунде не даёт кристаллов, следующий раунд начинает другая сторона", () => {
    const game = startedGame(seededRng(6));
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
    const game = startedGame(seededRng(7));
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
    let state = startedGame(seededRng(8));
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
    let state = startedGame(seededRng(9));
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
    const game = startedGame(seededRng(20));
    expect(chooseAiAction(game, "dire")).toBeNull();
  });

  it("догоняет после паса игрока, если это укладывается в две карты", () => {
    let state = startedGame(seededRng(21));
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
    let state = startedGame(seededRng(22));
    // В этой раздаче боту пришли мороз и ясная погода: мороз удешевляет догон
    // (40 → 1 и одна карта), поэтому заменяем особые на героев из колоды.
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

  it("пасует с большим запасом, пока игрок ещё не пасовал", () => {
    const state = startedGame(seededRng(23));
    placeUnit(state, "dire", "melee", 20);
    state.turn = "dire";
    expect(chooseAiAction(state, "dire")).toEqual({ type: "pass" });
  });

  it("играет карту, когда игрок не пасовал и запаса нет", () => {
    const state = startedGame(seededRng(24));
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
    let state = startedGame(seededRng(25));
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
    const state = startedGame(seededRng(40));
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

  it("бот за Свет получает благословение зари и ходит первым в первом раунде", () => {
    let state = startedGame(seededRng(43), { playerSide: "dire" });
    expect(state.turn).toBe("radiant");
    const jug = giveCard(state, "radiant", "juggernaut");
    state.players.radiant.hand = [jug];
    const action = chooseAiAction(state, "radiant");
    expect(action).toMatchObject({ type: "play", uid: jug.uid });
    state = applyAiAction(state, "radiant", action!);
    expect(rowPower(state, "radiant", "melee")).toBe(7 + DAWN_BONUS);
  });
});

describe("замена карт перед первым раундом (муллиган)", () => {
  it("старт в фазе замены: поле пустое, по 10 карт в руке и колоде, ход ещё не начался", () => {
    const game = createGame(seededRng(90));
    expect(game.phase).toBe("mulligan");
    expect(game.mulliganUsed).toEqual({ radiant: false, dire: false });
    expect(game.round).toBe(1);
    expect(game.players.radiant.board).toEqual({ melee: [], ranged: [] });
    expect(game.players.dire.board).toEqual({ melee: [], ranged: [] });
    for (const side of ["radiant", "dire"] as Side[]) {
      expect(game.players[side].hand).toHaveLength(10);
      expect(game.players[side].deck).toHaveLength(10);
    }
    expect(
      game.log.some((entry) => entry.text.includes("Замените до 3 карт")),
    ).toBe(true);
    const uid = game.players.radiant.hand[0]!.uid;
    expect(canPlayCard(game, "radiant", uid)).toBe(false);
    expect(playCard(game, "radiant", uid)).toBe(game);
    expect(pass(game, "radiant")).toBe(game);
    expect(chooseAiAction(game, "radiant")).toBeNull();
    expect(chooseAiAction(game, "dire")).toBeNull();
  });

  it("1–3 замены возвращают выбранные карты в колоду, тасуют её и добирают столько же", () => {
    for (const count of [1, 2, 3] as const) {
      const game = createGame(seededRng(100 + count));
      const allUids = [
        ...game.players.radiant.hand,
        ...game.players.radiant.deck,
      ]
        .map((unit) => unit.uid)
        .sort();
      const handBefore = game.players.radiant.hand.map((unit) => unit.uid);
      const chosen = handBefore.slice(0, count);
      const snapshot = structuredClone(game);

      const next = mulliganSwap(
        game,
        "radiant",
        chosen,
        seededRng(200 + count),
      );
      expect(game).toEqual(snapshot);
      expect(next).not.toBe(game);
      expect(next.phase).toBe("mulligan");
      expect(next.mulliganUsed).toEqual({ radiant: true, dire: false });

      const player = next.players.radiant;
      expect(player.hand).toHaveLength(10);
      expect(player.deck).toHaveLength(10);
      const after = [...player.hand, ...player.deck];
      expect(new Set(after.map((u) => u.uid)).size).toBe(20);
      expect(after.map((u) => u.uid).sort()).toEqual(allUids);
      expect(after.map((u) => u.defId).sort()).toEqual(
        [...defaultDeckIds("radiant")].sort(),
      );
      expect(player.hand.map((u) => u.uid)).not.toEqual(handBefore);
      const word = count === 1 ? "1 карту" : `${count} карты`;
      expect(next.log.at(-1)?.text).toBe(`Свет заменил ${word}.`);
      expect(next.log.at(-1)?.side).toBe("radiant");
    }
  });

  it("Тьма пишет женский род и меняет карты независимо от Света", () => {
    const game = createGame(seededRng(110));
    const chosen = game.players.dire.hand.slice(0, 2).map((unit) => unit.uid);
    const next = mulliganSwap(game, "dire", chosen, seededRng(210));
    expect(next.phase).toBe("mulligan");
    expect(next.mulliganUsed).toEqual({ radiant: false, dire: true });
    expect(next.players.dire.hand).toHaveLength(10);
    expect(next.players.dire.deck).toHaveLength(10);
    expect(next.players.radiant.hand).toEqual(game.players.radiant.hand);
    expect(next.log.at(-1)?.text).toBe("Тьма заменила 2 карты.");
    expect(next.log.at(-1)?.side).toBe("dire");
  });

  it("больше 3 карт, дубль, чужая или неизвестная карта отклоняются без изменений", () => {
    const game = createGame(seededRng(120));
    const hand = game.players.radiant.hand;
    const four = hand.slice(0, 4).map((unit) => unit.uid);
    const duplicate = [hand[0]!.uid, hand[0]!.uid];
    const foreign = game.players.dire.hand[0]!.uid;
    const snapshot = structuredClone(game);

    expect(MULLIGAN_LIMIT).toBe(3);
    expect(mulliganSwap(game, "radiant", four)).toBe(game);
    expect(mulliganSwap(game, "radiant", duplicate)).toBe(game);
    expect(mulliganSwap(game, "radiant", ["нет-такой-карты"])).toBe(game);
    expect(mulliganSwap(game, "radiant", [foreign])).toBe(game);
    expect(applyMulligan(game, "radiant", four)).toBe(game);
    expect(applyMulligan(game, "radiant", duplicate)).toBe(game);
    expect(applyMulligan(game, "radiant", [foreign])).toBe(game);
    expect(game).toEqual(snapshot);
    expect(game.mulliganUsed).toEqual({ radiant: false, dire: false });
  });

  it("пустой выбор — 0 замен: и пропуск, и «Подтвердить» без карт начинают раунд 1", () => {
    const game = createGame(seededRng(130));
    const skipped = mulliganSwap(game, "radiant", []);
    expect(skipped.phase).toBe("mulligan");
    expect(skipped.mulliganUsed).toEqual({ radiant: true, dire: false });
    expect(skipped.players.radiant.hand).toEqual(game.players.radiant.hand);
    expect(skipped.players.radiant.deck).toEqual(game.players.radiant.deck);
    expect(skipped.log.at(-1)?.text).toBe("Свет пропустил замену карт.");

    const started = applyMulligan(game, "radiant", [], seededRng(230));
    expect(started.phase).toBe("playing");
    expect(started.players.radiant.hand).toEqual(game.players.radiant.hand);
    expect(started.players.radiant.deck).toEqual(game.players.radiant.deck);
    expect(started.log.map((entry) => entry.text).slice(-3)).toEqual([
      "Свет пропустил замену карт.",
      "Тьма заменила 3 карты.",
      "Раунд 1. Первым ходит Свет.",
    ]);
  });

  it("раунд 1 начинается после обеих сторон: первым ходит Свет, руки и колоды по 10", () => {
    const game = createGame(seededRng(140));
    const one = mulliganSwap(
      game,
      "dire",
      game.players.dire.hand.slice(0, 1).map((u) => u.uid),
      seededRng(240),
    );
    expect(one.phase).toBe("mulligan");
    const started = mulliganSwap(
      one,
      "radiant",
      one.players.radiant.hand.slice(0, 3).map((u) => u.uid),
      seededRng(241),
    );
    expect(started.phase).toBe("playing");
    expect(started.round).toBe(1);
    expect(started.starter).toBe("radiant");
    expect(started.turn).toBe("radiant");
    expect(started.roundWinner).toBeNull();
    expect(started.winner).toBeNull();
    expect(started.mulliganUsed).toEqual({ radiant: true, dire: true });
    expect(started.log.at(-1)?.text).toBe("Раунд 1. Первым ходит Свет.");
    expect(
      started.log.some((entry) => entry.text === "Свет заменил 3 карты."),
    ).toBe(true);
    expect(
      started.log.some((entry) => entry.text === "Тьма заменила 1 карту."),
    ).toBe(true);
    for (const side of ["radiant", "dire"] as Side[]) {
      expect(started.players[side].hand).toHaveLength(10);
      expect(started.players[side].deck).toHaveLength(10);
    }
    expect(
      canPlayCard(started, "radiant", started.players.radiant.hand[0]!.uid),
    ).toBe(true);
  });

  it("замена одноразовая: повтор и замена после старта или в следующих раундах отклоняются", () => {
    const game = createGame(seededRng(150));
    const swapped = mulliganSwap(
      game,
      "radiant",
      [game.players.radiant.hand[0]!.uid],
      seededRng(250),
    );
    expect(mulliganSwap(swapped, "radiant", [])).toBe(swapped);
    expect(
      mulliganSwap(swapped, "radiant", [swapped.players.radiant.hand[0]!.uid]),
    ).toBe(swapped);

    const started = mulliganSwap(swapped, "dire", [], seededRng(251));
    expect(started.phase).toBe("playing");
    expect(
      mulliganSwap(started, "radiant", [started.players.radiant.hand[0]!.uid]),
    ).toBe(started);
    expect(applyMulligan(started, "radiant", [])).toBe(started);

    const roundEnd = pass(pass(started, "radiant"), "dire");
    expect(roundEnd.phase).toBe("roundEnd");
    const round2 = startNextRound(roundEnd);
    expect(round2.phase).toBe("playing");
    expect(round2.round).toBe(2);
    expect(round2.mulliganUsed).toEqual({ radiant: true, dire: true });
    expect(round2.players.radiant.hand).toHaveLength(12);
    expect(mulliganSwap(round2, "radiant", [])).toBe(round2);
    expect(applyMulligan(round2, "dire", [])).toBe(round2);
  });

  it("бот выбирает до 3 самых слабых карт по силе, при равенстве — левее в руке", () => {
    const make = (uid: string, power: number): Unit => ({
      uid,
      defId: "test",
      power,
      row: "melee",
      ability: "none",
    });
    const hand = [
      make("a", 5),
      make("b", 0),
      make("c", 7),
      make("d", 0),
      make("e", 2),
      make("f", 2),
      make("g", 8),
      make("h", 1),
      make("i", 6),
      make("j", 3),
    ];
    for (let i = 0; i < 5; i++) {
      expect(botMulliganUids(hand)).toEqual(["b", "d", "h"]);
    }
    expect(
      botMulliganUids([make("x", 2), make("y", 2), make("z", 2), make("w", 2)]),
    ).toEqual(["x", "y", "z"]);
    expect(botMulliganUids([make("only", 4), make("low", 1)])).toEqual([
      "low",
      "only",
    ]);
    expect(botMulliganUids([])).toEqual([]);

    const game = createGame(seededRng(160));
    expect(botMulliganUids(game.players.dire.hand)).toHaveLength(3);
    const powers = game.players.dire.hand.map((u) => u.power);
    const lowestThree = [...powers].sort((a, b) => a - b).slice(0, 3);
    const picked = game.players.dire.hand.filter((u) =>
      botMulliganUids(game.players.dire.hand).includes(u.uid),
    );
    expect(picked.map((u) => u.power).sort((a, b) => a - b)).toEqual(
      lowestThree,
    );
  });

  it("applyMulligan меняет карты игрока и бота, логирует обе замены и начинает раунд 1", () => {
    const game = createGame(seededRng(170));
    const chosen = game.players.radiant.hand.slice(0, 2).map((u) => u.uid);
    const direUidsBefore = [
      ...game.players.dire.hand,
      ...game.players.dire.deck,
    ]
      .map((u) => u.uid)
      .sort();
    const next = applyMulligan(game, "radiant", chosen, seededRng(270));
    expect(next.phase).toBe("playing");
    expect(next.round).toBe(1);
    expect(next.starter).toBe("radiant");
    expect(next.turn).toBe("radiant");
    expect(next.mulliganUsed).toEqual({ radiant: true, dire: true });
    expect(next.players.radiant.hand).toHaveLength(10);
    expect(next.players.radiant.deck).toHaveLength(10);
    expect(next.players.dire.hand).toHaveLength(10);
    expect(next.players.dire.deck).toHaveLength(10);
    const direAfter = [...next.players.dire.hand, ...next.players.dire.deck];
    expect(direAfter.map((u) => u.uid).sort()).toEqual(direUidsBefore);
    expect(next.log.map((entry) => entry.text).slice(-3)).toEqual([
      "Свет заменил 2 карты.",
      "Тьма заменила 3 карты.",
      "Раунд 1. Первым ходит Свет.",
    ]);
    expect(next.log.map((entry) => entry.side).slice(-3)).toEqual([
      "radiant",
      "dire",
      "radiant",
    ]);
  });

  it("applyMulligan за Тьму: бот Свет меняет карты, но первым всё равно ходит Свет", () => {
    const game = createGame(seededRng(180), { playerSide: "dire" });
    const direHand = game.players.dire.hand.map((u) => u.uid);
    const next = applyMulligan(game, "dire", [], seededRng(280));
    expect(next.phase).toBe("playing");
    expect(next.starter).toBe("radiant");
    expect(next.turn).toBe("radiant");
    expect(next.players.dire.hand.map((u) => u.uid)).toEqual(direHand);
    expect(next.log.map((entry) => entry.text).slice(-3)).toEqual([
      "Тьма пропустила замену карт.",
      "Свет заменил 3 карты.",
      "Раунд 1. Первым ходит Свет.",
    ]);
  });

  it("applyMulligan не меняет бота дважды, если тот уже пропустил замену", () => {
    const game = createGame(seededRng(190));
    const botSkipped = mulliganSwap(game, "dire", []);
    const next = applyMulligan(
      botSkipped,
      "radiant",
      [botSkipped.players.radiant.hand[0]!.uid],
      seededRng(290),
    );
    expect(next.phase).toBe("playing");
    expect(next.players.dire.hand).toEqual(botSkipped.players.dire.hand);
    expect(
      next.log.filter((entry) => entry.text.startsWith("Тьма ")),
    ).toHaveLength(1);
    expect(next.log.at(-1)?.text).toBe("Раунд 1. Первым ходит Свет.");
  });
});
