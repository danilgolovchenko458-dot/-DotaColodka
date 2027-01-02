import { CARDS, cardArt, zoomArt } from "./cards";
import {
  CARD_RARITY_NAMES,
  CARD_TYPE_NAMES,
  CARD_SCHOOLS,
  battleCardParams,
} from "./bosses";
import type {
  BattleCardParams,
  BattleCardType,
  BattleRarity,
  BossSchool,
} from "./bosses";
import type { MenuProfile } from "./menu-profile";

export const COLLECTION_STORAGE_KEY = "game1.collection";
export const SHOP_SLOT_COUNT = 8;
export const SHOP_REFRESH_GOLD = 15;
export const SHOP_BOOSTER_CARD_COUNT = 5;
export const ECONOMY_MAX_COPIES = 99;
export const DEFAULT_SHOP_SEED = 20261230;

export type EconomyModifierId =
  "poison-hit" | "double-wager" | "cursed" | "bark-plate";

export type EconomyModifierInfo = {
  id: EconomyModifierId;
  name: string;
  school: BossSchool;
  costEssence: number;
  text: string;
};

export const ECONOMY_MODIFIERS: readonly EconomyModifierInfo[] = [
  {
    id: "poison-hit",
    name: "Ядовитый удар",
    school: "forest",
    costEssence: 1,
    text: "+1 к атаке: яд добивает раненых.",
  },
  {
    id: "double-wager",
    name: "Двойная ставка",
    school: "gamble",
    costEssence: 1,
    text: "+1 к атаке и +1 к скорости.",
  },
  {
    id: "cursed",
    name: "Проклятый",
    school: "night",
    costEssence: 1,
    text: "+2 к атаке, но −1 к здоровью (не ниже 1).",
  },
  {
    id: "bark-plate",
    name: "Древесный панцирь",
    school: "forest",
    costEssence: 1,
    text: "+1 к здоровью и +2 к броне.",
  },
];

export type EconomyCosmeticId = "gilded-edge" | "moss-table" | "brass-dice";

export type EconomyCosmeticInfo = {
  id: EconomyCosmeticId;
  name: string;
  price: number;
  text: string;
};

export const ECONOMY_COSMETICS: readonly EconomyCosmeticInfo[] = [
  {
    id: "gilded-edge",
    name: "Золочёная кромка",
    price: 60,
    text: "Золотая отделка карт в коллекции.",
  },
  {
    id: "moss-table",
    name: "Мшистый стол",
    price: 45,
    text: "Зелёный мох и тёмное дерево на столе.",
  },
  {
    id: "brass-dice",
    name: "Латунные кости",
    price: 50,
    text: "Латунные кости Тёмного купца для ставок.",
  },
];

export type EconomyBoosterId = "wanderer" | "night";

export type EconomyBoosterInfo = {
  id: EconomyBoosterId;
  name: string;
  price: number;
  cards: number;
  guarantee: BattleRarity;
  text: string;
};

export const ECONOMY_BOOSTERS: readonly EconomyBoosterInfo[] = [
  {
    id: "wanderer",
    name: "Набор странника",
    price: 50,
    cards: SHOP_BOOSTER_CARD_COUNT,
    guarantee: "rare",
    text: "5 карт, среди которых гарантированно есть редкая или выше.",
  },
  {
    id: "night",
    name: "Набор Ночи",
    price: 90,
    cards: SHOP_BOOSTER_CARD_COUNT,
    guarantee: "epic",
    text: "5 карт, среди которых гарантированно есть эпическая или легендарная.",
  },
];

export const SHOP_PRICE_BY_RARITY: Record<BattleRarity, number> = {
  common: 20,
  rare: 40,
  epic: 75,
  legendary: 130,
};

export const SELL_ESSENCE_BY_RARITY: Record<BattleRarity, number> = {
  common: 1,
  rare: 2,
  epic: 4,
  legendary: 7,
};

export const UPGRADE_ESSENCE_BY_LEVEL: Record<1 | 2, number> = {
  1: 2,
  2: 4,
};

export type EconomyUpgradePath = "power" | "cost";
export type EconomyRiskState = "none" | "ascended" | "fractured";
export type EconomyUpgradeLevel = 1 | 2 | 3;

export type EconomyCardUpgrade = {
  level: EconomyUpgradeLevel;
  path: EconomyUpgradePath | null;
  modifiers: EconomyModifierId[];
  risk: EconomyRiskState;
};

export type EconomyShopSlot = {
  index: number;
  cardId: string;
  price: number;
  rarity: BattleRarity;
  sold: boolean;
};

export type EconomyShopState = {
  seed: number;
  rotation: number;
  slots: EconomyShopSlot[];
};

export type EconomyCollection = {
  version: 1;
  owned: Record<string, number>;
  upgrades: Record<string, EconomyCardUpgrade>;
  cosmetics: EconomyCosmeticId[];
  equippedCosmetic: EconomyCosmeticId | null;
  shop: EconomyShopState;
};

export type EconomyActionResult = {
  collection: EconomyCollection;
  profile: MenuProfile;
  ok: boolean;
  message: string;
  cards?: string[];
};

export type EconomyFrame =
  "bronze" | "jade" | "gold" | "living-root" | "dark-crystal";

export const ECONOMY_FRAME_NAMES: Record<EconomyFrame, string> = {
  bronze: "Бронза",
  jade: "Нефрит",
  gold: "Золото",
  "living-root": "Живой корень",
  "dark-crystal": "Тёмный кристалл",
};

export const ECONOMY_LEVEL_ROMAN: Record<EconomyUpgradeLevel, string> = {
  1: "I",
  2: "II",
  3: "III",
};

const CARD_IDS = new Set(CARDS.map((card) => card.id));
const CARD_DEFS = new Map(CARDS.map((card) => [card.id, card]));
const MODIFIER_IDS = new Set(ECONOMY_MODIFIERS.map((modifier) => modifier.id));
const COSMETIC_IDS = new Set(ECONOMY_COSMETICS.map((item) => item.id));
const BOOSTER_IDS = new Set(ECONOMY_BOOSTERS.map((item) => item.id));

export function isKnownCard(cardId: string): boolean {
  return CARD_IDS.has(cardId);
}

export function cardName(cardId: string): string {
  return CARD_DEFS.get(cardId)?.name ?? cardId;
}

export function economyCardArt(cardId: string): string | null {
  const card = CARD_DEFS.get(cardId);
  if (!card) return null;
  if (card.kind === "hero") return cardArt(cardId);
  return zoomArt(cardId) ?? null;
}

export function cardRarity(cardId: string): BattleRarity {
  return battleCardParams(cardId).rarity;
}

export function cardSchool(cardId: string): BossSchool | null {
  return CARD_SCHOOLS[cardId] ?? null;
}

export function cardType(cardId: string): BattleCardType {
  return battleCardParams(cardId).type;
}

export function cardTypeName(cardId: string): string {
  return CARD_TYPE_NAMES[cardType(cardId)];
}

export function cardRarityName(cardId: string): string {
  return CARD_RARITY_NAMES[cardRarity(cardId)];
}

export function createDefaultUpgrade(): EconomyCardUpgrade {
  return { level: 1, path: null, modifiers: [], risk: "none" };
}

export function getCardUpgrade(
  collection: EconomyCollection,
  cardId: string,
): EconomyCardUpgrade {
  const upgrade = collection.upgrades[cardId];
  if (!upgrade) return createDefaultUpgrade();
  return {
    level: upgrade.level,
    path: upgrade.path,
    modifiers: [...upgrade.modifiers],
    risk: upgrade.risk,
  };
}

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(rng() * (index + 1));
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  return result;
}

export function generateShopState(
  seed: number,
  rotation: number,
): EconomyShopState {
  const safeSeed =
    Number.isFinite(seed) && seed >= 0
      ? Math.round(seed) >>> 0
      : DEFAULT_SHOP_SEED;
  const safeRotation =
    Number.isFinite(rotation) && rotation >= 0 ? Math.round(rotation) : 0;
  const rng = mulberry32(
    (safeSeed ^ Math.imul(safeRotation + 1, 0x9e3779b1)) >>> 0,
  );
  const deck = shuffle(
    CARDS.map((card) => card.id),
    rng,
  );
  const slots: EconomyShopSlot[] = deck
    .slice(0, SHOP_SLOT_COUNT)
    .map((cardId, index) => {
      const params = battleCardParams(cardId);
      return {
        index,
        cardId,
        price: SHOP_PRICE_BY_RARITY[params.rarity],
        rarity: params.rarity,
        sold: false,
      };
    });
  return { seed: safeSeed, rotation: safeRotation, slots };
}

export function createDefaultCollection(): EconomyCollection {
  const owned: Record<string, number> = {};
  const upgrades: Record<string, EconomyCardUpgrade> = {};
  for (const card of CARDS) {
    owned[card.id] = 1;
    upgrades[card.id] = createDefaultUpgrade();
  }
  return {
    version: 1,
    owned,
    upgrades,
    cosmetics: [],
    equippedCosmetic: null,
    shop: generateShopState(DEFAULT_SHOP_SEED, 0),
  };
}

export const DEFAULT_COLLECTION: EconomyCollection = createDefaultCollection();

function cloneCollection(collection: EconomyCollection): EconomyCollection {
  const upgrades: Record<string, EconomyCardUpgrade> = {};
  for (const [cardId, upgrade] of Object.entries(collection.upgrades)) {
    upgrades[cardId] = {
      level: upgrade.level,
      path: upgrade.path,
      modifiers: [...upgrade.modifiers],
      risk: upgrade.risk,
    };
  }
  return {
    version: 1,
    owned: { ...collection.owned },
    upgrades,
    cosmetics: [...collection.cosmetics],
    equippedCosmetic: collection.equippedCosmetic,
    shop: {
      seed: collection.shop.seed,
      rotation: collection.shop.rotation,
      slots: collection.shop.slots.map((slot) => ({ ...slot })),
    },
  };
}

function sanitizeShop(value: unknown): EconomyShopState {
  const source =
    value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};
  const seed =
    typeof source.seed === "number" &&
    Number.isFinite(source.seed) &&
    source.seed >= 0
      ? Math.round(source.seed) >>> 0
      : DEFAULT_SHOP_SEED;
  const rotation =
    typeof source.rotation === "number" &&
    Number.isFinite(source.rotation) &&
    source.rotation >= 0
      ? Math.round(source.rotation)
      : 0;
  const rawSlots = Array.isArray(source.slots) ? source.slots : [];
  if (rawSlots.length !== SHOP_SLOT_COUNT) {
    return generateShopState(seed, rotation);
  }
  const slots: EconomyShopSlot[] = [];
  const seen = new Set<string>();
  for (let index = 0; index < rawSlots.length; index += 1) {
    const raw = rawSlots[index];
    const slot =
      raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
    const cardId = typeof slot.cardId === "string" ? slot.cardId : "";
    if (!isKnownCard(cardId) || seen.has(cardId)) {
      return generateShopState(seed, rotation);
    }
    seen.add(cardId);
    const rarity = cardRarity(cardId);
    slots.push({
      index,
      cardId,
      price: SHOP_PRICE_BY_RARITY[rarity],
      rarity,
      sold: slot.sold === true,
    });
  }
  return { seed, rotation, slots };
}

function sanitizeModifiers(value: unknown): EconomyModifierId[] {
  if (!Array.isArray(value)) return [];
  const result: EconomyModifierId[] = [];
  for (const item of value) {
    if (
      typeof item === "string" &&
      MODIFIER_IDS.has(item as EconomyModifierId) &&
      !result.includes(item as EconomyModifierId)
    ) {
      result.push(item as EconomyModifierId);
    }
  }
  return result;
}

/** Приводит любые данные из localStorage к целой коллекции этапа 4. */
export function sanitizeCollection(value: unknown): EconomyCollection {
  const base = createDefaultCollection();
  if (!value || typeof value !== "object") return base;
  const source = value as Record<string, unknown>;
  const ownedSource =
    source.owned && typeof source.owned === "object"
      ? (source.owned as Record<string, unknown>)
      : {};
  const upgradesSource =
    source.upgrades && typeof source.upgrades === "object"
      ? (source.upgrades as Record<string, unknown>)
      : {};

  for (const card of CARDS) {
    const rawOwned = ownedSource[card.id];
    base.owned[card.id] =
      typeof rawOwned === "number" && Number.isFinite(rawOwned)
        ? clampInt(rawOwned, 0, ECONOMY_MAX_COPIES)
        : 1;
    const rawUpgrade = upgradesSource[card.id];
    if (!rawUpgrade || typeof rawUpgrade !== "object") continue;
    const upgrade = rawUpgrade as Record<string, unknown>;
    const level = clampInt(
      typeof upgrade.level === "number" ? upgrade.level : 1,
      1,
      3,
    ) as EconomyUpgradeLevel;
    const path =
      level === 3 && (upgrade.path === "power" || upgrade.path === "cost")
        ? upgrade.path
        : null;
    const modifiers = sanitizeModifiers(upgrade.modifiers);
    const school = CARD_SCHOOLS[card.id];
    const risk: EconomyRiskState =
      level === 3 &&
      (school === "night" || school === "gamble") &&
      (upgrade.risk === "ascended" || upgrade.risk === "fractured")
        ? upgrade.risk
        : "none";
    base.upgrades[card.id] = { level, path, modifiers, risk };
  }

  base.cosmetics = Array.isArray(source.cosmetics)
    ? [
        ...new Set(
          source.cosmetics.filter(
            (item): item is EconomyCosmeticId =>
              typeof item === "string" &&
              COSMETIC_IDS.has(item as EconomyCosmeticId),
          ),
        ),
      ]
    : [];
  base.equippedCosmetic =
    typeof source.equippedCosmetic === "string" &&
    base.cosmetics.includes(source.equippedCosmetic as EconomyCosmeticId)
      ? (source.equippedCosmetic as EconomyCosmeticId)
      : null;
  base.shop = sanitizeShop(source.shop);
  return base;
}

function fail(
  collection: EconomyCollection,
  profile: MenuProfile,
  message: string,
): EconomyActionResult {
  return {
    collection: cloneCollection(collection),
    profile: { ...profile },
    ok: false,
    message,
  };
}

export function upgradeEssenceCost(level: EconomyUpgradeLevel): number {
  if (level === 1) return UPGRADE_ESSENCE_BY_LEVEL[1];
  if (level === 2) return UPGRADE_ESSENCE_BY_LEVEL[2];
  return 0;
}

export function upgradeCard(
  collection: EconomyCollection,
  profile: MenuProfile,
  cardId: string,
  path: EconomyUpgradePath = "power",
): EconomyActionResult {
  if (!isKnownCard(cardId)) {
    return fail(collection, profile, "Неизвестная карта.");
  }
  const next = cloneCollection(collection);
  const nextProfile = { ...profile };
  const upgrade = getCardUpgrade(collection, cardId);
  const name = cardName(cardId);
  if (upgrade.level >= 3) {
    return fail(collection, profile, `«${name}» уже достигла III уровня.`);
  }
  const owned = next.owned[cardId] ?? 0;
  if (owned < 2) {
    return fail(
      collection,
      profile,
      `Для улучшения «${name}» нужны 2 одинаковые карты.`,
    );
  }
  const cost = upgradeEssenceCost(upgrade.level);
  if (nextProfile.essence < cost) {
    return fail(
      collection,
      profile,
      `Не хватает эссенции: для «${name}» нужно ${cost}.`,
    );
  }
  nextProfile.essence -= cost;
  next.owned[cardId] = owned - 1;
  const nextLevel = (upgrade.level + 1) as 2 | 3;
  next.upgrades[cardId] = {
    level: nextLevel,
    path: nextLevel === 3 ? (path === "cost" ? "cost" : "power") : null,
    modifiers: upgrade.modifiers,
    risk: "none",
  };
  const message =
    nextLevel === 2
      ? `«${name}» улучшена до II уровня (+1 атака и здоровье).`
      : path === "cost"
        ? `«${name}» улучшена до III уровня: путь стоимости (−1 стоимость).`
        : `«${name}» улучшена до III уровня: путь силы (+2 атака и здоровье).`;
  return { collection: next, profile: nextProfile, ok: true, message };
}

export function installModifier(
  collection: EconomyCollection,
  profile: MenuProfile,
  cardId: string,
  modifierId: EconomyModifierId,
): EconomyActionResult {
  if (!isKnownCard(cardId)) {
    return fail(collection, profile, "Неизвестная карта.");
  }
  const modifier = ECONOMY_MODIFIERS.find((item) => item.id === modifierId);
  if (!modifier) {
    return fail(collection, profile, "Неизвестный модификатор.");
  }
  const upgrade = getCardUpgrade(collection, cardId);
  const name = cardName(cardId);
  if (upgrade.level < 2) {
    return fail(
      collection,
      profile,
      `Модификатор «${modifier.name}» доступен карте II уровня и выше.`,
    );
  }
  if (upgrade.modifiers.includes(modifierId)) {
    return fail(collection, profile, `«${modifier.name}» уже установлен.`);
  }
  if (profile.essence < modifier.costEssence) {
    return fail(
      collection,
      profile,
      `Не хватает эссенции: нужно ${modifier.costEssence}.`,
    );
  }
  const next = cloneCollection(collection);
  const nextProfile = { ...profile };
  nextProfile.essence -= modifier.costEssence;
  const nextUpgrade = getCardUpgrade(collection, cardId);
  nextUpgrade.modifiers.push(modifierId);
  next.upgrades[cardId] = nextUpgrade;
  return {
    collection: next,
    profile: nextProfile,
    ok: true,
    message: `«${name}» получила модификатор «${modifier.name}».`,
  };
}

export function canRollUpgradeRisk(
  collection: EconomyCollection,
  cardId: string,
): boolean {
  if (!isKnownCard(cardId)) return false;
  const school = CARD_SCHOOLS[cardId];
  if (school !== "night" && school !== "gamble") return false;
  const upgrade = getCardUpgrade(collection, cardId);
  return upgrade.level === 3 && upgrade.risk === "none";
}

export function rollUpgradeRisk(
  collection: EconomyCollection,
  profile: MenuProfile,
  cardId: string,
  rng: () => number = Math.random,
): EconomyActionResult {
  if (!isKnownCard(cardId)) {
    return fail(collection, profile, "Неизвестная карта.");
  }
  const name = cardName(cardId);
  const school = CARD_SCHOOLS[cardId];
  if (school !== "night" && school !== "gamble") {
    return fail(
      collection,
      profile,
      `Риск доступен только школам Ночи и Ставки, а не «${name}».`,
    );
  }
  const upgrade = getCardUpgrade(collection, cardId);
  if (upgrade.level < 3) {
    return fail(
      collection,
      profile,
      `Риск доступен только на III уровне «${name}».`,
    );
  }
  if (upgrade.risk !== "none") {
    return fail(collection, profile, `Судьба «${name}» уже решена.`);
  }
  const next = cloneCollection(collection);
  const chance = school === "night" ? 0.45 : 0.55;
  const rolled = typeof rng === "function" ? rng() : 1;
  const success = rolled < chance;
  next.upgrades[cardId] = {
    ...upgrade,
    risk: success ? "ascended" : "fractured",
  };
  return {
    collection: next,
    profile: { ...profile },
    ok: true,
    message: success
      ? `«${name}» возвышена: +1 к атаке и здоровью сверх лимита.`
      : `«${name}» расколота: −1 к атаке и здоровью.`,
  };
}

export function frameForCard(
  cardId: string,
  upgrade?: EconomyCardUpgrade | null,
): EconomyFrame {
  const level = upgrade?.level ?? 1;
  const forest = CARD_SCHOOLS[cardId] === "forest";
  if (level === 1) return "bronze";
  if (level === 2) return forest ? "jade" : "gold";
  return forest ? "living-root" : "dark-crystal";
}

export function effectiveCardParams(
  cardId: string,
  upgrade?: EconomyCardUpgrade | null,
): BattleCardParams {
  const base = battleCardParams(cardId);
  const current = upgrade ?? createDefaultUpgrade();
  const params: BattleCardParams = { ...base };
  const level = current.level;
  if (base.type === "creature") {
    let statBonus = 0;
    if (level >= 2) statBonus += 1;
    if (level >= 3 && current.path === "power") statBonus += 1;
    if (current.risk === "ascended") statBonus += 1;
    if (current.risk === "fractured") statBonus -= 1;
    params.attack = Math.max(0, base.attack + statBonus);
    params.health = Math.max(0, base.health + statBonus);
    for (const modifierId of current.modifiers) {
      if (modifierId === "poison-hit") {
        params.attack += 1;
      } else if (modifierId === "double-wager") {
        params.attack += 1;
        params.speed += 1;
      } else if (modifierId === "cursed") {
        params.attack += 2;
        params.health = Math.max(1, params.health - 1);
      } else if (modifierId === "bark-plate") {
        params.health += 1;
        params.armor += 2;
      }
    }
  }
  if (level >= 3 && current.path === "cost") {
    params.cost = Math.max(0, base.cost - 1);
  }
  return params;
}

export function upgradeBattleBonus(upgrade: EconomyCardUpgrade): number {
  let bonus = 0;
  if (upgrade.level >= 2) bonus += 1;
  if (upgrade.level >= 3 && upgrade.path === "power") bonus += 1;
  if (upgrade.risk === "ascended") bonus += 1;
  if (upgrade.risk === "fractured") bonus -= 1;
  return Math.max(0, bonus);
}

export function collectionBattleBonuses(
  collection: EconomyCollection,
  deckIds: readonly string[],
): Record<string, number> {
  const bonuses: Record<string, number> = {};
  for (const cardId of new Set(deckIds)) {
    if (!isKnownCard(cardId)) continue;
    const bonus = upgradeBattleBonus(getCardUpgrade(collection, cardId));
    if (bonus > 0) bonuses[cardId] = bonus;
  }
  return bonuses;
}

export function mergeBattleUpgrades(
  travelUpgrades: Record<string, number> | undefined,
  collection: EconomyCollection,
  deckIds: readonly string[],
): Record<string, number> {
  const merged: Record<string, number> = {};
  if (travelUpgrades) {
    for (const [cardId, value] of Object.entries(travelUpgrades)) {
      if (!isKnownCard(cardId)) continue;
      if (typeof value !== "number" || !Number.isFinite(value)) continue;
      const clamped = Math.min(2, Math.max(0, Math.round(value)));
      if (clamped > 0) merged[cardId] = clamped;
    }
  }
  for (const [cardId, bonus] of Object.entries(
    collectionBattleBonuses(collection, deckIds),
  )) {
    const total = (merged[cardId] ?? 0) + bonus;
    const clamped = Math.min(2, Math.max(0, total));
    if (clamped > 0) merged[cardId] = clamped;
    else delete merged[cardId];
  }
  return merged;
}

export function buyShopSlot(
  collection: EconomyCollection,
  profile: MenuProfile,
  slotIndex: number,
): EconomyActionResult {
  const slot = collection.shop.slots.find((item) => item.index === slotIndex);
  if (!slot) return fail(collection, profile, "Такого слота нет.");
  if (slot.sold) return fail(collection, profile, "Этот слот уже продан.");
  if (profile.gold < slot.price) {
    return fail(collection, profile, `Не хватает золота: нужно ${slot.price}.`);
  }
  const next = cloneCollection(collection);
  const nextProfile = { ...profile, gold: profile.gold - slot.price };
  const nextSlot = next.shop.slots.find((item) => item.index === slotIndex);
  if (nextSlot) nextSlot.sold = true;
  next.owned[slot.cardId] = Math.min(
    ECONOMY_MAX_COPIES,
    (next.owned[slot.cardId] ?? 0) + 1,
  );
  return {
    collection: next,
    profile: nextProfile,
    ok: true,
    message: `Куплена карта «${cardName(slot.cardId)}» за ${slot.price} золота.`,
  };
}

export function refreshShop(
  collection: EconomyCollection,
  profile: MenuProfile,
  free = false,
): EconomyActionResult {
  if (!free && profile.gold < SHOP_REFRESH_GOLD) {
    return fail(
      collection,
      profile,
      `Не хватает золота на обновление: нужно ${SHOP_REFRESH_GOLD}.`,
    );
  }
  const next = cloneCollection(collection);
  const nextProfile = free
    ? { ...profile }
    : { ...profile, gold: profile.gold - SHOP_REFRESH_GOLD };
  next.shop = generateShopState(
    collection.shop.seed,
    collection.shop.rotation + 1,
  );
  return {
    collection: next,
    profile: nextProfile,
    ok: true,
    message: free
      ? "Ассортимент обновлён после похода."
      : `Ассортимент обновлён за ${SHOP_REFRESH_GOLD} золота.`,
  };
}

function pickRarityCard(
  rarities: readonly BattleRarity[],
  rng: () => number,
): string {
  const pool = CARDS.filter((card) =>
    rarities.includes(battleCardParams(card.id).rarity),
  );
  const index = Math.min(
    pool.length - 1,
    Math.max(0, Math.floor(rng() * pool.length)),
  );
  return pool[index].id;
}

function drawBoosterCards(
  booster: EconomyBoosterInfo,
  rng: () => number,
): string[] {
  const allIds = CARDS.map((card) => card.id);
  const cards: string[] = [];
  for (let index = 0; index < booster.cards; index += 1) {
    const pick = Math.min(
      allIds.length - 1,
      Math.max(0, Math.floor(rng() * allIds.length)),
    );
    cards.push(allIds[pick]);
  }
  const qualifies = (cardId: string): boolean => {
    const rarity = cardRarity(cardId);
    if (booster.guarantee === "epic") {
      return rarity === "epic" || rarity === "legendary";
    }
    if (booster.guarantee === "rare") {
      return rarity !== "common";
    }
    return rarity === booster.guarantee;
  };
  if (!cards.some(qualifies)) {
    const rarities: BattleRarity[] =
      booster.guarantee === "epic"
        ? ["epic", "legendary"]
        : booster.guarantee === "rare"
          ? ["rare", "epic", "legendary"]
          : [booster.guarantee];
    cards[cards.length - 1] = pickRarityCard(rarities, rng);
  }
  return cards;
}

export function buyBooster(
  collection: EconomyCollection,
  profile: MenuProfile,
  boosterId: EconomyBoosterId,
  rng: () => number = Math.random,
): EconomyActionResult {
  const booster = ECONOMY_BOOSTERS.find((item) => item.id === boosterId);
  if (!booster) return fail(collection, profile, "Неизвестный набор.");
  if (profile.gold < booster.price) {
    return fail(
      collection,
      profile,
      `Не хватает золота: набор стоит ${booster.price}.`,
    );
  }
  const next = cloneCollection(collection);
  const nextProfile = { ...profile, gold: profile.gold - booster.price };
  const cards = drawBoosterCards(booster, rng);
  for (const cardId of cards) {
    next.owned[cardId] = Math.min(
      ECONOMY_MAX_COPIES,
      (next.owned[cardId] ?? 0) + 1,
    );
  }
  return {
    collection: next,
    profile: nextProfile,
    ok: true,
    message: `${booster.name}: ${cards.map((id) => cardName(id)).join(", ")}.`,
    cards,
  };
}

export function buyCosmetic(
  collection: EconomyCollection,
  profile: MenuProfile,
  cosmeticId: EconomyCosmeticId,
): EconomyActionResult {
  const item = ECONOMY_COSMETICS.find((entry) => entry.id === cosmeticId);
  if (!item) return fail(collection, profile, "Неизвестная косметика.");
  if (collection.cosmetics.includes(cosmeticId)) {
    return fail(collection, profile, `«${item.name}» уже куплена.`);
  }
  if (profile.gold < item.price) {
    return fail(collection, profile, `Не хватает золота: нужно ${item.price}.`);
  }
  const next = cloneCollection(collection);
  const nextProfile = { ...profile, gold: profile.gold - item.price };
  next.cosmetics.push(cosmeticId);
  if (!next.equippedCosmetic) next.equippedCosmetic = cosmeticId;
  return {
    collection: next,
    profile: nextProfile,
    ok: true,
    message: `Косметика «${item.name}» куплена.`,
  };
}

export function equipCosmetic(
  collection: EconomyCollection,
  profile: MenuProfile,
  cosmeticId: EconomyCosmeticId | null,
): EconomyActionResult {
  if (cosmeticId !== null) {
    if (!COSMETIC_IDS.has(cosmeticId)) {
      return fail(collection, profile, "Неизвестная косметика.");
    }
    if (!collection.cosmetics.includes(cosmeticId)) {
      return fail(collection, profile, "Сначала купите эту косметику.");
    }
  }
  const next = cloneCollection(collection);
  next.equippedCosmetic = cosmeticId;
  const item = cosmeticId
    ? ECONOMY_COSMETICS.find((entry) => entry.id === cosmeticId)
    : null;
  return {
    collection: next,
    profile: { ...profile },
    ok: true,
    message: item ? `Надета косметика «${item.name}».` : "Косметика снята.",
  };
}

export function sellCard(
  collection: EconomyCollection,
  profile: MenuProfile,
  cardId: string,
): EconomyActionResult {
  if (!isKnownCard(cardId)) {
    return fail(collection, profile, "Неизвестная карта.");
  }
  const count = collection.owned[cardId] ?? 0;
  const name = cardName(cardId);
  if (count < 2) {
    return fail(
      collection,
      profile,
      `Последний экземпляр «${name}» продавать нельзя: нужен дубликат.`,
    );
  }
  const essence = SELL_ESSENCE_BY_RARITY[cardRarity(cardId)];
  const next = cloneCollection(collection);
  const nextProfile = { ...profile, essence: profile.essence + essence };
  next.owned[cardId] = count - 1;
  return {
    collection: next,
    profile: nextProfile,
    ok: true,
    message: `Дубликат «${name}» переработан в ${essence} эссенции.`,
  };
}

export function tradeCards(
  collection: EconomyCollection,
  profile: MenuProfile,
  sourceId: string,
  targetId: string,
): EconomyActionResult {
  if (!isKnownCard(sourceId) || !isKnownCard(targetId)) {
    return fail(collection, profile, "Неизвестная карта для сделки.");
  }
  const sourceCount = collection.owned[sourceId] ?? 0;
  if (sourceCount < 2) {
    return fail(
      collection,
      profile,
      `Для сделки нужны 2 одинаковые карты «${cardName(sourceId)}».`,
    );
  }
  const sourceRarity = cardRarity(sourceId);
  const targetRarity = cardRarity(targetId);
  if (sourceRarity === targetRarity) {
    return fail(
      collection,
      profile,
      "Торговец меняет карты только на карту другой редкости.",
    );
  }
  const next = cloneCollection(collection);
  next.owned[sourceId] = sourceCount - 2;
  if ((next.owned[sourceId] ?? 0) <= 0) {
    delete next.upgrades[sourceId];
  }
  next.owned[targetId] = Math.min(
    ECONOMY_MAX_COPIES,
    (next.owned[targetId] ?? 0) + 1,
  );
  return {
    collection: next,
    profile: { ...profile },
    ok: true,
    message: `Сделка с торговцем: 2 × «${cardName(sourceId)}» → «${cardName(targetId)}».`,
  };
}

const collectionListeners = new Set<() => void>();
let cachedCollection: EconomyCollection = DEFAULT_COLLECTION;
let cachedRaw: string | null = null;
let hasCache = false;
let memoryOnly = false;

function readRawCollection(): string | null {
  try {
    return window.localStorage.getItem(COLLECTION_STORAGE_KEY);
  } catch {
    return null;
  }
}

/** Читает коллекцию из localStorage; без неё возвращает стартовую. */
export function readCollection(): EconomyCollection {
  if (typeof window === "undefined") return createDefaultCollection();
  const raw = readRawCollection();
  if (!raw) return createDefaultCollection();
  try {
    return sanitizeCollection(JSON.parse(raw));
  } catch {
    return createDefaultCollection();
  }
}

/** Снимок коллекции для useSyncExternalStore: стабильный объект без лишних рендеров. */
export function getCollectionSnapshot(): EconomyCollection {
  if (typeof window === "undefined" || memoryOnly) return cachedCollection;
  const raw = readRawCollection();
  if (hasCache && raw === cachedRaw) return cachedCollection;
  cachedRaw = raw;
  hasCache = true;
  if (!raw) {
    cachedCollection = DEFAULT_COLLECTION;
    return cachedCollection;
  }
  try {
    cachedCollection = sanitizeCollection(JSON.parse(raw));
  } catch {
    cachedCollection = DEFAULT_COLLECTION;
  }
  return cachedCollection;
}

/** Сервер и первая гидратация видят стартовую коллекцию, клиент — сохранённую. */
export function getCollectionServerSnapshot(): EconomyCollection {
  return DEFAULT_COLLECTION;
}

/** Подписка на изменения коллекции в этой вкладке и в соседних. */
export function subscribeCollection(listener: () => void): () => void {
  collectionListeners.add(listener);
  if (typeof window === "undefined")
    return () => collectionListeners.delete(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== COLLECTION_STORAGE_KEY) return;
    memoryOnly = false;
    hasCache = false;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    collectionListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Сохраняет коллекцию; ошибки приватного режима не ломают интерфейс. */
export function saveCollection(collection: EconomyCollection): void {
  const next = sanitizeCollection(collection);
  const raw = JSON.stringify(next);
  cachedCollection = next;
  cachedRaw = raw;
  hasCache = true;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(COLLECTION_STORAGE_KEY, raw);
      memoryOnly = false;
    } catch {
      memoryOnly = true;
    }
  }
  for (const listener of collectionListeners) listener();
}

/** Бесплатное обновление ассортимента после партии или шага по карте. */
export function refreshShopForProgress(
  collection: EconomyCollection = readCollection(),
): EconomyCollection {
  const next = cloneCollection(collection);
  next.shop = generateShopState(next.shop.seed, next.shop.rotation + 1);
  saveCollection(next);
  return next;
}

/** Сбрасывает коллекцию к стартовой (новая игра или очистка прогресса). */
export function resetCollectionState(): EconomyCollection {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(COLLECTION_STORAGE_KEY);
    } catch {
      // Приватный режим: коллекция живёт до перезагрузки.
    }
  }
  memoryOnly = false;
  hasCache = false;
  cachedRaw = null;
  cachedCollection = createDefaultCollection();
  for (const listener of collectionListeners) listener();
  return createDefaultCollection();
}

export function boosterName(id: EconomyBoosterId): string {
  return ECONOMY_BOOSTERS.find((item) => item.id === id)?.name ?? id;
}

export function cosmeticName(id: EconomyCosmeticId): string {
  return ECONOMY_COSMETICS.find((item) => item.id === id)?.name ?? id;
}

export function modifierName(id: EconomyModifierId): string {
  return ECONOMY_MODIFIERS.find((item) => item.id === id)?.name ?? id;
}

export function isKnownBooster(id: string): id is EconomyBoosterId {
  return BOOSTER_IDS.has(id as EconomyBoosterId);
}
