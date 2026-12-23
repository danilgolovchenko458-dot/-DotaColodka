export type Row = "melee" | "ranged" | "siege";
export type Ability =
  | "none"
  | "morale"
  | "volley"
  | "heal"
  | "spy"
  | "commander";
export type Side = "radiant" | "dire";
export type SpecialKind = "weather" | "clear" | "banner";
export type CardKind = "hero" | SpecialKind;

export type CardDef = {
  id: string;
  /** Русское имя на карте. */
  name: string;
  /** Оригинальное имя героя Dota 2 или английское имя особой карты. */
  latin: string;
  /** Короткий лор карты для крупного просмотра. */
  lore: string;
  side: Side;
  /** Герой или особая карта: погода, ясная погода, знамя. */
  kind: CardKind;
  /** Ряд героя или ряд погоды; null у знамени и ясной погоды. */
  row: Row | null;
  power: number;
  ability: Ability;
  /** Короткое имя для карты на поле. */
  shortName?: string;
  /** Чистый арт без рамки и бейджей — только для крупного просмотра. */
  fullArt?: string;
  /** Как играть картой (тактика). */
  tactics?: string;
  /** Слабости / чего опасаться. */
  weakness?: string;
};

export const ROWS: Row[] = ["melee", "ranged", "siege"];
export const SIDES: Side[] = ["radiant", "dire"];

export const SPECIAL_KINDS: SpecialKind[] = ["weather", "clear", "banner"];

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

/** Короткий лор стороны для вкладки «Фракции». */
export const FACTION_LORE: Record<Side, string> = {
  radiant:
    "Свет — оплот зари и порядка. Его герои сражаются за честь, свет и защиту слабых. Благословение зари даёт первому герою за раунд +1 к силе.",
  dire: "Тьма — царство хаоса и ночи. Её герои идут к цели любыми средствами, а Тёмная жатва награждает за уничтожение вражеских карт залпом.",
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
    text: "Когда герой Тьмы способностью «Залп» уничтожает вражескую карту, этот герой получает +1 к силе. Прибавка увеличивает запас силы, а видимую силу под погодой определяет ряд: «Туман Айсрака» даёт картам Тьмы 2, а врагу 1, «Кара Мейден» — 1 и 0, «Буря Айсрока» и погода Света — по 1, пока ряд не укрыт знаменем.",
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
  // У мороза свои имена у сторон, поэтому запасное имя ряда без источника — общее «Мороз».
  melee: { name: "Мороз", latin: "Frost", icon: "❄" },
  ranged: { name: "Кромешный туман", latin: "Impenetrable Fog", icon: "☁" },
  siege: {
    name: "След Громовержца",
    latin: "Thunderer's Trail",
    icon: "🌧",
  },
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
    lore: "Адмирал флотилии Кладда, переживший гибель собственного флота в схватке с демонами моря. Теперь он ведёт в бой призрачный корабль и не прощает трусости ни матросам, ни врагам.",
    side: "radiant",
    kind: "hero",
    row: "melee",
    power: 7,
    ability: "commander",
  },
  {
    id: "dragon-knight",
    name: "Дракон-рыцарь",
    shortName: "Дракон",
    latin: "Dragon Knight",
    lore: "Давион был простым рыцарем, пока не сразился с древним драконом и не принял его огненную душу. С той поры он носит облик дракона и стоит щитом на границе Света и тьмы.",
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
    lore: "Могул Хан, вождь оглоди, не знает иного закона, кроме силы. Он рубит врагов с криком «Акс!» и верит, что достойная смерть в бою — лучшая награда для воина.",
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
    lore: "Последний клинок острова Масок, изгнанный с родины странствующий фехтовальщик. Юрнеро не снимает маску, не знает равных в танце стали и сметает всё на пути.",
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
    lore: "Райгор Каменное Копыто из племени тауренов, шаман и воин, чей тотем раскалывает землю. Он пришёл на поле боя, чтобы напомнить: гора тоже умеет бить.",
    side: "radiant",
    kind: "hero",
    row: "melee",
    power: 6,
    ability: "volley",
  },
  {
    id: "legion-commander",
    name: "Легион Командир",
    shortName: "Легион",
    latin: "Legion Commander",
    lore: "Тресдин возглавляет Бронзовый легион и не признаёт поражений: даже из разбитого отряда она собирает строй. Её поединок решает исход спора, а легион идёт за ней в огонь.",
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
    lore: "Мангикс — странствующий пандарен-пивовар, хранитель древнего рецепта. В его хмельной браге живут три духа — бури, земли и огня, — и добрый глоток выпускает их на поле боя.",
    side: "radiant",
    kind: "hero",
    row: "melee",
    power: 6,
    ability: "none",
  },
  {
    id: "bounty-hunter",
    name: "Охотник за головами",
    shortName: "Охотник",
    latin: "Bounty Hunter",
    lore: "Гондар не служит ни Свету, ни Тьме — только звону монет. Он выслеживает добычу по всей карте, швыряет сюрикэны и, если заказ сулит две награды сразу, пробирается даже в чужой строй.",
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
    shortName: "Кристальная",
    latin: "Crystal Maiden",
    lore: "Рилай, младшая из ледяных принцесс, выросла среди вечной стужи и научилась обращать мороз в оружие. Её ледяные чары поддерживают соратников, а родная сестра её — огненная Лина.",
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
    lore: "Лина — старшая сестра Кристальной девы и полная её противоположность: вспыльчивая пиромантка, чья кровь горит жарче драконьего пламени. Она давно не считает, сколько врагов сгорело под её залпами.",
    side: "radiant",
    kind: "hero",
    row: "ranged",
    power: 6,
    ability: "volley",
  },
  {
    id: "windranger",
    name: "Ветряная лучница",
    shortName: "Лучница",
    latin: "Windranger",
    lore: "Лирелей, дитя ветра, выросла среди кочевых охотников и слышит шёпот воздуха в каждой стреле. Её выстрел пробивает строй, а сама она ускользает быстрее, чем стихает эхо.",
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
    lore: "Траксэкс покинула подземный город дроу, где хитрость ценится выше чести, и нашла приют под открытым небом. Ледяные стрелы её лука остужают кровь врагов, а молчание делает её ещё опаснее.",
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
    lore: "Кардел Острый Глаз — стрелок-коротышка из горной общины, для которого выстрел с другого конца поля — обычная работа. Он засыпает под свист пуль и не промахивается по цели, которую успел увидеть.",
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
    lore: "Принцесса Мирана, жрица лунного света, оставила двор ради скитаний по миру. Вместе с белой тигрицей Саган она несёт волю Селемине и разит врагов серебряной стрелой с небес.",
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
    lore: "Владыка Олимпа, повелитель грома и молний, спустившийся на землю из-за царящей там смуты. Зевс бьёт с небес разрядами и не сомневается, что мир должен склониться перед его гневом.",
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
    lore: "Юный жрец племени троллей, чьи руки знают и яд, и исцеление. Даззл возвращает павших соратников в строй и шепчет над ними древние заклинания, не делая различия между жизнью и смертью.",
    side: "radiant",
    kind: "hero",
    row: "ranged",
    power: 3,
    ability: "heal",
  },
  {
    id: "queen-of-passion",
    name: "Королева Страсти",
    shortName: "Королева",
    latin: "Queen of Passion",
    lore: "Королева Страсти — колдунья, для которой чужая боль слаще любой награды. Её крик разит сильнейшего врага в ряду, а улыбка одинаково пленяет союзников и пугает тех, кто встал против Света.",
    side: "radiant",
    kind: "hero",
    row: "ranged",
    power: 7,
    ability: "volley",
  },
  // Свет, осадный бой
  {
    id: "techies",
    name: "Течис",
    latin: "Techies",
    lore: "Сквиз, Сплин и Спун — трое сумасшедших изобретателей, обожающих порох, мины и громкие взрывы. Они давно не различают строительство и подрыв: если на пути что-то стоит, значит, его пора взорвать.",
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
    lore: "Риззрак выжил при нашествии живого леса и с тех пор боится деревьев до дрожи. Чтобы никогда больше не остаться безоружным, он собрал боевую пилораму и теперь безжалостно рубит всё, что шевелится.",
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
    lore: "Аурель, отчаянный механик из рода кинов, поднял в небо собранный из хлама гирокоптер. С высоты он видит всё поле боя и осыпает врагов градом ракет, пока мотор хрипит на последнем дыхании.",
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
    lore: "Буш — лучший изобретатель среди кинов и худший из соседей: мастерская взрывается чаще, чем приносит прибыль. На поле боя он появляется с лазером и ракетницей и перезаряжает механизмы быстрее, чем враг успевает опомниться.",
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
    lore: "Рэттлтрэп заковал себя в грохочущий латный доспех с пружинами, крюком и гарпунной пушкой. Упрямой рыцарь-механик не отступает даже тогда, когда враги уже празднуют победу.",
    side: "radiant",
    kind: "hero",
    row: "siege",
    power: 6,
    ability: "none",
  },
  {
    id: "natures-prophet",
    name: "Пророк природы",
    shortName: "Друид",
    latin: "Nature's Prophet",
    lore: "Фурион — древний голос леса, хранитель семян и корней, пробудившийся после долгого сна. Он слышит каждое дерево и приходит туда, где земля просит защиты, даже если для этого придётся сжечь чужой лагерь.",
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
    lore: "Пудж — мясник из трущоб, который давно перепутал свежевание туш с войной. Его крюк вытаскивает жертву из самого плотного строя, а гнилостный дух отравляет всё живое вокруг.",
    side: "dire",
    kind: "hero",
    row: "melee",
    power: 8,
    ability: "none",
  },
  {
    id: "wraith-king",
    name: "Король призраков",
    shortName: "Король",
    latin: "Wraith King",
    lore: "Остарион искал вечную жизнь и получил её ценой собственной плоти. Теперь король призраков восстаёт после каждой смерти, ведёт за собой мёртвый легион и не признаёт, что его королевство давно пало.",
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
    lore: "Нессадж — всадник изначального хаоса, рождённый до порядка и законов. Он скачет от мира к миру в поисках света, чтобы втоптать его в пепел, и каждый удар его булавы множит хаос.",
    side: "dire",
    kind: "hero",
    row: "melee",
    power: 8,
    ability: "none",
  },
  {
    id: "night-stalker",
    name: "Ночной охотник",
    shortName: "Полуночник",
    latin: "Night Stalker",
    lore: "Баланар — древний хищник, помнящий первую ночь мира. С наступлением тьмы он набирает силу, расправляет крылья и выходит на охоту за теми, кто посмел надеяться на рассвет.",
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
    lore: "Люцифер — демон-полководец преисподней, для которого чужие судьбы лишь ступени к трону. Он приносит с собой огонь, голод и слово, от которого даже герои теряют дар речи.",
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
    lore: "Левиафан — древнее чудище глубин, перед которым расступаются волны и корабли. Он ненавидит адмирала Кунку, сметает вражеские ряды приливной волной и уносит в пасти половину экипажа.",
    side: "dire",
    kind: "hero",
    row: "melee",
    power: 6,
    ability: "commander",
  },
  {
    id: "bloodseeker",
    name: "Кровоискатель",
    shortName: "Кровопийца",
    latin: "Bloodseeker",
    lore: "Стригвир — изгой племени, поклонявшегося крови, и сам он давно перестал отличать охоту от жертвоприношения. Он чует каждую царапину на поле боя и бросается туда, где пахнет свежей кровью.",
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
    lore: "Дирдж когда-то был великим колдуном, но предпочёл смерти вечное гниение. Он тащит за собой надгробный камень, поднимает павших и снова возвращается в бой, сколько бы раз его ни разрубили.",
    side: "dire",
    kind: "hero",
    row: "melee",
    power: 5,
    ability: "heal",
  },
  {
    id: "adam",
    name: "Адам Туманный рыцарь",
    shortName: "Адам",
    latin: "Adam, the Mist Knight",
    lore: "Адам — последний рыцарь павшего дома, чью кровь проклял туманный обряд. Он выходит из мглы как вестник гибели, но его клинок и туманный покров возвращают в строй даже тех, кого уже сочли павшими.",
    side: "dire",
    kind: "hero",
    row: "melee",
    power: 6,
    ability: "heal",
  },
  // Тьма, дальний бой
  {
    id: "shadow-fiend",
    name: "Шедоу Фиенд",
    shortName: "Шедоу",
    latin: "Shadow Fiend",
    lore: "Неверимор — демон, что охотится за душами и не знает предела своему голоду. Он вырывается из теней, собирает крики павших и с каждым новым ударом становится всё сильнее.",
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
    lore: "Этрейн — мёртвый чародей, променявший сердце на ледяной кристалл. Его мороз сковал уже не один город, а цепь с ледяным духом стала верным спутником Лича на поле боя.",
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
    lore: "Ротунд'джир когда-то был жрецом-целителем, пока чума не открыла ему сладость чужой смерти. Теперь он идёт по полю боя без оружия: там, где ступает Некрофос, трава вянет, а враги слабеют на глазах.",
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
    lore: "Демнок Ланник — колдун, продавший душу за знание запретных слов. В его книге заперты имена демонов, и одно из них он призывает на поле боя, чтобы Голем крушил врагов.",
    side: "dire",
    kind: "hero",
    row: "ranged",
    power: 5,
    ability: "morale",
  },
  {
    id: "witch-doctor",
    name: "Ведьмак-доктор",
    shortName: "Знахарь",
    latin: "Witch Doctor",
    lore: "Зхарвакко — тролль-знахарь, у которого в одном мешке целебные мази, а в другом проклятые куклы. Он заговаривает раны соратникам, а на врагов насылает духов и лихорадку, посмеиваясь над их криками.",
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
    lore: "Лесаль Смертоносный — живое воплощение яда, пропитавшего землю после древних войн. Его кислотные плевки разъедают броню, а твари, ползущие следом, отравляют всё, до чего коснутся.",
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
    lore: "Атропос — порождение первых кошмаров, живущее чужим страхом. Он пробирается в чужие сны, кормится ужасом и превращает липкий ночной бред в оружие против тех, кто решил не спать.",
    side: "dire",
    kind: "hero",
    row: "ranged",
    power: 2,
    ability: "spy",
  },
  {
    id: "death-prophet",
    name: "Пророчица смерти",
    shortName: "Пророчица",
    latin: "Death Prophet",
    lore: "Кробелус слышала голоса мёртвых ещё до того, как сама научилась говорить. Она предсказывает гибель врагам, а когда приходит время, выпускает из себя стаю призраков, чтобы те докончили начатое.",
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
    lore: "Пугна — маг энтропии, презирающий плоть и её законы. Он направляет силу распада в одну цель, а его тотемы превращают чужую магию в пепел, не оставляя врагам даже надежды.",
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
    lore: "Рхаста — тролль-шаман, знающий имена всех змей и духов. Он сковывает врагов их собственным страхом, превращает грозных бойцов в безобидных зверьков и обрушивает на строй стаю ядовитых змей.",
    side: "dire",
    kind: "hero",
    row: "siege",
    power: 6,
    ability: "morale",
  },
  {
    id: "beastmaster",
    name: "Повелитель зверей",
    shortName: "Зверолов",
    latin: "Beastmaster",
    lore: "Карроч вырос среди зверей и понимает их лучше людей. С ним в бой идут верные ястреб и кабан, а его рёв слышат все обитатели окрестных лесов.",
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
    lore: "Банехаллоу искал силы, чтобы защитить свой дом, и принял проклятие волчьей крови. Вместо защиты он привёл к порогу стаю, а сам теперь воет на луну и рвёт врагов когтями.",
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
    lore: "Чёрная Арахния — древняя паучиха, для которой чужие поля лишь новая паутина. Она плодит полчища паучат, затягивает ряды липкой сетью и не оставляет врагам сил сопротивляться.",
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
    lore: "Визаж — ожившая каменная горгулья, веками стерегущая врата между мирами. Его тёмные фамильяры срываются в бой по первому зову, а сам он не знает ни усталости, ни страха.",
    side: "dire",
    kind: "hero",
    row: "siege",
    power: 6,
    ability: "volley",
  },

  // Свет, особые карты: 3 погоды, ясная погода, знамя
  {
    id: "radiant-frost",
    name: "Ледяной Шип",
    latin: "Ice Spike",
    lore: "Ледяной Шип — сильное заклинание, одно из любимых у колдунов Даннуола. Острый клин льда сковывает целый вражеский строй, и даже прославленный герой под этой стужей бьёт не сильнее одинокого ополченца — пока над рядом не поднимут знамя.",
    side: "radiant",
    kind: "weather",
    row: "melee",
    power: 0,
    ability: "none",
    fullArt: "/weather/radiant-frost-full.jpeg",
  },
  {
    id: "radiant-fog",
    name: "Кромешный туман",
    latin: "Impenetrable Fog",
    lore: "Плотный туман застилает дальние рубежи, и стрелки теряют цель, сколько бы стрел ни выпустили. В белой мгле даже самый меткий выстрел не стоит больше одного.",
    side: "radiant",
    kind: "weather",
    row: "ranged",
    power: 0,
    ability: "none",
    fullArt: "/weather/radiant-fog-full.jpeg",
  },
  {
    id: "radiant-rain",
    name: "След Громовержца",
    latin: "Thunderer's Trail",
    lore: "Громовержец проходит над осадным рядом, и его раскалённый след обращает небо в стену ливня. Под ударом стихии сила всех карт ряда — и своих, и чужих — становится 1, пока над ним не поднимут знамя.",
    side: "radiant",
    kind: "weather",
    row: "siege",
    power: 0,
    ability: "none",
    fullArt: "/weather/radiant-rain-full.jpeg",
  },
  {
    id: "radiant-clear",
    name: "Ясная погода",
    latin: "Clear Weather",
    lore: "Разгоняя тучи и туман, солнечный луч проходит над всеми тремя рядами сразу. Там, где снова ясно, погода больше не властна над боем — остаются лишь сталь и воля.",
    side: "radiant",
    kind: "clear",
    row: null,
    power: 0,
    ability: "none",
  },
  {
    id: "radiant-banner",
    name: "Знамя Света",
    latin: "Banner of the Radiant",
    lore: "Знамя, сотканное из первых лучей зари. Там, где оно поднято, ветер и мороз отступают, а ряд держится до конца раунда, что бы ни творилось на небе.",
    side: "radiant",
    kind: "banner",
    row: null,
    power: 0,
    ability: "none",
  },

  // Тьма, особые карты: 3 погоды, ясная погода, знамя
  {
    id: "dire-frost",
    name: "Буря Айсрока",
    latin: "Aisrok's Storm",
    lore: "Буря Айсрока — некромантское заклинание: воля павшего древнего ледяного дракона поднимает мертвецов и обрушивает на ближний ряд бурю стихии льда. Под этой стужей и герои, и пехота теряют прежнюю силу — пока ряд не укроют знаменем.",
    side: "dire",
    kind: "weather",
    row: "melee",
    power: 0,
    ability: "none",
    fullArt: "/weather/dire-frost-full.jpeg",
  },
  {
    id: "dire-fog",
    name: "Туман Айсрака",
    latin: "Aisrak's Fog",
    lore: "Туман Айсрака душит дальний ряд непроглядной пеленой: чужие стрелки слепнут и бьют с силой 1, а карты Тьмы под этой мглой — с силой 2, пока ряд не укроет знамя.",
    side: "dire",
    kind: "weather",
    row: "ranged",
    power: 0,
    ability: "none",
    fullArt: "/weather/dire-fog-full.jpeg",
  },
  {
    id: "dire-rain",
    name: "Кара Мейден",
    latin: "Maiden's Bane",
    lore: "Кара Мейден обрушивает на осадный ряд Тьмы ядовитый ливень: вражеские машины под струями теряют всю силу и бьют на 0, а карты Тьмы держат 1 — пока их не укроет знамя.",
    side: "dire",
    kind: "weather",
    row: "siege",
    power: 0,
    ability: "none",
    fullArt: "/weather/dire-rain-full.jpeg",
  },
  {
    id: "dire-clear",
    name: "Ясная погода",
    latin: "Clear Weather",
    lore: "Ветер Тьмы разрывает разом и туман, и дождь, и мороз. Небо над полем очищается для всех рядов, и погодные чары теряют силу — как чужие, так и свои.",
    side: "dire",
    kind: "clear",
    row: null,
    power: 0,
    ability: "none",
  },
  {
    id: "dire-banner",
    name: "Знамя Тьмы",
    latin: "Banner of the Dire",
    lore: "Знамя, пропитанное багровым сумраком Тьмы. Поднятое над своим рядом, оно укрывает его от любой погоды: ни мороз, ни туман, ни дождь не трогают бойцов, пока не кончится раунд.",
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

/** Иллюстрация героя 5:7 (720×1008, JPEG) для карты: файл лежит в public/heroes. */
export function cardArt(id: string): string {
  return `/heroes/${id}.jpg`;
}

/** Шесть погодных карт с готовым полноформатным артом и зашитой рамой. */
const WEATHER_ART_IDS = new Set([
  "dire-frost",
  "dire-fog",
  "dire-rain",
  "radiant-frost",
  "radiant-fog",
  "radiant-rain",
]);

/** Полноформатный арт погоды из public/weather; null у остальных карт. */
export function weatherArt(id: string): string | null {
  return WEATHER_ART_IDS.has(id) ? `/weather/${id}.jpg` : null;
}

/** Арт для крупного просмотра: чистый (без рамки) у героев и погоды; у остальных особых — null. */
export function zoomArt(id: string): string | null {
  const card = BY_ID.get(id);
  if (!card) return null;
  if (card.fullArt) return card.fullArt;
  const weather = weatherArt(id);
  if (weather) return weather;
  return card.kind === "hero" ? cardArt(id) : null;
}

/** id погодной карты стороны для ряда: мороз, туман или ливень. */
export function weatherCardId(row: Row, side: Side): string {
  const suffix = row === "melee" ? "frost" : row === "ranged" ? "fog" : "rain";
  return `${side}-${suffix}`;
}

/** Название погоды ряда с учётом стороны, которая её наслала. */
export function weatherName(row: Row, source: Side | null): string {
  return source
    ? cardById(weatherCardId(row, source)).name
    : WEATHER_INFO[row].name;
}

/** Видимая сила карты стороны под погодой ряда: свои условия есть только у Тьмы. */
export function weatherPower(
  side: Side,
  source: Side | null,
  row: Row,
): number {
  if (source === "dire" && row === "ranged") return side === "dire" ? 2 : 1;
  if (source === "dire" && row === "siege") return side === "dire" ? 1 : 0;
  return 1;
}

const WEATHER_RULES: Record<string, string> = {
  "dire-fog": "Тьма: сила карт Тьмы в этом ряду 2, врага — 1",
  "dire-rain": "Тьма: сила карт Тьмы в этом ряду 1, врага — 0",
};

/** Полное правило погоды ряда с учётом стороны-источника. */
export function weatherRule(row: Row, source: Side | null): string {
  const own = source ? WEATHER_RULES[weatherCardId(row, source)] : undefined;
  return own ?? SPECIAL_INFO.weather.text;
}

/** Знак карты: способность героя или эмблема особой карты. */
export function cardIcon(def: CardDef): string {
  if (def.kind === "hero") return ABILITY_INFO[def.ability].icon;
  if (def.kind === "weather" && def.row) return WEATHER_INFO[def.row].icon;
  return SPECIAL_INFO[def.kind].icon;
}

/** Короткое правило карты для карточки в руке и памятки. */
export function cardRule(def: CardDef): string {
  if (def.kind === "hero") return ABILITY_INFO[def.ability].text;
  if (def.kind === "weather" && def.row) return weatherRule(def.row, def.side);
  return SPECIAL_INFO[def.kind].text;
}

/** Куда ложится карта: ряд героя, ряд погоды или «любой свой ряд» у знамени. */
export function cardScope(def: CardDef): string {
  if (def.kind === "banner")
    return `${SPECIAL_INFO.banner.icon} любой свой ряд`;
  if (def.kind === "clear") return `${SPECIAL_INFO.clear.icon} все ряды`;
  if (def.row) return `${ROW_INFO[def.row].icon} ${ROW_INFO[def.row].name}`;
  return "";
}

/** Вся коллекция стороны: 23 героя и 5 особых карт — 28 карт; из неё собирается колода. */
export function poolIds(side: Side): string[] {
  return CARDS.filter((card) => card.side === side).map((card) => card.id);
}

/** Размер колоды на матч: ровно 16 героев и 5 особых карт. */
export const DECK_HERO_COUNT = 16;
export const DECK_SPECIAL_COUNT = 5;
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

const DEFAULT_SPECIAL_SUFFIXES = ["frost", "fog", "rain", "clear", "banner"];

/** Набор колоды по умолчанию: 16 героев (6/6/4 по рядам) и 5 особых карт. */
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