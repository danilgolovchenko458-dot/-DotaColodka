export type Row = "melee" | "ranged" | "siege";
export type Ability =
  "none" | "morale" | "volley" | "heal" | "spy" | "commander";
export type Side = "radiant" | "dire";
export type SpecialKind = "weather" | "clear" | "rune" | "banner";
export type CardKind = "hero" | SpecialKind;

export type CardDef = {
  id: string;
  /** Русское имя на карте. */
  name: string;
  /** Оригинальное имя героя Dota 2 или английское имя особой карты. */
  latin: string;
  side: Side;
  /** Герой или особая карта: погода, ясная погода, руна, знамя. */
  kind: CardKind;
  /** Ряд героя или ряд погоды/руны; null у знамени и ясной погоды. */
  row: Row | null;
  power: number;
  ability: Ability;
};

export const ROWS: Row[] = ["melee", "ranged", "siege"];
export const SIDES: Side[] = ["radiant", "dire"];

export const SPECIAL_KINDS: SpecialKind[] = [
  "weather",
  "clear",
  "rune",
  "banner",
];

export const ROW_INFO: Record<Row, { name: string; icon: string }> = {
  melee: { name: "Ближний бой", icon: "⚔" },
  ranged: { name: "Дальний бой", icon: "🏹" },
  siege: { name: "Осадный бой", icon: "🏰" },
};

export const SIDE_INFO: Record<
  Side,
  { name: string; genitive: string; latin: string }
> = {
  radiant: { name: "Свет", genitive: "Света", latin: "Radiant" },
  dire: { name: "Тьма", genitive: "Тьмы", latin: "Dire" },
};

/** Постоянный бафф стороны: действует и для игрока, и для бота. */
export const SIDE_BUFF_INFO: Record<
  Side,
  { name: string; icon: string; short: string; text: string }
> = {
  radiant: {
    name: "Благословение зари",
    icon: "☀",
    short: "первый герой за раунд +1",
    text: "Первый герой, которого Свет разыгрывает из руки в свой ряд за раунд, получает +1 к силе. Особые карты, шпион и вернувшийся Лекарем герой благословение не получают и не расходуют. В новом раунде оно снова готово.",
  },
  dire: {
    name: "Тёмная жатва",
    icon: "☾",
    short: "залп-убийца +1",
    text: "Когда герой Тьмы способностью «Залп» уничтожает вражескую карту, этот герой получает +1 к силе. Прибавка увеличивает запас силы: под погодой видимая сила всё равно 1, пока ряд не укрыт знаменем.",
  },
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

export const WEATHER_INFO: Record<
  Row,
  { name: string; latin: string; icon: string }
> = {
  melee: { name: "Трескучий мороз", latin: "Biting Frost", icon: "❄" },
  ranged: { name: "Кромешный туман", latin: "Impenetrable Fog", icon: "☁" },
  siege: { name: "Проливной дождь", latin: "Torrential Rain", icon: "🌧" },
};

export const RUNE_INFO: Record<
  Row,
  { name: string; latin: string; icon: string }
> = {
  melee: { name: "Руна войны", latin: "Rune of War", icon: "ᛏ" },
  ranged: { name: "Руна охоты", latin: "Rune of the Hunt", icon: "ᚱ" },
  siege: { name: "Руна осады", latin: "Rune of Siege", icon: "ᛟ" },
};

export const SPECIAL_INFO: Record<
  SpecialKind,
  { name: string; icon: string; text: string }
> = {
  weather: {
    name: "Погода",
    icon: "❄",
    text: "Сила всех карт этого ряда у обеих сторон становится 1",
  },
  clear: {
    name: "Ясная погода",
    icon: "☀",
    text: "Снимает всю погоду со всех рядов",
  },
  rune: {
    name: "Руна",
    icon: "ᛏ",
    text: "Ваши карты в ряду получают +2 к силе до конца раунда",
  },
  banner: {
    name: "Знамя",
    icon: "⚑",
    text: "Укрывает ряд от погоды до конца раунда",
  },
};

export const CARDS: CardDef[] = [
  // Свет, ближний бой
  {
    id: "kunkka",
    name: "Кунка",
    latin: "Kunkka",
    side: "radiant",
    kind: "hero",
    row: "melee",
    power: 7,
    ability: "commander",
  },
  {
    id: "dragon-knight",
    name: "Дракон-рыцарь",
    latin: "Dragon Knight",
    side: "radiant",
    kind: "hero",
    row: "melee",
    power: 7,
    ability: "morale",
  },
  {
    id: "axe",
    name: "Экс",
    latin: "Axe",
    side: "radiant",
    kind: "hero",
    row: "melee",
    power: 6,
    ability: "morale",
  },
  {
    id: "juggernaut",
    name: "Джаггернаут",
    latin: "Juggernaut",
    side: "radiant",
    kind: "hero",
    row: "melee",
    power: 7,
    ability: "none",
  },
  {
    id: "earthshaker",
    name: "Эршейкер",
    latin: "Earthshaker",
    side: "radiant",
    kind: "hero",
    row: "melee",
    power: 6,
    ability: "volley",
  },
  {
    id: "legion-commander",
    name: "Легион Командир",
    latin: "Legion Commander",
    side: "radiant",
    kind: "hero",
    row: "melee",
    power: 7,
    ability: "none",
  },
  {
    id: "brewmaster",
    name: "Пивовар",
    latin: "Brewmaster",
    side: "radiant",
    kind: "hero",
    row: "melee",
    power: 6,
    ability: "none",
  },
  {
    id: "bounty-hunter",
    name: "Охотник за головами",
    latin: "Bounty Hunter",
    side: "radiant",
    kind: "hero",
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
    kind: "hero",
    row: "ranged",
    power: 3,
    ability: "morale",
  },
  {
    id: "lina",
    name: "Лина",
    latin: "Lina",
    side: "radiant",
    kind: "hero",
    row: "ranged",
    power: 6,
    ability: "volley",
  },
  {
    id: "windranger",
    name: "Ветряная лучница",
    latin: "Windranger",
    side: "radiant",
    kind: "hero",
    row: "ranged",
    power: 5,
    ability: "volley",
  },
  {
    id: "drow-ranger",
    name: "Дроу",
    latin: "Drow Ranger",
    side: "radiant",
    kind: "hero",
    row: "ranged",
    power: 6,
    ability: "volley",
  },
  {
    id: "sniper",
    name: "Снайпер",
    latin: "Sniper",
    side: "radiant",
    kind: "hero",
    row: "ranged",
    power: 4,
    ability: "volley",
  },
  {
    id: "mirana",
    name: "Мирана",
    latin: "Mirana",
    side: "radiant",
    kind: "hero",
    row: "ranged",
    power: 7,
    ability: "none",
  },
  {
    id: "zeus",
    name: "Зевс",
    latin: "Zeus",
    side: "radiant",
    kind: "hero",
    row: "ranged",
    power: 8,
    ability: "volley",
  },
  {
    id: "dazzle",
    name: "Даззл",
    latin: "Dazzle",
    side: "radiant",
    kind: "hero",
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
    kind: "hero",
    row: "siege",
    power: 6,
    ability: "volley",
  },
  {
    id: "timbersaw",
    name: "Лесоруб",
    latin: "Timbersaw",
    side: "radiant",
    kind: "hero",
    row: "siege",
    power: 8,
    ability: "none",
  },
  {
    id: "gyrocopter",
    name: "Гиррокоптер",
    latin: "Gyrocopter",
    side: "radiant",
    kind: "hero",
    row: "siege",
    power: 6,
    ability: "volley",
  },
  {
    id: "tinker",
    name: "Тинкер",
    latin: "Tinker",
    side: "radiant",
    kind: "hero",
    row: "siege",
    power: 6,
    ability: "morale",
  },
  {
    id: "clockwerk",
    name: "Клокверк",
    latin: "Clockwerk",
    side: "radiant",
    kind: "hero",
    row: "siege",
    power: 6,
    ability: "none",
  },
  {
    id: "natures-prophet",
    name: "Пророк природы",
    latin: "Nature's Prophet",
    side: "radiant",
    kind: "hero",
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
    kind: "hero",
    row: "melee",
    power: 8,
    ability: "none",
  },
  {
    id: "wraith-king",
    name: "Король призраков",
    latin: "Wraith King",
    side: "dire",
    kind: "hero",
    row: "melee",
    power: 7,
    ability: "morale",
  },
  {
    id: "chaos-knight",
    name: "Хаос Найт",
    latin: "Chaos Knight",
    side: "dire",
    kind: "hero",
    row: "melee",
    power: 8,
    ability: "none",
  },
  {
    id: "night-stalker",
    name: "Ночной охотник",
    latin: "Night Stalker",
    side: "dire",
    kind: "hero",
    row: "melee",
    power: 6,
    ability: "none",
  },
  {
    id: "doom",
    name: "Дум",
    latin: "Doom",
    side: "dire",
    kind: "hero",
    row: "melee",
    power: 7,
    ability: "none",
  },
  {
    id: "tidehunter",
    name: "Тидахантер",
    latin: "Tidehunter",
    side: "dire",
    kind: "hero",
    row: "melee",
    power: 6,
    ability: "commander",
  },
  {
    id: "bloodseeker",
    name: "Кровоискатель",
    latin: "Bloodseeker",
    side: "dire",
    kind: "hero",
    row: "melee",
    power: 6,
    ability: "volley",
  },
  {
    id: "undying",
    name: "Нежить",
    latin: "Undying",
    side: "dire",
    kind: "hero",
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
    kind: "hero",
    row: "ranged",
    power: 8,
    ability: "volley",
  },
  {
    id: "lich",
    name: "Лич",
    latin: "Lich",
    side: "dire",
    kind: "hero",
    row: "ranged",
    power: 5,
    ability: "volley",
  },
  {
    id: "necrophos",
    name: "Некрофос",
    latin: "Necrophos",
    side: "dire",
    kind: "hero",
    row: "ranged",
    power: 6,
    ability: "none",
  },
  {
    id: "warlock",
    name: "Варлок",
    latin: "Warlock",
    side: "dire",
    kind: "hero",
    row: "ranged",
    power: 5,
    ability: "morale",
  },
  {
    id: "witch-doctor",
    name: "Ведьмак-доктор",
    latin: "Witch Doctor",
    side: "dire",
    kind: "hero",
    row: "ranged",
    power: 4,
    ability: "heal",
  },
  {
    id: "venomancer",
    name: "Веномансер",
    latin: "Venomancer",
    side: "dire",
    kind: "hero",
    row: "ranged",
    power: 5,
    ability: "volley",
  },
  {
    id: "bane",
    name: "Бэйн",
    latin: "Bane",
    side: "dire",
    kind: "hero",
    row: "ranged",
    power: 2,
    ability: "spy",
  },
  {
    id: "death-prophet",
    name: "Пророчица смерти",
    latin: "Death Prophet",
    side: "dire",
    kind: "hero",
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
    kind: "hero",
    row: "siege",
    power: 7,
    ability: "volley",
  },
  {
    id: "shadow-shaman",
    name: "Шаман теней",
    latin: "Shadow Shaman",
    side: "dire",
    kind: "hero",
    row: "siege",
    power: 6,
    ability: "morale",
  },
  {
    id: "beastmaster",
    name: "Повелитель зверей",
    latin: "Beastmaster",
    side: "dire",
    kind: "hero",
    row: "siege",
    power: 6,
    ability: "none",
  },
  {
    id: "lycan",
    name: "Ликан",
    latin: "Lycan",
    side: "dire",
    kind: "hero",
    row: "siege",
    power: 6,
    ability: "none",
  },
  {
    id: "broodmother",
    name: "Бруда",
    latin: "Broodmother",
    side: "dire",
    kind: "hero",
    row: "siege",
    power: 6,
    ability: "none",
  },
  {
    id: "visage",
    name: "Визаж",
    latin: "Visage",
    side: "dire",
    kind: "hero",
    row: "siege",
    power: 6,
    ability: "volley",
  },

  // Свет, особые карты: 3 погоды, ясная погода, 3 руны, знамя
  {
    id: "radiant-frost",
    name: "Трескучий мороз",
    latin: "Biting Frost",
    side: "radiant",
    kind: "weather",
    row: "melee",
    power: 0,
    ability: "none",
  },
  {
    id: "radiant-fog",
    name: "Кромешный туман",
    latin: "Impenetrable Fog",
    side: "radiant",
    kind: "weather",
    row: "ranged",
    power: 0,
    ability: "none",
  },
  {
    id: "radiant-rain",
    name: "Проливной дождь",
    latin: "Torrential Rain",
    side: "radiant",
    kind: "weather",
    row: "siege",
    power: 0,
    ability: "none",
  },
  {
    id: "radiant-clear",
    name: "Ясная погода",
    latin: "Clear Weather",
    side: "radiant",
    kind: "clear",
    row: null,
    power: 0,
    ability: "none",
  },
  {
    id: "radiant-rune-melee",
    name: "Руна войны",
    latin: "Rune of War",
    side: "radiant",
    kind: "rune",
    row: "melee",
    power: 0,
    ability: "none",
  },
  {
    id: "radiant-rune-ranged",
    name: "Руна охоты",
    latin: "Rune of the Hunt",
    side: "radiant",
    kind: "rune",
    row: "ranged",
    power: 0,
    ability: "none",
  },
  {
    id: "radiant-rune-siege",
    name: "Руна осады",
    latin: "Rune of Siege",
    side: "radiant",
    kind: "rune",
    row: "siege",
    power: 0,
    ability: "none",
  },
  {
    id: "radiant-banner",
    name: "Знамя Света",
    latin: "Banner of the Radiant",
    side: "radiant",
    kind: "banner",
    row: null,
    power: 0,
    ability: "none",
  },

  // Тьма, особые карты: 3 погоды, ясная погода, 3 руны, знамя
  {
    id: "dire-frost",
    name: "Трескучий мороз",
    latin: "Biting Frost",
    side: "dire",
    kind: "weather",
    row: "melee",
    power: 0,
    ability: "none",
  },
  {
    id: "dire-fog",
    name: "Кромешный туман",
    latin: "Impenetrable Fog",
    side: "dire",
    kind: "weather",
    row: "ranged",
    power: 0,
    ability: "none",
  },
  {
    id: "dire-rain",
    name: "Проливной дождь",
    latin: "Torrential Rain",
    side: "dire",
    kind: "weather",
    row: "siege",
    power: 0,
    ability: "none",
  },
  {
    id: "dire-clear",
    name: "Ясная погода",
    latin: "Clear Weather",
    side: "dire",
    kind: "clear",
    row: null,
    power: 0,
    ability: "none",
  },
  {
    id: "dire-rune-melee",
    name: "Руна войны",
    latin: "Rune of War",
    side: "dire",
    kind: "rune",
    row: "melee",
    power: 0,
    ability: "none",
  },
  {
    id: "dire-rune-ranged",
    name: "Руна охоты",
    latin: "Rune of the Hunt",
    side: "dire",
    kind: "rune",
    row: "ranged",
    power: 0,
    ability: "none",
  },
  {
    id: "dire-rune-siege",
    name: "Руна осады",
    latin: "Rune of Siege",
    side: "dire",
    kind: "rune",
    row: "siege",
    power: 0,
    ability: "none",
  },
  {
    id: "dire-banner",
    name: "Знамя Тьмы",
    latin: "Banner of the Dire",
    side: "dire",
    kind: "banner",
    row: null,
    power: 0,
    ability: "none",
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

/** Знак карты: способность героя или эмблема особой карты. */
export function cardIcon(def: CardDef): string {
  if (def.kind === "hero") return ABILITY_INFO[def.ability].icon;
  if (def.kind === "weather" && def.row) return WEATHER_INFO[def.row].icon;
  if (def.kind === "rune" && def.row) return RUNE_INFO[def.row].icon;
  return SPECIAL_INFO[def.kind].icon;
}

/** Короткое правило карты для карточки в руке и памятки. */
export function cardRule(def: CardDef): string {
  return def.kind === "hero"
    ? ABILITY_INFO[def.ability].text
    : SPECIAL_INFO[def.kind].text;
}

/** Куда ложится карта: ряд героя, ряд погоды/руны или «любой свой ряд» у знамени. */
export function cardScope(def: CardDef): string {
  if (def.kind === "banner")
    return `${SPECIAL_INFO.banner.icon} любой свой ряд`;
  if (def.kind === "clear") return `${SPECIAL_INFO.clear.icon} все ряды`;
  if (def.row) return `${ROW_INFO[def.row].icon} ${ROW_INFO[def.row].name}`;
  return "";
}

/** Вся коллекция стороны: 22 героя и 8 особых карт — из неё собирается колода. */
export function poolIds(side: Side): string[] {
  return CARDS.filter((card) => card.side === side).map((card) => card.id);
}

/** Размер колоды на матч: ровно 16 героев и 6 особых карт. */
export const DECK_HERO_COUNT = 16;
export const DECK_SPECIAL_COUNT = 6;
export const DECK_SIZE = DECK_HERO_COUNT + DECK_SPECIAL_COUNT;

const DEFAULT_HERO_IDS: Record<Side, string[]> = {
  radiant: [
    "kunkka",
    "dragon-knight",
    "juggernaut",
    "earthshaker",
    "legion-commander",
    "bounty-hunter",
    "crystal-maiden",
    "lina",
    "drow-ranger",
    "mirana",
    "zeus",
    "dazzle",
    "timbersaw",
    "techies",
    "tinker",
    "natures-prophet",
  ],
  dire: [
    "pudge",
    "wraith-king",
    "chaos-knight",
    "doom",
    "tidehunter",
    "bloodseeker",
    "shadow-fiend",
    "lich",
    "necrophos",
    "warlock",
    "venomancer",
    "bane",
    "pugna",
    "shadow-shaman",
    "beastmaster",
    "visage",
  ],
};

const DEFAULT_SPECIAL_SUFFIXES = [
  "frost",
  "fog",
  "rain",
  "clear",
  "banner",
  "rune-melee",
];

/** Набор колоды по умолчанию: 16 героев (6/6/4 по рядам) и 6 особых карт. */
export function defaultDeckIds(side: Side): string[] {
  return [
    ...DEFAULT_HERO_IDS[side],
    ...DEFAULT_SPECIAL_SUFFIXES.map((suffix) => `${side}-${suffix}`),
  ];
}

/** Проверяет колоду стороны; null — колоду можно брать в бой. */
export function deckProblem(side: Side, ids: string[]): string | null {
  const seen = new Set<string>();
  let heroes = 0;
  let specials = 0;
  for (const id of ids) {
    if (seen.has(id)) return "Карта выбрана дважды";
    seen.add(id);
    const card = BY_ID.get(id);
    if (!card) return `Неизвестная карта: ${id}`;
    if (card.side !== side) {
      return `Карта «${card.name}» не из коллекции стороны «${SIDE_INFO[side].name}»`;
    }
    if (card.kind === "hero") heroes += 1;
    else specials += 1;
  }
  if (heroes !== DECK_HERO_COUNT) {
    return `Нужно ровно ${DECK_HERO_COUNT} героев (выбрано ${heroes})`;
  }
  if (specials !== DECK_SPECIAL_COUNT) {
    return `Нужно ровно ${DECK_SPECIAL_COUNT} особых карт (выбрано ${specials})`;
  }
  return null;
}
