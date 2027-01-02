import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  CARDS,
  TOKEN_CARDS,
  defaultDeckIds,
  deckProblem,
} from "../src/game/cards";
import {
  CARD_PARAMS,
  CARD_RARITY_NAMES,
  CARD_SCHOOLS,
  CARD_TYPE_NAMES,
  SCHOOL_NAMES,
  battleCardParams,
} from "../src/game/bosses";
import {
  DEFAULT_MENU_PROFILE,
  MENU_NEWS,
  MENU_PATCH_VERSION,
  MENU_STYLES,
  type MenuProfile,
} from "../src/game/menu-profile";
import { TRAVEL_MARKET_ITEMS, TRAVEL_MAX_UPGRADE } from "../src/game/travel";
import {
  COLLECTION_STORAGE_KEY,
  DEFAULT_COLLECTION,
  ECONOMY_BOOSTERS,
  ECONOMY_COSMETICS,
  ECONOMY_FRAME_NAMES,
  ECONOMY_MODIFIERS,
  SELL_ESSENCE_BY_RARITY,
  SHOP_PRICE_BY_RARITY,
  SHOP_REFRESH_GOLD,
  SHOP_SLOT_COUNT,
  buyBooster,
  buyCosmetic,
  buyShopSlot,
  canRollUpgradeRisk,
  collectionBattleBonuses,
  effectiveCardParams,
  equipCosmetic,
  frameForCard,
  generateShopState,
  getCardUpgrade,
  getCollectionServerSnapshot,
  getCollectionSnapshot,
  installModifier,
  mergeBattleUpgrades,
  readCollection,
  refreshShop,
  refreshShopForProgress,
  resetCollectionState,
  rollUpgradeRisk,
  sanitizeCollection,
  saveCollection,
  sellCard,
  subscribeCollection,
  tradeCards,
  upgradeCard,
  upgradeEssenceCost,
  type EconomyCollection,
} from "../src/game/economy";

const root = process.cwd();
const read = (relativePath: string) =>
  readFileSync(join(root, relativePath), "utf8");
const css = read("src/app/globals.css");

function profile(patch: Partial<MenuProfile> = {}): MenuProfile {
  return {
    ...DEFAULT_MENU_PROFILE,
    gold: 500,
    essence: 10,
    ...patch,
  };
}

function fresh(): EconomyCollection {
  return structuredClone(DEFAULT_COLLECTION);
}

function seededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function setOwned(
  collection: EconomyCollection,
  cardId: string,
  count: number,
): EconomyCollection {
  return {
    ...collection,
    owned: { ...collection.owned, [cardId]: count },
  };
}

function setEssence(profileValue: MenuProfile, essence: number): MenuProfile {
  return { ...profileValue, essence };
}

const FOREST = "natures-prophet";
const NIGHT = "crystal-maiden";
const GAMBLE = "kunkka";

describe("этап 4: каталог, стартовая коллекция и параметры карт", () => {
  it("каталог сохраняет 61 карту, токены, типы/редкости и стили Лес/Ночь/Ставка", () => {
    expect(CARDS).toHaveLength(61);
    expect(TOKEN_CARDS.length).toBeGreaterThan(0);
    expect(Object.keys(CARD_PARAMS).length).toBeGreaterThanOrEqual(61);
    expect(MENU_STYLES.map((item) => item.id)).toEqual([
      "forest",
      "night",
      "gamble",
    ]);
    expect(SCHOOL_NAMES).toEqual({
      forest: "Лес",
      night: "Ночь",
      gamble: "Ставка",
    });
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
    expect(CARD_SCHOOLS[FOREST]).toBe("forest");
    expect(CARD_SCHOOLS[NIGHT]).toBe("night");
    expect(CARD_SCHOOLS[GAMBLE]).toBe("gamble");
    for (const card of CARDS) {
      const params = CARD_PARAMS[card.id];
      expect(params, card.id).toBeTruthy();
      expect(params.cost).toBeGreaterThanOrEqual(0);
      expect(["creature", "spell", "artifact", "trap"]).toContain(params.type);
      expect(["common", "rare", "epic", "legendary"]).toContain(params.rarity);
      expect(typeof params.attack).toBe("number");
      expect(typeof params.health).toBe("number");
      expect(typeof params.armor).toBe("number");
      expect(typeof params.speed).toBe("number");
    }
    expect(defaultDeckIds("radiant").length).toBeGreaterThan(0);
    expect(deckProblem("radiant", defaultDeckIds("radiant"))).toBeNull();
  });

  it("стартовая коллекция: все 61 карта по одной, I уровень, пустая косметика, 8 слотов", () => {
    const collection = fresh();
    expect(COLLECTION_STORAGE_KEY).toBe("game1.collection");
    expect(Object.keys(collection.owned)).toHaveLength(CARDS.length);
    for (const card of CARDS) {
      expect(collection.owned[card.id]).toBe(1);
      expect(collection.upgrades[card.id]).toEqual({
        level: 1,
        path: null,
        modifiers: [],
        risk: "none",
      });
    }
    expect(collection.cosmetics).toEqual([]);
    expect(collection.equippedCosmetic).toBeNull();
    expect(SHOP_SLOT_COUNT).toBe(8);
    expect(collection.shop.slots).toHaveLength(8);
    expect(new Set(collection.shop.slots.map((slot) => slot.cardId)).size).toBe(
      8,
    );
    for (const slot of collection.shop.slots) {
      expect(slot.price).toBe(SHOP_PRICE_BY_RARITY[slot.rarity]);
      expect(slot.sold).toBe(false);
      expect(battleCardParams(slot.cardId).rarity).toBe(slot.rarity);
    }
  });

  it("базовые effectiveCardParams совпадают с battleCardParams", () => {
    for (const id of [FOREST, NIGHT, GAMBLE, "radiant-frost"]) {
      expect(effectiveCardParams(id, getCardUpgrade(fresh(), id))).toEqual(
        battleCardParams(id),
      );
    }
  });

  it("sanitizeCollection чистит мусор, неизвестные id, отрицательные значения и чужие модификаторы", () => {
    expect(sanitizeCollection(null)).toEqual(DEFAULT_COLLECTION);
    expect(sanitizeCollection("мусор")).toEqual(DEFAULT_COLLECTION);

    const cleaned = sanitizeCollection({
      owned: {
        [FOREST]: -3,
        [NIGHT]: 250,
        [GAMBLE]: 2.7,
        unknown: 99,
      },
      upgrades: {
        [FOREST]: {
          level: 7,
          path: "power",
          modifiers: ["poison-hit", "poison-hit", "fake", "cursed"],
          risk: "ascended",
        },
        [NIGHT]: {
          level: 2,
          path: "cost",
          modifiers: ["bark-plate"],
          risk: "fractured",
        },
        [GAMBLE]: {
          level: 3,
          path: "cost",
          modifiers: ["double-wager"],
          risk: "ascended",
        },
        unknown: { level: 3, path: "power" },
      },
      cosmetics: ["gilded-edge", "fake", "gilded-edge", "moss-table"],
      equippedCosmetic: "brass-dice",
      shop: { seed: -5, rotation: -2, slots: [] },
    });
    expect(cleaned.owned[FOREST]).toBe(0);
    expect(cleaned.owned[NIGHT]).toBe(99);
    expect(cleaned.owned[GAMBLE]).toBe(3);
    expect(cleaned.owned.unknown).toBeUndefined();
    expect(cleaned.upgrades[FOREST]).toEqual({
      level: 3,
      path: "power",
      modifiers: ["poison-hit", "cursed"],
      risk: "none",
    });
    expect(cleaned.upgrades[NIGHT]).toEqual({
      level: 2,
      path: null,
      modifiers: ["bark-plate"],
      risk: "none",
    });
    expect(cleaned.upgrades[GAMBLE]).toEqual({
      level: 3,
      path: "cost",
      modifiers: ["double-wager"],
      risk: "ascended",
    });
    expect(cleaned.upgrades.unknown).toBeUndefined();
    expect(cleaned.cosmetics).toEqual(["gilded-edge", "moss-table"]);
    expect(cleaned.equippedCosmetic).toBeNull();
    expect(cleaned.shop.slots).toHaveLength(8);
    expect(cleaned.shop.seed).toBeGreaterThanOrEqual(0);
    expect(cleaned.shop.rotation).toBe(0);

    const brokenShop = sanitizeCollection({
      shop: {
        seed: 7,
        rotation: 3,
        slots: [{ cardId: "unknown", price: 1, rarity: "common" }],
      },
    });
    expect(brokenShop.shop.slots).toHaveLength(8);
    expect(brokenShop.shop.rotation).toBe(3);
    expect(generateShopState(7, 3).slots).toEqual(brokenShop.shop.slots);
  });
});

describe("этап 4: магазин, обновление ассортимента и бустеры", () => {
  it("покупка слота: списывает золото, добавляет копию, помечает слот проданным", () => {
    const collection = fresh();
    const slot = collection.shop.slots[0];
    const poor = profile({ gold: slot.price - 1 });
    const denied = buyShopSlot(collection, poor, slot.index);
    expect(denied.ok).toBe(false);
    expect(denied.collection.shop.slots[0].sold).toBe(false);
    expect(denied.collection.owned[slot.cardId]).toBe(1);
    expect(denied.message).toContain("золота");

    const rich = profile({ gold: slot.price + 5 });
    const bought = buyShopSlot(collection, rich, slot.index);
    expect(bought.ok).toBe(true);
    expect(bought.profile.gold).toBe(5);
    expect(bought.collection.owned[slot.cardId]).toBe(2);
    expect(bought.collection.shop.slots[0].sold).toBe(true);
    expect(bought.collection.shop.slots[1].sold).toBe(false);
    expect(collection.shop.slots[0].sold).toBe(false);

    const again = buyShopSlot(bought.collection, bought.profile, slot.index);
    expect(again.ok).toBe(false);
    expect(again.message).toContain("продан");

    const missing = buyShopSlot(collection, rich, 99);
    expect(missing.ok).toBe(false);
  });

  it("платное обновление стоит 15 золота, бесплатное — не трогает кошелёк, проданные слоты сбрасываются", () => {
    expect(SHOP_REFRESH_GOLD).toBe(15);
    const collection = fresh();
    const slot = collection.shop.slots[0];
    const bought = buyShopSlot(collection, profile({ gold: 300 }), slot.index);
    expect(bought.ok).toBe(true);

    const poor = refreshShop(bought.collection, profile({ gold: 14 }));
    expect(poor.ok).toBe(false);
    expect(poor.collection.shop.rotation).toBe(0);

    const paid = refreshShop(bought.collection, profile({ gold: 40 }));
    expect(paid.ok).toBe(true);
    expect(paid.profile.gold).toBe(25);
    expect(paid.collection.shop.slots[0].sold).toBe(false);
    expect(paid.collection.shop.rotation).toBe(1);
    expect(paid.collection.shop.slots).toHaveLength(8);
    expect(paid.collection.shop.slots.every((item) => !item.sold)).toBe(true);
    expect(paid.collection.shop.slots).not.toEqual(collection.shop.slots);

    const free = refreshShop(paid.collection, paid.profile, true);
    expect(free.ok).toBe(true);
    expect(free.profile.gold).toBe(paid.profile.gold);
    expect(free.collection.shop.rotation).toBe(2);
    expect(free.collection.shop.slots.every((item) => !item.sold)).toBe(true);

    const freshRotation = refreshShop(bought.collection, profile({ gold: 40 }));
    expect(freshRotation.collection.shop.slots).toEqual(
      paid.collection.shop.slots,
    );
  });

  it("два бустера: цены, 5 карт, гарантия редкой/эпической и детерминизм", () => {
    expect(ECONOMY_BOOSTERS.map((item) => item.id)).toEqual([
      "wanderer",
      "night",
    ]);
    expect(ECONOMY_BOOSTERS.map((item) => item.price)).toEqual([50, 90]);
    expect(ECONOMY_BOOSTERS.every((item) => item.cards === 5)).toBe(true);

    const collection = fresh();
    const poor = buyBooster(collection, profile({ gold: 49 }), "wanderer");
    expect(poor.ok).toBe(false);
    expect(poor.profile.gold).toBe(49);

    const wanderer = buyBooster(
      collection,
      profile({ gold: 200 }),
      "wanderer",
      seededRng(101),
    );
    expect(wanderer.ok).toBe(true);
    expect(wanderer.profile.gold).toBe(150);
    expect(wanderer.cards).toHaveLength(5);
    expect(
      wanderer.cards!.some((id) => battleCardParams(id).rarity !== "common"),
    ).toBe(true);

    const night = buyBooster(
      collection,
      profile({ gold: 200 }),
      "night",
      seededRng(202),
    );
    expect(night.ok).toBe(true);
    expect(night.profile.gold).toBe(110);
    expect(night.cards).toHaveLength(5);
    expect(
      night.cards!.some((id) => {
        const rarity = battleCardParams(id).rarity;
        return rarity === "epic" || rarity === "legendary";
      }),
    ).toBe(true);

    for (let seed = 0; seed < 30; seed += 1) {
      const pack = buyBooster(
        collection,
        profile({ gold: 200 }),
        "night",
        seededRng(seed),
      );
      expect(pack.cards).toHaveLength(5);
      expect(
        pack.cards!.some((id) => {
          const rarity = battleCardParams(id).rarity;
          return rarity === "epic" || rarity === "legendary";
        }),
      ).toBe(true);
    }

    const deterministicA = buyBooster(
      collection,
      profile({ gold: 200 }),
      "wanderer",
      seededRng(55),
    );
    const deterministicB = buyBooster(
      collection,
      profile({ gold: 200 }),
      "wanderer",
      seededRng(55),
    );
    expect(deterministicA.cards).toEqual(deterministicB.cards);
    expect(deterministicA.collection).toEqual(deterministicB.collection);

    const forcedGuarantee = buyBooster(
      collection,
      profile({ gold: 200 }),
      "night",
      () => 0.999999,
    );
    expect(forcedGuarantee.ok).toBe(true);
    expect(
      forcedGuarantee.cards!.some((id) => {
        const rarity = battleCardParams(id).rarity;
        return rarity === "epic" || rarity === "legendary";
      }),
    ).toBe(true);
    for (const cardId of forcedGuarantee.cards!) {
      expect(forcedGuarantee.collection.owned[cardId]).toBeGreaterThanOrEqual(
        2,
      );
    }

    const unknown = buyBooster(
      collection,
      profile({ gold: 200 }),
      "unknown" as never,
    );
    expect(unknown.ok).toBe(false);
  });

  it("косметика покупается за золото, надевается/снимается и не покупается дважды", () => {
    expect(ECONOMY_COSMETICS).toHaveLength(3);
    const collection = fresh();
    const item = ECONOMY_COSMETICS[0];
    const poor = buyCosmetic(
      collection,
      profile({ gold: item.price - 1 }),
      item.id,
    );
    expect(poor.ok).toBe(false);
    const bought = buyCosmetic(
      collection,
      profile({ gold: item.price + 10 }),
      item.id,
    );
    expect(bought.ok).toBe(true);
    expect(bought.profile.gold).toBe(10);
    expect(bought.collection.cosmetics).toContain(item.id);
    expect(bought.collection.equippedCosmetic).toBe(item.id);

    const duplicate = buyCosmetic(
      bought.collection,
      profile({ gold: 999 }),
      item.id,
    );
    expect(duplicate.ok).toBe(false);
    expect(duplicate.message).toContain("куплена");

    const second = ECONOMY_COSMETICS[1];
    const boughtSecond = buyCosmetic(
      bought.collection,
      profile({ gold: 999 }),
      second.id,
    );
    expect(boughtSecond.ok).toBe(true);
    const equipped = equipCosmetic(
      boughtSecond.collection,
      boughtSecond.profile,
      second.id,
    );
    expect(equipped.ok).toBe(true);
    expect(equipped.collection.equippedCosmetic).toBe(second.id);
    const unequipped = equipCosmetic(
      equipped.collection,
      equipped.profile,
      null,
    );
    expect(unequipped.ok).toBe(true);
    expect(unequipped.collection.equippedCosmetic).toBeNull();
    const unowned = equipCosmetic(collection, profile(), item.id);
    expect(unowned.ok).toBe(false);
    const unknown = equipCosmetic(collection, profile(), "fake" as never);
    expect(unknown.ok).toBe(false);
  });
});

describe("этап 4: продажа дубликатов и «Сделка с торговцем»", () => {
  it("продажа даёт эссенцию по редкости и запрещает продавать последний экземпляр", () => {
    expect(SELL_ESSENCE_BY_RARITY).toEqual({
      common: 1,
      rare: 2,
      epic: 4,
      legendary: 7,
    });
    const byRarity = new Map<string, string>();
    for (const card of CARDS) {
      const rarity = battleCardParams(card.id).rarity;
      if (!byRarity.has(rarity)) byRarity.set(rarity, card.id);
    }
    for (const rarity of ["common", "rare", "epic", "legendary"] as const) {
      const cardId = byRarity.get(rarity)!;
      const collection = setOwned(fresh(), cardId, 2);
      const sold = sellCard(collection, profile({ essence: 3 }), cardId);
      expect(sold.ok, rarity).toBe(true);
      expect(sold.collection.owned[cardId]).toBe(1);
      expect(sold.profile.essence).toBe(3 + SELL_ESSENCE_BY_RARITY[rarity]);
      const last = sellCard(sold.collection, sold.profile, cardId);
      expect(last.ok).toBe(false);
      expect(last.message).toContain("Последний экземпляр");
    }
    const unknown = sellCard(fresh(), profile(), "unknown");
    expect(unknown.ok).toBe(false);
  });

  it("сделка: 2 одинаковые карты → 1 карта другой редкости; та же редкость и нехватка копий запрещены", () => {
    const source = FOREST;
    const sourceRarity = battleCardParams(source).rarity;
    const target = CARDS.find(
      (card) => battleCardParams(card.id).rarity !== sourceRarity,
    )!.id;
    const initial = setOwned(fresh(), source, 2);
    initial.upgrades[source] = {
      level: 2,
      path: null,
      modifiers: ["poison-hit"],
      risk: "none",
    };
    const targetBefore = initial.owned[target] ?? 0;
    const traded = tradeCards(initial, profile(), source, target);
    expect(traded.ok).toBe(true);
    expect(traded.collection.owned[source]).toBe(0);
    expect(traded.collection.upgrades[source]).toBeUndefined();
    expect(traded.collection.owned[target]).toBe(targetBefore + 1);
    expect(traded.collection.owned[source]).toBeGreaterThanOrEqual(0);

    const keptUpgrade = setOwned(fresh(), source, 3);
    keptUpgrade.upgrades[source] = {
      level: 2,
      path: null,
      modifiers: [],
      risk: "none",
    };
    const tradedKept = tradeCards(keptUpgrade, profile(), source, target);
    expect(tradedKept.ok).toBe(true);
    expect(tradedKept.collection.owned[source]).toBe(1);
    expect(tradedKept.collection.upgrades[source]?.level).toBe(2);

    const notEnough = tradeCards(fresh(), profile(), source, target);
    expect(notEnough.ok).toBe(false);
    expect(notEnough.message).toContain("2 одинаковые");

    const sameRarity = CARDS.find(
      (card) =>
        card.id !== source && battleCardParams(card.id).rarity === sourceRarity,
    )!.id;
    const same = tradeCards(
      setOwned(fresh(), source, 2),
      profile(),
      source,
      sameRarity,
    );
    expect(same.ok).toBe(false);
    expect(same.message).toContain("другой редкости");

    const unknown = tradeCards(
      setOwned(fresh(), source, 2),
      profile(),
      source,
      "unknown",
    );
    expect(unknown.ok).toBe(false);
  });
});

describe("этап 4: улучшения I → II → III, крафт, модификаторы и риск", () => {
  it("I → II: 2 одинаковые карты + 2 эссенции, дубликат списывается, +1 атака и здоровье", () => {
    expect(upgradeEssenceCost(1)).toBe(2);
    expect(upgradeEssenceCost(2)).toBe(4);
    expect(upgradeEssenceCost(3)).toBe(0);
    const base = battleCardParams(FOREST);
    const collection = setOwned(fresh(), FOREST, 2);

    const noEssence = upgradeCard(collection, profile({ essence: 1 }), FOREST);
    expect(noEssence.ok).toBe(false);
    expect(noEssence.collection.owned[FOREST]).toBe(2);
    expect(noEssence.profile.essence).toBe(1);

    const noDuplicate = upgradeCard(fresh(), profile({ essence: 10 }), FOREST);
    expect(noDuplicate.ok).toBe(false);

    const upgraded = upgradeCard(collection, profile({ essence: 2 }), FOREST);
    expect(upgraded.ok).toBe(true);
    expect(upgraded.profile.essence).toBe(0);
    expect(upgraded.collection.owned[FOREST]).toBe(1);
    expect(getCardUpgrade(upgraded.collection, FOREST)).toEqual({
      level: 2,
      path: null,
      modifiers: [],
      risk: "none",
    });
    const effective = effectiveCardParams(
      FOREST,
      getCardUpgrade(upgraded.collection, FOREST),
    );
    expect(effective.attack).toBe(base.attack + 1);
    expect(effective.health).toBe(base.health + 1);
    expect(effective.cost).toBe(base.cost);
    expect(
      frameForCard(FOREST, getCardUpgrade(upgraded.collection, FOREST)),
    ).toBe("jade");
    expect(
      frameForCard(NIGHT, getCardUpgrade(upgraded.collection, FOREST)),
    ).toBe("gold");
  });

  it("II → III: путь силы даёт +2 атака/здоровье, путь стоимости снижает стоимость на 1 (не ниже 0)", () => {
    const base = battleCardParams(GAMBLE);
    let collection = setOwned(fresh(), GAMBLE, 2);
    const upgraded = upgradeCard(collection, profile({ essence: 2 }), GAMBLE);
    expect(upgraded.ok).toBe(true);
    collection = setOwned(upgraded.collection, GAMBLE, 2);
    const power = upgradeCard(
      collection,
      profile({ essence: 4 }),
      GAMBLE,
      "power",
    );
    expect(power.ok).toBe(true);
    expect(power.profile.essence).toBe(0);
    expect(power.collection.owned[GAMBLE]).toBe(1);
    expect(getCardUpgrade(power.collection, GAMBLE)).toEqual({
      level: 3,
      path: "power",
      modifiers: [],
      risk: "none",
    });
    const powerParams = effectiveCardParams(
      GAMBLE,
      getCardUpgrade(power.collection, GAMBLE),
    );
    expect(powerParams.attack).toBe(base.attack + 2);
    expect(powerParams.health).toBe(base.health + 2);
    expect(powerParams.cost).toBe(base.cost);
    expect(frameForCard(GAMBLE, getCardUpgrade(power.collection, GAMBLE))).toBe(
      "dark-crystal",
    );

    const cost = upgradeCard(
      collection,
      profile({ essence: 4 }),
      GAMBLE,
      "cost",
    );
    expect(cost.ok).toBe(true);
    expect(getCardUpgrade(cost.collection, GAMBLE).path).toBe("cost");
    const costParams = effectiveCardParams(
      GAMBLE,
      getCardUpgrade(cost.collection, GAMBLE),
    );
    expect(costParams.cost).toBe(Math.max(0, base.cost - 1));
    expect(costParams.attack).toBe(base.attack + 1);
    expect(costParams.health).toBe(base.health + 1);

    const maxed = upgradeCard(
      setOwned(cost.collection, GAMBLE, 5),
      profile({ essence: 100 }),
      GAMBLE,
    );
    expect(maxed.ok).toBe(false);
    expect(maxed.message).toContain("III");

    const oneCostCard = CARDS.find(
      (card) => card.kind === "hero" && battleCardParams(card.id).cost === 1,
    );
    if (oneCostCard) {
      const cheap = effectiveCardParams(oneCostCard.id, {
        level: 3,
        path: "cost",
        modifiers: [],
        risk: "none",
      });
      expect(cheap.cost).toBe(0);
    }
    const forestCost = effectiveCardParams(FOREST, {
      level: 3,
      path: "cost",
      modifiers: [],
      risk: "none",
    });
    expect(forestCost.cost).toBe(
      Math.max(0, battleCardParams(FOREST).cost - 1),
    );
  });

  it("модификаторы ставятся на II уровне за эссенцию и складываются в effectiveCardParams", () => {
    expect(ECONOMY_MODIFIERS.map((item) => item.id)).toEqual([
      "poison-hit",
      "double-wager",
      "cursed",
      "bark-plate",
    ]);
    expect(ECONOMY_MODIFIERS.map((item) => item.name)).toEqual([
      "Ядовитый удар",
      "Двойная ставка",
      "Проклятый",
      "Древесный панцирь",
    ]);
    const base = battleCardParams(NIGHT);
    let collection = fresh();
    const early = installModifier(collection, profile(), NIGHT, "poison-hit");
    expect(early.ok).toBe(false);

    collection = setOwned(collection, NIGHT, 2);
    const upgraded = upgradeCard(collection, profile({ essence: 2 }), NIGHT);
    expect(upgraded.ok).toBe(true);
    collection = upgraded.collection;
    const rich = profile({ essence: 4 });

    const noEssence = installModifier(
      collection,
      setEssence(rich, 0),
      NIGHT,
      "poison-hit",
    );
    expect(noEssence.ok).toBe(false);

    let current = collection;
    let currentProfile = rich;
    for (const modifier of ECONOMY_MODIFIERS) {
      const applied = installModifier(
        current,
        currentProfile,
        NIGHT,
        modifier.id,
      );
      expect(applied.ok, modifier.id).toBe(true);
      expect(applied.profile.essence).toBe(currentProfile.essence - 1);
      current = applied.collection;
      currentProfile = applied.profile;
    }
    expect(currentProfile.essence).toBe(0);
    expect(getCardUpgrade(current, NIGHT).modifiers).toEqual([
      "poison-hit",
      "double-wager",
      "cursed",
      "bark-plate",
    ]);
    const duplicate = installModifier(
      current,
      profile({ essence: 5 }),
      NIGHT,
      "cursed",
    );
    expect(duplicate.ok).toBe(false);

    const effective = effectiveCardParams(
      NIGHT,
      getCardUpgrade(current, NIGHT),
    );
    expect(effective.attack).toBe(base.attack + 1 + 1 + 1 + 2);
    expect(effective.health).toBe(base.health + 1 + 1 - 1);
    expect(effective.armor).toBe(base.armor + 2);
    expect(effective.speed).toBe(base.speed + 1);

    const cursedOnly = effectiveCardParams(NIGHT, {
      level: 2,
      path: null,
      modifiers: ["cursed"],
      risk: "none",
    });
    expect(cursedOnly.attack).toBe(base.attack + 1 + 2);
    expect(cursedOnly.health).toBe(Math.max(1, base.health + 1 - 1));
  });

  it("риск доступен только Ночи и Ставке на III уровне, даёт ascended сверх лимита или fractured −1", () => {
    const makeLevel3 = (cardId: string, path: "power" | "cost" = "power") => {
      let collection = setOwned(fresh(), cardId, 2);
      const second = upgradeCard(collection, profile({ essence: 2 }), cardId);
      expect(second.ok).toBe(true);
      collection = setOwned(second.collection, cardId, 2);
      const third = upgradeCard(
        collection,
        profile({ essence: 4 }),
        cardId,
        path,
      );
      expect(third.ok).toBe(true);
      return third.collection;
    };

    const forest = makeLevel3(FOREST);
    expect(canRollUpgradeRisk(forest, FOREST)).toBe(false);
    const forestRisk = rollUpgradeRisk(forest, profile(), FOREST, () => 0);
    expect(forestRisk.ok).toBe(false);
    expect(forestRisk.message).toContain("Ночи и Ставки");

    const nightCollection = makeLevel3(NIGHT);
    expect(canRollUpgradeRisk(nightCollection, NIGHT)).toBe(true);
    const nightBase = battleCardParams(NIGHT);
    const nightSuccess = rollUpgradeRisk(
      nightCollection,
      profile(),
      NIGHT,
      () => 0.1,
    );
    expect(nightSuccess.ok).toBe(true);
    expect(getCardUpgrade(nightSuccess.collection, NIGHT).risk).toBe(
      "ascended",
    );
    expect(canRollUpgradeRisk(nightSuccess.collection, NIGHT)).toBe(false);
    const ascended = effectiveCardParams(
      NIGHT,
      getCardUpgrade(nightSuccess.collection, NIGHT),
    );
    expect(ascended.attack).toBe(nightBase.attack + 3);
    expect(ascended.health).toBe(nightBase.health + 3);
    const secondRoll = rollUpgradeRisk(
      nightSuccess.collection,
      profile(),
      NIGHT,
      () => 0.1,
    );
    expect(secondRoll.ok).toBe(false);

    const nightFail = rollUpgradeRisk(
      nightCollection,
      profile(),
      NIGHT,
      () => 0.8,
    );
    expect(nightFail.ok).toBe(true);
    expect(getCardUpgrade(nightFail.collection, NIGHT).risk).toBe("fractured");
    const fractured = effectiveCardParams(
      NIGHT,
      getCardUpgrade(nightFail.collection, NIGHT),
    );
    expect(fractured.attack).toBe(nightBase.attack + 1);
    expect(fractured.health).toBe(nightBase.health + 1);

    const gambleCollection = makeLevel3(GAMBLE, "cost");
    expect(canRollUpgradeRisk(gambleCollection, GAMBLE)).toBe(true);
    const gambleSuccess = rollUpgradeRisk(
      gambleCollection,
      profile(),
      GAMBLE,
      () => 0.5,
    );
    expect(gambleSuccess.ok).toBe(true);
    expect(getCardUpgrade(gambleSuccess.collection, GAMBLE).risk).toBe(
      "ascended",
    );
    const gambleFail = rollUpgradeRisk(
      gambleCollection,
      profile(),
      GAMBLE,
      () => 0.7,
    );
    expect(gambleFail.ok).toBe(true);
    expect(getCardUpgrade(gambleFail.collection, GAMBLE).risk).toBe(
      "fractured",
    );

    const level2 = upgradeCard(
      setOwned(fresh(), NIGHT, 2),
      profile({ essence: 2 }),
      NIGHT,
    ).collection;
    expect(canRollUpgradeRisk(level2, NIGHT)).toBe(false);
    const early = rollUpgradeRisk(level2, profile(), NIGHT, () => 0);
    expect(early.ok).toBe(false);
    expect(early.message).toContain("III");
  });

  it("рамки: бронза → нефрит/золото → живой корень/тёмный кристалл", () => {
    expect(ECONOMY_FRAME_NAMES).toEqual({
      bronze: "Бронза",
      jade: "Нефрит",
      gold: "Золото",
      "living-root": "Живой корень",
      "dark-crystal": "Тёмный кристалл",
    });
    const level1 = {
      level: 1 as const,
      path: null,
      modifiers: [],
      risk: "none" as const,
    };
    expect(frameForCard(FOREST)).toBe("bronze");
    expect(frameForCard(NIGHT, level1)).toBe("bronze");
    for (const cardId of [FOREST, NIGHT, GAMBLE]) {
      expect(frameForCard(cardId, { ...level1, level: 2 }), cardId).toBe(
        cardId === FOREST ? "jade" : "gold",
      );
      expect(
        frameForCard(cardId, { ...level1, level: 3, path: "power" }),
        cardId,
      ).toBe(cardId === FOREST ? "living-root" : "dark-crystal");
    }
    expect(frameForCard(FOREST, { ...level1, level: 3, path: "cost" })).toBe(
      "living-root",
    );
  });
});

describe("этап 4: бонусы коллекции в GameSetup.upgrades и сохранность движка", () => {
  it("collectionBattleBonuses/mergeBattleUpgrades складывают бонусы похода и коллекции с лимитом 0…2", () => {
    const collection = fresh();
    collection.upgrades[FOREST] = {
      level: 3,
      path: "power",
      modifiers: [],
      risk: "none",
    };
    collection.upgrades[NIGHT] = {
      level: 3,
      path: "cost",
      modifiers: [],
      risk: "ascended",
    };
    collection.upgrades[GAMBLE] = {
      level: 2,
      path: null,
      modifiers: [],
      risk: "none",
    };
    collection.upgrades["drow-ranger"] = {
      level: 1,
      path: null,
      modifiers: [],
      risk: "none",
    };
    collection.upgrades.terrorblade = {
      level: 3,
      path: "power",
      modifiers: [],
      risk: "fractured",
    };

    const bonuses = collectionBattleBonuses(collection, [
      FOREST,
      NIGHT,
      GAMBLE,
      "drow-ranger",
      "terrorblade",
      "unknown",
    ]);
    expect(bonuses).toEqual({
      [FOREST]: 2,
      [NIGHT]: 2,
      [GAMBLE]: 1,
      terrorblade: 1,
    });

    const merged = mergeBattleUpgrades(
      { [FOREST]: 2, [GAMBLE]: 1, unknown: 5, broken: Number.NaN },
      collection,
      [FOREST, NIGHT, GAMBLE],
    );
    expect(merged).toEqual({
      [FOREST]: 2,
      [NIGHT]: 2,
      [GAMBLE]: 2,
    });

    const onlyCollection = mergeBattleUpgrades(undefined, collection, [
      FOREST,
      NIGHT,
    ]);
    expect(onlyCollection).toEqual({ [FOREST]: 2, [NIGHT]: 2 });

    const ascended = fresh();
    ascended.upgrades[FOREST] = {
      level: 3,
      path: "power",
      modifiers: [],
      risk: "ascended",
    };
    expect(mergeBattleUpgrades({ [FOREST]: 2 }, ascended, [FOREST])).toEqual({
      [FOREST]: 2,
    });
    expect(
      mergeBattleUpgrades({ [NIGHT]: 2 }, collection, [NIGHT])[NIGHT],
    ).toBe(2);
  });

  it("движок и контракты этапов 2–3 не изменены: закреплённые строки и каталог", () => {
    const engine = read("src/game/engine.ts");
    for (const phrase of [
      "export type BossState",
      "boss: BossState | null",
      "keyword?: BossKeyword",
      "upgrades?: Record<string, number>;",
      "bonus?: number;",
      "power: def.power + bonus,",
      "MAX_UPGRADE_BONUS = 2;",
    ]) {
      expect(engine, phrase).toContain(phrase);
    }
    expect(
      engine.match(/unit\.bonus \?\? 0/g)?.length ?? 0,
    ).toBeGreaterThanOrEqual(3);
    const travelSource = read("src/game/travel.ts");
    expect(travelSource).toContain("TRAVEL_MARKET_ITEMS");
    expect(travelSource).toContain("TRAVEL_MAX_UPGRADE = 2;");
    expect(TRAVEL_MARKET_ITEMS).toHaveLength(7);
    expect(TRAVEL_MAX_UPGRADE).toBe(2);
    expect(MENU_PATCH_VERSION).toBe("Этап 3 · Карта путешествий");
    expect(MENU_NEWS).toHaveLength(3);
    expect(MENU_NEWS[2].text).toContain("Передышка");
    expect(DEFAULT_MENU_PROFILE).toEqual({
      name: "Странник",
      level: 1,
      gold: 120,
      essence: 0,
      style: "forest",
      difficulty: "wanderer",
      seenPatch: "",
    });
  });

  it("коллекция не блокирует выбор карт в колоде: проданная карта всё ещё собирается в колоду", () => {
    const deck = defaultDeckIds("radiant");
    const cardId = deck.find((id) => CARDS.some((card) => card.id === id))!;
    const collection = setOwned(fresh(), cardId, 0);
    expect(collection.owned[cardId]).toBe(0);
    expect(deck).toContain(cardId);
    expect(deckProblem("radiant", deck)).toBeNull();
    expect(deck).toHaveLength(20);
  });
});

describe("этап 4: localStorage коллекции", () => {
  it("сохранение, подписка, снимки, повреждённый JSON, соседние вкладки и сброс", () => {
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
      resetCollectionState();
      expect(getCollectionServerSnapshot()).toEqual(DEFAULT_COLLECTION);
      const initial = getCollectionSnapshot();
      expect(initial).toEqual(DEFAULT_COLLECTION);
      expect(getCollectionSnapshot()).toBe(initial);
      expect(readCollection()).toEqual(DEFAULT_COLLECTION);

      let calls = 0;
      const unsubscribe = subscribeCollection(() => {
        calls += 1;
      });
      const updated = setOwned(fresh(), FOREST, 4);
      saveCollection(updated);
      expect(calls).toBe(1);
      expect(storage.get(COLLECTION_STORAGE_KEY)).toContain(FOREST);
      expect(getCollectionSnapshot().owned[FOREST]).toBe(4);
      expect(readCollection().owned[FOREST]).toBe(4);
      expect(getCollectionSnapshot()).not.toBe(initial);

      const storageListeners = listeners.get("storage") ?? new Set();
      expect(storageListeners.size).toBe(1);
      storage.set(COLLECTION_STORAGE_KEY, "{broken json");
      for (const listener of storageListeners) {
        listener({ key: COLLECTION_STORAGE_KEY });
      }
      expect(calls).toBe(2);
      expect(getCollectionSnapshot()).toEqual(DEFAULT_COLLECTION);
      expect(readCollection()).toEqual(DEFAULT_COLLECTION);

      storage.set(
        COLLECTION_STORAGE_KEY,
        JSON.stringify({ owned: { [FOREST]: 3 }, upgrades: {} }),
      );
      for (const listener of storageListeners) listener({ key: null });
      expect(getCollectionSnapshot().owned[FOREST]).toBe(3);
      expect(getCollectionSnapshot().upgrades[FOREST].level).toBe(1);

      const refreshed = refreshShopForProgress();
      expect(refreshed.shop.rotation).toBe(1);
      expect(readCollection().shop.rotation).toBe(1);
      expect(calls).toBe(4);

      unsubscribe();
      expect(storageListeners.size).toBe(0);
      saveCollection(updated);
      expect(calls).toBe(4);

      const reset = resetCollectionState();
      expect(reset).toEqual(DEFAULT_COLLECTION);
      expect(storage.has(COLLECTION_STORAGE_KEY)).toBe(false);
      expect(getCollectionSnapshot()).toEqual(DEFAULT_COLLECTION);
      expect(readCollection()).toEqual(DEFAULT_COLLECTION);
    } finally {
      (globalThis as { window?: unknown }).window = previousWindow;
      resetCollectionState();
    }
  });
});

describe("этап 4: интерфейс, документация и CSS", () => {
  it("MenuHome содержит EconomyShop, GameMenu — инструменты коллекции и торговца, GameBoard — бесплатное обновление", () => {
    const home = read("src/components/game/menu-home.tsx");
    expect(home).toContain('import { EconomyShop } from "./economy-shop";');
    expect(home).toContain(
      "<EconomyShop profile={profile} onProfileChange={onProfileChange} />",
    );
    expect(home).toContain("Магазин / Лавка");
    expect(home).not.toContain("заглушки слотов этапа 4");

    const menu = read("src/components/game/game-menu.tsx");
    expect(menu).toContain(
      'import { resetCollectionState } from "../../game/economy";',
    );
    expect(menu).toContain(
      'import { EconomyBookTools } from "./economy-collection";',
    );
    expect(menu).toContain(
      'import { TravelMerchantShop } from "./economy-shop";',
    );
    expect(menu).toContain("<EconomyBookTools");
    expect(menu).toContain("<TravelMerchantShop");
    expect(menu).toContain("resetCollectionState();");
    expect(menu).toContain("<TravelMap");
    expect(menu).not.toContain("collection.owned");
    expect(menu).not.toContain("owned[");
    const tabsMatch = menu.match(/const MENU_TABS[\s\S]*?\];/);
    expect(tabsMatch).not.toBeNull();
    expect(
      [...tabsMatch![0].matchAll(/label:\s*"([^"]+)"/g)].map(
        (match) => match[1],
      ),
    ).toEqual(["Колода", "Бестиарий", "Фракции", "Правила", "Настройки"]);

    const board = read("src/components/game/game-board.tsx");
    for (const phrase of [
      "mergeBattleUpgrades",
      "readCollection",
      "refreshShopForProgress",
      'if (!game || game.phase !== "gameOver") return;',
      "const upgrades = travel.upgrades;",
      "mergedUpgrades",
    ]) {
      expect(board, phrase).toContain(phrase);
    }

    const shop = read("src/components/game/economy-shop.tsx");
    for (const phrase of [
      "export function EconomyShop",
      "export function TravelMerchantShop",
      "city-market",
      "ruins-market",
      "Базар теней",
      "Лавка контрабандиста",
      'data-dialog="merchant-shop"',
      'role="dialog"',
      'aria-modal="true"',
      'event.key === "Escape"',
      "Карты",
      "Наборы",
      "Косметика",
      "Продажа",
      "Сделка",
      "Сделка с торговцем",
      "refreshShopForProgress",
    ]) {
      expect(shop, phrase).toContain(phrase);
    }

    const collectionUi = read("src/components/game/economy-collection.tsx");
    for (const phrase of [
      "export function EconomyBookTools",
      "Коллекция и улучшения",
      "frameForCard",
      "effectiveCardParams",
      "installModifier",
      "rollUpgradeRisk",
      'role="dialog"',
      'aria-modal="true"',
      'event.key === "Escape"',
      "Ступень",
      "Рамка",
      "Риск Ночи и Ставки",
    ]) {
      expect(collectionUi, phrase).toContain(phrase);
    }

    const economySource = read("src/game/economy.ts");
    for (const phrase of [
      'export const COLLECTION_STORAGE_KEY = "game1.collection";',
      "export const SHOP_SLOT_COUNT = 8;",
      "export const SHOP_REFRESH_GOLD = 15;",
      "export const SHOP_PRICE_BY_RARITY",
      "export function sanitizeCollection",
      "export function effectiveCardParams",
      "export function frameForCard",
      "export function rollUpgradeRisk",
      "export function refreshShopForProgress",
      "export function resetCollectionState",
      "window.localStorage.getItem",
      "window.localStorage.setItem",
      "window.localStorage.removeItem",
      "JSON.parse(raw)",
    ]) {
      expect(economySource, phrase).toContain(phrase);
    }
  });

  it("документация этапа 4: economy.md и обновлённые документы", () => {
    const economyDoc = read("docs/economy.md");
    for (const phrase of [
      "# Экономика и прокачка (этап 4)",
      "CARDS",
      "TOKEN_CARDS",
      "CARD_PARAMS",
      "Лес",
      "Ночь",
      "Ставка",
      "game1.collection",
      "Базар теней",
      "Лавка контрабандиста",
      "TRAVEL_MARKET_ITEMS",
      "8 слотов",
      "15 золота",
      "Набор странника",
      "Набор Ночи",
      "Косметика",
      "эссенцию",
      "Сделка с торговцем",
      "2 одинаковые карты",
      "I → II → III",
      "Ядовитый удар",
      "Двойная ставка",
      "Проклятый",
      "Древесный панцирь",
      "ascended",
      "fractured",
      "бронза",
      "нефрит",
      "золото",
      "живой корень",
      "тёмный кристалл",
      "GameSetup.upgrades",
      "EconomyShop",
      "EconomyBookTools",
      "MENU_TABS",
      "prefers-reduced-motion: reduce",
    ]) {
      expect(economyDoc, phrase).toContain(phrase);
    }
    const menuDoc = read("docs/menu.md");
    for (const phrase of [
      "плоский композит",
      "E039449B7AEE5A784BB439902F8C362B8F68E001E4FE25ACF24663959E014AC6",
      "tavern-crop.jpg",
      "public/logo/",
      "MenuHome",
      "TavernBackdrop",
      "game1.menu-profile",
      "prefers-reduced-motion: reduce",
      "economy.md",
    ]) {
      expect(menuDoc, phrase).toContain(phrase);
    }
    expect(menuDoc).not.toContain("заглушки слотов этапа 4");
    const travelDoc = read("docs/travel.md");
    for (const phrase of [
      "TRAVEL_MARKET_ITEMS",
      "21 узел",
      "Тёмная эссенция",
      "Базар теней",
      "Лавка контрабандиста",
      "TravelMerchantShop",
      "economy.md",
    ]) {
      expect(travelDoc, phrase).toContain(phrase);
    }
    const readme = read("docs/README.md");
    expect(readme).toContain("economy.md");
    expect(readme).toContain("economy-stage4");
    const journal = read("docs/journal.md");
    expect(journal).toContain("⚖️ economy-stage4");
    expect(journal).toContain("**Слова владельца.**");
    expect(journal.indexOf("⚖️ economy-stage4")).toBeLessThan(
      journal.indexOf("⚖️ field-card-size-restored"),
    );
    expect(read("docs/refs.md")).toContain("Crafting");
    expect(read("docs/game.md")).toContain("economy.md");
    expect(read("docs/battle.md")).toContain("effectiveCardParams");
  });

  it("CSS этапа 4: рамки, reduced motion, компакт, только transform/opacity и никаких запрещённых свойств", () => {
    const stage4Marker =
      "/* ---------- Экономика и прокачка (этап 4): магазин, коллекция, улучшения и рамки ---------- */";
    const start = css.indexOf(stage4Marker);
    expect(start).toBeGreaterThan(0);
    const end = css.indexOf("@media (prefers-reduced-motion: reduce) {", start);
    expect(end).toBeGreaterThan(start);
    const econCss = css.slice(start, end);
    for (const phrase of [
      ".econ-merchant-trigger",
      ".econ-overlay",
      ".econ-dialog",
      ".econ-dialog--merchant",
      ".econ-dialog--collection",
      ".econ-shop-grid",
      ".econ-tab",
      ".econ-btn",
      ".econ-booster",
      ".econ-cosmetic",
      ".econ-collection-grid",
      ".econ-col-card",
      ".econ-frame--bronze",
      ".econ-frame--jade",
      ".econ-frame--gold",
      ".econ-frame--living-root",
      ".econ-frame--dark-crystal",
      ".econ-book-trigger",
      "min-width: 2.75rem;",
      "min-height: 2.75rem;",
      "@media (orientation: landscape) and (max-height: 520px) and (min-width: 0px) {",
    ]) {
      expect(econCss, phrase).toContain(phrase);
    }
    for (const forbidden of [
      "filter:",
      "backdrop-filter",
      "100dvh",
      "order: -1;",
      "card-frame",
      "TODO",
      "FIXME",
      "HACK",
      "ВРЕМЕННО",
    ]) {
      expect(econCss).not.toContain(forbidden);
    }
    const transitions = [...econCss.matchAll(/transition\s*:\s*([^;]+);/g)];
    expect(transitions.length).toBeGreaterThan(0);
    for (const match of transitions) {
      const value = (match[1] ?? "").replace(/\s+/g, " ").trim();
      expect(value).toMatch(/^(transform|opacity|none)\b/);
      expect(value).not.toMatch(
        /\b(?:background|border|color|box-shadow|filter|width|height|top|left|all)\b/,
      );
    }
    const keyframes = [
      ...econCss.matchAll(
        /@keyframes\s+[\w-]+\s*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g,
      ),
    ];
    expect(keyframes.length).toBeGreaterThan(0);
    for (const frame of keyframes) {
      const properties = [...frame[0].matchAll(/([a-z-]+)\s*:/g)].map(
        (match) => match[1],
      );
      expect(properties.length).toBeGreaterThan(0);
      for (const property of properties) {
        expect(["transform", "opacity"]).toContain(property);
      }
    }
    expect(econCss).not.toMatch(/animation\s*:[^;{}]*(?:filter|box-shadow)/);
    expect(
      css.split("@media (orientation: landscape) and (max-height: 520px) {")
        .length - 1,
    ).toBe(2);
    const stage3Marker =
      "/* ---------- Карта путешествий (этап 3): RTS-слой «Передышка», узлы по шаблону героев ---------- */";
    const stage3Start = css.indexOf(stage3Marker);
    const stage3ReducedStart = css.indexOf(
      "@media (prefers-reduced-motion: reduce) {",
      start,
    );
    const stage3Reduced = css.slice(
      stage3ReducedStart,
      css.indexOf(
        "/* ---------- Замена карт перед первым боем: муллиган ---------- */",
        start,
      ),
    );
    expect(stage3Start).toBeGreaterThan(0);
    for (const selector of [
      ".travel-node__fog-puff",
      ".econ-merchant-trigger",
      ".econ-btn",
      ".econ-dialog__close",
      ".econ-slot",
    ]) {
      expect(stage3Reduced).toContain(selector);
    }
    expect(stage3Reduced).toContain("transition: none !important;");
    expect(stage3Reduced).toContain("animation: none !important;");
  });
});
