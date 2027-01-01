/**
 * Карта путешествий (этап 3): RTS-слой «Передышка».
 * Чистое состояние похода: узлы-регионы, туман войны, свечи, провизия,
 * здоровье, силы, улики, дары алтарей и выборы событий.
 * Золото, эссенция и уровень живут в общем профиле (`game1.menu-profile`),
 * сохранение похода — `game1.travel`.
 */

import type { BossId } from "./bosses";
import { CARDS } from "./cards";
import type { MenuProfile } from "./menu-profile";

export type TravelRegionId = "tavern" | "forest" | "city" | "pass" | "ruins";

export type TravelNodeType =
  | "tavern"
  | "camp"
  | "market"
  | "altar"
  | "event"
  | "battle"
  | "elite"
  | "boss";

export type TravelAltarPath = "forest" | "blood";

export type TravelBattleResult = "victory" | "defeat" | "draw";

export type TravelRegionInfo = {
  id: TravelRegionId;
  name: string;
  latin: string;
  icon: string;
  hint: string;
};

export type TravelNodeTypeInfo = {
  id: TravelNodeType;
  name: string;
  icon: string;
  hint: string;
};

export type TravelQuote = {
  speaker: string;
  text: string;
};

export type TravelNodeInfo = {
  id: string;
  region: TravelRegionId;
  type: TravelNodeType;
  name: string;
  heroId: string;
  /** Координаты узла на карте в процентах (0…100). */
  x: number;
  y: number;
  neighbors: readonly string[];
  description: string;
  quote?: TravelQuote;
  bossId?: BossId;
  requiresClues?: number;
  /** Шанс засады в процентах (0…100); показывается в тултипе узла. */
  ambushChance?: number;
};

export type TravelEventEffects = {
  gold?: number;
  essence?: number;
  clues?: number;
  health?: number;
  vigor?: number;
  candles?: number;
  provisions?: number;
};

export type TravelEventChoice = {
  id: string;
  label: string;
  hint: string;
  result: string;
  effects: TravelEventEffects;
};

export type TravelEventInfo = {
  id: string;
  nodeId: string;
  title: string;
  text: string;
  choices: readonly TravelEventChoice[];
};

export type TravelAltarChoice = {
  id: TravelAltarPath;
  name: string;
  hint: string;
  result: string;
};

export type TravelMarketItem = {
  id: string;
  name: string;
  hint: string;
  /** Изменение золота профиля: отрицательное — цена, положительное — выручка. */
  gold: number;
  effects?: TravelEventEffects;
  needsCard?: boolean;
  requiresEssence?: number;
};

export const TRAVEL_STORAGE_KEY = "game1.travel";
export const TRAVEL_START_NODE = "tavern";
export const TRAVEL_NODE_COUNT = 21;

export const TRAVEL_START_CANDLES = 6;
export const TRAVEL_START_PROVISIONS = 6;
export const TRAVEL_START_HEALTH = 10;
export const TRAVEL_START_VIGOR = 6;
export const TRAVEL_MAX_CANDLES = 9;
export const TRAVEL_MAX_PROVISIONS = 9;
export const TRAVEL_MAX_HEALTH = 10;
export const TRAVEL_MAX_VIGOR = 6;
export const TRAVEL_MAX_CLUES = 9;
export const TRAVEL_MAX_BLOOD_OATH = 3;
export const TRAVEL_MAX_UPGRADE = 2;
export const TRAVEL_FINAL_CLUES = 2;

export const TRAVEL_STEP_CANDLES = 1;
export const TRAVEL_STEP_PROVISIONS = 1;
export const TRAVEL_STEP_VIGOR = 1;
export const TRAVEL_BREATHER_VIGOR = 2;
export const TRAVEL_BREATHER_CANDLES = 1;
export const TRAVEL_BREATHER_PROVISIONS = 1;
export const TRAVEL_PROVISION_GOLD = 4;
export const TRAVEL_TAVERN_REST_GOLD = 6;
export const TRAVEL_CAMP_HEALTH = 4;
export const TRAVEL_CAMP_VIGOR = 3;
export const TRAVEL_CAMP_CANDLES = 1;
export const TRAVEL_CAMP_PROVISIONS = 2;
export const TRAVEL_TAVERN_CANDLES = 3;
export const TRAVEL_TAVERN_PROVISIONS = 3;
export const TRAVEL_ALTAR_BLOOD_HEALTH = 2;
export const TRAVEL_ALTAR_FOREST_ESSENCE = 1;
export const TRAVEL_DEFEAT_HEALTH = 3;
export const TRAVEL_DEFEAT_TAVERN_HEALTH = 3;
export const TRAVEL_DEFEAT_SUPPLIES = 3;
export const TRAVEL_DEFEAT_GOLD = 10;
export const TRAVEL_BLOOD_OATH_GOLD = 5;
export const TRAVEL_SELL_ESSENCE_GOLD = 15;

export const TRAVEL_BATTLE_REWARD: Record<
  "battle" | "elite" | "boss",
  { gold: number; essence: number; levels: number }
> = {
  battle: { gold: 20, essence: 0, levels: 0 },
  elite: { gold: 35, essence: 1, levels: 0 },
  boss: { gold: 60, essence: 2, levels: 1 },
};

export const TRAVEL_REGION_TOLL: Record<TravelRegionId, number> = {
  tavern: 0,
  forest: 0,
  city: 2,
  pass: 2,
  ruins: 3,
};

export const TRAVEL_THREAT: Record<TravelNodeType, number> = {
  tavern: 0,
  camp: 1,
  market: 1,
  altar: 2,
  event: 2,
  battle: 2,
  elite: 4,
  boss: 6,
};

export const TRAVEL_REGIONS: readonly TravelRegionInfo[] = [
  {
    id: "tavern",
    name: "Таверна у перекрёстка",
    latin: "Crossroads Tavern",
    icon: "🍺",
    hint: "Штаб отряда: ночлег, смена колоды и сохранение похода.",
  },
  {
    id: "forest",
    name: "Тёмный лес",
    latin: "The Darkwood",
    icon: "🌲",
    hint: "Владения Ковена Природы: засады, костры и алтарь у источника.",
  },
  {
    id: "city",
    name: "Готический город",
    latin: "Gothic City",
    icon: "🏰",
    hint: "Улицы под надзором Инквизиции: базар, заставы и ночные хищники.",
  },
  {
    id: "pass",
    name: "Перевал",
    latin: "The Pass",
    icon: "⛰",
    hint: "Горная дорога обозов: узкие тропы, ветра и алтарь на вершине.",
  },
  {
    id: "ruins",
    name: "Руины",
    latin: "The Ruins",
    icon: "🏛",
    hint: "Логово Древнего проклятия под маской Тёмного купца.",
  },
];

export const TRAVEL_NODE_TYPES: readonly TravelNodeTypeInfo[] = [
  {
    id: "tavern",
    name: "Таверна",
    icon: "🍺",
    hint: "Ночлег за золото, смена колоды, сохранение.",
  },
  {
    id: "camp",
    name: "Костёр",
    icon: "🔥",
    hint: "Бесплатный одноразовый отдых.",
  },
  {
    id: "market",
    name: "Базар",
    icon: "⚖",
    hint: "Припасы, эссенция и кузнец.",
  },
  {
    id: "altar",
    name: "Алтарь",
    icon: "🌿",
    hint: "Выбор Леса или Крови.",
  },
  {
    id: "event",
    name: "Событие",
    icon: "📜",
    hint: "Сюжетный выбор с последствиями.",
  },
  {
    id: "battle",
    name: "Бой",
    icon: "⚔",
    hint: "Карточная партия за награду.",
  },
  {
    id: "elite",
    name: "Элитный бой",
    icon: "🛡",
    hint: "Тяжёлый бой, выше награда и эссенция.",
  },
  {
    id: "boss",
    name: "Босс",
    icon: "👑",
    hint: "Оплот силы; финал требует улик.",
  },
];

/** Регионы на поле карты: левая/верхняя/ширина/высота в процентах. */
export const TRAVEL_REGION_BOUNDS: Record<
  TravelRegionId,
  { left: number; top: number; width: number; height: number }
> = {
  tavern: { left: 0, top: 0, width: 11, height: 100 },
  forest: { left: 11, top: 0, width: 27, height: 100 },
  city: { left: 38, top: 0, width: 24, height: 100 },
  pass: { left: 62, top: 0, width: 24, height: 44 },
  ruins: { left: 74, top: 44, width: 26, height: 56 },
};

export const TRAVEL_NODES: readonly TravelNodeInfo[] = [
  {
    id: "tavern",
    region: "tavern",
    type: "tavern",
    name: "Таверна у перекрёстка",
    heroId: "kunkka",
    x: 5,
    y: 50,
    neighbors: ["forest-edge", "city-gate"],
    description:
      "Тёплый свет, запах похлёбки и слухи со всего перекрёстка. Здесь можно перевести дух, сменить колоду и продолжить путь.",
    quote: {
      speaker: "Трактирщик",
      text: "Ночлег — шесть монет. За отдельную плату расскажу, что шепчут о серых плащах.",
    },
  },
  {
    id: "forest-edge",
    region: "forest",
    type: "battle",
    name: "Лесная засада",
    heroId: "drow-ranger",
    x: 15,
    y: 32,
    neighbors: ["tavern", "forest-camp", "forest-glade"],
    description:
      "Тропа в Тёмный лес уходит под сень. Кто-то следит из-под крон, и дорогу преграждают клинки.",
    ambushChance: 35,
  },
  {
    id: "forest-camp",
    region: "forest",
    type: "camp",
    name: "Костёр у ручья",
    heroId: "windranger",
    x: 17,
    y: 70,
    neighbors: ["forest-edge", "forest-glade", "forest-elite"],
    description:
      "Охотничий привал у ручья: огонь, сушёная рыба и немного покоя перед новой дорогой.",
    quote: {
      speaker: "Охотница",
      text: "Посиди у огня. Лес не любит торопливых.",
    },
  },
  {
    id: "forest-glade",
    region: "forest",
    type: "event",
    name: "Спор у поляны",
    heroId: "dazzle",
    x: 26,
    y: 50,
    neighbors: [
      "forest-edge",
      "forest-camp",
      "forest-altar",
      "forest-boss",
      "city-gate",
    ],
    description:
      "Друид и вампир сошлись над чашей источника. Оба зовут странника в свидетели и каждый просит о помощи.",
  },
  {
    id: "forest-altar",
    region: "forest",
    type: "altar",
    name: "Источник рощи",
    heroId: "crystal-maiden",
    x: 30,
    y: 22,
    neighbors: ["forest-glade", "forest-boss"],
    description:
      "Зелёный источник бьёт из корней древнего дерева. Шёпот листвы сулит силу, кровь — иную цену.",
    quote: {
      speaker: "Шёпот рощи",
      text: "Возьми сок корней или испей тёмной эссенции. Выбор один.",
    },
  },
  {
    id: "forest-elite",
    region: "forest",
    type: "elite",
    name: "Вожак стаи",
    heroId: "lycan",
    x: 30,
    y: 78,
    neighbors: ["forest-camp", "forest-boss"],
    description:
      "Оборотень с волчьей стаей перекрыл лесную дорогу. Здесь легко остаться без припасов и без головы.",
    ambushChance: 45,
  },
  {
    id: "forest-boss",
    region: "forest",
    type: "boss",
    name: "Хранитель рощи",
    heroId: "natures-prophet",
    x: 36,
    y: 52,
    neighbors: ["forest-glade", "forest-altar", "forest-elite", "city-gate"],
    description:
      "Друид, ослеплённый яростью Ковена, не слышит доводов и поднимает рощу против странника.",
    quote: {
      speaker: "Друид",
      text: "Ты пришёл с огнём Инквизиции? Тогда роща ответит.",
    },
    bossId: "druid",
    ambushChance: 50,
  },
  {
    id: "city-gate",
    region: "city",
    type: "event",
    name: "Застава инквизиции",
    heroId: "legion-commander",
    x: 43,
    y: 48,
    neighbors: [
      "tavern",
      "forest-glade",
      "forest-boss",
      "city-market",
      "city-camp",
      "city-altar",
    ],
    description:
      "Серые плащи обыскивают повозки и уводят тех, на кого падёт подозрение. В тени заставы кто-то плачет.",
  },
  {
    id: "city-market",
    region: "city",
    type: "market",
    name: "Базар теней",
    heroId: "tinker",
    x: 48,
    y: 72,
    neighbors: ["city-gate", "city-elite", "city-altar"],
    description:
      "Под прилавками торгуют всем, что не прошло досмотр: припасами, слухами и эссенцией.",
    quote: {
      speaker: "Торговец",
      text: "Золото любят все, даже те, кто клянётся в бедности. Что берём?",
    },
  },
  {
    id: "city-camp",
    region: "city",
    type: "camp",
    name: "Постоялый двор",
    heroId: "brewmaster",
    x: 49,
    y: 22,
    neighbors: ["city-gate", "city-altar", "pass-camp"],
    description:
      "Задняя комната с очагом, где можно перевести дух вдали от патрулей и дозорных вышек.",
    quote: {
      speaker: "Хозяин",
      text: "Панда у стойки не задаёт вопросов, если платят за эль.",
    },
  },
  {
    id: "city-altar",
    region: "city",
    type: "altar",
    name: "Алтарь пламени",
    heroId: "lina",
    x: 54,
    y: 48,
    neighbors: [
      "city-gate",
      "city-market",
      "city-camp",
      "city-elite",
      "city-boss",
      "pass-camp",
    ],
    description:
      "Огарок свечи и старый алтарь на перекрёстке городских крыш. Лес и Кровь спорят и здесь.",
    quote: {
      speaker: "Алтарь",
      text: "Пламя помнит имена тех, кто выбирал.",
    },
  },
  {
    id: "city-elite",
    region: "city",
    type: "elite",
    name: "Ночная охота",
    heroId: "bloodseeker",
    x: 58,
    y: 74,
    neighbors: ["city-market", "city-altar", "city-boss"],
    description:
      "Охотник за кровью устроил засаду в переулке. Его трофей — чужие страхи.",
    ambushChance: 40,
  },
  {
    id: "city-boss",
    region: "city",
    type: "boss",
    name: "Ночной владыка",
    heroId: "night-stalker",
    x: 62,
    y: 44,
    neighbors: ["city-altar", "city-elite", "pass-ridge"],
    description:
      "Вампир-аристократ правит ночными кварталами и не намерен уступать дорогу чужаку.",
    quote: {
      speaker: "Вампир",
      text: "Кровь ночи не делится властью с чужаками.",
    },
    bossId: "vampire",
    ambushChance: 50,
  },
  {
    id: "pass-camp",
    region: "pass",
    type: "camp",
    name: "Лагерь у перевала",
    heroId: "beastmaster",
    x: 67,
    y: 18,
    neighbors: ["city-camp", "city-altar", "pass-ridge", "pass-event"],
    description:
      "Костёр под навесом скалы, где пастухи пережидают ветер и пересказывают дорожные вести.",
    quote: {
      speaker: "Пастух",
      text: "Ветер несёт песок Инквизиции. Не задерживайся.",
    },
  },
  {
    id: "pass-ridge",
    region: "pass",
    type: "battle",
    name: "Перевал",
    heroId: "earthshaker",
    x: 72,
    y: 34,
    neighbors: [
      "city-boss",
      "pass-camp",
      "pass-event",
      "pass-altar",
      "ruins-gate",
    ],
    description:
      "Узкая тропа над пропастью: камни осыпаются под ногами, а впереди уже ждут чужие клинки.",
    ambushChance: 30,
  },
  {
    id: "pass-event",
    region: "pass",
    type: "event",
    name: "Обоз инквизиции",
    heroId: "mirana",
    x: 77,
    y: 14,
    neighbors: ["pass-camp", "pass-ridge", "pass-altar"],
    description:
      "Крытая повозка с приказами и припасами медленно ползёт по серпантину. Возчик то и дело оглядывается.",
  },
  {
    id: "pass-altar",
    region: "pass",
    type: "altar",
    name: "Алтарь на вершине",
    heroId: "zeus",
    x: 81,
    y: 30,
    neighbors: ["pass-event", "pass-ridge", "ruins-altar"],
    description:
      "Каменный стол на ветру: древние руны зовут выбрать Лес или Кровь.",
    quote: {
      speaker: "Вершина",
      text: "Гром не различает добрых и злых. Выбирай сам.",
    },
  },
  {
    id: "ruins-gate",
    region: "ruins",
    type: "elite",
    name: "Стражи руин",
    heroId: "undying",
    x: 79,
    y: 56,
    neighbors: ["pass-ridge", "ruins-market", "ruins-altar"],
    description:
      "Нежить в ржавых латах охраняет пролом в древней стене. За ней начинаются владения купца.",
    ambushChance: 40,
  },
  {
    id: "ruins-market",
    region: "ruins",
    type: "market",
    name: "Лавка контрабандиста",
    heroId: "pudge",
    x: 76,
    y: 82,
    neighbors: ["ruins-gate", "ruins-altar", "ruins-boss"],
    description:
      "Мясник у развалин продаёт всё, что вынес из руин, и не задаёт лишних вопросов.",
    quote: {
      speaker: "Контрабандист",
      text: "Тут пахнет древностью. И золотом. Мне больше нравится второе.",
    },
  },
  {
    id: "ruins-altar",
    region: "ruins",
    type: "altar",
    name: "Проклятый источник",
    heroId: "necrophos",
    x: 88,
    y: 46,
    neighbors: ["ruins-gate", "ruins-market", "pass-altar", "ruins-boss"],
    description:
      "Чёрная вода сочится из трещин алтаря. Последний выбор перед логовом Тёмного купца.",
    quote: {
      speaker: "Источник",
      text: "Лес даст корни. Кровь даст силу. Руины дадут ответ.",
    },
  },
  {
    id: "ruins-boss",
    region: "ruins",
    type: "boss",
    name: "Тёмный купец",
    heroId: "chaos-knight",
    x: 92,
    y: 72,
    neighbors: ["ruins-market", "ruins-altar"],
    description:
      "Под маской Тёмного купца — хранитель Древнего проклятия и заказчик Инквизиции. Чтобы выйти на его след, нужно не меньше двух улик.",
    quote: {
      speaker: "Тёмный купец",
      text: "Улики — тоже товар. Жаль, что ты не умеешь торговаться.",
    },
    bossId: "merchant",
    requiresClues: TRAVEL_FINAL_CLUES,
    ambushChance: 55,
  },
];

export const TRAVEL_EVENTS: readonly TravelEventInfo[] = [
  {
    id: "forest-glade",
    nodeId: "forest-glade",
    title: "Спор у поляны",
    text: "Друид Ковена и вампир из Кланов Ночи делят чашу источника. Оба изранены, оба зовут странника свидетелем. Кто-то из них лжёт, но оба говорят об одном: в лесу появились люди в серых плащах.",
    choices: [
      {
        id: "protect-grove",
        label: "Защитить рощу",
        hint: "Друид даст знак Инквизиции. Придётся принять удар на себя.",
        effects: { clues: 1, health: -1 },
        result:
          "Вы встаёте на сторону друида. В схватке с людьми в серых плащах вы ранены, зато друид показывает печать инквизитора — первую улику.",
      },
      {
        id: "aid-vampire",
        label: "Помочь вампиру",
        hint: "Вампир заплатит золотом и шепнёт, где искать след.",
        effects: { gold: 12, clues: 1, vigor: -1 },
        result:
          "Вампир отдаёт кошель и рассказывает о заказчике в руинах. Ночь отнимает часть сил, зато улика у вас в руках.",
      },
      {
        id: "pass-by",
        label: "Пройти мимо",
        hint: "Не ввязываться в чужую распрю.",
        effects: { candles: 1 },
        result:
          "Вы обходите поляну стороной. В траве блестит оброненная кем-то свеча — хоть какая-то добыча.",
      },
    ],
  },
  {
    id: "city-gate",
    nodeId: "city-gate",
    title: "Застава инквизиции",
    text: "Серые плащи обыскивают повозки. У стены плачет семья беглецов, а на плахе уже готовят приговор. Стражник в стороне шепчет: «За золото можно закрыть глаза, за два — открыть».",
    choices: [
      {
        id: "warn-family",
        label: "Предупредить семью",
        hint: "Проводить беглецов до безопасных улиц за 5 золота. Вы узнаете, куда ведут приказы.",
        effects: { gold: -5, clues: 1 },
        result:
          "Вы проводите семью задними дворами. В благодарность они отдают обрывок приказа с печатью — новую улику.",
      },
      {
        id: "betray-druid",
        label: "Сдать беглеца",
        hint: "Донести инквизиции и получить награду.",
        effects: { gold: 20, provisions: 1 },
        result:
          "Стражник доволен доносом: вы получаете 20 золота и узелок с провизией. Улика остаётся у Инквизиции, а на душе — тяжесть.",
      },
      {
        id: "walk-away",
        label: "Не вмешиваться",
        hint: "Переждать обыск в тени.",
        effects: { vigor: 1 },
        result:
          "Вы пережидаете суету в тени и переводите дух. Застава отпускает вас без вопросов, но и без подсказок.",
      },
    ],
  },
  {
    id: "pass-event",
    nodeId: "pass-event",
    title: "Обоз инквизиции",
    text: "Крытая повозка с приказами и припасами ползёт по серпантину. Возчик проверяет замок на ящике и не замечает, что за скалой уже собирается тень.",
    choices: [
      {
        id: "ambush",
        label: "Перехватить приказ",
        hint: "Рискнуть здоровьем ради улики и 8 золота.",
        effects: { clues: 1, health: -2, gold: 8 },
        result:
          "Вы вскрываете ящик и забираете приказ с печатью Тёмного купца. Охрана не сдаётся дёшево: вы ранены, но улика и кошель при вас.",
      },
      {
        id: "deal",
        label: "Договориться с возчиком",
        hint: "Заплатить 6 золота за две порции провизии.",
        effects: { gold: -6, provisions: 2 },
        result:
          "Возчик берёт монеты и молча передаёт две порции провизии. «Я тут никого не видел», — говорит он, глядя в сторону.",
      },
      {
        id: "bypass",
        label: "Обойти обоз",
        hint: "Не рисковать и срезать тропой.",
        effects: { candles: 1 },
        result:
          "Вы обходите обоз по тропе и находите в расщелине свечу, оброненную путником. Риска никакого, улик — тоже.",
      },
    ],
  },
];

export const TRAVEL_ALTAR_CHOICES: readonly TravelAltarChoice[] = [
  {
    id: "forest",
    name: "Путь Леса",
    hint: "1 эссенция · выберите героя колоды и усильте его на +1 к силе (максимум +2).",
    result: "Сок корней впитывается в карту: герой стал сильнее в боях.",
  },
  {
    id: "blood",
    name: "Путь Крови",
    hint: "−2 здоровья · +1 эссенция в профиль и +1 уровень дара «Кровавый обет» (+5 золота за победу).",
    result:
      "Тёмная эссенция обжигает ладонь и наполняет кошелёк. Кровавый обет крепнет.",
  },
];

export const TRAVEL_MARKET_ITEMS: readonly TravelMarketItem[] = [
  {
    id: "provisions",
    name: "Провизия +2",
    hint: "Две порции в дорогу (максимум 9).",
    gold: -8,
    effects: { provisions: 2 },
  },
  {
    id: "candles",
    name: "Свечи +2",
    hint: "Две свечи для ночных переходов (максимум 9).",
    gold: -8,
    effects: { candles: 2 },
  },
  {
    id: "potion",
    name: "Зелье +3 здоровья",
    hint: "Лечебная настойка (максимум 10).",
    gold: -10,
    effects: { health: 3 },
  },
  {
    id: "tonic",
    name: "Настой +2 сил",
    hint: "Бодрит и восстанавливает силы (максимум 6).",
    gold: -10,
    effects: { vigor: 2 },
  },
  {
    id: "essence",
    name: "Тёмная эссенция +1",
    hint: "Редкий ресурс для алтарей и кузнеца.",
    gold: -25,
    effects: { essence: 1 },
  },
  {
    id: "smith",
    name: "Кузнец: усилить карту +1",
    hint: "Выберите героя колоды: +1 к силе в боях (максимум +2 на карту).",
    gold: -40,
    needsCard: true,
  },
  {
    id: "sell-essence",
    name: "Продать эссенцию x1",
    hint: "Обменять одну эссенцию на 15 золота.",
    gold: TRAVEL_SELL_ESSENCE_GOLD,
    requiresEssence: 1,
  },
];

export type TravelNodeLookup = {
  node: TravelNodeInfo;
  type: TravelNodeTypeInfo;
  region: TravelRegionInfo;
};

const NODE_MAP = new Map(TRAVEL_NODES.map((node) => [node.id, node]));
const NODE_TYPE_MAP = new Map(TRAVEL_NODE_TYPES.map((info) => [info.id, info]));
const REGION_MAP = new Map(TRAVEL_REGIONS.map((info) => [info.id, info]));
const EVENT_MAP = new Map(TRAVEL_EVENTS.map((event) => [event.nodeId, event]));
const MARKET_MAP = new Map(TRAVEL_MARKET_ITEMS.map((item) => [item.id, item]));

export function getTravelNode(id: string): TravelNodeInfo | undefined {
  return NODE_MAP.get(id);
}

export function getTravelNodeType(type: TravelNodeType): TravelNodeTypeInfo {
  return NODE_TYPE_MAP.get(type) ?? TRAVEL_NODE_TYPES[0];
}

export function getTravelRegion(region: TravelRegionId): TravelRegionInfo {
  return REGION_MAP.get(region) ?? TRAVEL_REGIONS[0];
}

export function getTravelEvent(nodeId: string): TravelEventInfo | undefined {
  return EVENT_MAP.get(nodeId);
}

export function getTravelMarketItem(
  itemId: string,
): TravelMarketItem | undefined {
  return MARKET_MAP.get(itemId);
}

export function isBattleNode(node: TravelNodeInfo): boolean {
  return (
    node.type === "battle" || node.type === "elite" || node.type === "boss"
  );
}

export function travelNodeThreat(node: TravelNodeInfo): number {
  return TRAVEL_THREAT[node.type];
}

const STAKE_EFFECT_WORDS: Record<
  keyof TravelEventEffects,
  { one: string; many: string }
> = {
  gold: { one: "золото", many: "золота" },
  essence: { one: "эссенция", many: "эссенции" },
  clues: { one: "улика", many: "улик" },
  health: { one: "здоровье", many: "здоровья" },
  vigor: { one: "сила", many: "сил" },
  candles: { one: "свеча", many: "свечей" },
  provisions: { one: "провизия", many: "провизии" },
};

function formatStakeEffects(
  effects: TravelEventEffects,
  sign: 1 | -1,
): string[] {
  const parts: string[] = [];
  for (const key of Object.keys(
    STAKE_EFFECT_WORDS,
  ) as (keyof TravelEventEffects)[]) {
    const value = effects[key];
    if (!value || Math.sign(value) !== sign) continue;
    const abs = Math.abs(value);
    const words = STAKE_EFFECT_WORDS[key];
    parts.push(
      `${sign > 0 ? "+" : "−"}${abs} ${abs === 1 ? words.one : words.many}`,
    );
  }
  return parts;
}

export type TravelNodeStakes = {
  reward: string;
  penalty: string;
};

/** Короткая сводка награды и расплаты узла для тултипа. */
export function getTravelNodeStakes(nodeId: string): TravelNodeStakes {
  const node = getTravelNode(nodeId);
  if (!node) return { reward: "", penalty: "" };
  if (isBattleNode(node)) {
    const reward =
      TRAVEL_BATTLE_REWARD[node.type as "battle" | "elite" | "boss"];
    const rewardParts = [`+${reward.gold} золота`];
    if (reward.essence > 0) rewardParts.push(`+${reward.essence} эссенции`);
    if (reward.levels > 0) rewardParts.push(`+${reward.levels} уровень`);
    return {
      reward: `Победа: ${rewardParts.join(", ")}`,
      penalty: `Поражение: −${TRAVEL_DEFEAT_HEALTH} здоровья; при 0 — возврат в таверну и −${TRAVEL_DEFEAT_GOLD} золота`,
    };
  }
  switch (node.type) {
    case "tavern":
      return {
        reward: `Ночлег: здоровье и силы до максимума, +${TRAVEL_TAVERN_CANDLES} свечи, +${TRAVEL_TAVERN_PROVISIONS} провизии`,
        penalty: `Ночлег стоит ${TRAVEL_TAVERN_REST_GOLD} золота`,
      };
    case "camp":
      return {
        reward: `Отдых: +${TRAVEL_CAMP_HEALTH} здоровья, +${TRAVEL_CAMP_VIGOR} силы, +${TRAVEL_CAMP_CANDLES} свеча, +${TRAVEL_CAMP_PROVISIONS} провизии`,
        penalty: "Отдых один раз на узел",
      };
    case "market":
      return {
        reward: "Припасы, зелья, настой, эссенция и усиление героя",
        penalty: `Покупки за золото; продажа эссенции +${TRAVEL_SELL_ESSENCE_GOLD} золота`,
      };
    case "altar":
      return {
        reward: `Путь Леса: +1 к силе героя за ${TRAVEL_ALTAR_FOREST_ESSENCE} эссенцию; Путь Крови: +1 эссенция и +1 обет`,
        penalty: `Путь Крови: −${TRAVEL_ALTAR_BLOOD_HEALTH} здоровья; выбор один на узел`,
      };
    case "event": {
      const event = getTravelEvent(node.id);
      if (!event) return { reward: "", penalty: "" };
      const rewards = new Set<string>();
      const penalties = new Set<string>();
      for (const choice of event.choices) {
        for (const part of formatStakeEffects(choice.effects, 1)) {
          rewards.add(part);
        }
        for (const part of formatStakeEffects(choice.effects, -1)) {
          penalties.add(part);
        }
      }
      return {
        reward: [...rewards].join(", ") || "Сюжетный выбор",
        penalty: [...penalties].join(", ") || "Без расплаты",
      };
    }
    default:
      return { reward: "", penalty: "" };
  }
}

/** Кратчайшее число шагов по дорогам от текущего узла (Infinity — недостижим). */
export function travelNodeDistance(state: TravelState, nodeId: string): number {
  if (!NODE_ID_SET.has(nodeId)) return Number.POSITIVE_INFINITY;
  const distances = new Map<string, number>([[state.currentId, 0]]);
  const queue: string[] = [state.currentId];
  for (let index = 0; index < queue.length; index += 1) {
    const id = queue[index];
    const distance = distances.get(id) ?? 0;
    if (id === nodeId) return distance;
    const node = getTravelNode(id);
    if (!node) continue;
    for (const neighbor of node.neighbors) {
      if (distances.has(neighbor)) continue;
      distances.set(neighbor, distance + 1);
      queue.push(neighbor);
    }
  }
  return Number.POSITIVE_INFINITY;
}

/** Логическое поле карты (x/y 0…100) переводится в мир 1000×640 наклонной аксонометрией. */
export const TRAVEL_WORLD_WIDTH = 1000;
export const TRAVEL_WORLD_HEIGHT = 640;

export function projectTravelPoint(
  x: number,
  y: number,
): { x: number; y: number } {
  return {
    x: 525 + (x - 48) * 8.2 - (y - 48) * 1.6,
    y: 320 + (x - 48) * 1.35 + (y - 48) * 4.35,
  };
}

export type TravelState = {
  currentId: string;
  visited: string[];
  revealed: string[];
  cleared: string[];
  rested: string[];
  breathers: string[];
  altarChoices: Record<string, TravelAltarPath>;
  eventChoices: Record<string, string>;
  upgrades: Record<string, number>;
  bloodOath: number;
  clues: number;
  candles: number;
  provisions: number;
  health: number;
  vigor: number;
  steps: number;
  victories: number;
  log: string[];
};

export type TravelStepCost = {
  candles: number;
  provisions: number;
  vigor: number;
  gold: number;
  usesGoldForProvisions: boolean;
};

export type TravelMoveCheck = {
  ok: boolean;
  reason: string;
  cost: TravelStepCost;
};

export type TravelBreatherCheck = {
  ok: boolean;
  reason: string;
};

export type TravelProfileDelta = {
  gold?: number;
  essence?: number;
  level?: number;
};

export type TravelActionResult = {
  state: TravelState;
  profile: MenuProfile;
  ok: boolean;
  message: string;
};

export const TRAVEL_FINAL_NODE = "ruins-boss";
const TRAVEL_LOG_LIMIT = 12;
const NODE_IDS = TRAVEL_NODES.map((node) => node.id);
const NODE_ID_SET = new Set(NODE_IDS);
const HERO_CARD_IDS = new Set(
  CARDS.filter((card) => card.kind === "hero").map((card) => card.id),
);
const CARD_NAMES = new Map(CARDS.map((card) => [card.id, card.name]));

export function isHeroCardId(id: string): boolean {
  return HERO_CARD_IDS.has(id);
}

export function getCardDisplayName(id: string): string {
  return CARD_NAMES.get(id) ?? id;
}

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function uniqueKnownNodes(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const result: string[] = [];
  for (const item of value) {
    if (typeof item === "string" && NODE_ID_SET.has(item)) {
      if (!result.includes(item)) result.push(item);
    }
  }
  return result;
}

function orderedNodes(ids: Iterable<string>): string[] {
  const set = new Set(ids);
  return NODE_IDS.filter((id) => set.has(id));
}

/** Узел и все его соседи — то, что открывает вход в узел. */
export function revealAround(
  revealed: readonly string[],
  nodeId: string,
): string[] {
  const next = new Set(revealed.filter((id) => NODE_ID_SET.has(id)));
  const node = getTravelNode(nodeId);
  if (!node) return orderedNodes(next);
  next.add(node.id);
  for (const neighbor of node.neighbors) next.add(neighbor);
  return orderedNodes(next);
}

export function createDefaultTravelState(): TravelState {
  return {
    currentId: TRAVEL_START_NODE,
    visited: [TRAVEL_START_NODE],
    revealed: revealAround([], TRAVEL_START_NODE),
    cleared: [],
    rested: [],
    breathers: [],
    altarChoices: {},
    eventChoices: {},
    upgrades: {},
    bloodOath: 0,
    clues: 0,
    candles: TRAVEL_START_CANDLES,
    provisions: TRAVEL_START_PROVISIONS,
    health: TRAVEL_START_HEALTH,
    vigor: TRAVEL_START_VIGOR,
    steps: 0,
    victories: 0,
    log: ["Поход начинается в таверне у перекрёстка."],
  };
}

export const DEFAULT_TRAVEL_STATE: TravelState = createDefaultTravelState();

/** Приводит любые данные из localStorage к целому состоянию похода. */
export function sanitizeTravelState(value: unknown): TravelState {
  const base = createDefaultTravelState();
  const source =
    value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};
  const currentId =
    typeof source.currentId === "string" && NODE_ID_SET.has(source.currentId)
      ? source.currentId
      : base.currentId;
  const visited = uniqueKnownNodes(source.visited);
  if (!visited.includes(currentId)) visited.push(currentId);
  const revealedSet = new Set<string>(
    uniqueKnownNodes(source.revealed).concat(visited),
  );
  for (const id of revealAround([], currentId)) revealedSet.add(id);

  const cleared = uniqueKnownNodes(source.cleared).filter((id) => {
    const node = getTravelNode(id);
    return node ? isBattleNode(node) : false;
  });
  const rested = uniqueKnownNodes(source.rested).filter(
    (id) => getTravelNode(id)?.type === "camp",
  );
  const breathers = uniqueKnownNodes(source.breathers);

  const altarChoices: Record<string, TravelAltarPath> = {};
  if (source.altarChoices && typeof source.altarChoices === "object") {
    for (const [nodeId, path] of Object.entries(
      source.altarChoices as Record<string, unknown>,
    )) {
      if (
        getTravelNode(nodeId)?.type === "altar" &&
        (path === "forest" || path === "blood")
      ) {
        altarChoices[nodeId] = path;
      }
    }
  }

  const eventChoices: Record<string, string> = {};
  if (source.eventChoices && typeof source.eventChoices === "object") {
    for (const [nodeId, choiceId] of Object.entries(
      source.eventChoices as Record<string, unknown>,
    )) {
      const event = getTravelEvent(nodeId);
      if (
        event &&
        typeof choiceId === "string" &&
        event.choices.some((choice) => choice.id === choiceId)
      ) {
        eventChoices[nodeId] = choiceId;
      }
    }
  }

  const upgrades: Record<string, number> = {};
  if (source.upgrades && typeof source.upgrades === "object") {
    for (const [cardId, level] of Object.entries(
      source.upgrades as Record<string, unknown>,
    )) {
      if (!HERO_CARD_IDS.has(cardId)) continue;
      if (typeof level !== "number" || !Number.isFinite(level)) continue;
      const clean = clampInt(level, 0, TRAVEL_MAX_UPGRADE);
      if (clean > 0) upgrades[cardId] = clean;
    }
  }

  const logSource = Array.isArray(source.log)
    ? source.log
        .filter((line): line is string => typeof line === "string")
        .map((line) => line.slice(0, 240))
        .slice(-TRAVEL_LOG_LIMIT)
    : [];
  const log = logSource.length > 0 ? logSource : base.log;

  const orderedVisited = orderedNodes(visited);
  const orderedRevealed = orderedNodes(revealedSet);
  const orderedCleared = orderedNodes(cleared);
  const orderedRested = orderedNodes(rested);
  const orderedBreathers = orderedNodes(breathers);
  const bloodOath = clampInt(
    typeof source.bloodOath === "number" ? source.bloodOath : 0,
    0,
    TRAVEL_MAX_BLOOD_OATH,
  );
  const clues = clampInt(
    typeof source.clues === "number" ? source.clues : 0,
    0,
    TRAVEL_MAX_CLUES,
  );
  let candles = clampInt(
    typeof source.candles === "number" ? source.candles : base.candles,
    0,
    TRAVEL_MAX_CANDLES,
  );
  let provisions = clampInt(
    typeof source.provisions === "number" ? source.provisions : base.provisions,
    0,
    TRAVEL_MAX_PROVISIONS,
  );
  let health = clampInt(
    typeof source.health === "number" ? source.health : base.health,
    0,
    TRAVEL_MAX_HEALTH,
  );
  let vigor = clampInt(
    typeof source.vigor === "number" ? source.vigor : base.vigor,
    0,
    TRAVEL_MAX_VIGOR,
  );
  const steps = clampInt(
    typeof source.steps === "number" ? source.steps : 0,
    0,
    Number.MAX_SAFE_INTEGER,
  );
  const victories = clampInt(
    typeof source.victories === "number" ? source.victories : 0,
    0,
    Number.MAX_SAFE_INTEGER,
  );

  // Испорченный/устаревший старт у таверны (0 свечей или 0 сил до первого шага)
  // лечим стартовыми припасами, но не трогаем честные нули в середине похода.
  const pristineStart =
    currentId === TRAVEL_START_NODE &&
    orderedVisited.length === 1 &&
    orderedVisited[0] === TRAVEL_START_NODE &&
    orderedCleared.length === 0 &&
    orderedRested.length === 0 &&
    orderedBreathers.length === 0 &&
    Object.keys(altarChoices).length === 0 &&
    Object.keys(eventChoices).length === 0 &&
    Object.keys(upgrades).length === 0 &&
    steps === 0 &&
    victories === 0;
  if (pristineStart) {
    if (candles < 1) candles = TRAVEL_START_CANDLES;
    if (vigor < 1) vigor = TRAVEL_START_VIGOR;
    if (provisions < 1) provisions = TRAVEL_START_PROVISIONS;
    if (health < 1) health = TRAVEL_START_HEALTH;
  }

  return {
    currentId,
    visited: orderedVisited,
    revealed: orderedRevealed,
    cleared: orderedCleared,
    rested: orderedRested,
    breathers: orderedBreathers,
    altarChoices,
    eventChoices,
    upgrades,
    bloodOath,
    clues,
    candles,
    provisions,
    health,
    vigor,
    steps,
    victories,
    log,
  };
}

export function applyProfileDelta(
  profile: MenuProfile,
  delta: TravelProfileDelta,
): MenuProfile {
  return {
    ...profile,
    gold: Math.max(0, Math.round(profile.gold + (delta.gold ?? 0))),
    essence: Math.max(0, Math.round(profile.essence + (delta.essence ?? 0))),
    level: Math.max(1, Math.round(profile.level + (delta.level ?? 0))),
  };
}

export function applyTravelEffects(
  state: TravelState,
  effects: TravelEventEffects,
  floorHealth = 1,
): TravelState {
  return {
    ...state,
    clues: clampInt(state.clues + (effects.clues ?? 0), 0, TRAVEL_MAX_CLUES),
    health: clampInt(
      state.health + (effects.health ?? 0),
      floorHealth,
      TRAVEL_MAX_HEALTH,
    ),
    vigor: clampInt(state.vigor + (effects.vigor ?? 0), 0, TRAVEL_MAX_VIGOR),
    candles: clampInt(
      state.candles + (effects.candles ?? 0),
      0,
      TRAVEL_MAX_CANDLES,
    ),
    provisions: clampInt(
      state.provisions + (effects.provisions ?? 0),
      0,
      TRAVEL_MAX_PROVISIONS,
    ),
  };
}

function withLog(state: TravelState, message: string): TravelState {
  return {
    ...state,
    log: [...state.log, message].slice(-TRAVEL_LOG_LIMIT),
  };
}

function fail(
  state: TravelState,
  profile: MenuProfile,
  message: string,
): TravelActionResult {
  return { state, profile, ok: false, message };
}

export function travelStepCost(
  state: TravelState,
  nodeId: string,
): TravelStepCost {
  const node = getTravelNode(nodeId);
  const current = getTravelNode(state.currentId);
  if (!node || !current) {
    return {
      candles: TRAVEL_STEP_CANDLES,
      provisions: TRAVEL_STEP_PROVISIONS,
      vigor: TRAVEL_STEP_VIGOR,
      gold: 0,
      usesGoldForProvisions: false,
    };
  }
  const crossRegion = node.region !== current.region;
  const toll = crossRegion ? TRAVEL_REGION_TOLL[node.region] : 0;
  const usesGoldForProvisions = state.provisions < TRAVEL_STEP_PROVISIONS;
  const gold = toll + (usesGoldForProvisions ? TRAVEL_PROVISION_GOLD : 0);
  return {
    candles: TRAVEL_STEP_CANDLES,
    provisions: usesGoldForProvisions ? 0 : TRAVEL_STEP_PROVISIONS,
    vigor: TRAVEL_STEP_VIGOR,
    gold,
    usesGoldForProvisions,
  };
}

export function canMoveTo(
  state: TravelState,
  nodeId: string,
  profile: MenuProfile,
): TravelMoveCheck {
  const node = getTravelNode(nodeId);
  const current = getTravelNode(state.currentId);
  const cost = travelStepCost(state, nodeId);
  if (!node || !current) {
    return { ok: false, reason: "Неизвестный узел", cost };
  }
  if (nodeId === state.currentId) {
    return { ok: false, reason: "Вы уже здесь", cost };
  }
  if (!state.revealed.includes(nodeId)) {
    return { ok: false, reason: "Узел скрыт туманом войны", cost };
  }
  if (!current.neighbors.includes(nodeId)) {
    return { ok: false, reason: "Отсюда нет прямой дороги", cost };
  }
  const needClues = node.requiresClues ?? 0;
  if (state.clues < needClues) {
    return {
      ok: false,
      reason: `Нужно улик: ${needClues} (есть ${state.clues})`,
      cost,
    };
  }
  if (state.candles < cost.candles) {
    return { ok: false, reason: "Нужна свеча", cost };
  }
  if (state.vigor < cost.vigor) {
    return {
      ok: false,
      reason: "Силы на исходе — нужна передышка",
      cost,
    };
  }
  if (profile.gold < cost.gold) {
    return {
      ok: false,
      reason: cost.usesGoldForProvisions
        ? "Нет провизии и не хватает золота на припасы"
        : "Не хватает золота на пошлину",
      cost,
    };
  }
  return { ok: true, reason: "", cost };
}

export function moveTo(
  state: TravelState,
  nodeId: string,
  profile: MenuProfile,
): TravelActionResult {
  const check = canMoveTo(state, nodeId, profile);
  if (!check.ok) return fail(state, profile, check.reason);
  const node = getTravelNode(nodeId);
  if (!node) return fail(state, profile, "Неизвестный узел");
  const beforeRevealed = state.revealed.length;
  const revealed = revealAround(state.revealed, nodeId);
  const visited = state.visited.includes(nodeId)
    ? state.visited
    : orderedNodes([...state.visited, nodeId]);
  const nextState: TravelState = {
    ...state,
    currentId: nodeId,
    visited,
    revealed,
    candles: state.candles - check.cost.candles,
    provisions: state.provisions - check.cost.provisions,
    vigor: state.vigor - check.cost.vigor,
    steps: state.steps + 1,
  };
  const opened = revealed.length - beforeRevealed;
  const message =
    `Вы прибыли: ${node.name}.` +
    (opened > 0 ? ` Открыто новых узлов: ${opened}.` : "");
  return {
    state: withLog(nextState, message),
    profile: applyProfileDelta(profile, { gold: -check.cost.gold }),
    ok: true,
    message,
  };
}

/**
 * Передышка у дороги: доступна, когда из текущего узла есть раскрытый сосед,
 * до которого не хватает сил, свечей или золота на припасы/пошлину.
 * Один раз на узел, бесплатно.
 */
export function canTakeBreather(
  state: TravelState,
  profile: MenuProfile,
): TravelBreatherCheck {
  const current = getTravelNode(state.currentId);
  if (!current) return { ok: false, reason: "Неизвестный узел" };
  if (state.breathers.includes(state.currentId)) {
    return { ok: false, reason: "Передышка здесь уже была" };
  }
  let shortOnResources = false;
  for (const neighborId of current.neighbors) {
    const neighbor = getTravelNode(neighborId);
    if (!neighbor || !state.revealed.includes(neighborId)) continue;
    if (state.clues < (neighbor.requiresClues ?? 0)) continue;
    const cost = travelStepCost(state, neighborId);
    if (
      state.vigor < cost.vigor ||
      state.candles < cost.candles ||
      profile.gold < cost.gold
    ) {
      shortOnResources = true;
      break;
    }
  }
  if (!shortOnResources) {
    return { ok: false, reason: "Сейчас можно идти без передышки" };
  }
  return { ok: true, reason: "" };
}

export function takeBreather(
  state: TravelState,
  profile: MenuProfile,
): TravelActionResult {
  const check = canTakeBreather(state, profile);
  if (!check.ok) return fail(state, profile, check.reason);
  const nextState = applyTravelEffects(
    {
      ...state,
      breathers: orderedNodes([...state.breathers, state.currentId]),
    },
    {
      vigor: TRAVEL_BREATHER_VIGOR,
      candles: TRAVEL_BREATHER_CANDLES,
      provisions: TRAVEL_BREATHER_PROVISIONS,
    },
    state.health > 0 ? 1 : 0,
  );
  const message = "Передышка у дороги: +2 силы, +1 свеча, +1 провизия.";
  return {
    state: withLog(nextState, message),
    profile,
    ok: true,
    message,
  };
}

export function restAt(
  state: TravelState,
  nodeId: string,
  profile: MenuProfile,
): TravelActionResult {
  const node = getTravelNode(nodeId);
  if (!node) return fail(state, profile, "Неизвестный узел");
  if (state.currentId !== nodeId) {
    return fail(state, profile, "Отдых доступен только в текущем узле");
  }
  if (node.type === "tavern") {
    if (profile.gold < TRAVEL_TAVERN_REST_GOLD) {
      return fail(
        state,
        profile,
        `Ночлег стоит ${TRAVEL_TAVERN_REST_GOLD} золота`,
      );
    }
    const nextState: TravelState = {
      ...state,
      health: TRAVEL_MAX_HEALTH,
      vigor: TRAVEL_MAX_VIGOR,
      candles: clampInt(
        state.candles + TRAVEL_TAVERN_CANDLES,
        0,
        TRAVEL_MAX_CANDLES,
      ),
      provisions: clampInt(
        state.provisions + TRAVEL_TAVERN_PROVISIONS,
        0,
        TRAVEL_MAX_PROVISIONS,
      ),
    };
    const message =
      "Ночлег в таверне: здоровье и силы восстановлены, +3 свечи, +3 провизии.";
    return {
      state: withLog(nextState, message),
      profile: applyProfileDelta(profile, { gold: -TRAVEL_TAVERN_REST_GOLD }),
      ok: true,
      message,
    };
  }
  if (node.type !== "camp") {
    return fail(state, profile, "Здесь негде развести костёр");
  }
  if (state.rested.includes(nodeId)) {
    return fail(
      state,
      profile,
      "Костёр уже прогорел — отдохните в другом месте",
    );
  }
  const nextState = applyTravelEffects(
    {
      ...state,
      rested: orderedNodes([...state.rested, nodeId]),
    },
    {
      health: TRAVEL_CAMP_HEALTH,
      vigor: TRAVEL_CAMP_VIGOR,
      candles: TRAVEL_CAMP_CANDLES,
      provisions: TRAVEL_CAMP_PROVISIONS,
    },
    state.health > 0 ? 1 : 0,
  );
  const message =
    "Отдых у костра: +4 здоровья, +3 силы, +1 свеча, +2 провизии.";
  return {
    state: withLog(nextState, message),
    profile,
    ok: true,
    message,
  };
}

export function resolveEvent(
  state: TravelState,
  nodeId: string,
  choiceId: string,
  profile: MenuProfile,
): TravelActionResult {
  const event = getTravelEvent(nodeId);
  if (!event) return fail(state, profile, "Здесь нет события");
  if (state.currentId !== nodeId) {
    return fail(state, profile, "Событие доступно только на месте");
  }
  const previous = state.eventChoices[nodeId];
  if (previous) {
    return fail(state, profile, "Выбор в этом событии уже сделан");
  }
  const choice = event.choices.find((item) => item.id === choiceId);
  if (!choice) return fail(state, profile, "Неизвестный выбор");
  const goldDelta = choice.effects.gold ?? 0;
  if (goldDelta < 0 && profile.gold < -goldDelta) {
    return fail(state, profile, "Не хватает золота на этот выбор");
  }
  const nextState = withLog(
    {
      ...applyTravelEffects(state, choice.effects, state.health > 0 ? 1 : 0),
      eventChoices: { ...state.eventChoices, [nodeId]: choice.id },
    },
    `Событие «${event.title}»: ${choice.label}.`,
  );
  return {
    state: nextState,
    profile: applyProfileDelta(profile, {
      gold: goldDelta,
      essence: choice.effects.essence ?? 0,
    }),
    ok: true,
    message: choice.result,
  };
}

export function chooseAltar(
  state: TravelState,
  nodeId: string,
  path: TravelAltarPath,
  profile: MenuProfile,
  deck: readonly string[],
  cardId?: string,
): TravelActionResult {
  const node = getTravelNode(nodeId);
  if (!node || node.type !== "altar") {
    return fail(state, profile, "Здесь нет алтаря");
  }
  if (state.currentId !== nodeId) {
    return fail(state, profile, "Алтарь доступен только на месте");
  }
  if (state.altarChoices[nodeId]) {
    return fail(state, profile, "Алтарь уже ответил вам — выбор сделан");
  }
  if (path === "forest") {
    if (profile.essence < TRAVEL_ALTAR_FOREST_ESSENCE) {
      return fail(state, profile, "Нужна 1 эссенция (древесный сок)");
    }
    if (!cardId || !isHeroCardId(cardId) || !deck.includes(cardId)) {
      return fail(state, profile, "Выберите героя из своей колоды");
    }
    const currentLevel = state.upgrades[cardId] ?? 0;
    if (currentLevel >= TRAVEL_MAX_UPGRADE) {
      return fail(
        state,
        profile,
        `«${getCardDisplayName(cardId)}» уже усилен до предела (+${TRAVEL_MAX_UPGRADE})`,
      );
    }
    const level = currentLevel + 1;
    const message = `Путь Леса: «${getCardDisplayName(cardId)}» усилена на +1 к силе (уровень ${level}/${TRAVEL_MAX_UPGRADE}).`;
    const nextState = withLog(
      {
        ...state,
        altarChoices: { ...state.altarChoices, [nodeId]: "forest" },
        upgrades: { ...state.upgrades, [cardId]: level },
      },
      message,
    );
    return {
      state: nextState,
      profile: applyProfileDelta(profile, {
        essence: -TRAVEL_ALTAR_FOREST_ESSENCE,
      }),
      ok: true,
      message,
    };
  }
  if (path === "blood") {
    if (state.health <= TRAVEL_ALTAR_BLOOD_HEALTH) {
      return fail(state, profile, "Нужно больше 2 здоровья для Пути Крови");
    }
    if (state.bloodOath >= TRAVEL_MAX_BLOOD_OATH) {
      return fail(state, profile, "Дар «Кровавый обет» уже на максимуме");
    }
    const bloodOath = clampInt(state.bloodOath + 1, 0, TRAVEL_MAX_BLOOD_OATH);
    const message = `Путь Крови: здоровье −${TRAVEL_ALTAR_BLOOD_HEALTH}, эссенция +1, дар «Кровавый обет» ${bloodOath}/${TRAVEL_MAX_BLOOD_OATH}.`;
    const nextState = withLog(
      {
        ...state,
        health: state.health - TRAVEL_ALTAR_BLOOD_HEALTH,
        bloodOath,
        altarChoices: { ...state.altarChoices, [nodeId]: "blood" },
      },
      message,
    );
    return {
      state: nextState,
      profile: applyProfileDelta(profile, { essence: 1 }),
      ok: true,
      message,
    };
  }
  return fail(state, profile, "Неизвестный путь алтаря");
}

function marketStatFull(state: TravelState, item: TravelMarketItem): boolean {
  const effects = item.effects;
  if (!effects) return false;
  const checks: boolean[] = [];
  if (effects.candles) {
    checks.push(state.candles >= TRAVEL_MAX_CANDLES);
  }
  if (effects.provisions) {
    checks.push(state.provisions >= TRAVEL_MAX_PROVISIONS);
  }
  if (effects.health) {
    checks.push(state.health >= TRAVEL_MAX_HEALTH);
  }
  if (effects.vigor) {
    checks.push(state.vigor >= TRAVEL_MAX_VIGOR);
  }
  return checks.length > 0 && checks.every(Boolean);
}

export function canTradeAtMarket(
  state: TravelState,
  nodeId: string,
  itemId: string,
  profile: MenuProfile,
): { ok: boolean; reason: string } {
  const node = getTravelNode(nodeId);
  if (!node || node.type !== "market") {
    return { ok: false, reason: "Здесь нет базара" };
  }
  if (state.currentId !== nodeId) {
    return { ok: false, reason: "Базар доступен только на месте" };
  }
  const item = getTravelMarketItem(itemId);
  if (!item) return { ok: false, reason: "Неизвестный товар" };
  if (item.requiresEssence) {
    if (profile.essence < item.requiresEssence) {
      return { ok: false, reason: "Нет эссенции для продажи" };
    }
    return { ok: true, reason: "" };
  }
  if (item.gold < 0 && profile.gold < -item.gold) {
    return { ok: false, reason: "Не хватает золота" };
  }
  if (!item.needsCard && marketStatFull(state, item)) {
    return { ok: false, reason: "Уже максимум" };
  }
  return { ok: true, reason: "" };
}

export function marketTrade(
  state: TravelState,
  nodeId: string,
  itemId: string,
  profile: MenuProfile,
  deck: readonly string[] = [],
  cardId?: string,
): TravelActionResult {
  const check = canTradeAtMarket(state, nodeId, itemId, profile);
  if (!check.ok) return fail(state, profile, check.reason);
  const item = getTravelMarketItem(itemId);
  if (!item) return fail(state, profile, "Неизвестный товар");

  if (item.id === "smith") {
    if (!cardId || !isHeroCardId(cardId) || !deck.includes(cardId)) {
      return fail(state, profile, "Выберите героя из своей колоды");
    }
    const currentLevel = state.upgrades[cardId] ?? 0;
    if (currentLevel >= TRAVEL_MAX_UPGRADE) {
      return fail(
        state,
        profile,
        `«${getCardDisplayName(cardId)}» уже усилен до предела (+${TRAVEL_MAX_UPGRADE})`,
      );
    }
    if (profile.gold < -item.gold) {
      return fail(state, profile, "Не хватает золота");
    }
    const level = currentLevel + 1;
    const message = `Кузнец усилил «${getCardDisplayName(cardId)}»: +1 к силе (уровень ${level}/${TRAVEL_MAX_UPGRADE}).`;
    const nextState = withLog(
      {
        ...state,
        upgrades: { ...state.upgrades, [cardId]: level },
      },
      message,
    );
    return {
      state: nextState,
      profile: applyProfileDelta(profile, { gold: item.gold }),
      ok: true,
      message,
    };
  }

  if (item.requiresEssence) {
    const message = `Продано эссенции: ${item.requiresEssence}. Получено ${item.gold} золота.`;
    const nextState = withLog(state, message);
    return {
      state: nextState,
      profile: applyProfileDelta(profile, {
        gold: item.gold,
        essence: -item.requiresEssence,
      }),
      ok: true,
      message,
    };
  }

  const nextState = applyTravelEffects(
    state,
    item.effects ?? {},
    state.health > 0 ? 1 : 0,
  );
  const nextProfile = applyProfileDelta(profile, {
    gold: item.gold,
    essence: item.effects?.essence ?? 0,
  });
  const message = `${item.name}: куплено.`;
  return {
    state: withLog(nextState, message),
    profile: nextProfile,
    ok: true,
    message,
  };
}

export function resolveTravelBattle(
  state: TravelState,
  nodeId: string,
  result: TravelBattleResult,
  profile: MenuProfile,
): TravelActionResult {
  const node = getTravelNode(nodeId);
  if (!node || !isBattleNode(node)) {
    return fail(state, profile, "Это не боевой узел");
  }
  if (result === "victory") {
    if (state.cleared.includes(nodeId)) {
      return fail(
        state,
        profile,
        "Этот бой уже пройден — награда не повторяется",
      );
    }
    const base = TRAVEL_BATTLE_REWARD[node.type as "battle" | "elite" | "boss"];
    const gold = base.gold + state.bloodOath * TRAVEL_BLOOD_OATH_GOLD;
    const essence = base.essence;
    const levels = base.levels;
    const cleared = orderedNodes([...state.cleared, nodeId]);
    const parts = [`+${gold} золота`];
    if (essence > 0) parts.push(`+${essence} эссенции`);
    if (levels > 0) parts.push(`+${levels} уровень`);
    if (state.bloodOath > 0) {
      parts.push(`Кровавый обет +${state.bloodOath * TRAVEL_BLOOD_OATH_GOLD}`);
    }
    const message = `Победа: ${node.name}. Награда: ${parts.join(", ")}.`;
    const nextState = withLog(
      {
        ...state,
        cleared,
        victories: state.victories + 1,
      },
      message,
    );
    return {
      state: nextState,
      profile: applyProfileDelta(profile, { gold, essence, level: levels }),
      ok: true,
      message,
    };
  }
  if (result === "defeat") {
    const health = state.health - TRAVEL_DEFEAT_HEALTH;
    if (health <= 0) {
      const revealed = revealAround(state.revealed, TRAVEL_START_NODE);
      const message = `Поражение: ${node.name}. Караван разбит и отступает в таверну: здоровье ${TRAVEL_DEFEAT_TAVERN_HEALTH}, припасы урезаны, −${TRAVEL_DEFEAT_GOLD} золота.`;
      const nextState = withLog(
        {
          ...state,
          currentId: TRAVEL_START_NODE,
          visited: orderedNodes([...state.visited, TRAVEL_START_NODE]),
          revealed,
          health: TRAVEL_DEFEAT_TAVERN_HEALTH,
          candles: Math.min(state.candles, TRAVEL_DEFEAT_SUPPLIES),
          provisions: Math.min(state.provisions, TRAVEL_DEFEAT_SUPPLIES),
        },
        message,
      );
      return {
        state: nextState,
        profile: applyProfileDelta(profile, { gold: -TRAVEL_DEFEAT_GOLD }),
        ok: true,
        message,
      };
    }
    const message = `Поражение: ${node.name}. Здоровье −${TRAVEL_DEFEAT_HEALTH} (осталось ${health}). Узел не пройден — можно попробовать снова.`;
    return {
      state: withLog({ ...state, health }, message),
      profile,
      ok: true,
      message,
    };
  }
  if (result === "draw") {
    const message = `Ничья: ${node.name}. Награды нет, узел не пройден.`;
    return {
      state: withLog(state, message),
      profile,
      ok: true,
      message,
    };
  }
  return fail(state, profile, "Неизвестный итог боя");
}

export type TravelNodeStatus = "fog" | "revealed" | "resolved" | "current";

export function isNodeResolved(state: TravelState, nodeId: string): boolean {
  const node = getTravelNode(nodeId);
  if (!node) return false;
  if (isBattleNode(node)) return state.cleared.includes(nodeId);
  if (node.type === "event") return Boolean(state.eventChoices[nodeId]);
  if (node.type === "altar") return Boolean(state.altarChoices[nodeId]);
  if (node.type === "camp") return state.rested.includes(nodeId);
  return false;
}

export function travelNodeStatus(
  state: TravelState,
  nodeId: string,
): TravelNodeStatus {
  if (nodeId === state.currentId) return "current";
  if (!state.revealed.includes(nodeId)) return "fog";
  if (isNodeResolved(state, nodeId)) return "resolved";
  return "revealed";
}

export function isJourneyComplete(state: TravelState): boolean {
  return state.cleared.includes(TRAVEL_FINAL_NODE);
}

export function travelRevealedCount(state: TravelState): number {
  return state.revealed.length;
}

const travelListeners = new Set<() => void>();
let cachedTravel: TravelState = DEFAULT_TRAVEL_STATE;
let cachedTravelRaw: string | null = null;
let hasTravelCache = false;
let travelMemoryOnly = false;

function readRawTravel(): string | null {
  try {
    return window.localStorage.getItem(TRAVEL_STORAGE_KEY);
  } catch {
    return null;
  }
}

/** Читает поход из localStorage; без него возвращает старт у таверны. */
export function readTravelState(): TravelState {
  if (typeof window === "undefined") return createDefaultTravelState();
  const raw = readRawTravel();
  if (!raw) return createDefaultTravelState();
  try {
    return sanitizeTravelState(JSON.parse(raw));
  } catch {
    return createDefaultTravelState();
  }
}

/** Снимок похода для useSyncExternalStore: стабильный объект без лишних рендеров. */
export function getTravelSnapshot(): TravelState {
  if (typeof window === "undefined" || travelMemoryOnly) return cachedTravel;
  const raw = readRawTravel();
  if (hasTravelCache && raw === cachedTravelRaw) return cachedTravel;
  cachedTravelRaw = raw;
  hasTravelCache = true;
  if (!raw) {
    cachedTravel = DEFAULT_TRAVEL_STATE;
    return cachedTravel;
  }
  try {
    cachedTravel = sanitizeTravelState(JSON.parse(raw));
  } catch {
    cachedTravel = DEFAULT_TRAVEL_STATE;
  }
  return cachedTravel;
}

/** Сервер и первая гидратация видят старт у таверны, клиент — сохранённый поход. */
export function getTravelServerSnapshot(): TravelState {
  return DEFAULT_TRAVEL_STATE;
}

/** Подписка на изменения похода в этой вкладке и в соседних. */
export function subscribeTravel(listener: () => void): () => void {
  travelListeners.add(listener);
  if (typeof window === "undefined")
    return () => travelListeners.delete(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== TRAVEL_STORAGE_KEY) return;
    travelMemoryOnly = false;
    hasTravelCache = false;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    travelListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Сохраняет поход; ошибки приватного режима не ломают игру. */
export function saveTravelState(state: TravelState): void {
  const next = sanitizeTravelState(state);
  const raw = JSON.stringify(next);
  cachedTravel = next;
  cachedTravelRaw = raw;
  hasTravelCache = true;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(TRAVEL_STORAGE_KEY, raw);
      travelMemoryOnly = false;
    } catch {
      // Приватный режим или переполненное хранилище: поход живёт до перезагрузки.
      travelMemoryOnly = true;
    }
  }
  for (const listener of travelListeners) listener();
}

/** Сбрасывает поход к старту у таверны. */
export function resetTravelState(): TravelState {
  const fresh = createDefaultTravelState();
  saveTravelState(fresh);
  return fresh;
}
