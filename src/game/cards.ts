export type Row = "melee" | "ranged" | "siege";
export type Ability =
  "none" | "morale" | "volley" | "heal" | "spy" | "commander";
export type Side = "radiant" | "dire";

export type CardDef = {
  id: string;
  /** Русское имя на карте. */
  name: string;
  /** Оригинальное имя героя Dota 2. */
  latin: string;
  side: Side;
  row: Row;
  power: number;
  ability: Ability;
};

export const ROWS: Row[] = ["melee", "ranged", "siege"];
export const SIDES: Side[] = ["radiant", "dire"];

export const ROW_INFO: Record<Row, { name: string; icon: string }> = {
  melee: { name: "Ближний бой", icon: "⚔" },
  ranged: { name: "Дальний бой", icon: "🏹" },
  siege: { name: "Осадный бой", icon: "🏰" },
};

export const SIDE_INFO: Record<Side, { name: string; latin: string }> = {
  radiant: { name: "Свет", latin: "Radiant" },
  dire: { name: "Тьма", latin: "Dire" },
};

export const ABILITY_INFO: Record<
  Ability,
  { name: string; icon: string; text: string }
> = {
  none: { name: "", icon: "", text: "" },
  morale: {
    name: "Боевой дух",
    icon: "✦",
    text: "+1 к силе остальных своих карт в этом ряду",
  },
  volley: {
    name: "Залп",
    icon: "☄",
    text: "2 урона самой сильной карте врага в этом ряду",
  },
  heal: {
    name: "Лекарь",
    icon: "✚",
    text: "Вернуть самую сильную карту из сброса в этот ряд",
  },
  spy: {
    name: "Шпион",
    icon: "◈",
    text: "Встаёт к врагу; вы берёте 2 карты",
  },
  commander: {
    name: "Полководец",
    icon: "♛",
    text: "Удвоить силу остальных своих карт в этом ряду",
  },
};

export const CARDS: CardDef[] = [
  // Свет, ближний бой
  {
    id: "kunkka",
    name: "Кунка",
    latin: "Kunkka",
    side: "radiant",
    row: "melee",
    power: 7,
    ability: "commander",
  },
  {
    id: "dragon-knight",
    name: "Дракон-рыцарь",
    latin: "Dragon Knight",
    side: "radiant",
    row: "melee",
    power: 7,
    ability: "morale",
  },
  {
    id: "axe",
    name: "Экс",
    latin: "Axe",
    side: "radiant",
    row: "melee",
    power: 6,
    ability: "morale",
  },
  {
    id: "juggernaut",
    name: "Джаггернаут",
    latin: "Juggernaut",
    side: "radiant",
    row: "melee",
    power: 7,
    ability: "none",
  },
  {
    id: "earthshaker",
    name: "Эршейкер",
    latin: "Earthshaker",
    side: "radiant",
    row: "melee",
    power: 6,
    ability: "volley",
  },
  {
    id: "legion-commander",
    name: "Легион Командир",
    latin: "Legion Commander",
    side: "radiant",
    row: "melee",
    power: 7,
    ability: "none",
  },
  {
    id: "brewmaster",
    name: "Пивовар",
    latin: "Brewmaster",
    side: "radiant",
    row: "melee",
    power: 6,
    ability: "none",
  },
  {
    id: "bounty-hunter",
    name: "Охотник за головами",
    latin: "Bounty Hunter",
    side: "radiant",
    row: "melee",
    power: 2,
    ability: "spy",
  },
  // Свет, дальний бой
  {
    id: "crystal-maiden",
    name: "Кристальная дева",
    latin: "Crystal Maiden",
    side: "radiant",
    row: "ranged",
    power: 3,
    ability: "morale",
  },
  {
    id: "lina",
    name: "Лина",
    latin: "Lina",
    side: "radiant",
    row: "ranged",
    power: 6,
    ability: "volley",
  },
  {
    id: "windranger",
    name: "Ветряная лучница",
    latin: "Windranger",
    side: "radiant",
    row: "ranged",
    power: 5,
    ability: "volley",
  },
  {
    id: "drow-ranger",
    name: "Дроу",
    latin: "Drow Ranger",
    side: "radiant",
    row: "ranged",
    power: 6,
    ability: "volley",
  },
  {
    id: "sniper",
    name: "Снайпер",
    latin: "Sniper",
    side: "radiant",
    row: "ranged",
    power: 4,
    ability: "volley",
  },
  {
    id: "mirana",
    name: "Мирана",
    latin: "Mirana",
    side: "radiant",
    row: "ranged",
    power: 7,
    ability: "none",
  },
  {
    id: "zeus",
    name: "Зевс",
    latin: "Zeus",
    side: "radiant",
    row: "ranged",
    power: 8,
    ability: "volley",
  },
  {
    id: "dazzle",
    name: "Даззл",
    latin: "Dazzle",
    side: "radiant",
    row: "ranged",
    power: 3,
    ability: "heal",
  },
  // Свет, осадный бой
  {
    id: "techies",
    name: "Течис",
    latin: "Techies",
    side: "radiant",
    row: "siege",
    power: 6,
    ability: "volley",
  },
  {
    id: "timbersaw",
    name: "Лесоруб",
    latin: "Timbersaw",
    side: "radiant",
    row: "siege",
    power: 8,
    ability: "none",
  },
  {
    id: "gyrocopter",
    name: "Гиррокоптер",
    latin: "Gyrocopter",
    side: "radiant",
    row: "siege",
    power: 6,
    ability: "volley",
  },
  {
    id: "tinker",
    name: "Тинкер",
    latin: "Tinker",
    side: "radiant",
    row: "siege",
    power: 6,
    ability: "morale",
  },
  {
    id: "clockwerk",
    name: "Клокверк",
    latin: "Clockwerk",
    side: "radiant",
    row: "siege",
    power: 6,
    ability: "none",
  },
  {
    id: "natures-prophet",
    name: "Пророк природы",
    latin: "Nature's Prophet",
    side: "radiant",
    row: "siege",
    power: 7,
    ability: "none",
  },

  // Тьма, ближний бой
  {
    id: "pudge",
    name: "Пудж",
    latin: "Pudge",
    side: "dire",
    row: "melee",
    power: 8,
    ability: "none",
  },
  {
    id: "wraith-king",
    name: "Король призраков",
    latin: "Wraith King",
    side: "dire",
    row: "melee",
    power: 7,
    ability: "morale",
  },
  {
    id: "chaos-knight",
    name: "Хаос Найт",
    latin: "Chaos Knight",
    side: "dire",
    row: "melee",
    power: 8,
    ability: "none",
  },
  {
    id: "night-stalker",
    name: "Ночной охотник",
    latin: "Night Stalker",
    side: "dire",
    row: "melee",
    power: 6,
    ability: "none",
  },
  {
    id: "doom",
    name: "Дум",
    latin: "Doom",
    side: "dire",
    row: "melee",
    power: 7,
    ability: "none",
  },
  {
    id: "tidehunter",
    name: "Тидахантер",
    latin: "Tidehunter",
    side: "dire",
    row: "melee",
    power: 6,
    ability: "commander",
  },
  {
    id: "bloodseeker",
    name: "Кровоискатель",
    latin: "Bloodseeker",
    side: "dire",
    row: "melee",
    power: 6,
    ability: "volley",
  },
  {
    id: "undying",
    name: "Нежить",
    latin: "Undying",
    side: "dire",
    row: "melee",
    power: 5,
    ability: "heal",
  },
  // Тьма, дальний бой
  {
    id: "shadow-fiend",
    name: "Шедоу Фиенд",
    latin: "Shadow Fiend",
    side: "dire",
    row: "ranged",
    power: 8,
    ability: "volley",
  },
  {
    id: "lich",
    name: "Лич",
    latin: "Lich",
    side: "dire",
    row: "ranged",
    power: 5,
    ability: "volley",
  },
  {
    id: "necrophos",
    name: "Некрофос",
    latin: "Necrophos",
    side: "dire",
    row: "ranged",
    power: 6,
    ability: "none",
  },
  {
    id: "warlock",
    name: "Варлок",
    latin: "Warlock",
    side: "dire",
    row: "ranged",
    power: 5,
    ability: "morale",
  },
  {
    id: "witch-doctor",
    name: "Ведьмак-доктор",
    latin: "Witch Doctor",
    side: "dire",
    row: "ranged",
    power: 4,
    ability: "heal",
  },
  {
    id: "venomancer",
    name: "Веномансер",
    latin: "Venomancer",
    side: "dire",
    row: "ranged",
    power: 5,
    ability: "volley",
  },
  {
    id: "bane",
    name: "Бэйн",
    latin: "Bane",
    side: "dire",
    row: "ranged",
    power: 2,
    ability: "spy",
  },
  {
    id: "death-prophet",
    name: "Пророчица смерти",
    latin: "Death Prophet",
    side: "dire",
    row: "ranged",
    power: 6,
    ability: "none",
  },
  // Тьма, осадный бой
  {
    id: "pugna",
    name: "Пугна",
    latin: "Pugna",
    side: "dire",
    row: "siege",
    power: 7,
    ability: "volley",
  },
  {
    id: "shadow-shaman",
    name: "Шаман теней",
    latin: "Shadow Shaman",
    side: "dire",
    row: "siege",
    power: 6,
    ability: "morale",
  },
  {
    id: "beastmaster",
    name: "Повелитель зверей",
    latin: "Beastmaster",
    side: "dire",
    row: "siege",
    power: 6,
    ability: "none",
  },
  {
    id: "lycan",
    name: "Ликан",
    latin: "Lycan",
    side: "dire",
    row: "siege",
    power: 6,
    ability: "none",
  },
  {
    id: "broodmother",
    name: "Бруда",
    latin: "Broodmother",
    side: "dire",
    row: "siege",
    power: 6,
    ability: "none",
  },
  {
    id: "visage",
    name: "Визаж",
    latin: "Visage",
    side: "dire",
    row: "siege",
    power: 6,
    ability: "volley",
  },
];

const BY_ID = new Map(CARDS.map((card) => [card.id, card]));

export function cardById(id: string): CardDef {
  const card = BY_ID.get(id);
  if (!card) throw new Error(`Неизвестная карта: ${id}`);
  return card;
}

/** Портрет героя Dota 2 для карты: файл лежит в public/heroes. */
export function cardArt(id: string): string {
  return `/heroes/${id}.png`;
}

export function deckIds(side: Side): string[] {
  return CARDS.filter((card) => card.side === side).map((card) => card.id);
}
