import {
  BOSS_DIFFICULTIES,
  KEYWORDS,
  bossById,
  keywordForCard,
  schoolForCard,
} from "./bosses";
import type { BossDifficulty, BossId, BossKeyword } from "./bosses";
import {
  ROWS,
  ROW_INFO,
  SIDE_INFO,
  SIDES,
  cardById,
  cardFitsRow,
  cardRows,
  deckProblem,
  defaultDeckIds,
  weatherPower,
  weatherRule,
} from "./cards";
import type { Ability, CardDef, Row, Side } from "./cards";

export const HAND_SIZE = 10;
export const DAWN_BONUS = 1;
export const HARVEST_BONUS = 1;
export const MULLIGAN_LIMIT = 3;
export const CURSE_CHAIN_LIMIT = 6;

export type Rng = () => number;

export type Unit = {
  uid: string;
  defId: string;
  power: number;
  row: Row | null;
  ability: Ability;
  /** Ключевое слово этапа 2; назначается только в матче с боссом. */
  keyword?: BossKeyword;
  /** Постоянная прибавка от алтарей и кузнеца похода (этап 3), 0…2. */
  bonus?: number;
};

export type PlayerState = {
  side: Side;
  deck: Unit[];
  hand: Unit[];
  discard: Unit[];
  board: Record<Row, Unit[]>;
  dawnReady: boolean;
  passed: boolean;
  roundWins: number;
};

export type BossState = {
  id: BossId;
  side: Side;
  gauge: number;
  maxGauge: number;
  uses: number;
  difficulty: BossDifficulty;
};

export type GameSetup = {
  playerSide?: Side;
  playerDeck?: string[];
  bossId?: BossId;
  difficulty?: BossDifficulty;
  /** Усиления героев колоды игрока из похода этапа 3: cardId → +1/+2. */
  upgrades?: Record<string, number>;
};

export type Phase = "mulligan" | "playing" | "roundEnd" | "gameOver";

export type LogEntry = {
  text: string;
  side?: Side;
};

export type GameState = {
  round: number;
  turn: Side;
  starter: Side;
  phase: Phase;
  players: Record<Side, PlayerState>;
  weather: Record<Row, boolean>;
  weatherBy: Record<Row, Side | null>;
  weatherCard: Record<Row, string | null>;
  roundWinner: Side | "draw" | null;
  winner: Side | "draw" | null;
  mulliganUsed: Record<Side, boolean>;
  nextUid: number;
  boss: BossState | null;
  log: LogEntry[];
};

type DeathSource = "volley" | "curse" | "ultimate" | "bark";

export function otherSide(side: Side): Side {
  return side === "radiant" ? "dire" : "radiant";
}

function shuffle<T>(items: T[], rng: Rng): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function freshRows(): Record<Row, boolean> {
  return { melee: false, ranged: false };
}

function freshWeatherBy(): Record<Row, Side | null> {
  return { melee: null, ranged: null };
}

function freshWeatherCard(): Record<Row, string | null> {
  return { melee: null, ranged: null };
}

function freshBoard(): Record<Row, Unit[]> {
  return { melee: [], ranged: [] };
}

const MAX_UPGRADE_BONUS = 2;

function upgradeBonus(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.min(MAX_UPGRADE_BONUS, Math.max(0, Math.round(value)));
}

function makeUnit(
  def: CardDef,
  uid: number,
  withKeywords = false,
  bonus = 0,
): Unit {
  const unit: Unit = {
    uid: `u${uid}`,
    defId: def.id,
    power: def.power + bonus,
    row: def.row,
    ability: def.ability,
  };
  if (bonus > 0) unit.bonus = bonus;
  if (withKeywords && def.kind === "hero") {
    const keyword = keywordForCard(def.id);
    if (keyword) unit.keyword = keyword;
  }
  return unit;
}

export function unitName(unit: Unit): string {
  return cardById(unit.defId).name;
}

function rowOf(def: CardDef): Row {
  if (!def.row) throw new Error(`У карты ${def.id} нет ряда`);
  return def.row;
}

function toDiscard(unit: Unit): Unit {
  const def = cardById(unit.defId);
  return { ...unit, power: def.power + (unit.bonus ?? 0), row: def.row };
}

function drawCards(player: PlayerState, count: number): number {
  let drawn = 0;
  for (let i = 0; i < count && player.deck.length > 0; i++) {
    const next = player.deck.pop();
    if (next) {
      player.hand.push(next);
      drawn += 1;
    }
  }
  return drawn;
}

function placeOnBoard(player: PlayerState, row: Row, unit: Unit): void {
  unit.row = row;
  player.board[row].push(unit);
}

export function isRowWeathered(
  state: GameState,
  _side: Side,
  row: Row,
): boolean {
  return state.weather[row];
}

export function unitPower(state: GameState, side: Side, unit: Unit): number {
  if (unit.row && isRowWeathered(state, side, unit.row)) {
    return weatherPower(side, state.weatherBy?.[unit.row] ?? null, unit.row);
  }
  return unit.power;
}

export function rowPower(state: GameState, side: Side, row: Row): number {
  return state.players[side].board[row].reduce(
    (sum, unit) => sum + unitPower(state, side, unit),
    0,
  );
}

export function playerPower(state: GameState, side: Side): number {
  return ROWS.reduce((sum, row) => sum + rowPower(state, side, row), 0);
}

export function createGame(
  rng: Rng = Math.random,
  setup: GameSetup = {},
): GameState {
  const playerSide = setup.playerSide ?? "radiant";
  const enemySide = otherSide(playerSide);
  const bossConfig = setup.bossId ? bossById(setup.bossId) : null;
  const difficulty: BossDifficulty =
    setup.difficulty && setup.difficulty in BOSS_DIFFICULTIES
      ? setup.difficulty
      : "wanderer";
  const difficultyInfo = BOSS_DIFFICULTIES[difficulty];
  const decks: Record<Side, string[]> = {
    radiant: defaultDeckIds("radiant"),
    dire: defaultDeckIds("dire"),
  };
  if (setup.playerDeck) {
    const problem = deckProblem(playerSide, setup.playerDeck);
    if (problem) throw new Error(problem);
    decks[playerSide] = [...setup.playerDeck];
  }
  if (bossConfig) {
    const bossDeck = [...bossConfig.deckIds[enemySide]];
    const problem = deckProblem(enemySide, bossDeck);
    if (problem) throw new Error(problem);
    decks[enemySide] = bossDeck;
  } else {
    decks[enemySide] = defaultDeckIds(enemySide);
  }

  const withKeywords = Boolean(bossConfig);
  const playerUpgrades = setup.upgrades ?? {};
  let nextUid = 1;
  const makePlayer = (side: Side): PlayerState => {
    const cards = shuffle(decks[side], rng).map((id) => {
      const def = cardById(id);
      const bonus =
        side === playerSide && def.kind === "hero"
          ? upgradeBonus(playerUpgrades[id])
          : 0;
      return makeUnit(def, nextUid++, withKeywords, bonus);
    });
    const hand = cards.splice(0, HAND_SIZE);
    return {
      side,
      deck: cards,
      hand,
      discard: [],
      board: freshBoard(),
      dawnReady: true,
      passed: false,
      roundWins: 0,
    };
  };

  const state: GameState = {
    round: 1,
    turn: "radiant",
    starter: "radiant",
    phase: "mulligan",
    players: { radiant: makePlayer("radiant"), dire: makePlayer("dire") },
    weather: freshRows(),
    weatherBy: freshWeatherBy(),
    weatherCard: freshWeatherCard(),
    roundWinner: null,
    winner: null,
    mulliganUsed: { radiant: false, dire: false },
    nextUid,
    boss: bossConfig
      ? {
          id: bossConfig.id,
          side: enemySide,
          gauge: difficultyInfo.startGauge,
          maxGauge: difficultyInfo.maxGauge,
          uses: 0,
          difficulty,
        }
      : null,
    log: [{ text: "Раздача. Замените до 3 карт или пропустите." }],
  };
  return state;
}

/** Сколько карт бот меняет при муллигане по детерминированному правилу. */
export function botMulliganUids(hand: Unit[]): string[] {
  const count = Math.min(MULLIGAN_LIMIT, hand.length);
  return hand
    .map((unit, index) => ({ unit, index }))
    .sort((a, b) => a.unit.power - b.unit.power || a.index - b.index)
    .slice(0, count)
    .map(({ unit }) => unit.uid);
}

function countWord(n: number): string {
  if (n === 1) return "1 карту";
  return `${n} карты`;
}

function startFirstRound(state: GameState): void {
  state.round = 1;
  state.phase = "playing";
  state.starter = "radiant";
  state.turn = "radiant";
  state.roundWinner = null;
  state.winner = null;
  pushLog(state, "Раунд 1. Первым ходит Свет.", "radiant");
  settle(state);
}

/**
 * Одна замена карт до первого раунда: выбранные карты возвращаются в колоду,
 * колода тасуется, добирается столько же карт. Сторона может менять карты
 * только один раз и только до старта раунда 1.
 */
export function mulliganSwap(
  state: GameState,
  side: Side,
  uids: string[],
  rng: Rng = Math.random,
): GameState {
  if (state.phase !== "mulligan") return state;
  if (state.mulliganUsed[side]) return state;
  if (!Array.isArray(uids) || uids.length > MULLIGAN_LIMIT) return state;
  if (new Set(uids).size !== uids.length) return state;
  const player = state.players[side];
  const handUids = new Set(player.hand.map((unit) => unit.uid));
  if (uids.some((uid) => !handUids.has(uid))) return state;

  const next = structuredClone(state);
  const nextPlayer = next.players[side];
  const selected = new Set(uids);
  const returned = nextPlayer.hand.filter((unit) => selected.has(unit.uid));
  if (returned.length > 0) {
    nextPlayer.hand = nextPlayer.hand.filter((unit) => !selected.has(unit.uid));
    nextPlayer.deck = shuffle([...nextPlayer.deck, ...returned], rng);
    drawCards(nextPlayer, returned.length);
  }
  next.mulliganUsed[side] = true;

  const sideName = SIDE_INFO[side].name;
  if (returned.length === 0) {
    pushLog(
      next,
      `${sideName} ${side === "radiant" ? "пропустил" : "пропустила"} замену карт.`,
      side,
    );
  } else {
    pushLog(
      next,
      `${sideName} ${side === "radiant" ? "заменил" : "заменила"} ${countWord(returned.length)}.`,
      side,
    );
  }

  if (next.mulliganUsed.radiant && next.mulliganUsed.dire) {
    startFirstRound(next);
  }
  return next;
}

/**
 * Применяет замену игрока (пустой выбор — 0 замен), затем детерминированную
 * замену бота и начинает раунд 1. Неверный выбор игрока отклоняется без
 * изменений состояния.
 */
export function applyMulligan(
  state: GameState,
  playerSide: Side,
  uids: string[],
  rng: Rng = Math.random,
): GameState {
  if (state.phase !== "mulligan") return state;
  if (state.mulliganUsed[playerSide]) return state;
  if (!Array.isArray(uids) || uids.length > MULLIGAN_LIMIT) return state;
  if (new Set(uids).size !== uids.length) return state;
  const handUids = new Set(
    state.players[playerSide].hand.map((unit) => unit.uid),
  );
  if (uids.some((uid) => !handUids.has(uid))) return state;

  const botSide = otherSide(playerSide);
  let next = mulliganSwap(state, playerSide, uids, rng);
  if (next.phase === "mulligan" && !next.mulliganUsed[botSide]) {
    next = mulliganSwap(
      next,
      botSide,
      botMulliganUids(next.players[botSide].hand),
      rng,
    );
  }
  return next;
}

function pushLog(state: GameState, text: string, side?: Side): void {
  state.log.push(side ? { text, side } : { text });
}

function findStrongestUnit(
  state: GameState,
  side: Side,
): { unit: Unit; row: Row } | null {
  let best: { unit: Unit; row: Row } | null = null;
  let bestVisible = Number.NEGATIVE_INFINITY;
  let bestRaw = Number.NEGATIVE_INFINITY;
  for (const row of ROWS) {
    for (const unit of state.players[side].board[row]) {
      const visible = unitPower(state, side, unit);
      if (
        !best ||
        visible > bestVisible ||
        (visible === bestVisible && unit.power > bestRaw)
      ) {
        best = { unit, row };
        bestVisible = visible;
        bestRaw = unit.power;
      }
    }
  }
  return best;
}

/** Бонусы поля босса при выходе карты на его сторону: пассивка Друида и синергия школы. */
function applyEntryBonuses(state: GameState, side: Side, unit: Unit): void {
  const boss = state.boss;
  if (!boss || boss.side !== side) return;
  const config = bossById(boss.id);

  if (boss.id === "druid" && unit.keyword) {
    unit.power += 1;
    pushLog(
      state,
      `${config.name}: «${config.passive.name}» — «${unitName(unit)}» получает +1 к силе.`,
      side,
    );
  }

  const school = schoolForCard(unit.defId);
  if (school && school === config.school) {
    let hasSameSchoolAlly = false;
    for (const row of ROWS) {
      for (const ally of state.players[side].board[row]) {
        if (ally.uid !== unit.uid && schoolForCard(ally.defId) === school) {
          hasSameSchoolAlly = true;
          break;
        }
      }
      if (hasSameSchoolAlly) break;
    }
    if (hasSameSchoolAlly) {
      unit.power += 1;
      pushLog(
        state,
        `${config.name}: синергия школы «${config.schoolName}» — «${unitName(unit)}» получает +1 к силе.`,
        side,
      );
    }
  }
}

/** Ключевые слова, срабатывающие при выходе карты на поле. */
function applyEntryKeyword(state: GameState, side: Side, unit: Unit): void {
  const keyword = unit.keyword;
  if (!keyword) return;
  const name = unitName(unit);
  const sideName = SIDE_INFO[side].name;
  const player = state.players[side];

  if (keyword === "wager") {
    const enemySide = otherSide(side);
    const behind = playerPower(state, side) < playerPower(state, enemySide);
    const bonus = behind ? 3 : 1;
    unit.power += bonus;
    pushLog(
      state,
      `${sideName}: «${name}» — «${KEYWORDS.wager.name}»: +${bonus} к силе${behind ? " (свои отстают)" : ""}.`,
      side,
    );
    return;
  }

  if (keyword === "absorb") {
    let victim: Unit | null = null;
    let victimRow: Row | null = null;
    let weakestPower = Number.POSITIVE_INFINITY;
    for (const row of ROWS) {
      for (const ally of player.board[row]) {
        if (ally.uid === unit.uid) continue;
        if (!victim || ally.power < weakestPower) {
          victim = ally;
          victimRow = row;
          weakestPower = ally.power;
        }
      }
    }
    if (!victim || !victimRow) {
      pushLog(
        state,
        `${sideName}: «${name}» — «${KEYWORDS.absorb.name}»: на поле нет других союзных карт.`,
        side,
      );
      return;
    }
    const victimName = unitName(victim);
    const gained = victim.power;
    unit.power += gained;
    player.board[victimRow] = player.board[victimRow].filter(
      (u) => u.uid !== victim.uid,
    );
    if (!cardById(victim.defId).token) {
      player.discard.push(toDiscard(victim));
    }
    pushLog(
      state,
      `${sideName}: «${name}» — «${KEYWORDS.absorb.name}»: поглощает «${victimName}» и получает +${gained} к силе.`,
      side,
    );
  }
}

/**
 * Эффекты уничтожения карты: «Кровопийца» стороны-убийцы, пассивка Вампира
 * и предсмертное «Проклятие» погибшей карты.
 */
function triggerDeathEffects(
  state: GameState,
  ownerSide: Side,
  row: Row,
  dead: Unit,
  killerSide: Side | undefined,
  source: DeathSource,
  attacker?: Unit,
  curseDepth = 0,
): void {
  if (killerSide && killerSide !== ownerSide) {
    const killer = state.players[killerSide];
    const vampires = ROWS.flatMap((r) => killer.board[r]).filter(
      (unit) => unit.keyword === "vampirism",
    );
    for (const vamp of vampires) {
      const bonus =
        source === "volley" && attacker && vamp.uid === attacker.uid ? 2 : 1;
      vamp.power += bonus;
      pushLog(
        state,
        `${SIDE_INFO[killerSide].name}: «${unitName(vamp)}» — «${KEYWORDS.vampirism.name}»: +${bonus} к силе.`,
        killerSide,
      );
    }
  }

  const boss = state.boss;
  if (boss && boss.id === "vampire" && ownerSide !== boss.side) {
    const strongest = findStrongestUnit(state, boss.side);
    if (strongest) {
      const config = bossById(boss.id);
      strongest.unit.power += 1;
      pushLog(
        state,
        `${config.name}: «${config.passive.name}» — «${unitName(strongest.unit)}» получает +1 к силе.`,
        boss.side,
      );
    }
  }

  if (dead.keyword === "curse" && curseDepth < CURSE_CHAIN_LIMIT) {
    const enemySide = otherSide(ownerSide);
    const enemy = state.players[enemySide];
    const targets = enemy.board[row];
    const deadName = unitName(dead);
    if (targets.length === 0) {
      pushLog(
        state,
        `${SIDE_INFO[ownerSide].name}: «${deadName}» — «${KEYWORDS.curse.name}», но в ряду «${ROW_INFO[row].name}» нет врагов.`,
        ownerSide,
      );
      return;
    }
    let target = targets[0];
    for (const candidate of targets) {
      const visible = unitPower(state, enemySide, candidate);
      const bestVisible = unitPower(state, enemySide, target);
      if (
        visible > bestVisible ||
        (visible === bestVisible && candidate.power > target.power)
      ) {
        target = candidate;
      }
    }
    const targetName = unitName(target);
    target.power -= 2;
    if (target.power <= 0) {
      enemy.board[row] = targets.filter((u) => u.uid !== target.uid);
      if (!cardById(target.defId).token) {
        enemy.discard.push(toDiscard(target));
      }
      pushLog(
        state,
        `${SIDE_INFO[ownerSide].name}: «${deadName}» — «${KEYWORDS.curse.name}»: «${targetName}» уничтожен.`,
        ownerSide,
      );
      triggerDeathEffects(
        state,
        enemySide,
        row,
        target,
        ownerSide,
        "curse",
        undefined,
        curseDepth + 1,
      );
    } else {
      pushLog(
        state,
        `${SIDE_INFO[ownerSide].name}: «${deadName}» — «${KEYWORDS.curse.name}»: «${targetName}» теряет 2 силы, осталось ${unitPower(state, enemySide, target)}.`,
        ownerSide,
      );
    }
  }
}

function triggerBossUltimate(state: GameState, boss: BossState): void {
  const config = bossById(boss.id);
  const enemySide = otherSide(boss.side);

  if (boss.id === "druid") {
    pushLog(
      state,
      `${config.name}: «${config.ultimate.name}» — все карты ${config.name}а получают +2 к силе.`,
      boss.side,
    );
    for (const row of ROWS) {
      for (const unit of state.players[boss.side].board[row]) {
        unit.power += 2;
      }
    }
    return;
  }

  if (boss.id === "vampire") {
    pushLog(
      state,
      `${config.name}: «${config.ultimate.name}» — все вражеские карты теряют 1 силу, а карты ${config.name}а получают +1 к силе.`,
      boss.side,
    );
    for (const row of ROWS) {
      const victims = [...state.players[enemySide].board[row]];
      for (const victim of victims) {
        if (
          !state.players[enemySide].board[row].some(
            (unit) => unit.uid === victim.uid,
          )
        ) {
          continue;
        }
        victim.power -= 1;
        if (victim.power <= 0) {
          state.players[enemySide].board[row] = state.players[enemySide].board[
            row
          ].filter((unit) => unit.uid !== victim.uid);
          if (!cardById(victim.defId).token) {
            state.players[enemySide].discard.push(toDiscard(victim));
          }
          pushLog(
            state,
            `${SIDE_INFO[enemySide].name}: «${unitName(victim)}» уничтожен «${config.ultimate.name}».`,
            enemySide,
          );
          triggerDeathEffects(
            state,
            enemySide,
            row,
            victim,
            boss.side,
            "ultimate",
            undefined,
            0,
          );
        }
      }
    }
    for (const row of ROWS) {
      for (const unit of state.players[boss.side].board[row]) {
        unit.power += 1;
      }
    }
    return;
  }

  const behind = playerPower(state, boss.side) < playerPower(state, enemySide);
  const bonus = behind ? 3 : 1;
  pushLog(
    state,
    `${config.name}: «${config.ultimate.name}» — все карты босса получают +${bonus} к силе.`,
    boss.side,
  );
  for (const row of ROWS) {
    for (const unit of state.players[boss.side].board[row]) {
      unit.power += bonus;
    }
  }
}

/** Начало хода стороны: заряд и ульта босса, пассивка купца, «Разрастание». */
function beginTurn(state: GameState, side: Side): void {
  const boss = state.boss;
  if (boss && boss.side === side) {
    const difficulty = BOSS_DIFFICULTIES[boss.difficulty];
    boss.gauge += difficulty.step;
    if (boss.gauge >= boss.maxGauge) {
      boss.gauge = 0;
      boss.uses += 1;
      triggerBossUltimate(state, boss);
    }
    if (boss.id === "merchant") {
      const enemySide = otherSide(side);
      if (playerPower(state, side) < playerPower(state, enemySide)) {
        const strongest = findStrongestUnit(state, side);
        if (strongest) {
          const config = bossById(boss.id);
          strongest.unit.power += 1;
          pushLog(
            state,
            `${config.name}: «${config.passive.name}» — «${unitName(strongest.unit)}» получает +1 к силе.`,
            side,
          );
        }
      }
    }
  }

  for (const row of ROWS) {
    for (const unit of state.players[side].board[row]) {
      if (unit.keyword === "overgrowth") {
        unit.power += 1;
        pushLog(
          state,
          `${SIDE_INFO[side].name}: «${unitName(unit)}» — «${KEYWORDS.overgrowth.name}»: +1 к силе.`,
          side,
        );
      }
    }
  }
}

export function canPlayCard(
  state: GameState,
  side: Side,
  uid: string,
): boolean {
  if (state.phase !== "playing" || state.turn !== side) return false;
  const player = state.players[side];
  if (player.passed) return false;
  return player.hand.some((unit) => unit.uid === uid);
}

export function playableRows(state: GameState, side: Side, uid: string): Row[] {
  if (!canPlayCard(state, side, uid)) return [];
  const unit = state.players[side].hand.find((u) => u.uid === uid);
  if (!unit) return [];
  const def = cardById(unit.defId);
  if (def.kind === "hero") return cardRows(def);
  if (def.kind === "weather" && def.row) return [def.row];
  return [];
}

export function playCard(
  state: GameState,
  side: Side,
  uid: string,
  targetRow?: Row,
): GameState {
  if (!canPlayCard(state, side, uid)) return state;
  const pending = state.players[side].hand.find((unit) => unit.uid === uid);
  if (!pending) return state;

  const pendingDef = cardById(pending.defId);

  let plannedHeroRow: Row | null = null;
  if (pendingDef.kind === "hero") {
    const candidate = targetRow ?? pending.row ?? pendingDef.row;
    if (!candidate || !cardFitsRow(pendingDef, candidate)) return state;
    plannedHeroRow = candidate;
  }
  if (
    pendingDef.kind === "weather" &&
    pendingDef.row &&
    targetRow !== pendingDef.row
  ) {
    return state;
  }

  const next = structuredClone(state);
  const player = next.players[side];
  const enemy = next.players[otherSide(side)];
  const index = player.hand.findIndex((unit) => unit.uid === uid);
  const [unit] = player.hand.splice(index, 1);
  if (!unit) return state;

  const def = cardById(unit.defId);
  const name = def.name;
  const sideName = SIDE_INFO[side].name;

  switch (def.kind) {
    case "hero": {
      const row = plannedHeroRow ?? rowOf(def);
      if (unit.ability === "spy") {
        placeOnBoard(enemy, row, unit);
        const drawn = drawCards(player, 2);
        pushLog(
          next,
          `${sideName}: «${name}» уходит шпионить к сопернику, вы берёте ${drawn} карт${drawn === 1 ? "у" : "ы"}.`,
          side,
        );
      } else {
        if (side === "radiant" && player.dawnReady) {
          player.dawnReady = false;
          unit.power += DAWN_BONUS;
          pushLog(
            next,
            `${sideName}: «${name}» получает благословение зари: +${DAWN_BONUS} к силе.`,
            side,
          );
        }
        placeOnBoard(player, row, unit);
        applyEntryBonuses(next, side, unit);
        applyAbility(next, side, unit);
        applyEntryKeyword(next, side, unit);
      }
      break;
    }
    case "weather": {
      if (def.row) {
        next.weather[def.row] = true;
        next.weatherBy[def.row] = side;
        next.weatherCard[def.row] = def.id;
        pushLog(
          next,
          `${sideName}: «${name}» — погода в ряду «${ROW_INFO[def.row].name}»: ${weatherRule(def.row, side, def.id)}.`,
          side,
        );
      } else {
        for (const row of ROWS) {
          next.weather[row] = true;
          next.weatherBy[row] = side;
          next.weatherCard[row] = def.id;
        }
        pushLog(
          next,
          `${sideName}: «${name}» — ливень на всё поле: все карты бьют на 1.`,
          side,
        );
      }
      player.discard.push(toDiscard(unit));
      break;
    }
    case "clear": {
      next.weather = freshRows();
      next.weatherBy = freshWeatherBy();
      next.weatherCard = freshWeatherCard();
      pushLog(next, `${sideName}: «${name}» — вся погода развеялась.`, side);
      player.discard.push(toDiscard(unit));
      break;
    }
  }

  const opponent = next.players[otherSide(side)];
  if (!opponent.passed) {
    next.turn = otherSide(side);
  }
  settle(next);
  return next;
}

function applyAbility(state: GameState, side: Side, unit: Unit): void {
  const player = state.players[side];
  const enemy = state.players[otherSide(side)];
  const name = unitName(unit);
  const sideName = SIDE_INFO[side].name;
  const row = unit.row ?? rowOf(cardById(unit.defId));
  const rowName = ROW_INFO[row].name;

  switch (unit.ability) {
    case "morale": {
      const allies = player.board[row].filter((u) => u.uid !== unit.uid);
      for (const ally of allies) ally.power += 1;
      pushLog(
        state,
        `${sideName}: «${name}» — боевой дух, +1 к своим в ряду «${rowName}»${allies.length === 0 ? " (ряд пуст)" : ""}.`,
        side,
      );
      break;
    }
    case "commander": {
      const allies = player.board[row].filter((u) => u.uid !== unit.uid);
      for (const ally of allies) ally.power *= 2;
      pushLog(
        state,
        `${sideName}: «${name}» — полководец, сила остальных карт в ряду «${rowName}» удвоена.`,
        side,
      );
      break;
    }
    case "volley": {
      const targets = enemy.board[row];
      if (targets.length === 0) {
        pushLog(
          state,
          `${sideName}: «${name}» — залп в пустой ряд «${rowName}».`,
          side,
        );
        break;
      }
      let target = targets[0];
      for (const candidate of targets) {
        const visible = unitPower(state, enemy.side, candidate);
        const bestVisible = unitPower(state, enemy.side, target);
        if (
          visible > bestVisible ||
          (visible === bestVisible && candidate.power > target.power)
        ) {
          target = candidate;
        }
      }
      const targetName = unitName(target);
      const hasBark = target.keyword === "bark";
      const damage = hasBark ? 1 : 2;
      target.power -= damage;
      if (hasBark) {
        pushLog(
          state,
          `${sideName}: «${name}» — «${KEYWORDS.bark.name}»: залп по «${targetName}» наносит 1 урон вместо 2.`,
          side,
        );
      }
      if (target.power <= 0) {
        enemy.board[row] = targets.filter((u) => u.uid !== target.uid);
        if (!cardById(target.defId).token) {
          enemy.discard.push(toDiscard(target));
        }
        pushLog(
          state,
          `${sideName}: «${name}» — залп: «${targetName}» (${SIDE_INFO[enemy.side].name}) уничтожен.`,
          side,
        );
        if (side === "dire") {
          unit.power += HARVEST_BONUS;
          pushLog(
            state,
            `${sideName}: «${name}» — тёмная жатва, +${HARVEST_BONUS} к силе.`,
            side,
          );
        }
        triggerDeathEffects(
          state,
          enemy.side,
          row,
          target,
          side,
          "volley",
          unit,
        );
      } else {
        pushLog(
          state,
          `${sideName}: «${name}» — залп: «${targetName}» (${SIDE_INFO[enemy.side].name}) теряет ${damage === 1 ? "1 силу" : "2 силы"}, осталось ${unitPower(state, enemy.side, target)}.`,
          side,
        );
      }
      if (hasBark) {
        const alive = player.board[row].some((u) => u.uid === unit.uid);
        if (alive) {
          unit.power -= 1;
          pushLog(
            state,
            `${sideName}: «${name}» — «${KEYWORDS.bark.name}»: стрелок теряет 1 силу${unit.power <= 0 ? " и уничтожен" : ""}.`,
            side,
          );
          if (unit.power <= 0) {
            player.board[row] = player.board[row].filter(
              (u) => u.uid !== unit.uid,
            );
            if (!cardById(unit.defId).token) {
              player.discard.push(toDiscard(unit));
            }
            triggerDeathEffects(state, side, row, unit, enemy.side, "bark");
          }
        }
      }
      break;
    }
    case "heal": {
      const fallen = player.discard.filter((u) => {
        const card = cardById(u.defId);
        return card.kind === "hero" && !card.token && cardFitsRow(card, row);
      });
      if (fallen.length === 0) {
        pushLog(
          state,
          `${sideName}: «${name}» — лекарь, но в сбросе нет героев для ряда «${rowName}».`,
          side,
        );
        break;
      }
      let best = fallen[0];
      for (const candidate of fallen) {
        if (candidate.power > best.power) best = candidate;
      }
      const revived: Unit = { ...best, row };
      player.discard = player.discard.filter((u) => u.uid !== best.uid);
      placeOnBoard(player, row, revived);
      pushLog(
        state,
        `${sideName}: «${name}» — лекарь возвращает «${unitName(revived)}» в ряд «${rowName}».`,
        side,
      );
      applyEntryBonuses(state, side, revived);
      applyEntryKeyword(state, side, revived);
      break;
    }
    case "mirror": {
      const board = player.board[row];
      const idx = board.findIndex((u) => u.uid === unit.uid);
      if (idx !== -1) {
        const cloneDef = cardById("terrorblade-mirror");
        const left = makeUnit(
          cloneDef,
          state.nextUid++,
          Boolean(state.boss),
          unit.bonus ?? 0,
        );
        left.row = row;
        const right = makeUnit(
          cloneDef,
          state.nextUid++,
          Boolean(state.boss),
          unit.bonus ?? 0,
        );
        right.row = row;
        board.splice(idx, 1, left, unit, right);
        applyEntryBonuses(state, side, left);
        applyEntryKeyword(state, side, left);
        applyEntryBonuses(state, side, right);
        applyEntryKeyword(state, side, right);
      }
      pushLog(
        state,
        `${sideName}: «${name}» — зеркальный раскол, по бокам встают два «Зеркала Терора» (сила 1).`,
        side,
      );
      break;
    }
    case "none":
    case "spy":
      pushLog(state, `${sideName} играет «${name}».`, side);
      break;
  }
}

export function pass(state: GameState, side: Side): GameState {
  if (state.phase !== "playing" || state.turn !== side) return state;
  const player = state.players[side];
  if (player.passed) return state;

  const next = structuredClone(state);
  next.players[side].passed = true;
  pushLog(next, `${SIDE_INFO[side].name} говорит «пас».`, side);
  settle(next);
  return next;
}

function settle(state: GameState): void {
  if (state.phase !== "playing") return;

  for (const side of SIDES) {
    const player = state.players[side];
    if (!player.passed && player.hand.length === 0) {
      player.passed = true;
      pushLog(state, `${SIDE_INFO[side].name}: карты кончились — пас.`, side);
    }
  }

  if (state.players.radiant.passed && state.players.dire.passed) {
    finishRound(state);
    return;
  }

  if (state.players[state.turn].passed) {
    state.turn = otherSide(state.turn);
  }
  beginTurn(state, state.turn);
}

function finishRound(state: GameState): void {
  const radiant = playerPower(state, "radiant");
  const dire = playerPower(state, "dire");
  const round = state.round;

  if (radiant > dire) {
    state.players.radiant.roundWins += 1;
    state.roundWinner = "radiant";
    pushLog(
      state,
      `Раунд ${round}: Свет ${radiant} : ${dire} Тьма — раунд за Светом.`,
    );
  } else if (dire > radiant) {
    state.players.dire.roundWins += 1;
    state.roundWinner = "dire";
    pushLog(
      state,
      `Раунд ${round}: Свет ${radiant} : ${dire} Тьма — раунд за Тьмой.`,
    );
  } else {
    state.roundWinner = "draw";
    pushLog(state, `Раунд ${round}: Свет ${radiant} : ${dire} Тьма — ничья.`);
  }

  const wins = state.players.radiant.roundWins;
  const losses = state.players.dire.roundWins;

  if (wins >= 2) {
    state.phase = "gameOver";
    state.winner = "radiant";
    pushLog(state, "Матч за Светом!");
  } else if (losses >= 2) {
    state.phase = "gameOver";
    state.winner = "dire";
    pushLog(state, "Матч за Тьмой!");
  } else if (round >= 3) {
    state.phase = "gameOver";
    state.winner = wins > losses ? "radiant" : losses > wins ? "dire" : "draw";
    pushLog(
      state,
      state.winner === "draw"
        ? "Матч окончен вничью."
        : `Матч за ${SIDE_INFO[state.winner].name}ом!`,
    );
  } else {
    state.phase = "roundEnd";
  }
}

export function startNextRound(state: GameState): GameState {
  if (state.phase !== "roundEnd") return state;

  const next = structuredClone(state);
  const previousStarter = next.starter;
  next.round += 1;
  next.weather = freshRows();
  next.weatherBy = freshWeatherBy();
  next.weatherCard = freshWeatherCard();

  for (const side of SIDES) {
    const player = next.players[side];
    for (const row of ROWS) {
      const persistent = player.board[row].filter(
        (u) => !cardById(u.defId).token,
      );
      player.discard.push(...persistent.map(toDiscard));
      player.board[row] = [];
    }
    player.dawnReady = true;
    player.passed = false;
    drawCards(player, next.round === 2 ? 2 : 1);
  }

  next.starter =
    next.roundWinner === "radiant" || next.roundWinner === "dire"
      ? next.roundWinner
      : otherSide(previousStarter);
  next.turn = next.starter;
  next.roundWinner = null;
  next.phase = "playing";
  pushLog(
    next,
    `Раунд ${next.round}. Первым ходит ${SIDE_INFO[next.starter].name}.`,
    next.starter,
  );
  settle(next);
  return next;
}
