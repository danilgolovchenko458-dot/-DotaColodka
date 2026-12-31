import { CARDS, TOKEN_CARDS } from "./cards";
import type { CardDef, Side } from "./cards";
import type { MenuDifficulty, MenuStyle } from "./menu-profile";

export type BossId = "druid" | "vampire" | "merchant";
export type BossSchool = "forest" | "night" | "gamble";
export type BossKeyword =
  "vampirism" | "overgrowth" | "bark" | "curse" | "wager" | "absorb";
export type BossDifficulty = MenuDifficulty;

export type BattleCardType = "creature" | "spell" | "artifact" | "trap";
export type BattleRarity = "common" | "rare" | "epic" | "legendary";

export type BattleCardParams = {
  cost: number;
  type: BattleCardType;
  rarity: BattleRarity;
  attack: number;
  health: number;
  armor: number;
  speed: number;
};

export type KeywordInfo = {
  id: BossKeyword;
  name: string;
  icon: string;
  text: string;
};

export type BossAbilityInfo = {
  name: string;
  text: string;
  icon: string;
};

export type BossConfig = {
  id: BossId;
  name: string;
  title: string;
  style: MenuStyle;
  styleName: string;
  school: BossSchool;
  schoolName: string;
  portrait: string;
  passive: BossAbilityInfo;
  ultimate: BossAbilityInfo;
  deckIds: Record<Side, string[]>;
};

export type BossDifficultyConfig = {
  id: BossDifficulty;
  name: string;
  startGauge: number;
  maxGauge: number;
  step: number;
  catchUpCards: number;
};

export const BATTLE_TYPES: readonly { id: BattleCardType; name: string }[] = [
  { id: "creature", name: "Существо" },
  { id: "spell", name: "Заклинание" },
  { id: "artifact", name: "Артефакт" },
  { id: "trap", name: "Ловушка-Ставка" },
];

export const BATTLE_RARITIES: readonly { id: BattleRarity; name: string }[] = [
  { id: "common", name: "Обычная" },
  { id: "rare", name: "Редкая" },
  { id: "epic", name: "Эпическая" },
  { id: "legendary", name: "Легендарная" },
];

export const CARD_TYPE_NAMES: Record<BattleCardType, string> = {
  creature: "Существо",
  spell: "Заклинание",
  artifact: "Артефакт",
  trap: "Ловушка-Ставка",
};

export const CARD_RARITY_NAMES: Record<BattleRarity, string> = {
  common: "Обычная",
  rare: "Редкая",
  epic: "Эпическая",
  legendary: "Легендарная",
};

export const SCHOOL_NAMES: Record<BossSchool, string> = {
  forest: "Лес",
  night: "Ночь",
  gamble: "Ставка",
};

export const KEYWORD_ORDER: readonly BossKeyword[] = [
  "vampirism",
  "overgrowth",
  "bark",
  "curse",
  "wager",
  "absorb",
];

export const KEYWORDS: Record<BossKeyword, KeywordInfo> = {
  vampirism: {
    id: "vampirism",
    name: "Кровопийца",
    icon: "🩸",
    text: "когда вражеская карта уничтожена, каждая карта стороны-убийцы с этим словом получает +1 к силе, а залп-убийца — +2",
  },
  overgrowth: {
    id: "overgrowth",
    name: "Разрастание",
    icon: "🌱",
    text: "в начале своего хода карта получает +1 к силе",
  },
  bark: {
    id: "bark",
    name: "Шипы и кора",
    icon: "🛡",
    text: "залп по карте наносит 1 урон вместо 2, а стрелок теряет 1 силу",
  },
  curse: {
    id: "curse",
    name: "Проклятие",
    icon: "💀",
    text: "предсмертный хрип: при уничтожении наносит 2 урона сильнейшему врагу в том же ряду",
  },
  wager: {
    id: "wager",
    name: "Ставка",
    icon: "🎲",
    text: "при выходе получает +3 к силе, если сторона отстаёт по силе, иначе +1",
  },
  absorb: {
    id: "absorb",
    name: "Поглощение",
    icon: "🌀",
    text: "при выходе поглощает слабейшую союзную карту на поле и получает её силу",
  },
};

/** Слова карт, которые включаются только в матче с боссом. */
export const CARD_KEYWORDS: Record<string, BossKeyword> = {
  // Свет
  kunkka: "wager",
  "dragon-knight": "bark",
  axe: "wager",
  juggernaut: "wager",
  earthshaker: "bark",
  "legion-commander": "wager",
  brewmaster: "absorb",
  "bounty-hunter": "wager",
  "crystal-maiden": "curse",
  windranger: "overgrowth",
  "drow-ranger": "curse",
  sniper: "wager",
  mirana: "curse",
  zeus: "wager",
  dazzle: "overgrowth",
  "queen-of-passion": "vampirism",
  techies: "wager",
  timbersaw: "bark",
  gyrocopter: "wager",
  tinker: "wager",
  clockwerk: "bark",
  "natures-prophet": "overgrowth",
  "anti-mage": "absorb",
  "child-of-aisrak": "bark",
  "rebel-knight": "vampirism",
  magnotaur: "bark",
  // Тьма
  pudge: "absorb",
  "wraith-king": "vampirism",
  "chaos-knight": "wager",
  "night-stalker": "vampirism",
  doom: "absorb",
  tidehunter: "bark",
  bloodseeker: "vampirism",
  undying: "overgrowth",
  adam: "curse",
  "shadow-fiend": "vampirism",
  lich: "curse",
  necrophos: "curse",
  warlock: "wager",
  "witch-doctor": "curse",
  venomancer: "overgrowth",
  bane: "curse",
  "death-prophet": "curse",
  pugna: "curse",
  "shadow-shaman": "overgrowth",
  beastmaster: "overgrowth",
  lycan: "overgrowth",
  broodmother: "overgrowth",
  visage: "bark",
  "faceless-void": "bark",
  "demon-of-shadow": "curse",
  terrorblade: "wager",
};

/** Школы всех героев; у особых карт и клонов школы нет. */
export const CARD_SCHOOLS: Record<string, BossSchool> = {
  // Свет
  kunkka: "gamble",
  "dragon-knight": "forest",
  axe: "gamble",
  juggernaut: "gamble",
  earthshaker: "forest",
  "legion-commander": "gamble",
  brewmaster: "forest",
  "bounty-hunter": "gamble",
  "crystal-maiden": "night",
  lina: "night",
  windranger: "forest",
  "drow-ranger": "night",
  sniper: "gamble",
  mirana: "night",
  zeus: "gamble",
  dazzle: "forest",
  "queen-of-passion": "night",
  techies: "gamble",
  timbersaw: "forest",
  gyrocopter: "gamble",
  tinker: "gamble",
  clockwerk: "gamble",
  "natures-prophet": "forest",
  "anti-mage": "night",
  "child-of-aisrak": "night",
  "rebel-knight": "night",
  magnotaur: "forest",
  // Тьма
  pudge: "night",
  "wraith-king": "night",
  "chaos-knight": "gamble",
  "night-stalker": "night",
  doom: "night",
  tidehunter: "gamble",
  bloodseeker: "night",
  undying: "forest",
  adam: "night",
  "shadow-fiend": "night",
  lich: "night",
  necrophos: "night",
  warlock: "gamble",
  "witch-doctor": "forest",
  venomancer: "forest",
  bane: "night",
  "death-prophet": "night",
  pugna: "night",
  "shadow-shaman": "forest",
  beastmaster: "forest",
  lycan: "forest",
  broodmother: "forest",
  visage: "forest",
  "faceless-void": "night",
  "demon-of-shadow": "night",
  terrorblade: "gamble",
};

const RADIANT_SPECIALS = [
  "radiant-frost",
  "radiant-fog",
  "radiant-rain",
  "radiant-clear",
];
const DIRE_SPECIALS = ["dire-frost", "dire-fog", "dire-rain", "dire-clear"];

export const BOSS_CONFIGS: Record<BossId, BossConfig> = {
  druid: {
    id: "druid",
    name: "Друид",
    title: "Хранитель рощи",
    style: "forest",
    styleName: "Лес",
    school: "forest",
    schoolName: SCHOOL_NAMES.forest,
    portrait: "/heroes/natures-prophet.jpg",
    passive: {
      icon: "🌿",
      name: "Живая роща",
      text: "карты Друида с ключевым словом при выходе получают +1 к силе",
    },
    ultimate: {
      icon: "🌳",
      name: "Пробуждение рощи",
      text: "все карты Друида получают +2 к силе",
    },
    deckIds: {
      radiant: [
        "natures-prophet",
        "earthshaker",
        "windranger",
        "timbersaw",
        "brewmaster",
        "crystal-maiden",
        "mirana",
        "dazzle",
        "dragon-knight",
        "clockwerk",
        "magnotaur",
        "rebel-knight",
        "zeus",
        "juggernaut",
        "anti-mage",
        "lina",
        ...RADIANT_SPECIALS,
      ],
      dire: [
        "undying",
        "venomancer",
        "shadow-shaman",
        "beastmaster",
        "lycan",
        "broodmother",
        "wraith-king",
        "witch-doctor",
        "tidehunter",
        "pudge",
        "necrophos",
        "lich",
        "death-prophet",
        "visage",
        "night-stalker",
        "demon-of-shadow",
        ...DIRE_SPECIALS,
      ],
    },
  },
  vampire: {
    id: "vampire",
    name: "Вампир",
    title: "Алый лорд",
    style: "night",
    styleName: "Ночь",
    school: "night",
    schoolName: SCHOOL_NAMES.night,
    portrait: "/heroes/night-stalker.jpg",
    passive: {
      icon: "🩸",
      name: "Алая жажда",
      text: "когда вражеская карта уничтожена, сильнейшая карта Вампира получает +1 к силе",
    },
    ultimate: {
      icon: "🌕",
      name: "Кровавая луна",
      text: "все вражеские карты теряют 1 силу, а карты Вампира получают +1",
    },
    deckIds: {
      radiant: [
        "queen-of-passion",
        "lina",
        "crystal-maiden",
        "drow-ranger",
        "dazzle",
        "anti-mage",
        "rebel-knight",
        "child-of-aisrak",
        "mirana",
        "windranger",
        "sniper",
        "bounty-hunter",
        "juggernaut",
        "axe",
        "dragon-knight",
        "legion-commander",
        ...RADIANT_SPECIALS,
      ],
      dire: [
        "bloodseeker",
        "night-stalker",
        "lich",
        "necrophos",
        "bane",
        "shadow-fiend",
        "witch-doctor",
        "death-prophet",
        "warlock",
        "wraith-king",
        "pudge",
        "doom",
        "demon-of-shadow",
        "adam",
        "terrorblade",
        "faceless-void",
        ...DIRE_SPECIALS,
      ],
    },
  },
  merchant: {
    id: "merchant",
    name: "Тёмный купец",
    title: "Хозяин ставки",
    style: "gamble",
    styleName: "Ставка",
    school: "gamble",
    schoolName: SCHOOL_NAMES.gamble,
    portrait: "/heroes/chaos-knight.jpg",
    passive: {
      icon: "🪙",
      name: "Барыш",
      text: "в начале своего хода, если купец отстаёт по силе, его сильнейшая карта получает +1 к силе",
    },
    ultimate: {
      icon: "🎲",
      name: "Двойная ставка",
      text: "если купец отстаёт по силе, все его карты получают +3 к силе, иначе +1",
    },
    deckIds: {
      radiant: [
        "kunkka",
        "bounty-hunter",
        "brewmaster",
        "techies",
        "tinker",
        "gyrocopter",
        "sniper",
        "juggernaut",
        "legion-commander",
        "axe",
        "clockwerk",
        "timbersaw",
        "lina",
        "zeus",
        "magnotaur",
        "crystal-maiden",
        ...RADIANT_SPECIALS,
      ],
      dire: [
        "chaos-knight",
        "terrorblade",
        "demon-of-shadow",
        "pugna",
        "warlock",
        "tidehunter",
        "pudge",
        "doom",
        "faceless-void",
        "shadow-fiend",
        "venomancer",
        "witch-doctor",
        "bane",
        "broodmother",
        "beastmaster",
        "adam",
        ...DIRE_SPECIALS,
      ],
    },
  },
};

export const BOSS_STYLE_TO_ID: Record<MenuStyle, BossId> = {
  forest: "druid",
  night: "vampire",
  gamble: "merchant",
};

export const BOSS_DIFFICULTIES: Record<BossDifficulty, BossDifficultyConfig> = {
  wanderer: {
    id: "wanderer",
    name: "Странник",
    startGauge: 0,
    maxGauge: 4,
    step: 1,
    catchUpCards: 2,
  },
  hunter: {
    id: "hunter",
    name: "Охотник",
    startGauge: 1,
    maxGauge: 3,
    step: 1,
    catchUpCards: 2,
  },
  arbiter: {
    id: "arbiter",
    name: "Арбитр",
    startGauge: 2,
    maxGauge: 3,
    step: 1,
    catchUpCards: 3,
  },
};

export function bossById(id: BossId): BossConfig {
  const config = BOSS_CONFIGS[id];
  if (!config) throw new Error(`Неизвестный босс: ${id}`);
  return config;
}

export function bossForStyle(style: MenuStyle): BossConfig {
  return bossById(BOSS_STYLE_TO_ID[style]);
}

export function keywordForCard(id: string): BossKeyword | undefined {
  return CARD_KEYWORDS[id];
}

export function schoolForCard(id: string): BossSchool | null {
  return CARD_SCHOOLS[id] ?? null;
}

function rarityForCard(def: CardDef): BattleRarity {
  if (def.kind !== "hero") {
    if (def.kind === "clear") return "rare";
    return def.row ? "common" : "epic";
  }
  if (def.id === "terrorblade") return "legendary";
  if (def.power >= 8 && def.ability !== "none") return "legendary";
  if (def.power >= 8 || (def.power >= 7 && def.ability !== "none")) {
    return "epic";
  }
  if (def.power >= 6 || def.ability !== "none") return "rare";
  return "common";
}

function paramsForCard(def: CardDef): BattleCardParams {
  if (def.kind !== "hero") {
    const cost = def.kind === "clear" ? 2 : def.row ? 3 : 4;
    return {
      cost,
      type: "spell",
      rarity: rarityForCard(def),
      attack: 0,
      health: 0,
      armor: 0,
      speed: 0,
    };
  }
  const abilityCost = def.ability === "none" ? 0 : 1;
  return {
    cost: Math.max(1, Math.round(def.power / 2) + abilityCost),
    type: "creature",
    rarity: rarityForCard(def),
    attack: def.power,
    health:
      def.power +
      (def.row === "melee" ? 2 : 0) +
      (def.ability === "morale" ? 1 : 0),
    armor: def.row === "melee" ? 2 : def.ability === "morale" ? 1 : 0,
    speed: def.ability === "spy" ? 5 : def.row === "melee" ? 2 : 4,
  };
}

export const CARD_PARAMS: Record<string, BattleCardParams> = Object.fromEntries(
  [...CARDS, ...TOKEN_CARDS].map((card) => [card.id, paramsForCard(card)]),
);

export function battleCardParams(id: string): BattleCardParams {
  const params = CARD_PARAMS[id];
  if (!params) throw new Error(`Неизвестная карта: ${id}`);
  return { ...params };
}
