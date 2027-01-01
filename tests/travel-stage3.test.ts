import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { BOSS_CONFIGS, bossById } from "../src/game/bosses";
import {
  CARDS,
  cardById,
  defaultDeckIds,
  deckProblem,
} from "../src/game/cards";
import { createGame } from "../src/game/engine";
import {
  DEFAULT_MENU_PROFILE,
  MENU_NEWS,
  MENU_PATCH_VERSION,
  type MenuProfile,
} from "../src/game/menu-profile";
import {
  DEFAULT_TRAVEL_STATE,
  TRAVEL_ALTAR_BLOOD_HEALTH,
  TRAVEL_ALTAR_FOREST_ESSENCE,
  TRAVEL_BLOOD_OATH_GOLD,
  TRAVEL_BREATHER_CANDLES,
  TRAVEL_BREATHER_PROVISIONS,
  TRAVEL_BREATHER_VIGOR,
  TRAVEL_DEFEAT_GOLD,
  TRAVEL_DEFEAT_SUPPLIES,
  TRAVEL_DEFEAT_TAVERN_HEALTH,
  TRAVEL_EVENTS,
  TRAVEL_FINAL_CLUES,
  TRAVEL_FINAL_NODE,
  TRAVEL_MARKET_ITEMS,
  TRAVEL_MAX_BLOOD_OATH,
  TRAVEL_MAX_CANDLES,
  TRAVEL_MAX_HEALTH,
  TRAVEL_MAX_PROVISIONS,
  TRAVEL_MAX_UPGRADE,
  TRAVEL_MAX_VIGOR,
  TRAVEL_NODES,
  TRAVEL_NODE_COUNT,
  TRAVEL_NODE_TYPES,
  TRAVEL_PROVISION_GOLD,
  TRAVEL_REGIONS,
  TRAVEL_REGION_TOLL,
  TRAVEL_START_CANDLES,
  TRAVEL_START_HEALTH,
  TRAVEL_START_NODE,
  TRAVEL_START_PROVISIONS,
  TRAVEL_START_VIGOR,
  TRAVEL_STEP_CANDLES,
  TRAVEL_STEP_PROVISIONS,
  TRAVEL_STEP_VIGOR,
  TRAVEL_STORAGE_KEY,
  TRAVEL_TAVERN_REST_GOLD,
  TRAVEL_THREAT,
  TRAVEL_WORLD_HEIGHT,
  TRAVEL_WORLD_WIDTH,
  canMoveTo,
  canTakeBreather,
  canTradeAtMarket,
  chooseAltar,
  createDefaultTravelState,
  getCardDisplayName,
  getTravelEvent,
  getTravelMarketItem,
  getTravelNode,
  getTravelNodeStakes,
  getTravelNodeType,
  getTravelRegion,
  getTravelServerSnapshot,
  getTravelSnapshot,
  isBattleNode,
  isHeroCardId,
  isJourneyComplete,
  isNodeResolved,
  marketTrade,
  moveTo,
  projectTravelPoint,
  readTravelState,
  resetTravelState,
  resolveEvent,
  resolveTravelBattle,
  restAt,
  sanitizeTravelState,
  saveTravelState,
  subscribeTravel,
  takeBreather,
  travelNodeDistance,
  travelNodeStatus,
  type TravelState,
} from "../src/game/travel";

const root = process.cwd();
const read = (relativePath: string) =>
  readFileSync(join(root, relativePath), "utf8");
const css = read("src/app/globals.css");
const travelMap = read("src/components/game/travel-map.tsx");
const travelLandmarks = read("src/components/game/travel-landmarks.tsx");
const menu = read("src/components/game/game-menu.tsx");
const home = read("src/components/game/menu-home.tsx");
const board = read("src/components/game/game-board.tsx");
const travelDoc = read("docs/travel.md");

const profile = (patch: Partial<MenuProfile> = {}): MenuProfile => ({
  ...DEFAULT_MENU_PROFILE,
  gold: 120,
  essence: 0,
  ...patch,
});

const withState = (patch: Partial<TravelState> = {}): TravelState => ({
  ...createDefaultTravelState(),
  ...patch,
});

const stateAt = (nodeId: string, patch: Partial<TravelState> = {}) =>
  withState({
    currentId: nodeId,
    visited: [TRAVEL_START_NODE, nodeId].filter(
      (id, index, all) => all.indexOf(id) === index,
    ),
    revealed: TRAVEL_NODES.map((node) => node.id),
    ...patch,
  });

const seededRng = (seed: number) => {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
};

describe("карта путешествий этапа 3: регионы, узлы и шаблон героев", () => {
  it("21 узел в 5 регионах, координаты, уникальные id и все типы узлов", () => {
    expect(TRAVEL_NODES).toHaveLength(21);
    expect(TRAVEL_NODE_COUNT).toBe(21);
    expect(TRAVEL_REGIONS).toHaveLength(5);
    expect(new Set(TRAVEL_NODES.map((node) => node.id)).size).toBe(21);
    expect(TRAVEL_REGIONS.map((region) => region.id).sort()).toEqual(
      ["city", "forest", "pass", "ruins", "tavern"].sort(),
    );
    expect(TRAVEL_NODE_TYPES.map((type) => type.id).sort()).toEqual(
      [
        "altar",
        "battle",
        "boss",
        "camp",
        "elite",
        "event",
        "market",
        "tavern",
      ].sort(),
    );
    for (const node of TRAVEL_NODES) {
      expect(node.x, node.id).toBeGreaterThanOrEqual(0);
      expect(node.x, node.id).toBeLessThanOrEqual(100);
      expect(node.y, node.id).toBeGreaterThanOrEqual(0);
      expect(node.y, node.id).toBeLessThanOrEqual(100);
      expect(
        TRAVEL_REGIONS.some((region) => region.id === node.region),
        node.id,
      ).toBe(true);
      expect(node.description.length, node.id).toBeGreaterThan(20);
      expect(node.neighbors.length, node.id).toBeGreaterThan(0);
      expect(TRAVEL_THREAT[node.type], node.id).toBeGreaterThanOrEqual(0);
    }
    for (const type of TRAVEL_NODE_TYPES) {
      expect(
        TRAVEL_NODES.some((node) => node.type === type.id),
        type.id,
      ).toBe(true);
      expect(getTravelNodeType(type.id).name).toBe(type.name);
    }
    expect(TRAVEL_REGIONS.map((region) => region.name)).toEqual([
      "Таверна у перекрёстка",
      "Тёмный лес",
      "Готический город",
      "Перевал",
      "Руины",
    ]);
    expect(TRAVEL_THREAT).toEqual({
      tavern: 0,
      camp: 1,
      market: 1,
      altar: 2,
      event: 2,
      battle: 2,
      elite: 4,
      boss: 6,
    });
    expect(TRAVEL_START_NODE).toBe("tavern");
    expect(getTravelNode("tavern")).toBeTruthy();
    expect(getTravelNode("unknown")).toBeUndefined();
    expect(getTravelRegion("forest").name).toBe("Тёмный лес");
  });

  it("дороги симметричны и ведут только в существующие узлы; боссы совпадают с портретами BOSS_CONFIGS", () => {
    for (const node of TRAVEL_NODES) {
      for (const neighborId of node.neighbors) {
        const neighbor = getTravelNode(neighborId);
        expect(neighbor, `${node.id} → ${neighborId}`).toBeTruthy();
        expect(
          neighbor?.neighbors.includes(node.id),
          `${node.id} ↔ ${neighborId}`,
        ).toBe(true);
      }
    }
    const bossNodes = TRAVEL_NODES.filter((node) => node.type === "boss");
    expect(bossNodes.map((node) => node.bossId).sort()).toEqual(
      ["druid", "merchant", "vampire"].sort(),
    );
    for (const node of bossNodes) {
      expect(node.bossId).toBeTruthy();
      const boss = bossById(node.bossId!);
      expect(boss.portrait, node.id).toBe(`/heroes/${node.heroId}.jpg`);
      expect(BOSS_CONFIGS[node.bossId!].portrait).toBe(
        `/heroes/${node.heroId}.jpg`,
      );
      expect(getTravelNodeType(node.type).id).toBe("boss");
    }
    const finalNode = getTravelNode(TRAVEL_FINAL_NODE);
    expect(finalNode?.type).toBe("boss");
    expect(finalNode?.requiresClues).toBe(TRAVEL_FINAL_CLUES);
    expect(TRAVEL_FINAL_CLUES).toBe(2);
  });

  it("каждый узел использует героя из CARDS и существующий арт public/heroes, карта покрывает все регионы", () => {
    const heroIds = new Set(
      CARDS.filter((card) => card.kind === "hero").map((card) => card.id),
    );
    for (const node of TRAVEL_NODES) {
      expect(heroIds.has(node.heroId), node.id).toBe(true);
      expect(
        existsSync(join(root, "public", "heroes", `${node.heroId}.jpg`)),
        node.heroId,
      ).toBe(true);
    }
    for (const region of TRAVEL_REGIONS) {
      expect(
        TRAVEL_NODES.some((node) => node.region === region.id),
        region.id,
      ).toBe(true);
    }
    expect(
      TRAVEL_NODES.filter((node) => isBattleNode(node)).map((node) => node.id),
    ).toEqual([
      "forest-edge",
      "forest-elite",
      "forest-boss",
      "city-elite",
      "city-boss",
      "pass-ridge",
      "ruins-gate",
      "ruins-boss",
    ]);
  });

  it("три сюжетных события, у каждого минимум два пути к уликам до финала, алтарь и базар на месте", () => {
    expect(TRAVEL_EVENTS).toHaveLength(3);
    expect(TRAVEL_EVENTS.map((event) => event.nodeId).sort()).toEqual(
      ["city-gate", "forest-glade", "pass-event"].sort(),
    );
    for (const event of TRAVEL_EVENTS) {
      expect(getTravelEvent(event.nodeId)?.id).toBe(event.id);
      expect(getTravelNode(event.nodeId)?.type).toBe("event");
      expect(event.choices.length).toBeGreaterThanOrEqual(3);
      const ids = event.choices.map((choice) => choice.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
    const clueChoices = TRAVEL_EVENTS.flatMap((event) =>
      event.choices.filter((choice) => (choice.effects.clues ?? 0) > 0),
    );
    expect(clueChoices.length).toBeGreaterThanOrEqual(2);
    for (const choice of clueChoices) {
      expect(choice.effects.clues).toBe(1);
    }
    const marketItems = TRAVEL_MARKET_ITEMS.map((item) => item.id);
    expect(marketItems).toEqual([
      "provisions",
      "candles",
      "potion",
      "tonic",
      "essence",
      "smith",
      "sell-essence",
    ]);
    expect(getTravelMarketItem("provisions")?.gold).toBe(-8);
    expect(getTravelMarketItem("candles")?.gold).toBe(-8);
    expect(getTravelMarketItem("potion")?.gold).toBe(-10);
    expect(getTravelMarketItem("tonic")?.gold).toBe(-10);
    expect(getTravelMarketItem("essence")?.gold).toBe(-25);
    expect(getTravelMarketItem("smith")?.gold).toBe(-40);
    expect(getTravelMarketItem("sell-essence")?.gold).toBe(15);
  });
});

describe("движение, припасы, туман войны и требования финала", () => {
  it("старт: таверна, открыты таверна и её соседи, ресурсы по канону", () => {
    const state = createDefaultTravelState();
    expect(state.currentId).toBe("tavern");
    expect(state.visited).toEqual(["tavern"]);
    expect(state.revealed).toEqual(["tavern", "forest-edge", "city-gate"]);
    expect(state.candles).toBe(TRAVEL_START_CANDLES);
    expect(state.provisions).toBe(TRAVEL_START_PROVISIONS);
    expect(state.health).toBe(TRAVEL_START_HEALTH);
    expect(state.vigor).toBe(TRAVEL_START_VIGOR);
    expect(state.candles).toBe(6);
    expect(state.provisions).toBe(6);
    expect(state.health).toBe(10);
    expect(state.vigor).toBe(6);
    expect(state.bloodOath).toBe(0);
    expect(state.clues).toBe(0);
    expect(state.steps).toBe(0);
    expect(state.victories).toBe(0);
    expect(state.breathers).toEqual([]);
    expect(state.log.length).toBeGreaterThan(0);
    expect(DEFAULT_TRAVEL_STATE.currentId).toBe("tavern");
  });

  it("изометрическая проекция карты: 1000×640, детерминирована и держит все узлы внутри мира", () => {
    expect(TRAVEL_WORLD_WIDTH).toBe(1000);
    expect(TRAVEL_WORLD_HEIGHT).toBe(640);
    const origin = projectTravelPoint(48, 48);
    expect(origin).toEqual({ x: 525, y: 320 });
    expect(projectTravelPoint(58, 48).x).toBeGreaterThan(origin.x);
    expect(projectTravelPoint(58, 48).y).toBeGreaterThan(origin.y);
    expect(projectTravelPoint(48, 58).x).toBeLessThan(origin.x);
    expect(projectTravelPoint(48, 58).y).toBeGreaterThan(origin.y);
    for (const node of TRAVEL_NODES) {
      const point = projectTravelPoint(node.x, node.y);
      expect(Number.isFinite(point.x), node.id).toBe(true);
      expect(Number.isFinite(point.y), node.id).toBe(true);
      expect(point.x, node.id).toBeGreaterThan(80);
      expect(point.x, node.id).toBeLessThan(TRAVEL_WORLD_WIDTH - 80);
      expect(point.y, node.id).toBeGreaterThan(80);
      expect(point.y, node.id).toBeLessThan(TRAVEL_WORLD_HEIGHT - 80);
    }
  });

  it("шаг в соседний открытый узел тратит свечу, провизию и силу, открывает соседей и пишет журнал", () => {
    const start = createDefaultTravelState();
    const check = canMoveTo(start, "forest-edge", profile());
    expect(check.ok).toBe(true);
    expect(check.cost).toEqual({
      candles: TRAVEL_STEP_CANDLES,
      provisions: TRAVEL_STEP_PROVISIONS,
      vigor: TRAVEL_STEP_VIGOR,
      gold: 0,
      usesGoldForProvisions: false,
    });
    const moved = moveTo(start, "forest-edge", profile());
    expect(moved.ok).toBe(true);
    expect(moved.state.currentId).toBe("forest-edge");
    expect(moved.state.candles).toBe(5);
    expect(moved.state.provisions).toBe(5);
    expect(moved.state.vigor).toBe(5);
    expect(moved.state.steps).toBe(1);
    expect(moved.profile.gold).toBe(120);
    expect(moved.state.visited).toEqual(["tavern", "forest-edge"]);
    expect(moved.state.revealed).toEqual([
      "tavern",
      "forest-edge",
      "forest-camp",
      "forest-glade",
      "city-gate",
    ]);
    expect(moved.state.log.at(-1)).toContain("Лесная засада");
    expect(moved.message).toContain("Открыто новых узлов: 2");
  });

  it("нельзя идти в туман, не по дороге, стоять на месте или без свечей", () => {
    const start = createDefaultTravelState();
    expect(canMoveTo(start, "forest-altar", profile()).ok).toBe(false);
    expect(canMoveTo(start, "forest-altar", profile()).reason).toContain(
      "туманом",
    );
    const allRevealed = withState({
      revealed: TRAVEL_NODES.map((node) => node.id),
    });
    expect(canMoveTo(allRevealed, "forest-glade", profile()).ok).toBe(false);
    expect(canMoveTo(allRevealed, "forest-glade", profile()).reason).toContain(
      "прямой дороги",
    );
    expect(canMoveTo(start, "tavern", profile()).reason).toContain("уже здесь");
    const dark = withState({ candles: 0 });
    const noCandle = canMoveTo(dark, "forest-edge", profile());
    expect(noCandle.ok).toBe(false);
    expect(noCandle.reason).toContain("свеча");
    const failed = moveTo(dark, "forest-edge", profile());
    expect(failed.ok).toBe(false);
    expect(failed.state).toBe(dark);
    expect(failed.profile.gold).toBe(120);
  });

  it("силы: шаг требует 1 силу, при 0 сил шаг запрещён с подсказкой о передышке", () => {
    expect(TRAVEL_STEP_VIGOR).toBe(1);
    expect(TRAVEL_START_VIGOR).toBe(6);
    expect(TRAVEL_MAX_VIGOR).toBe(6);
    const tired = withState({ vigor: 0 });
    const blocked = canMoveTo(tired, "forest-edge", profile());
    expect(blocked.ok).toBe(false);
    expect(blocked.reason).toContain("Силы на исходе");
    expect(blocked.reason).toContain("передышка");
    expect(blocked.cost.vigor).toBe(TRAVEL_STEP_VIGOR);
    const failed = moveTo(tired, "forest-edge", profile());
    expect(failed.ok).toBe(false);
    expect(failed.state).toBe(tired);
    expect(failed.state.currentId).toBe("tavern");
    const drained = moveTo(
      withState({ vigor: 1, candles: 4, provisions: 4 }),
      "forest-edge",
      profile(),
    );
    expect(drained.ok).toBe(true);
    expect(drained.state.vigor).toBe(0);
    expect(canMoveTo(drained.state, "forest-camp", profile()).ok).toBe(false);
  });

  it("передышка у дороги: когда шаг заблокирован нехваткой сил/свечей/золота, +2 силы +1 свеча +1 провизия, раз на узел", () => {
    const tired = withState({
      currentId: "tavern",
      vigor: 0,
      candles: 5,
      provisions: 5,
    });
    expect(canTakeBreather(createDefaultTravelState(), profile()).ok).toBe(
      false,
    );
    expect(
      canTakeBreather(createDefaultTravelState(), profile()).reason,
    ).toContain("без передышки");
    expect(canTakeBreather(tired, profile()).ok).toBe(true);
    const rested = takeBreather(tired, profile());
    expect(rested.ok).toBe(true);
    expect(rested.state.vigor).toBe(TRAVEL_BREATHER_VIGOR);
    expect(rested.state.candles).toBe(5 + TRAVEL_BREATHER_CANDLES);
    expect(rested.state.provisions).toBe(5 + TRAVEL_BREATHER_PROVISIONS);
    expect(rested.state.breathers).toEqual(["tavern"]);
    expect(rested.profile.gold).toBe(120);
    expect(rested.message).toContain("Передышка");
    expect(canTakeBreather(rested.state, profile()).reason).toContain(
      "уже была",
    );
    const again = takeBreather(rested.state, profile());
    expect(again.ok).toBe(false);
    expect(again.state).toBe(rested.state);

    const dark = withState({ currentId: "tavern", candles: 0 });
    expect(canTakeBreather(dark, profile()).ok).toBe(true);
    expect(takeBreather(dark, profile()).state.candles).toBe(
      TRAVEL_BREATHER_CANDLES,
    );
    const broke = withState({
      currentId: "tavern",
      provisions: 0,
      candles: 4,
    });
    expect(canTakeBreather(broke, profile({ gold: 0 })).ok).toBe(true);
    expect(takeBreather(broke, profile({ gold: 0 })).ok).toBe(true);

    const nearFull = withState({
      currentId: "tavern",
      vigor: 0,
      candles: 8,
      provisions: 8,
    });
    const clamped = takeBreather(nearFull, profile());
    expect(clamped.ok).toBe(true);
    expect(clamped.state.vigor).toBe(TRAVEL_BREATHER_VIGOR);
    expect(clamped.state.candles).toBe(TRAVEL_MAX_CANDLES);
    expect(clamped.state.provisions).toBe(TRAVEL_MAX_PROVISIONS);

    const lone = withState({
      currentId: "forest-altar",
      revealed: ["forest-altar"],
      vigor: 0,
    });
    expect(canTakeBreather(lone, profile()).ok).toBe(false);
    const onlyCluesBlock = withState({
      currentId: "ruins-altar",
      revealed: ["ruins-altar", "ruins-boss"],
      clues: 0,
    });
    expect(canTakeBreather(onlyCluesBlock, profile()).ok).toBe(false);
  });

  it("без провизии шаг оплачивается 4 золотом; пошлина региона берётся при переходе", () => {
    const noFood = withState({ provisions: 0, candles: 3 });
    const toForest = canMoveTo(noFood, "forest-edge", profile({ gold: 10 }));
    expect(toForest.ok).toBe(true);
    expect(toForest.cost.usesGoldForProvisions).toBe(true);
    expect(toForest.cost.gold).toBe(TRAVEL_PROVISION_GOLD);
    expect(toForest.cost.provisions).toBe(0);
    const movedForest = moveTo(noFood, "forest-edge", profile({ gold: 10 }));
    expect(movedForest.ok).toBe(true);
    expect(movedForest.profile.gold).toBe(6);
    expect(movedForest.state.provisions).toBe(0);

    const poor = withState({ provisions: 0, candles: 3 });
    expect(canMoveTo(poor, "forest-edge", profile({ gold: 3 })).ok).toBe(false);

    const toCity = canMoveTo(noFood, "city-gate", profile({ gold: 10 }));
    expect(toCity.ok).toBe(true);
    expect(toCity.cost.gold).toBe(
      TRAVEL_PROVISION_GOLD + TRAVEL_REGION_TOLL.city,
    );
    const movedCity = moveTo(noFood, "city-gate", profile({ gold: 10 }));
    expect(movedCity.profile.gold).toBe(4);
    expect(movedCity.state.revealed).toContain("city-market");
    expect(movedCity.state.revealed).toContain("city-altar");
    expect(movedCity.state.revealed).toContain("forest-boss");

    const withFood = withState();
    const cityWithFood = canMoveTo(withFood, "city-gate", profile({ gold: 1 }));
    expect(cityWithFood.ok).toBe(false);
    expect(cityWithFood.reason).toContain("пошлину");
    expect(canMoveTo(withFood, "city-gate", profile({ gold: 2 })).ok).toBe(
      true,
    );

    const tolls = { ...TRAVEL_REGION_TOLL };
    expect(tolls).toEqual({ tavern: 0, forest: 0, city: 2, pass: 2, ruins: 3 });

    const inForest = stateAt("forest-glade");
    const toCityWithin = moveTo(inForest, "city-gate", profile({ gold: 5 }));
    expect(toCityWithin.ok).toBe(true);
    expect(toCityWithin.profile.gold).toBe(3);
    const inCity = stateAt("city-market");
    const inRuins = canMoveTo(
      withState({
        currentId: "ruins-gate",
        revealed: TRAVEL_NODES.map((node) => node.id),
      }),
      "ruins-market",
      profile({ gold: 0 }),
    );
    expect(inRuins.ok).toBe(true);
    expect(inRuins.cost.gold).toBe(0);
    const passToRuins = canMoveTo(
      withState({
        currentId: "pass-ridge",
        revealed: TRAVEL_NODES.map((node) => node.id),
      }),
      "ruins-gate",
      profile({ gold: 2 }),
    );
    expect(passToRuins.cost.gold).toBe(3);
    expect(passToRuins.ok).toBe(false);
    expect(passToRuins.reason).toContain("пошлину");
    expect(inCity.currentId).toBe("city-market");
  });

  it("финальный босс требует 2 улики, туман не раскрывается без входа, повторный вход разрешён", () => {
    const nearFinal = stateAt("ruins-altar", { clues: 1 });
    const blocked = canMoveTo(nearFinal, "ruins-boss", profile());
    expect(blocked.ok).toBe(false);
    expect(blocked.reason).toContain("улик");
    expect(moveTo(nearFinal, "ruins-boss", profile()).ok).toBe(false);
    const allowed = moveTo(
      withState({
        currentId: "ruins-altar",
        clues: 2,
        visited: ["tavern", "ruins-altar"],
        revealed: TRAVEL_NODES.map((node) => node.id),
      }),
      "ruins-boss",
      profile(),
    );
    expect(allowed.ok).toBe(true);
    expect(allowed.state.currentId).toBe("ruins-boss");

    const visitedBack = moveTo(
      withState({
        currentId: "forest-glade",
        visited: ["tavern", "forest-edge", "forest-glade"],
        revealed: TRAVEL_NODES.map((node) => node.id),
      }),
      "forest-edge",
      profile(),
    );
    expect(visitedBack.ok).toBe(true);
    expect(visitedBack.state.visited).toEqual([
      "tavern",
      "forest-edge",
      "forest-glade",
    ]);
    expect(visitedBack.state.steps).toBe(1);
  });
});

describe("узлы: таверна, костёр, алтарь, события, базар", () => {
  it("таверна: ночлег за 6 золота лечит и пополняет припасы, без денег отказывает", () => {
    const tired = withState({
      currentId: "tavern",
      health: 3,
      vigor: 0,
      candles: 8,
      provisions: 8,
    });
    const rested = restAt(tired, "tavern", profile({ gold: 10 }));
    expect(rested.ok).toBe(true);
    expect(rested.profile.gold).toBe(10 - TRAVEL_TAVERN_REST_GOLD);
    expect(rested.state.health).toBe(TRAVEL_MAX_HEALTH);
    expect(rested.state.vigor).toBe(TRAVEL_MAX_VIGOR);
    expect(rested.state.candles).toBe(TRAVEL_MAX_CANDLES);
    expect(rested.state.provisions).toBe(TRAVEL_MAX_PROVISIONS);
    const again = restAt(rested.state, "tavern", profile({ gold: 10 }));
    expect(again.ok).toBe(true);
    expect(again.profile.gold).toBe(4);
    const poor = restAt(rested.state, "tavern", profile({ gold: 5 }));
    expect(poor.ok).toBe(false);
    expect(poor.profile.gold).toBe(5);
    expect(poor.state).toBe(rested.state);
    expect(
      restAt(withState({ currentId: "forest-camp" }), "tavern", profile()).ok,
    ).toBe(false);
  });

  it("костёр: бесплатный отдых один раз на узел, +4 здоровья, +3 силы, +1 свеча, +2 провизии", () => {
    const camp = withState({
      currentId: "forest-camp",
      health: 3,
      vigor: 1,
      candles: 8,
      provisions: 8,
    });
    const rested = restAt(camp, "forest-camp", profile());
    expect(rested.ok).toBe(true);
    expect(rested.state.health).toBe(7);
    expect(rested.state.vigor).toBe(4);
    expect(rested.state.candles).toBe(9);
    expect(rested.state.provisions).toBe(9);
    expect(rested.state.rested).toEqual(["forest-camp"]);
    expect(rested.profile.gold).toBe(120);
    expect(isNodeResolved(rested.state, "forest-camp")).toBe(true);
    expect(travelNodeStatus(rested.state, "forest-camp")).toBe("current");
    const twice = restAt(rested.state, "forest-camp", profile());
    expect(twice.ok).toBe(false);
    expect(twice.state).toBe(rested.state);
    expect(
      restAt(withState({ currentId: "tavern" }), "forest-camp", profile()).ok,
    ).toBe(false);
    expect(
      restAt(withState({ currentId: "forest-edge" }), "forest-edge", profile())
        .ok,
    ).toBe(false);
  });

  it("алтарь Лес: 1 эссенция усиливает выбранного героя на +1 (максимум +2), один выбор на узел", () => {
    const altar = stateAt("forest-altar", { health: 8 });
    const noEssence = chooseAltar(
      altar,
      "forest-altar",
      "forest",
      profile({ essence: 0 }),
      ["kunkka"],
      "kunkka",
    );
    expect(noEssence.ok).toBe(false);
    expect(noEssence.message).toContain("эссенция");
    const wrongCard = chooseAltar(
      altar,
      "forest-altar",
      "forest",
      profile({ essence: 1 }),
      ["kunkka"],
      "lina",
    );
    expect(wrongCard.ok).toBe(false);
    const noCard = chooseAltar(
      altar,
      "forest-altar",
      "forest",
      profile({ essence: 1 }),
      ["kunkka"],
    );
    expect(noCard.ok).toBe(false);
    const notHero = chooseAltar(
      altar,
      "forest-altar",
      "forest",
      profile({ essence: 1 }),
      ["weather-clear"],
      "weather-clear",
    );
    expect(notHero.ok).toBe(false);
    const wrongPlace = chooseAltar(
      { ...altar, currentId: "forest-glade" },
      "forest-altar",
      "forest",
      profile({ essence: 1 }),
      ["kunkka"],
      "kunkka",
    );
    expect(wrongPlace.ok).toBe(false);

    const first = chooseAltar(
      altar,
      "forest-altar",
      "forest",
      profile({ essence: 2 }),
      ["kunkka", "lina"],
      "kunkka",
    );
    expect(first.ok).toBe(true);
    expect(first.state.upgrades.kunkka).toBe(1);
    expect(first.state.altarChoices["forest-altar"]).toBe("forest");
    expect(first.profile.essence).toBe(1);
    expect(first.message).toContain(getCardDisplayName("kunkka"));
    expect(isNodeResolved(first.state, "forest-altar")).toBe(true);
    expect(travelNodeStatus(first.state, "forest-altar")).toBe("current");

    const again = chooseAltar(
      first.state,
      "forest-altar",
      "forest",
      first.profile,
      ["kunkka"],
      "kunkka",
    );
    expect(again.ok).toBe(false);
    expect(again.profile.essence).toBe(1);

    const secondAltar = {
      ...stateAt("city-altar", { upgrades: { kunkka: 1 } }),
    };
    const second = chooseAltar(
      secondAltar,
      "city-altar",
      "forest",
      profile({ essence: 1 }),
      ["kunkka"],
      "kunkka",
    );
    expect(second.ok).toBe(true);
    expect(second.state.upgrades.kunkka).toBe(TRAVEL_MAX_UPGRADE);
    const maxed = chooseAltar(
      stateAt("pass-altar", { upgrades: { kunkka: TRAVEL_MAX_UPGRADE } }),
      "pass-altar",
      "forest",
      profile({ essence: 1 }),
      ["kunkka"],
      "kunkka",
    );
    expect(maxed.ok).toBe(false);
    expect(maxed.message).toContain("предела");
  });

  it("алтарь Кровь: −2 здоровья, +1 эссенция и +1 обет; здоровье и максимум дара проверяются", () => {
    const altar = stateAt("city-altar", { health: 6 });
    const blood = chooseAltar(
      altar,
      "city-altar",
      "blood",
      profile({ essence: 0 }),
      ["kunkka"],
    );
    expect(blood.ok).toBe(true);
    expect(blood.state.health).toBe(6 - TRAVEL_ALTAR_BLOOD_HEALTH);
    expect(blood.profile.essence).toBe(1);
    expect(blood.state.bloodOath).toBe(1);
    expect(blood.state.altarChoices["city-altar"]).toBe("blood");
    expect(blood.state.upgrades).toEqual({});
    const weak = chooseAltar(
      stateAt("pass-altar", { health: 2 }),
      "pass-altar",
      "blood",
      profile(),
      [],
    );
    expect(weak.ok).toBe(false);
    expect(weak.message).toContain("здоровья");
    const oathMax = chooseAltar(
      stateAt("ruins-altar", { health: 8, bloodOath: TRAVEL_MAX_BLOOD_OATH }),
      "ruins-altar",
      "blood",
      profile({ essence: 0 }),
      [],
    );
    expect(oathMax.ok).toBe(false);
    expect(oathMax.message).toContain("максимуме");
    expect(TRAVEL_ALTAR_FOREST_ESSENCE).toBe(1);
    expect(chooseAltar(altar, "tavern", "blood", profile(), []).ok).toBe(false);
    expect(
      chooseAltar(
        blood.state,
        "city-altar",
        "forest",
        profile({ essence: 1 }),
        ["kunkka"],
        "kunkka",
      ).ok,
    ).toBe(false);
  });

  it("события: моральные выборы, эффекты, нехватка золота и невозможность выбрать дважды", () => {
    const glade = stateAt("forest-glade", { health: 5, vigor: 2 });
    expect(resolveEvent(glade, "forest-glade", "nope", profile()).ok).toBe(
      false,
    );
    expect(
      resolveEvent(
        withState({ currentId: "tavern" }),
        "forest-glade",
        "protect-grove",
        profile(),
      ).ok,
    ).toBe(false);
    const protect = resolveEvent(
      glade,
      "forest-glade",
      "protect-grove",
      profile(),
    );
    expect(protect.ok).toBe(true);
    expect(protect.state.clues).toBe(1);
    expect(protect.state.health).toBe(4);
    expect(protect.state.eventChoices["forest-glade"]).toBe("protect-grove");
    expect(isNodeResolved(protect.state, "forest-glade")).toBe(true);
    expect(
      resolveEvent(protect.state, "forest-glade", "pass-by", protect.profile)
        .ok,
    ).toBe(false);

    const aid = resolveEvent(glade, "forest-glade", "aid-vampire", profile());
    expect(aid.ok).toBe(true);
    expect(aid.profile.gold).toBe(132);
    expect(aid.state.clues).toBe(1);
    expect(aid.state.vigor).toBe(1);
    const pass = resolveEvent(glade, "forest-glade", "pass-by", profile());
    expect(pass.ok).toBe(true);
    expect(pass.state.candles).toBe(TRAVEL_START_CANDLES + 1);
    expect(pass.state.clues).toBe(0);

    const gate = stateAt("city-gate", { provisions: 5 });
    const poorWarn = resolveEvent(
      gate,
      "city-gate",
      "warn-family",
      profile({ gold: 4 }),
    );
    expect(poorWarn.ok).toBe(false);
    expect(poorWarn.profile.gold).toBe(4);
    const warn = resolveEvent(
      gate,
      "city-gate",
      "warn-family",
      profile({ gold: 5 }),
    );
    expect(warn.ok).toBe(true);
    expect(warn.profile.gold).toBe(0);
    expect(warn.state.clues).toBe(1);
    const betray = resolveEvent(gate, "city-gate", "betray-druid", profile());
    expect(betray.ok).toBe(true);
    expect(betray.profile.gold).toBe(140);
    expect(betray.state.clues).toBe(0);
    expect(betray.state.provisions).toBe(6);
    const away = resolveEvent(gate, "city-gate", "walk-away", profile());
    expect(away.state.vigor).toBe(TRAVEL_MAX_VIGOR);

    const caravan = stateAt("pass-event", { health: 1, provisions: 8 });
    const ambush = resolveEvent(caravan, "pass-event", "ambush", profile());
    expect(ambush.ok).toBe(true);
    expect(ambush.state.health).toBe(1);
    expect(ambush.state.clues).toBe(1);
    expect(ambush.profile.gold).toBe(128);
    const healthier = stateAt("pass-event", { health: 5 });
    expect(
      resolveEvent(healthier, "pass-event", "ambush", profile()).state.health,
    ).toBe(3);
    const poorDeal = resolveEvent(
      healthier,
      "pass-event",
      "deal",
      profile({ gold: 5 }),
    );
    expect(poorDeal.ok).toBe(false);
    const deal = resolveEvent(
      healthier,
      "pass-event",
      "deal",
      profile({ gold: 6 }),
    );
    expect(deal.ok).toBe(true);
    expect(deal.profile.gold).toBe(0);
    expect(deal.state.provisions).toBe(8);
    const bypass = resolveEvent(healthier, "pass-event", "bypass", profile());
    expect(bypass.state.candles).toBe(7);
    expect(bypass.state.clues).toBe(0);

    const cluesRun1 = resolveEvent(
      glade,
      "forest-glade",
      "aid-vampire",
      profile(),
    );
    const cluesRun2 = resolveEvent(
      stateAt("city-gate", { clues: cluesRun1.state.clues }),
      "city-gate",
      "warn-family",
      cluesRun1.profile,
    );
    expect(cluesRun2.state.clues).toBeGreaterThanOrEqual(TRAVEL_FINAL_CLUES);
  });

  it("базар: покупки, лимиты, кузнец, продажа эссенции и проверка места", () => {
    const market = stateAt("city-market", {
      health: 5,
      vigor: 1,
      candles: 5,
      provisions: 5,
    });
    const buyProvisions = marketTrade(
      market,
      "city-market",
      "provisions",
      profile(),
      ["kunkka"],
    );
    expect(buyProvisions.ok).toBe(true);
    expect(buyProvisions.state.provisions).toBe(7);
    expect(buyProvisions.profile.gold).toBe(112);
    const buyCandles = marketTrade(
      market,
      "city-market",
      "candles",
      profile(),
      ["kunkka"],
    );
    expect(buyCandles.state.candles).toBe(7);
    expect(buyCandles.profile.gold).toBe(112);
    const potion = marketTrade(market, "city-market", "potion", profile(), [
      "kunkka",
    ]);
    expect(potion.state.health).toBe(8);
    expect(potion.profile.gold).toBe(110);
    const tonic = marketTrade(market, "city-market", "tonic", profile(), [
      "kunkka",
    ]);
    expect(tonic.state.vigor).toBe(3);
    expect(tonic.profile.gold).toBe(110);
    const essence = marketTrade(market, "city-market", "essence", profile(), [
      "kunkka",
    ]);
    expect(essence.profile.essence).toBe(1);
    expect(essence.profile.gold).toBe(95);

    const full = stateAt("city-market", {
      candles: TRAVEL_MAX_CANDLES,
      provisions: TRAVEL_MAX_PROVISIONS,
      health: TRAVEL_MAX_HEALTH,
      vigor: TRAVEL_MAX_VIGOR,
    });
    expect(
      canTradeAtMarket(full, "city-market", "provisions", profile()).ok,
    ).toBe(false);
    expect(
      canTradeAtMarket(full, "city-market", "candles", profile()).reason,
    ).toContain("максимум");
    expect(canTradeAtMarket(full, "city-market", "potion", profile()).ok).toBe(
      false,
    );
    expect(canTradeAtMarket(full, "city-market", "tonic", profile()).ok).toBe(
      false,
    );
    expect(
      marketTrade(
        stateAt("city-market"),
        "city-market",
        "essence",
        profile({ gold: 24 }),
        ["kunkka"],
      ).ok,
    ).toBe(false);
    expect(
      marketTrade(
        stateAt("city-market"),
        "city-market",
        "essence",
        profile({ gold: 25 }),
        ["kunkka"],
      ).profile.gold,
    ).toBe(0);

    const smith = marketTrade(
      market,
      "city-market",
      "smith",
      profile({ gold: 80 }),
      ["kunkka", "lina"],
      "kunkka",
    );
    expect(smith.ok).toBe(true);
    expect(smith.state.upgrades.kunkka).toBe(1);
    expect(smith.profile.gold).toBe(40);
    const smithAgain = marketTrade(
      smith.state,
      "city-market",
      "smith",
      profile({ gold: 80 }),
      ["kunkka", "lina"],
      "kunkka",
    );
    expect(smithAgain.state.upgrades.kunkka).toBe(2);
    const smithMax = marketTrade(
      smithAgain.state,
      "city-market",
      "smith",
      profile({ gold: 80 }),
      ["kunkka", "lina"],
      "kunkka",
    );
    expect(smithMax.ok).toBe(false);
    expect(smithMax.profile.gold).toBe(80);
    expect(
      marketTrade(
        market,
        "city-market",
        "smith",
        profile({ gold: 39 }),
        ["kunkka"],
        "kunkka",
      ).ok,
    ).toBe(false);
    expect(
      marketTrade(
        market,
        "city-market",
        "smith",
        profile({ gold: 80 }),
        ["lina"],
        "kunkka",
      ).ok,
    ).toBe(false);

    const withEssence = profile({ essence: 2 });
    const sold = marketTrade(
      market,
      "city-market",
      "sell-essence",
      withEssence,
      ["kunkka"],
    );
    expect(sold.ok).toBe(true);
    expect(sold.profile.essence).toBe(1);
    expect(sold.profile.gold).toBe(120 + 15);
    expect(
      marketTrade(
        market,
        "city-market",
        "sell-essence",
        profile({ essence: 0 }),
        ["kunkka"],
      ).ok,
    ).toBe(false);
    expect(
      marketTrade(market, "tavern", "provisions", profile(), ["kunkka"]).ok,
    ).toBe(false);
    expect(
      canTradeAtMarket(
        withState({ currentId: "ruins-altar" }),
        "city-market",
        "provisions",
        profile(),
      ).ok,
    ).toBe(false);
    expect(
      canTradeAtMarket(market, "city-market", "unknown", profile()).reason,
    ).toContain("Неизвестный");
  });
});

describe("итоги боёв, награды, поражение и завершение похода", () => {
  it("победы: бой +20, элита +35 и +1 эссенция, босс +60, +2 эссенции и +1 уровень; повторно награды нет", () => {
    const battleState = stateAt("forest-edge");
    const battle = resolveTravelBattle(
      battleState,
      "forest-edge",
      "victory",
      profile({ gold: 100 }),
    );
    expect(battle.ok).toBe(true);
    expect(battle.profile.gold).toBe(120);
    expect(battle.profile.essence).toBe(0);
    expect(battle.profile.level).toBe(1);
    expect(battle.state.cleared).toEqual(["forest-edge"]);
    expect(battle.state.victories).toBe(1);
    expect(isNodeResolved(battle.state, "forest-edge")).toBe(true);
    const repeat = resolveTravelBattle(
      battle.state,
      "forest-edge",
      "victory",
      battle.profile,
    );
    expect(repeat.ok).toBe(false);
    expect(repeat.profile.gold).toBe(120);
    expect(repeat.state).toBe(battle.state);

    const elite = resolveTravelBattle(
      stateAt("forest-elite"),
      "forest-elite",
      "victory",
      profile({ gold: 0 }),
    );
    expect(elite.ok).toBe(true);
    expect(elite.profile.gold).toBe(35);
    expect(elite.profile.essence).toBe(1);
    expect(elite.profile.level).toBe(1);

    const boss = resolveTravelBattle(
      stateAt("forest-boss", { bloodOath: 2, clues: 2 }),
      "forest-boss",
      "victory",
      profile({ gold: 10 }),
    );
    expect(boss.ok).toBe(true);
    expect(boss.profile.gold).toBe(10 + 60 + 2 * TRAVEL_BLOOD_OATH_GOLD);
    expect(boss.profile.essence).toBe(2);
    expect(boss.profile.level).toBe(2);
    expect(boss.message).toContain("Кровавый обет");
    expect(TRAVEL_BLOOD_OATH_GOLD).toBe(5);

    const nonBattle = resolveTravelBattle(
      stateAt("tavern"),
      "tavern",
      "victory",
      profile(),
    );
    expect(nonBattle.ok).toBe(false);
    expect(
      resolveTravelBattle(
        battleState,
        "forest-edge",
        "unknown" as never,
        profile(),
      ).ok,
    ).toBe(false);
  });

  it("поражение: −3 здоровья, при нуле возврат в таверну с урезанными припасами и −10 золота; ничья без последствий", () => {
    const hurt = resolveTravelBattle(
      stateAt("city-elite", { health: 6, candles: 8, provisions: 8 }),
      "city-elite",
      "defeat",
      profile({ gold: 50 }),
    );
    expect(hurt.ok).toBe(true);
    expect(hurt.state.health).toBe(3);
    expect(hurt.state.currentId).toBe("city-elite");
    expect(hurt.state.cleared).toEqual([]);
    expect(hurt.profile.gold).toBe(50);

    const wiped = resolveTravelBattle(
      stateAt("ruins-gate", {
        health: 3,
        candles: 8,
        provisions: 8,
        visited: ["tavern", "ruins-gate"],
      }),
      "ruins-gate",
      "defeat",
      profile({ gold: 10 }),
    );
    expect(wiped.ok).toBe(true);
    expect(wiped.state.currentId).toBe("tavern");
    expect(wiped.state.health).toBe(TRAVEL_DEFEAT_TAVERN_HEALTH);
    expect(wiped.state.candles).toBe(TRAVEL_DEFEAT_SUPPLIES);
    expect(wiped.state.provisions).toBe(TRAVEL_DEFEAT_SUPPLIES);
    expect(wiped.profile.gold).toBe(0);
    expect(TRAVEL_DEFEAT_GOLD).toBe(10);
    expect(wiped.state.cleared).toEqual([]);
    expect(wiped.state.revealed).toContain("tavern");
    expect(wiped.state.revealed).toContain("forest-edge");
    expect(wiped.state.revealed).toContain("city-gate");

    const draw = resolveTravelBattle(
      stateAt("pass-ridge", { health: 5 }),
      "pass-ridge",
      "draw",
      profile({ gold: 40 }),
    );
    expect(draw.ok).toBe(true);
    expect(draw.state.health).toBe(5);
    expect(draw.profile.gold).toBe(40);
    expect(draw.state.cleared).toEqual([]);
    expect(draw.state.victories).toBe(0);
    expect(draw.message).toContain("Ничья");
  });

  it("поход завершён после победы над Тёмным купцом в руинах", () => {
    const before = stateAt("ruins-boss", { clues: 2 });
    expect(isJourneyComplete(before)).toBe(false);
    const done = resolveTravelBattle(
      before,
      TRAVEL_FINAL_NODE,
      "victory",
      profile({ gold: 0 }),
    );
    expect(done.ok).toBe(true);
    expect(isJourneyComplete(done.state)).toBe(true);
    expect(done.state.cleared).toContain("ruins-boss");
    expect(done.profile.gold).toBe(60);
    expect(done.profile.essence).toBe(2);
    expect(done.profile.level).toBe(2);
  });
});

describe("санитизация и сохранение похода (game1.travel)", () => {
  it("sanitizeTravelState отбрасывает чужие id, чистит выборы, зажимает числа и открывает соседей", () => {
    const dirty = sanitizeTravelState({
      currentId: "forest-glade",
      visited: ["tavern", "forest-glade", "unknown", "forest-glade", 42],
      revealed: ["tavern", "unknown", "forest-glade"],
      cleared: ["forest-edge", "tavern", "unknown"],
      rested: ["forest-camp", "forest-edge"],
      breathers: ["tavern", "unknown", "tavern", 7],
      altarChoices: {
        "forest-altar": "forest",
        "city-altar": "weird",
        tavern: "blood",
      },
      eventChoices: {
        "forest-glade": "pass-by",
        "city-gate": "nope",
        tavern: "pass-by",
      },
      upgrades: {
        kunkka: 9,
        lina: -2,
        "weather-clear": 1,
        unknown: 2,
        pudge: 1.4,
      },
      bloodOath: 99,
      clues: -4,
      candles: 100,
      provisions: -3,
      health: 55,
      vigor: 0.2,
      steps: -1,
      victories: 3.7,
      log: Array.from({ length: 20 }, (_, index) => `строка ${index}`),
    });
    expect(dirty.currentId).toBe("forest-glade");
    expect(dirty.visited).toEqual(["tavern", "forest-glade"]);
    expect(dirty.revealed).toEqual(
      expect.arrayContaining(["tavern", "forest-glade"]),
    );
    expect(dirty.revealed).toEqual(
      expect.arrayContaining([
        "forest-edge",
        "forest-camp",
        "forest-altar",
        "forest-boss",
        "city-gate",
      ]),
    );
    expect(dirty.revealed).not.toContain("unknown");
    expect(dirty.cleared).toEqual(["forest-edge"]);
    expect(dirty.rested).toEqual(["forest-camp"]);
    expect(dirty.breathers).toEqual(["tavern"]);
    expect(dirty.altarChoices).toEqual({ "forest-altar": "forest" });
    expect(dirty.eventChoices).toEqual({ "forest-glade": "pass-by" });
    expect(dirty.upgrades).toEqual({ kunkka: 2, pudge: 1 });
    expect(dirty.bloodOath).toBe(TRAVEL_MAX_BLOOD_OATH);
    expect(dirty.clues).toBe(0);
    expect(dirty.candles).toBe(TRAVEL_MAX_CANDLES);
    expect(dirty.provisions).toBe(0);
    expect(dirty.health).toBe(TRAVEL_MAX_HEALTH);
    expect(dirty.vigor).toBe(0);
    expect(dirty.steps).toBe(0);
    expect(dirty.victories).toBe(4);
    expect(dirty.log).toHaveLength(12);
    expect(dirty.log.at(-1)).toBe("строка 19");

    const garbage = sanitizeTravelState("not-an-object");
    expect(garbage.currentId).toBe("tavern");
    expect(garbage.candles).toBe(6);
    expect(garbage.vigor).toBe(TRAVEL_START_VIGOR);
    expect(garbage.breathers).toEqual([]);
    expect(garbage.visited).toEqual(["tavern"]);
    expect(garbage.revealed).toEqual(["tavern", "forest-edge", "city-gate"]);

    const badCurrent = sanitizeTravelState({
      currentId: "atlantis",
      candles: 2,
    });
    expect(badCurrent.currentId).toBe("tavern");
    expect(badCurrent.candles).toBe(2);
    expect(badCurrent.visited).toContain("tavern");
  });

  it("localStorage: сохранение, подписка, снимки, повреждённый JSON и сброс", () => {
    const storage = new Map<string, string>();
    const listeners = new Map<string, Set<(event: unknown) => void>>();
    const fakeWindow = {
      localStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => {
          storage.set(key, value);
        },
        removeItem: (key: string) => {
          storage.delete(key);
        },
      },
      addEventListener: (type: string, listener: (event: unknown) => void) => {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type)?.add(listener);
      },
      removeEventListener: (
        type: string,
        listener: (event: unknown) => void,
      ) => {
        listeners.get(type)?.delete(listener);
      },
    };
    const previousWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = fakeWindow;
    try {
      resetTravelState();
      const initial = createDefaultTravelState();
      expect(
        JSON.parse(storage.get(TRAVEL_STORAGE_KEY) ?? "{}").currentId,
      ).toBe("tavern");
      expect(getTravelServerSnapshot().currentId).toBe("tavern");
      expect(getTravelSnapshot()).toEqual(initial);

      const first = getTravelSnapshot();
      expect(getTravelSnapshot()).toBe(first);
      let calls = 0;
      const unsubscribe = subscribeTravel(() => {
        calls += 1;
      });
      const moved = moveTo(initial, "forest-edge", profile());
      saveTravelState(moved.state);
      expect(calls).toBe(1);
      expect(getTravelSnapshot().currentId).toBe("forest-edge");
      expect(readTravelState().currentId).toBe("forest-edge");
      expect(getTravelSnapshot()).not.toBe(first);

      const storageListeners = listeners.get("storage") ?? new Set();
      expect(storageListeners.size).toBe(1);
      storage.set(TRAVEL_STORAGE_KEY, "{broken json");
      for (const listener of storageListeners)
        listener({ key: TRAVEL_STORAGE_KEY });
      expect(calls).toBe(2);
      expect(getTravelSnapshot().currentId).toBe("tavern");
      expect(readTravelState().currentId).toBe("tavern");

      storage.set(
        TRAVEL_STORAGE_KEY,
        JSON.stringify({ currentId: "city-market", candles: 4 }),
      );
      for (const listener of storageListeners) listener({ key: null });
      expect(getTravelSnapshot().currentId).toBe("city-market");
      expect(getTravelSnapshot().candles).toBe(4);

      unsubscribe();
      expect(storageListeners.size).toBe(0);
      saveTravelState(moved.state);
      expect(calls).toBe(3);

      const reset = resetTravelState();
      expect(reset.currentId).toBe("tavern");
      expect(getTravelSnapshot().currentId).toBe("tavern");
      expect(readTravelState().currentId).toBe("tavern");
      expect(
        JSON.parse(storage.get(TRAVEL_STORAGE_KEY) ?? "{}").currentId,
      ).toBe("tavern");
    } finally {
      (globalThis as { window?: unknown }).window = previousWindow;
    }
  });
});

describe("усиления похода в движке боя (GameSetup.upgrades / Unit.bonus)", () => {
  it("createGame добавляет бонус героям игрока, зажимает 0…2, не трогает особые карты и врага", () => {
    const radiantDeck = defaultDeckIds("radiant");
    expect(deckProblem("radiant", radiantDeck)).toBeNull();
    const heroId = radiantDeck.find((id) => cardById(id).kind === "hero")!;
    const specialId = radiantDeck.find((id) => cardById(id).kind !== "hero")!;
    const hero = cardById(heroId);

    const boosted = createGame(seededRng(11), {
      playerSide: "radiant",
      playerDeck: radiantDeck,
      upgrades: { [heroId]: 2, [specialId]: 2, unknown: 2 },
    });
    const playerUnits = (state: ReturnType<typeof createGame>) => [
      ...state.players.radiant.hand,
      ...state.players.radiant.deck,
    ];
    const enemyUnits = (state: ReturnType<typeof createGame>) => [
      ...state.players.dire.hand,
      ...state.players.dire.deck,
    ];
    const boostedHero = playerUnits(boosted).find(
      (unit) => unit.defId === heroId,
    );
    expect(boostedHero?.power).toBe(hero.power + 2);
    expect(boostedHero?.bonus).toBe(2);
    const boostedSpecial = playerUnits(boosted).find(
      (unit) => unit.defId === specialId,
    );
    expect(boostedSpecial?.power).toBe(cardById(specialId).power);
    expect(boostedSpecial?.bonus).toBeUndefined();
    for (const unit of enemyUnits(boosted)) {
      expect(unit.bonus).toBeUndefined();
      expect(unit.power).toBe(cardById(unit.defId).power);
    }

    const clamped = createGame(seededRng(12), {
      playerSide: "radiant",
      playerDeck: radiantDeck,
      upgrades: { [heroId]: 99 },
    });
    const clampedHero = playerUnits(clamped).find(
      (unit) => unit.defId === heroId,
    );
    expect(clampedHero?.power).toBe(hero.power + 2);
    expect(clampedHero?.bonus).toBe(2);

    const negative = createGame(seededRng(13), {
      playerSide: "radiant",
      playerDeck: radiantDeck,
      upgrades: { [heroId]: -3 },
    });
    const negativeHero = playerUnits(negative).find(
      (unit) => unit.defId === heroId,
    );
    expect(negativeHero?.power).toBe(hero.power);
    expect(negativeHero?.bonus).toBeUndefined();

    const plain = createGame(seededRng(14), {
      playerSide: "radiant",
      playerDeck: radiantDeck,
    });
    const plainHero = playerUnits(plain).find((unit) => unit.defId === heroId);
    expect(plainHero?.power).toBe(hero.power);
    expect(plainHero?.bonus).toBeUndefined();
  });

  it("источник движка хранит бонус в makeUnit, toDiscard и зеркалах", () => {
    const engine = read("src/game/engine.ts");
    expect(engine).toContain("upgrades?: Record<string, number>;");
    expect(engine).toContain("bonus?: number;");
    expect(engine).toContain("power: def.power + bonus,");
    expect(engine).toContain("unit.bonus ?? 0");
    expect(engine).toContain("MAX_UPGRADE_BONUS = 2;");
    expect(
      engine.match(/unit\.bonus \?\? 0/g)?.length ?? 0,
    ).toBeGreaterThanOrEqual(3);
  });
});

describe("итерация 1: старт, тултипы, кнопка «Идти» и автосохранение ночлега", () => {
  it("старт, сброс и очистка дают свечи и силы, первый шаг доступен и списывает ресурсы", () => {
    const fresh = createDefaultTravelState();
    const clean = sanitizeTravelState(null);
    const brokenPristine = sanitizeTravelState({
      currentId: "tavern",
      visited: ["tavern"],
      candles: 0,
      provisions: 0,
      health: 0,
      vigor: 0,
      steps: 0,
    });
    for (const start of [fresh, clean, brokenPristine]) {
      expect(start.currentId).toBe("tavern");
      expect(start.candles).toBe(TRAVEL_START_CANDLES);
      expect(start.vigor).toBe(TRAVEL_START_VIGOR);
      expect(start.candles).toBeGreaterThan(0);
      expect(start.vigor).toBeGreaterThan(0);
      const check = canMoveTo(start, "forest-edge", profile());
      expect(check.ok).toBe(true);
      const step = moveTo(start, "forest-edge", profile());
      expect(step.ok).toBe(true);
      expect(step.state.currentId).toBe("forest-edge");
      expect(step.state.candles).toBe(start.candles - TRAVEL_STEP_CANDLES);
      expect(step.state.vigor).toBe(start.vigor - TRAVEL_STEP_VIGOR);
      expect(step.state.provisions).toBe(
        start.provisions - TRAVEL_STEP_PROVISIONS,
      );
    }
    const midJourney = sanitizeTravelState({
      currentId: "forest-camp",
      visited: ["tavern", "forest-edge", "forest-camp"],
      candles: 0,
      vigor: 0,
      steps: 2,
    });
    expect(midJourney.candles).toBe(0);
    expect(midJourney.vigor).toBe(0);
  });

  it("тултип каждого открытого узла знает награду, расплату и шанс засады из данных", () => {
    for (const node of TRAVEL_NODES) {
      const stakes = getTravelNodeStakes(node.id);
      expect(stakes.reward, node.id).not.toBe("");
      expect(stakes.penalty, node.id).not.toBe("");
    }
    const ambushNodes = TRAVEL_NODES.filter(
      (node) => node.ambushChance !== undefined,
    );
    expect(ambushNodes.length).toBeGreaterThanOrEqual(6);
    for (const node of ambushNodes) {
      expect(node.ambushChance).toBeGreaterThan(0);
      expect(node.ambushChance).toBeLessThanOrEqual(100);
      expect(isBattleNode(node)).toBe(true);
    }
    expect(getTravelNodeStakes("forest-edge").reward).toContain("+20 золота");
    expect(getTravelNodeStakes("forest-edge").penalty).toContain("−3 здоровья");
    expect(getTravelNodeStakes("forest-glade").reward).toContain("+1 улика");
    expect(getTravelNodeStakes("tavern").reward).toContain("+3 свечи");
    expect(getTravelNodeStakes("tavern").penalty).toContain("6 золота");
    expect(travelNodeDistance(createDefaultTravelState(), "tavern")).toBe(0);
    expect(travelNodeDistance(createDefaultTravelState(), "forest-edge")).toBe(
      1,
    );
    expect(travelNodeDistance(createDefaultTravelState(), "forest-camp")).toBe(
      2,
    );
  });

  it("ночлег в таверне восстанавливает здоровье и силы, пополняет припасы и сохраняется", () => {
    const tired = withState({
      currentId: "tavern",
      health: 3,
      vigor: 0,
      candles: 6,
      provisions: 6,
    });
    const rested = restAt(tired, "tavern", profile());
    expect(rested.ok).toBe(true);
    expect(rested.state.health).toBe(TRAVEL_MAX_HEALTH);
    expect(rested.state.vigor).toBe(TRAVEL_MAX_VIGOR);
    expect(rested.state.candles).toBe(TRAVEL_MAX_CANDLES);
    expect(rested.state.provisions).toBe(TRAVEL_MAX_PROVISIONS);

    const storage = new Map<string, string>();
    const fakeWindow = {
      localStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => {
          storage.set(key, value);
        },
        removeItem: (key: string) => {
          storage.delete(key);
        },
      },
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    };
    const previousWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = fakeWindow;
    try {
      saveTravelState(rested.state);
      const saved = JSON.parse(storage.get(TRAVEL_STORAGE_KEY) ?? "{}");
      expect(saved.health).toBe(TRAVEL_MAX_HEALTH);
      expect(saved.vigor).toBe(TRAVEL_MAX_VIGOR);
      expect(saved.candles).toBe(TRAVEL_MAX_CANDLES);
      expect(saved.provisions).toBe(TRAVEL_MAX_PROVISIONS);
      expect(readTravelState().health).toBe(TRAVEL_MAX_HEALTH);
      expect(readTravelState().vigor).toBe(TRAVEL_MAX_VIGOR);
    } finally {
      (globalThis as { window?: unknown }).window = previousWindow;
    }
  });

  it("разметка: одна подсказка о не-соседнем узле, кнопка «Идти» со стоимостью, поля тултипа", () => {
    const hint =
      "Узел не соседний с текущим. Двигайтесь по дорогам шаг за шагом.";
    expect(travelMap.split(hint).length - 1).toBe(1);
    for (const phrase of [
      "Идти (стоимость:",
      "formatStepCostWords(moveCheck.cost)",
      "Купить/продать",
      "travel-tooltip__stakes",
      "Награда:",
      "Расплата:",
      "Шанс засады:",
      "getTravelNodeStakes",
      "const chooseNode = (node: TravelNodeInfo) => {",
    ]) {
      expect(travelMap, phrase).toContain(phrase);
    }
    expect(travelMap).not.toContain("В путь ·");
    expect(travelMap).not.toContain(">Торговать<");
    // Клик по узлу только выбирает его; шаг делает кнопка «Идти» через moveTo.
    expect(travelMap).toContain("onClick={moveToSelected}");
    expect(
      travelMap.match(/runAction\(restAt\(travel, node\.id, profile\)\)/g)
        ?.length ?? 0,
    ).toBeGreaterThanOrEqual(2);
  });
});

describe("интерфейс, интеграция, CSS и документация этапа 3", () => {
  it("TravelMap: RTS-карта по шаблону героев, узлы-карты, туман, HUD, панель и диалоги", () => {
    for (const phrase of [
      "RTS-карта",
      "travel-stage",
      "travel-hud",
      "travel-board",
      "travel-panel",
      "travel-node",
      "travel-node__ring",
      "travel-node__power",
      "travel-node__icons",
      "travel-node__name",
      "travel-node__fog",
      "travel-node__fog-puff",
      "travel-node__fog-mark",
      "travel-node__figure",
      "travel-node__landmark",
      "travel-node__landmark--far",
      "travel-node--haze",
      "travel-node--far",
      "travel-node--current",
      "travel-node--${node.type}",
      "travel-node--${status}",
      "travel-viewport",
      "travel-camera",
      "travel-world",
      "travel-landmark",
      "travel-tooltip",
      "travel-tooltip__stakes",
      'role="tooltip"',
      "travel-zoom-btn",
      "travel-region-badge",
      "travel-compass",
      "travel-minimap",
      "travel-minimap__road--${edge.kind}",
      "travel-minimap__node--${marker}",
      "TravelGround",
      "TravelLandmark",
      "TravelHeroToken",
      "TravelResourceIcon",
      "travel-caravan",
      "travel-caravan__token",
      "travel-caravan--moving",
      "travel-btn--breather",
      "cardArt(selectedNode.heroId)",
      "travel-panel__hero",
      "travel-panel__hero-art",
      "travel-link__meta",
      "travel-link__reward",
      "TRAVEL_THREAT",
      "travel-region",
      "travel-road",
      "travel-road__bank",
      "travel-road__crown",
      "travel-road__glow",
      "travel-road__lights",
      "travel-road__lights--traversed",
      "travel-road__lights--available",
      "travel-road--${edge.kind}",
      "travel-road__stones--${edge.kind}",
      "travel-road--active",
      "travel-road__bank--${edge.kind}",
      "travel-road__crown--${edge.kind}",
      "travel-road__stones--${edge.kind}",
      '? "traversed"',
      '? "available"',
      ': "hidden"',
      "travelNodeDistance",
      "nodeDistances",
      "roadEdges",
      "useMemo",
      'addEventListener("wheel"',
      "passive: false",
      "preventDefault",
      "ZOOM_MIN",
      "ZOOM_MAX",
      "ZOOM_STEP",
      "Math.round(zoom * 100)",
      "Колесо мыши — плавный зум 100–200%",
      "Пройденный тракт",
      "Доступный шаг",
      "Дорога в туман",
      "Туман войны",
      "События",
      "Базар",
      "Алтарь",
      "Босс",
      "travel-legend__item--story",
      "projectTravelPoint",
      "canTakeBreather",
      "takeBreather",
      "Передышка у дороги",
      "travel-links",
      "travel-log",
      "travel-dialog-overlay",
      'role="dialog"',
      'aria-modal="true"',
      'aria-labelledby="travel-dialog-title"',
      'role="status"',
      'aria-live="polite"',
      "data-node={node.id}",
      "data-type={node.type}",
      "data-region={node.region}",
      "data-status={status}",
      "Карта путешествий",
      "Передышка",
      "Открыто",
      "Главное меню",
      "Колода",
      "Новый поход",
      "Идти (стоимость:",
      "В бой",
      "Купить/продать",
      "Отдохнуть у костра",
      "Прикоснуться к алтарю",
      "Выслушать и выбрать",
      "Ночлег",
      "Путь Леса",
      "Путь Крови",
      "Поход завершён",
      "useSyncExternalStore",
      "getTravelSnapshot",
      "getTravelServerSnapshot",
      "subscribeTravel",
      "saveTravelState",
      "onStartBattle",
      "onOpenBook",
      "onGoHome",
      "onProfileChange",
      "TRAVEL_MARKET_ITEMS",
      "TRAVEL_ALTAR_CHOICES",
      "canMoveTo",
      "chooseAltar",
      "resolveEvent",
      "marketTrade",
      "restAt",
      "isJourneyComplete",
    ]) {
      expect(travelMap, phrase).toContain(phrase);
    }
    expect(travelMap).not.toMatch(/\bfilter\s*:/);
    expect(travelMap).not.toContain("backdrop-filter");
    expect(travelMap).not.toContain("100dvh");
    expect(travelMap).not.toContain("travel-node__card");
    expect(travelMap).not.toContain("travel-node__art");
    expect(travelMap).not.toContain("travel-node__shade");
    expect(travelMap).not.toContain("travel-grid");
    expect(
      (travelMap.match(/className="travel-legend__item/g) ?? []).length,
    ).toBe(8);
    expect(travelMap).toContain('{edge.kind === "traversed" ?');
    expect(travelMap).toContain('{edge.kind === "available" ?');

    for (const phrase of [
      "travel-landmark",
      "travel-landmark__shadow",
      "travel-landmark__art",
      "travel-hero-token",
      "travel-hero-token__horse",
      "travel-hero-token__rider",
      "travel-hero-token__lantern",
      "travel-res-icon",
      "travel-ground",
      "travel-biome",
      "travel-terrain",
      "travel-hills",
      "travel-snow",
      "travel-river",
      "travel-swamp",
      "travel-ravines",
      "travel-decor",
      "travel-wall",
      "travel-bridge",
      "travel-light",
      "travel-mist__puff",
      "travel-fireflies",
      "travel-ember",
      "travel-snowflake",
      "travel-snow-streak",
      "travel-dust-mote",
      "travel-cobweb",
      "travel-ghost",
      "organicBlobPath",
      "PARTICLE_BUDGET",
      "memo(",
      "TravelLandmark",
      "TravelHeroToken",
      "TravelResourceIcon",
      "TravelGround",
      "landmarkKindFor",
    ]) {
      expect(travelLandmarks, phrase).toContain(phrase);
    }
    expect(travelLandmarks).toContain("export const PARTICLE_BUDGET = 48;");
    expect(travelLandmarks).toContain("function organicBlobPath(");
    expect(travelLandmarks).toMatch(/viewBox="0 0 90 120"/);
    expect(travelLandmarks).not.toMatch(/\bfilter\s*:/);
    expect(travelLandmarks).not.toContain("backdrop-filter");
    expect(travelLandmarks).not.toContain("100dvh");
    expect(travelLandmarks).not.toContain("<image");
    expect(travelLandmarks).not.toContain("travel-grid");
    expect(travelLandmarks).not.toContain("regionBlob");

    const groundStart = travelLandmarks.indexOf("export const PARTICLE_BUDGET");
    expect(groundStart).toBeGreaterThan(0);
    const ground = travelLandmarks.slice(groundStart);
    const particleArrays = [
      ground.match(/const MIST_PUFFS[\s\S]*?\n\];/)?.[0] ?? "",
      ground.match(/const FIREFLY_POINTS[\s\S]*?\n\];/)?.[0] ?? "",
      ground.match(/const EMBER_POINTS[\s\S]*?\n\];/)?.[0] ?? "",
      ground.match(/const SNOWFLAKES[\s\S]*?\n\];/)?.[0] ?? "",
      ground.match(/const BLIZZARD_STREAKS[\s\S]*?\n\];/)?.[0] ?? "",
      ground.match(/const DUST_MOTES[\s\S]*?\n\];/)?.[0] ?? "",
    ];
    const particleCount = particleArrays.reduce(
      (total, block) => total + (block.match(/\{\s*x:/g) ?? []).length,
      0,
    );
    expect(particleCount).toBeGreaterThan(0);
    expect(particleCount).toBeLessThanOrEqual(48);
    expect(ground).toContain("<radialGradient");
    expect(ground).toContain("travel-biome--${biome.id}");
    expect(ground).not.toContain("TRAVEL_REGION_BOUNDS");
    expect(ground).not.toContain("travel-grid");
    expect(ground).not.toContain(
      '<ellipse\n            className="travel-biome',
    );
  });

  it("GameMenu/MenuHome/GameBoard: экран travel, возврат из боя на карту, сброс похода и сохранение контрактов", () => {
    expect(menu).toContain('from "./travel-map"');
    expect(menu).toContain("<TravelMap");
    expect(menu).toContain("menu-page--travel");
    expect(menu).toContain('type MenuScreen = "home" | "book" | "travel";');
    expect(menu).toContain('useState<MenuScreen>("home")');
    expect(menu).toContain('screenRef.current === "book"');
    expect(menu).toContain('screenRef.current === "travel"');
    expect(menu).toContain("initialScreen");
    expect(menu).toContain("onStartTravelBattle");
    expect(menu).toContain("onOpenTravel={openTravel}");
    expect(menu).toContain("onNewJourney={startNewJourney}");
    expect(menu).toContain("resetTravelState()");
    expect(menu).toContain("onStartBattle={startTravelBattle}");
    expect(menu).toContain("onProfileChange={changeProfile}");
    expect(menu).toContain("onOpenBook={openBook}");
    expect(menu).toContain('className="btn-ghost book-home-btn"');

    expect(home).toContain("onOpenTravel?: () => void;");
    expect(home).toContain("onNewJourney?: () => void;");
    expect(home).toContain(
      'onClick={() => (onOpenTravel ? onOpenTravel() : onOpenBook("deck"))}',
    );
    expect(home).toContain("onNewJourney?.();");
    expect(home).toContain('onClick={() => onOpenBook("deck")}');
    expect(
      (home.match(/onOpenBook\("deck"\)/g) ?? []).length,
    ).toBeGreaterThanOrEqual(3);

    for (const phrase of [
      "startTravelMatch",
      "travelNodeId?: string;",
      "upgrades?: Record<string, number>;",
      "readTravelState",
      "saveTravelState",
      "saveMenuProfile",
      "resolveTravelBattle",
      "node.bossId",
      "bossById",
      "bossForStyle",
      "const upgrades = travel.upgrades;",
      "initialScreen={menuResume}",
      "onStartTravelBattle={startTravelMatch}",
      "setMenuResume",
      'setMenuResume(setup?.travelNodeId ? "travel" : "home")',
      "travelReport",
      "overlay-travel-report",
      'role="status"',
      "К карте",
      "В меню",
      "Реванш",
      "onClick={backToMenu}",
      "onClick={rematch}",
      "travelResolvedRef",
      'game.winner === "draw"',
    ]) {
      expect(board, phrase).toContain(phrase);
    }
    expect(board).toContain("if (!setup || !game)");
    expect(menu).not.toContain("pointermove");
    expect(menu).not.toContain("setTilt");
    expect(MENU_PATCH_VERSION).toBe("Этап 3 · Карта путешествий");
    expect(MENU_NEWS).toHaveLength(3);
    expect(MENU_NEWS[2].text).toContain("Передышка");
    expect(MENU_NEWS.every((item) => item.title && item.text)).toBe(true);
  });

  it("CSS этапа 3: перед муллиганом, без filter/100dvh/order -1, только transform/opacity, reduced motion и компакт", () => {
    const stage3Marker =
      "/* ---------- Карта путешествий (этап 3): RTS-слой «Передышка», узлы по шаблону героев ---------- */";
    const mulliganMarker =
      "/* ---------- Замена карт перед первым боем: муллиган ---------- */";
    const stage3Start = css.indexOf(stage3Marker);
    const mulliganStart = css.indexOf(mulliganMarker);
    expect(stage3Start).toBeGreaterThan(0);
    expect(mulliganStart).toBeGreaterThan(stage3Start);
    expect(css.indexOf(mulliganMarker, mulliganStart + 1)).toBe(-1);
    const stage3 = css.slice(stage3Start, mulliganStart);
    expect(stage3).toContain(".menu-page.menu-page--travel");
    expect(stage3).toContain(".travel-stage");
    expect(stage3).toContain(".travel-board");
    expect(stage3).toContain(".travel-node");
    expect(stage3).toContain(".travel-node__ring");
    expect(stage3).not.toContain(".travel-node__card");
    expect(stage3).not.toContain("travel-grid");
    expect(stage3).toContain("border: 2px solid #c9a86c;");
    expect(stage3).toContain(".travel-node__power");
    expect(stage3).toContain(".travel-node__icons");
    expect(stage3).toContain(".travel-node__landmark");
    expect(stage3).toContain(".travel-node__landmark--haze");
    expect(stage3).toContain(".travel-node__landmark--far");
    expect(stage3).toContain(".travel-node--haze");
    expect(stage3).toContain(".travel-node--far");
    expect(stage3).toContain(".travel-node--fog");
    expect(stage3).toContain(".travel-node__fog-puff");
    expect(stage3).toContain(".travel-node__fog-puff--1");
    expect(stage3).toContain(".travel-node__fog-mark");
    expect(stage3).toContain(".travel-caravan");
    expect(stage3).toContain(".travel-caravan__token");
    expect(stage3).toContain(".travel-viewport");
    expect(stage3).toContain(".travel-camera");
    expect(stage3).toContain(".travel-world");
    expect(stage3).toContain(".travel-ground");
    expect(stage3).toContain(".travel-tooltip");
    expect(stage3).toContain(".travel-zoom-btn");
    expect(stage3).toContain(".travel-region-badge");
    expect(stage3).toContain(".travel-compass");
    expect(stage3).toContain(".travel-minimap");
    expect(stage3).toContain(".travel-minimap__road--traversed");
    expect(stage3).toContain(".travel-minimap__road--available");
    expect(stage3).toContain(".travel-minimap__road--hidden");
    expect(stage3).toContain(".travel-minimap__node--current");
    expect(stage3).toContain(".travel-minimap__node--visited");
    expect(stage3).toContain(".travel-minimap__node--open");
    expect(stage3).toContain(".travel-minimap__node--fog");
    expect(stage3).toContain(".travel-road__bank");
    expect(stage3).toContain(".travel-road__crown");
    expect(stage3).toContain(".travel-road__lights");
    expect(stage3).toContain(".travel-road__lights--traversed");
    expect(stage3).toContain(".travel-road__lights--available");
    expect(stage3).toContain(".travel-road__glow");
    expect(stage3).toContain(".travel-road--traversed");
    expect(stage3).toContain(".travel-road--available");
    expect(stage3).toContain(".travel-road--hidden");
    expect(stage3).toContain(".travel-light");
    expect(stage3).toContain(".travel-mist__puff");
    expect(stage3).toContain(".travel-ember");
    expect(stage3).toContain(".travel-snowflake");
    expect(stage3).toContain(".travel-snow-streak");
    expect(stage3).toContain(".travel-dust-mote");
    expect(stage3).toContain(".travel-panel__hero-art");
    expect(stage3).toContain(".travel-panel > * {\n  flex: 0 0 auto;\n}");
    expect(stage3).toContain(".travel-btn--breather");
    expect(stage3).toContain(".travel-dialog");
    expect(stage3).toContain("prefers-reduced-motion: reduce");
    expect(stage3).toContain("transition: none !important;");
    expect(stage3).toContain("@keyframes travel-fog-puff");
    expect(stage3).toContain("@keyframes travel-mist-drift");
    expect(stage3).toContain("@keyframes travel-ember-rise");
    expect(stage3).toContain("@keyframes travel-snowfall");
    expect(stage3).toContain("@keyframes travel-blizzard-streak");
    expect(stage3).toContain("@keyframes travel-dust-float");
    expect(stage3).toContain("@keyframes travel-light-pulse");
    expect(stage3).toContain("@keyframes travel-road-glimmer");
    expect(stage3).toContain(
      "@media (orientation: landscape) and (max-height: 520px) and (min-width: 0px) {",
    );
    expect(stage3).not.toContain(
      "@media (orientation: landscape) and (max-height: 520px) {",
    );
    expect(stage3).toContain("@media (max-width: 900px)");
    expect(stage3).toContain(
      "grid-template-rows: auto auto;\n    align-content: start;\n    flex: 1 0 auto;",
    );
    expect(stage3).toContain(
      "flex: 0 0 auto;\n    height: auto;\n    min-height: 100vh;\n    overflow: visible;",
    );
    expect(stage3).not.toContain("filter:");
    expect(stage3).not.toContain("backdrop-filter");
    expect(stage3).not.toContain("100dvh");
    expect(stage3).not.toContain("order: -1;");
    expect(stage3).not.toContain("card-frame");
    expect(stage3).toContain("@keyframes");
    const keyframes = [
      ...stage3.matchAll(
        /@keyframes\s+[\w-]+\s*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g,
      ),
    ];
    expect(keyframes.length).toBeGreaterThanOrEqual(16);
    for (const frame of keyframes) {
      const body = frame[0];
      const declarations = [...body.matchAll(/([a-z-]+)\s*:/g)].map(
        (match) => match[1],
      );
      expect(declarations.length).toBeGreaterThan(0);
      for (const property of declarations) {
        expect(["transform", "opacity"]).toContain(property);
      }
    }
    expect(stage3).toContain("animation: none !important;");
    const reducedMotion = stage3.slice(
      stage3.indexOf("@media (prefers-reduced-motion: reduce)"),
    );
    for (const selector of [
      ".travel-node__fog-puff",
      ".travel-node__ring",
      ".travel-road__lights",
      ".travel-mist__puff",
      ".travel-ember",
      ".travel-snowflake",
      ".travel-dust-mote",
      ".travel-light",
    ]) {
      expect(reducedMotion).toContain(selector);
    }
    expect(stage3).not.toContain("TODO");
    expect(stage3).not.toContain("FIXME");
    expect(stage3).not.toContain("HACK");
    expect(stage3).not.toContain("ВРЕМЕННО");
    const transitions = [...stage3.matchAll(/transition\s*:\s*([^;]+);/g)];
    expect(transitions.length).toBeGreaterThan(0);
    for (const match of transitions) {
      const value = (match[1] ?? "").replace(/\s+/g, " ").trim();
      expect(value).toMatch(/^(transform|opacity|none)\b/);
      expect(value).not.toMatch(
        /\b(?:background|border|color|box-shadow|filter|width|height|top|left|all)\b/,
      );
    }
    expect(stage3).not.toMatch(/animation\s*:[^;{}]*(?:filter|box-shadow)/);
    expect(stage3).toContain("min-width: 2.75rem;");
    expect(stage3).toContain("min-height: 2.75rem;");
    expect(
      css.split("@media (orientation: landscape) and (max-height: 520px) {")
        .length - 1,
    ).toBe(2);
  });

  it("документация этапа 3: travel.md, README, journal, menu, game, refs", () => {
    for (const phrase of [
      "# Карта путешествий (этап 3)",
      "RTS-слой «Передышка»",
      "HoMM III–V",
      "псевдо-3D",
      "projectTravelPoint",
      "TravelLandmark",
      "TravelHeroToken",
      "TravelGround",
      "TravelResourceIcon",
      "travel-tooltip",
      "Передышка у дороги",
      "breathers",
      "Ковен Природы",
      "Кланы Ночи",
      "Инквизиция",
      "Древнему проклятию",
      "Тёмного купца",
      "шаблон героев",
      "21 узел",
      "organicBlobPath",
      "PARTICLE_BUDGET",
      "travel-minimap",
      "travel-node__ring",
      "travel-node__fog-puff",
      "travel-node__landmark--far",
      "travel-road__bank",
      "travel-road__lights",
      "travelNodeDistance",
      "preventDefault",
      "Тёмный лес",
      "Готический город",
      "Перевал",
      "Руины",
      "туман войны",
      "свечи",
      "провизия",
      "**Лес**",
      "**Кровь**",
      "Кровавый обет",
      "Тёмная эссенция",
      "Древесный сок",
      "золото",
      "game1.travel",
      "game1.menu-profile",
      "GameSetup.upgrades",
      "Unit.bonus",
      "prefers-reduced-motion: reduce",
      "915×411",
      "tests/travel-stage3.test.ts",
    ]) {
      expect(travelDoc, phrase).toContain(phrase);
    }
    expect(read("docs/README.md")).toContain("[travel.md](travel.md)");
    expect(read("docs/README.md")).toContain("⚖️ travel-stage3");
    expect(read("docs/README.md")).toContain("⚖️ travel-stage3-iteration2");
    expect(read("docs/journal.md")).toContain("⚖️ travel-stage3");
    expect(read("docs/journal.md")).toContain("⚖️ travel-stage3-iteration2");
    expect(read("docs/journal.md")).toContain("⚖️ travel-stage3-homm-map");
    expect(read("docs/journal.md")).toContain("по шаблоном героев");
    expect(read("docs/menu.md")).toContain("[travel.md](travel.md)");
    expect(read("docs/menu.md")).toContain("TravelMap");
    expect(read("docs/game.md")).toContain("[travel.md](travel.md)");
    expect(read("docs/refs.md")).toContain("RTS-карта путешествий");
    expect(read("docs/refs.md")).toContain("Fog of war");
    expect(read("docs/refs.md")).toContain("Isometric projection");
    expect(read("docs/refs.md")).toContain("Tooltip Pattern");
  });
});
