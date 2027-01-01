"use client";

/* eslint-disable @next/next/no-img-element -- иллюстрации героев — локальные статические JPEG из public/heroes, оптимизатор Next для них не нужен */

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { BOSS_CONFIGS, bossForStyle } from "../../game/bosses";
import { cardArt, cardById } from "../../game/cards";
import type { Side } from "../../game/cards";
import type { MenuProfile } from "../../game/menu-profile";
import {
  TRAVEL_ALTAR_CHOICES,
  TRAVEL_ALTAR_BLOOD_HEALTH,
  TRAVEL_ALTAR_FOREST_ESSENCE,
  TRAVEL_BATTLE_REWARD,
  TRAVEL_MARKET_ITEMS,
  TRAVEL_MAX_BLOOD_OATH,
  TRAVEL_MAX_CANDLES,
  TRAVEL_MAX_HEALTH,
  TRAVEL_MAX_PROVISIONS,
  TRAVEL_MAX_UPGRADE,
  TRAVEL_MAX_VIGOR,
  TRAVEL_NODES,
  TRAVEL_NODE_COUNT,
  TRAVEL_REGIONS,
  TRAVEL_TAVERN_REST_GOLD,
  TRAVEL_THREAT,
  TRAVEL_WORLD_HEIGHT,
  TRAVEL_WORLD_WIDTH,
  canMoveTo,
  canTakeBreather,
  canTradeAtMarket,
  chooseAltar,
  getCardDisplayName,
  getTravelEvent,
  getTravelNode,
  getTravelNodeStakes,
  getTravelNodeType,
  getTravelRegion,
  getTravelSnapshot,
  getTravelServerSnapshot,
  isBattleNode,
  isHeroCardId,
  isJourneyComplete,
  isNodeResolved,
  marketTrade,
  moveTo,
  projectTravelPoint,
  resetTravelState,
  resolveEvent,
  restAt,
  saveTravelState,
  subscribeTravel,
  takeBreather,
  travelNodeDistance,
  travelNodeStatus,
  type TravelEventEffects,
  type TravelNodeInfo,
  type TravelRegionId,
  type TravelState,
  type TravelStepCost,
} from "../../game/travel";
import {
  TravelGround,
  TravelHeroToken,
  TravelLandmark,
  TravelResourceIcon,
  type TravelResourceKind,
} from "./travel-landmarks";

type TravelMapProps = {
  profile: MenuProfile;
  side: Side;
  deck: string[];
  onProfileChange: (profile: MenuProfile) => void;
  onOpenBook: (tab: "deck") => void;
  onGoHome: () => void;
  onStartBattle: (nodeId: string) => void;
};

type TravelDialog = "market" | "event" | "altar" | null;
type PickMode = "altar-forest" | "smith" | null;

type NoticeKind = "info" | "ok" | "warn";

type Notice = {
  text: string;
  kind: NoticeKind;
};

const EFFECT_LABELS: Record<
  keyof TravelEventEffects,
  { one: string; many: string }
> = {
  gold: { one: "золото", many: "золота" },
  essence: { one: "эссенция", many: "эссенции" },
  clues: { one: "улика", many: "улик" },
  health: { one: "здоровье", many: "здоровья" },
  vigor: { one: "силы", many: "сил" },
  candles: { one: "свеча", many: "свечей" },
  provisions: { one: "провизия", many: "провизии" },
};

function formatEffects(effects: TravelEventEffects): string {
  const parts: string[] = [];
  for (const key of Object.keys(
    EFFECT_LABELS,
  ) as (keyof TravelEventEffects)[]) {
    const value = effects[key];
    if (!value) continue;
    const abs = Math.abs(value);
    const sign = value > 0 ? "+" : "−";
    const label = EFFECT_LABELS[key];
    const word = abs === 1 ? label.one : label.many;
    parts.push(`${sign}${abs} ${word}`);
  }
  return parts.join(", ");
}

function formatMoveCost(cost: TravelStepCost): string {
  const parts: string[] = [`${cost.candles} 🕯`, `${cost.vigor} ⚡`];
  if (cost.provisions > 0) parts.push(`${cost.provisions} 🍖`);
  if (cost.gold > 0) parts.push(`${cost.gold} золота`);
  return parts.join(" · ");
}

function pluralRu(count: number, one: string, few: string, many: string) {
  const mod10 = Math.abs(count) % 10;
  const mod100 = Math.abs(count) % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

/** Стоимость шага в словах для кнопки «Идти»: «1 свеча / 1 сила». */
function formatStepCostWords(cost: TravelStepCost): string {
  return [
    `${cost.candles} ${pluralRu(cost.candles, "свеча", "свечи", "свечей")}`,
    `${cost.vigor} ${pluralRu(cost.vigor, "сила", "силы", "сил")}`,
  ].join(" / ");
}

const REGION_LABEL_AT: Record<TravelRegionId, { x: number; y: number }> = {
  tavern: { x: 150, y: 100 },
  forest: { x: 305, y: 115 },
  city: { x: 585, y: 88 },
  pass: { x: 924, y: 204 },
  ruins: { x: 822, y: 536 },
};

const ZOOM_MIN = 1;
const ZOOM_MAX = 2;
const ZOOM_STEP = 0.2;

type TravelRoadKind =
  "traversed" | "available" | "open" | "frontier" | "hidden";

function clampZoom(value: number) {
  return Math.min(
    ZOOM_MAX,
    Math.max(ZOOM_MIN, Math.round(value * 1000) / 1000),
  );
}

function worldPercent(x: number, y: number) {
  return {
    left: `${(x / TRAVEL_WORLD_WIDTH) * 100}%`,
    top: `${(y / TRAVEL_WORLD_HEIGHT) * 100}%`,
  };
}

function projectedPercent(x: number, y: number) {
  const point = projectTravelPoint(x, y);
  return worldPercent(point.x, point.y);
}

type ResourceItem = {
  stat: string;
  kind: TravelResourceKind;
  label: string;
  value: string;
  title: string;
  modifier?: string;
};

function roundLabel(round: TravelNodeInfo): string | null {
  const icon = getTravelNodeType(round.type).icon;
  const region = getTravelRegion(round.region).icon;
  return `${icon} ${region}`;
}

function stateLabel(state: TravelState, node: TravelNodeInfo): string {
  if (node.id === state.currentId) return "Вы здесь";
  if (isNodeResolved(state, node.id)) return "Пройдено";
  return "Открыто";
}

export function TravelMap({
  profile,
  side,
  deck,
  onProfileChange,
  onOpenBook,
  onGoHome,
  onStartBattle,
}: TravelMapProps) {
  const travel = useSyncExternalStore(
    subscribeTravel,
    getTravelSnapshot,
    getTravelServerSnapshot,
  );
  const [selectedId, setSelectedId] = useState(travel.currentId);
  const [dialog, setDialog] = useState<TravelDialog>(null);
  const [pickMode, setPickMode] = useState<PickMode>(null);
  const [eventResult, setEventResult] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [marching, setMarching] = useState(false);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<HTMLDivElement | null>(null);
  const caravanRef = useRef<HTMLSpanElement | null>(null);
  const prevCurrentRef = useRef(travel.currentId);
  const [notice, setNotice] = useState<Notice>({
    text: "Кликните по открытому соседнему узлу, чтобы отправить героя в путь, или изучите текущий.",
    kind: "info",
  });

  const selectedNode =
    (travel.revealed.includes(selectedId)
      ? getTravelNode(selectedId)
      : undefined) ??
    getTravelNode(travel.currentId) ??
    TRAVEL_NODES[0];
  const selectedType = getTravelNodeType(selectedNode.type);
  const selectedRegion = getTravelRegion(selectedNode.region);
  const selectedStatus = travelNodeStatus(travel, selectedNode.id);
  const atCurrent = selectedNode.id === travel.currentId;
  const moveCheck = canMoveTo(travel, selectedNode.id, profile);
  const complete = isJourneyComplete(travel);
  const heroDeck = useMemo(() => {
    const seen = new Set<string>();
    const ids: string[] = [];
    for (const id of deck) {
      if (!isHeroCardId(id) || seen.has(id)) continue;
      seen.add(id);
      ids.push(id);
    }
    return ids;
  }, [deck]);
  const event = getTravelEvent(selectedNode.id);
  const selectedEventChoice =
    event && travel.eventChoices[selectedNode.id]
      ? event.choices.find(
          (choice) => choice.id === travel.eventChoices[selectedNode.id],
        )
      : undefined;
  const selectedAltarPath = travel.altarChoices[selectedNode.id];
  const selectedAltarResult = selectedAltarPath
    ? TRAVEL_ALTAR_CHOICES.find((item) => item.id === selectedAltarPath)
    : undefined;
  const selectedUpgrade = travel.upgrades[selectedNode.heroId] ?? 0;
  const currentType = getTravelNodeType(
    getTravelNode(travel.currentId)?.type ?? "tavern",
  );
  const battleBoss = selectedNode.bossId
    ? BOSS_CONFIGS[selectedNode.bossId]
    : bossForStyle(profile.style);
  const currentTravelNode = getTravelNode(travel.currentId) ?? TRAVEL_NODES[0];
  const currentRegion = getTravelRegion(currentTravelNode.region);
  const breatherCheck = canTakeBreather(travel, profile);
  const currentPoint = projectTravelPoint(
    currentTravelNode.x,
    currentTravelNode.y,
  );
  const heroLeft = `${(currentPoint.x / TRAVEL_WORLD_WIDTH) * 100}%`;
  const heroTop = `${(currentPoint.y / TRAVEL_WORLD_HEIGHT) * 100}%`;
  const cameraTx =
    zoom > 1 ? -zoom * (currentPoint.x / TRAVEL_WORLD_WIDTH - 0.5) * 100 : 0;
  const cameraTy =
    zoom > 1 ? -zoom * (currentPoint.y / TRAVEL_WORLD_HEIGHT - 0.5) * 100 : 0;
  const cameraStyle = {
    transform: `translate(${cameraTx.toFixed(2)}%, ${cameraTy.toFixed(2)}%) scale(${zoom})`,
  };
  const nodeDistances = useMemo(() => {
    const distances: Record<string, number> = {};
    for (const node of TRAVEL_NODES) {
      distances[node.id] = travelNodeDistance(travel, node.id);
    }
    return distances;
  }, [travel]);
  const roadEdges = useMemo(() => {
    const edges: Array<{
      key: string;
      d: string;
      a: { x: number; y: number };
      b: { x: number; y: number };
      kind: TravelRoadKind;
      active: boolean;
    }> = [];
    for (const node of TRAVEL_NODES) {
      for (const neighborId of node.neighbors) {
        if (node.id >= neighborId) continue;
        const other = getTravelNode(neighborId);
        if (!other) continue;
        const a = projectTravelPoint(node.x, node.y);
        const b = projectTravelPoint(other.x, other.y);
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const length = Math.hypot(dx, dy) || 1;
        const bend = ((node.id.length + neighborId.length) % 3) * 10 - 10;
        const cx = (a.x + b.x) / 2 + (-dy / length) * bend;
        const cy = (a.y + b.y) / 2 + (dx / length) * bend;
        const d = `M${a.x.toFixed(1)} ${a.y.toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
        const nodeRevealed = travel.revealed.includes(node.id);
        const otherRevealed = travel.revealed.includes(neighborId);
        const bothOpen = nodeRevealed && otherRevealed;
        const frontier = !bothOpen && (nodeRevealed || otherRevealed);
        const bothVisited =
          travel.visited.includes(node.id) &&
          travel.visited.includes(neighborId);
        const active =
          node.id === travel.currentId || neighborId === travel.currentId;
        const kind: TravelRoadKind = bothVisited
          ? "traversed"
          : bothOpen && active
            ? "available"
            : bothOpen
              ? "open"
              : frontier
                ? "frontier"
                : "hidden";
        edges.push({
          key: `${node.id}-${neighborId}`,
          d,
          a,
          b,
          kind,
          active,
        });
      }
    }
    return edges;
  }, [travel]);
  const resources: ResourceItem[] = [
    {
      stat: "candles",
      kind: "candles",
      label: "Свечи",
      value: `${travel.candles}/${TRAVEL_MAX_CANDLES}`,
      title: "Свечи: шаг стоит 1 свечу; максимум 9",
    },
    {
      stat: "provisions",
      kind: "provisions",
      label: "Провизия",
      value: `${travel.provisions}/${TRAVEL_MAX_PROVISIONS}`,
      title: "Провизия: шаг стоит 1 провизию или 4 золота; максимум 9",
    },
    {
      stat: "health",
      kind: "health",
      label: "Здоровье",
      value: `${travel.health}/${TRAVEL_MAX_HEALTH}`,
      title: "Здоровье: при 0 отряд возвращается в таверну; максимум 10",
    },
    {
      stat: "vigor",
      kind: "vigor",
      label: "Силы",
      value: `${travel.vigor}/${TRAVEL_MAX_VIGOR}`,
      title:
        "Силы: шаг стоит 1 силу; восстанавливаются у костра, в таверне и передышкой; максимум 6",
    },
    {
      stat: "clues",
      kind: "clues",
      label: "Улики",
      value: `${travel.clues}/2`,
      title: "Улики: 2 нужны для входа к финальному боссу",
    },
    {
      stat: "gold",
      kind: "gold",
      label: "Золото",
      value: `${profile.gold}`,
      title: "Золото профиля: общее для карты, базара и кузнеца",
      modifier: "gold",
    },
    {
      stat: "essence",
      kind: "essence",
      label: "Эссенция",
      value: `${profile.essence}`,
      title: "Тёмная эссенция и древесный сок: редкий ресурс алтарей и кузнеца",
      modifier: "essence",
    },
  ];
  if (travel.bloodOath > 0) {
    resources.push({
      stat: "blood-oath",
      kind: "oath",
      label: "Обет",
      value: `${travel.bloodOath}/${TRAVEL_MAX_BLOOD_OATH}`,
      title: "Кровавый обет: +5 золота за уровень к каждой победе",
      modifier: "oath",
    });
  }
  const hoveredNode =
    hoverId && travel.revealed.includes(hoverId)
      ? getTravelNode(hoverId)
      : undefined;
  const tooltip = hoveredNode
    ? (() => {
        const point = projectTravelPoint(hoveredNode.x, hoveredNode.y);
        const left = Math.min(
          88,
          Math.max(12, (point.x / TRAVEL_WORLD_WIDTH) * 100),
        );
        const top = (point.y / TRAVEL_WORLD_HEIGHT) * 100;
        const adjacent = currentTravelNode.neighbors.includes(hoveredNode.id);
        const check = canMoveTo(travel, hoveredNode.id, profile);
        return {
          node: hoveredNode,
          left: `${left}%`,
          top: `${top}%`,
          below: point.y < 205,
          typeInfo: getTravelNodeType(hoveredNode.type),
          regionInfo: getTravelRegion(hoveredNode.region),
          threat: TRAVEL_THREAT[hoveredNode.type],
          statusLabel: stateLabel(travel, hoveredNode),
          stakes: getTravelNodeStakes(hoveredNode.id),
          ambushChance: hoveredNode.ambushChance,
          check,
          adjacent,
          atCurrent: hoveredNode.id === travel.currentId,
        };
      })()
    : null;

  useEffect(() => {
    if (!dialog) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDialog(null);
        setPickMode(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [dialog]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const onWheel = (event: WheelEvent) => {
      if (event.deltaY === 0) return;
      event.preventDefault();
      const unit = event.deltaMode === 1 ? 32 : 1;
      const delta = -event.deltaY * unit * 0.0012;
      setZoom((previous) => clampZoom(previous + delta));
    };
    viewport.addEventListener("wheel", onWheel, { passive: false });
    return () => viewport.removeEventListener("wheel", onWheel);
  }, []);

  useEffect(() => {
    const previousId = prevCurrentRef.current;
    prevCurrentRef.current = travel.currentId;
    if (previousId === travel.currentId) return;
    const el = caravanRef.current;
    const world = worldRef.current;
    if (!el || !world || typeof el.animate !== "function") return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const fromNode = getTravelNode(previousId);
    const toNode = getTravelNode(travel.currentId);
    if (!fromNode || !toNode) return;
    const a = projectTravelPoint(fromNode.x, fromNode.y);
    const b = projectTravelPoint(toNode.x, toNode.y);
    const dx = ((b.x - a.x) / TRAVEL_WORLD_WIDTH) * world.clientWidth;
    const dy = ((b.y - a.y) / TRAVEL_WORLD_HEIGHT) * world.clientHeight;
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
    setMarching(true);
    const animation = el.animate(
      [
        { transform: `translate(${-dx}px, ${-dy}px)` },
        {
          transform: `translate(${-dx * 0.42}px, ${-dy * 0.42 - 18}px)`,
          offset: 0.5,
        },
        { transform: "translate(0px, 0px)" },
      ],
      { duration: 560, easing: "cubic-bezier(0.3, 0.72, 0.36, 1)" },
    );
    const finish = () => setMarching(false);
    animation.onfinish = finish;
    animation.oncancel = finish;
    return () => {
      animation.onfinish = null;
      animation.oncancel = null;
      animation.cancel();
      setMarching(false);
    };
  }, [travel.currentId]);

  const adopt = (
    nextState: TravelState,
    nextProfile: MenuProfile,
    ok: boolean,
  ) => {
    if (ok) {
      saveTravelState(nextState);
      if (nextProfile !== profile) onProfileChange(nextProfile);
    }
  };

  const runAction = (
    result: {
      state: TravelState;
      profile: MenuProfile;
      ok: boolean;
      message: string;
    },
    after?: () => void,
  ) => {
    adopt(result.state, result.profile, result.ok);
    setNotice({ text: result.message, kind: result.ok ? "ok" : "warn" });
    if (result.ok) after?.();
    return result.ok;
  };

  const chooseNode = (node: TravelNodeInfo) => {
    if (!travel.revealed.includes(node.id)) return;
    setSelectedId(node.id);
  };

  const moveToSelected = () => {
    const result = moveTo(travel, selectedNode.id, profile);
    runAction(result, () => setSelectedId(selectedNode.id));
  };

  const moveToNeighbor = (node: TravelNodeInfo) => {
    const result = moveTo(travel, node.id, profile);
    runAction(result, () => setSelectedId(node.id));
  };

  const takeRoadBreather = () => {
    runAction(takeBreather(travel, profile));
  };

  const changeZoom = (direction: number) => {
    setZoom((previous) => clampZoom(previous + direction * ZOOM_STEP));
  };

  const openDialog = (next: TravelDialog) => {
    setPickMode(null);
    setEventResult(null);
    setDialog(next);
  };

  const closeDialog = () => {
    setDialog(null);
    setPickMode(null);
    setEventResult(null);
  };

  const startNewJourney = () => {
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        "Начать новый поход? Прогресс карты путешествий сбросится.",
      )
    ) {
      return;
    }
    resetTravelState();
    setSelectedId("tavern");
    closeDialog();
    setNotice({ text: "Новый поход начат у таверны.", kind: "ok" });
  };

  const buyMarketItem = (itemId: string) => {
    if (itemId === "smith") {
      if (profile.gold < 40) {
        setNotice({ text: "Не хватает золота на кузнеца", kind: "warn" });
        return;
      }
      setPickMode("smith");
      return;
    }
    const result = marketTrade(travel, selectedNode.id, itemId, profile, deck);
    runAction(result);
  };

  const forgeCard = (cardId: string) => {
    const result =
      pickMode === "altar-forest"
        ? chooseAltar(travel, selectedNode.id, "forest", profile, deck, cardId)
        : marketTrade(travel, selectedNode.id, "smith", profile, deck, cardId);
    if (runAction(result)) {
      setPickMode(null);
      if (dialog === "altar") closeDialog();
    }
  };

  const pickAltarBlood = () => {
    const result = chooseAltar(travel, selectedNode.id, "blood", profile, deck);
    if (runAction(result)) closeDialog();
  };

  const pickEventChoice = (choiceId: string) => {
    if (!event) return;
    const result = resolveEvent(travel, selectedNode.id, choiceId, profile);
    if (runAction(result)) setEventResult(result.message);
  };

  const renderBattleAction = (node: TravelNodeInfo) => {
    const resolved = isNodeResolved(travel, node.id);
    if (resolved) {
      return (
        <div className="travel-done">
          <span className="travel-done__mark" aria-hidden="true">
            ✓
          </span>
          Узел пройден: {node.name}. Награда уже получена.
        </div>
      );
    }
    const needClues = node.requiresClues ?? 0;
    if (!atCurrent) {
      return null;
    }
    if (travel.clues < needClues) {
      return (
        <p className="travel-hint travel-hint--warn">
          Нужно улик: {needClues} (сейчас {travel.clues}). Ищите печати
          Инквизиции в событиях и у боссов.
        </p>
      );
    }
    const label =
      node.type === "boss"
        ? "В бой с боссом!"
        : node.type === "elite"
          ? "Принять элитный бой!"
          : "В бой!";
    return (
      <>
        <button
          type="button"
          className="travel-btn travel-btn--fight"
          onClick={() => onStartBattle(node.id)}
        >
          {label}
        </button>
        <p className="travel-hint">
          Соперник: {battleBoss.name} · {battleBoss.title}. Сложность:{" "}
          {profile.difficulty === "wanderer"
            ? "Странник"
            : profile.difficulty === "hunter"
              ? "Охотник"
              : "Арбитр"}
          . Ваши усиления карт сохранятся в бою.
        </p>
      </>
    );
  };

  const renderCurrentActions = (node: TravelNodeInfo) => {
    if (node.type === "tavern") {
      const canRest = profile.gold >= TRAVEL_TAVERN_REST_GOLD;
      return (
        <>
          <button
            type="button"
            className="travel-btn travel-btn--primary"
            disabled={!canRest}
            onClick={() => runAction(restAt(travel, node.id, profile))}
          >
            Ночлег · {TRAVEL_TAVERN_REST_GOLD} золота
          </button>
          <p className="travel-hint">
            {canRest
              ? "Здоровье и силы до максимума, +3 свечи, +3 провизии. Поход сохраняется автоматически."
              : `Не хватает золота на ночлег (нужно ${TRAVEL_TAVERN_REST_GOLD}).`}
          </p>
          <button
            type="button"
            className="travel-btn"
            onClick={() => onOpenBook("deck")}
          >
            Сменить колоду
          </button>
          <button
            type="button"
            className="travel-btn travel-btn--quiet"
            onClick={startNewJourney}
          >
            Новый поход
          </button>
        </>
      );
    }
    if (node.type === "camp") {
      const rested = travel.rested.includes(node.id);
      return (
        <>
          <button
            type="button"
            className="travel-btn travel-btn--primary"
            disabled={rested}
            onClick={() => runAction(restAt(travel, node.id, profile))}
          >
            {rested ? "Костёр прогорел" : "Отдохнуть у костра"}
          </button>
          <p className="travel-hint">
            {rested
              ? "Здесь уже отдыхали. Найдите другой костёр или вернитесь в таверну."
              : "Бесплатно один раз: +4 здоровья, +3 силы, +1 свеча, +2 провизии."}
          </p>
        </>
      );
    }
    if (node.type === "market") {
      return (
        <>
          <button
            type="button"
            className="travel-btn travel-btn--primary"
            onClick={() => openDialog("market")}
          >
            Купить/продать
          </button>
          <p className="travel-hint">
            Припасы, эссенция, усиление героев и продажа эссенции. Золото и
            эссенция — общие с профилем.
          </p>
        </>
      );
    }
    if (node.type === "altar") {
      if (selectedAltarPath && selectedAltarResult) {
        return (
          <div className="travel-done">
            <span className="travel-done__mark" aria-hidden="true">
              {selectedAltarPath === "forest" ? "🌿" : "🩸"}
            </span>
            {selectedAltarResult.name}: {selectedAltarResult.result}
          </div>
        );
      }
      return (
        <>
          <button
            type="button"
            className="travel-btn travel-btn--primary"
            onClick={() => openDialog("altar")}
          >
            Прикоснуться к алтарю
          </button>
          <p className="travel-hint">
            Выбор один на узел: Лес усиливает героя за эссенцию, Кровь даёт
            эссенцию и дар «Кровавый обет» за здоровье.
          </p>
        </>
      );
    }
    if (node.type === "event") {
      if (selectedEventChoice) {
        return (
          <div className="travel-done">
            <span className="travel-done__mark" aria-hidden="true">
              📜
            </span>
            {selectedEventChoice.label}: {selectedEventChoice.result}
          </div>
        );
      }
      return (
        <>
          <button
            type="button"
            className="travel-btn travel-btn--primary"
            onClick={() => openDialog("event")}
          >
            Выслушать и выбрать
          </button>
          <p className="travel-hint">
            Один моральный выбор на узел. Последствия остаются с отрядом до
            конца похода.
          </p>
        </>
      );
    }
    return renderBattleAction(node);
  };

  const renderBreatherAction = (withHint: boolean) => {
    if (!breatherCheck.ok) return null;
    return (
      <>
        <button
          type="button"
          className="travel-btn travel-btn--breather"
          onClick={takeRoadBreather}
        >
          Передышка у дороги
        </button>
        {withHint ? (
          <p className="travel-hint">
            Привал у дороги: +2 силы, +1 свеча, +1 провизия. Один раз на узел.
          </p>
        ) : null}
      </>
    );
  };

  const renderSelectedActions = () => {
    if (atCurrent) {
      return (
        <>
          {renderCurrentActions(selectedNode)}
          {renderBreatherAction(true)}
        </>
      );
    }
    if (travel.revealed.includes(selectedNode.id)) {
      const adjacent = currentTravelNode.neighbors.includes(selectedNode.id);
      if (!adjacent) {
        return (
          <p className="travel-hint">
            Узел не соседний с текущим. Двигайтесь по дорогам шаг за шагом.
          </p>
        );
      }
      return (
        <>
          <button
            type="button"
            className="travel-btn travel-btn--primary"
            disabled={!moveCheck.ok}
            onClick={moveToSelected}
          >
            Идти (стоимость: {formatStepCostWords(moveCheck.cost)})
          </button>
          <p
            className={`travel-hint ${moveCheck.ok ? "" : "travel-hint--warn"}`}
          >
            {moveCheck.ok
              ? moveCheck.cost.usesGoldForProvisions
                ? "Провизии нет: вместо неё оплата 4 золота."
                : moveCheck.cost.gold > 0
                  ? `Провизия: ${moveCheck.cost.provisions}. Включая пошлину региона ${getTravelRegion(selectedNode.region).name}: ${moveCheck.cost.gold} золота.`
                  : `Провизия: ${moveCheck.cost.provisions}. Внутри региона пошлины нет.`
              : moveCheck.reason}
          </p>
          {!moveCheck.ok ? renderBreatherAction(false) : null}
        </>
      );
    }
    return null;
  };

  return (
    <section className="travel-stage" aria-label="Карта путешествий">
      <header className="travel-hud">
        <div className="travel-hud__title">
          <p className="travel-kicker">RTS-карта · Передышка</p>
          <h1 className="travel-heading">
            Карта путешествий
            <span className="travel-heading__sub">
              {" "}
              · Ковен Природы и Кланы Ночи
            </span>
          </h1>
        </div>
        <ul className="travel-res" aria-label="Ресурсы похода">
          {resources.map((item) => (
            <li
              key={item.stat}
              className={`travel-res__item${item.modifier ? ` travel-res__item--${item.modifier}` : ""}`}
              data-stat={item.stat}
              title={item.title}
            >
              <span className="travel-res__icon">
                <TravelResourceIcon kind={item.kind} />
              </span>
              <span className="travel-res__label">{item.label}</span>
              <strong>{item.value}</strong>
            </li>
          ))}
        </ul>
        <div className="travel-hud__actions">
          <button
            type="button"
            className="travel-btn travel-btn--small"
            onClick={() => onOpenBook("deck")}
          >
            Колода
          </button>
          <button
            type="button"
            className="travel-btn travel-btn--small"
            onClick={onGoHome}
          >
            Главное меню
          </button>
        </div>
      </header>

      {complete ? (
        <div className="travel-banner" role="status">
          <span aria-hidden="true">👑</span> Поход завершён: тайна Инквизиции
          раскрыта. Можно продолжить исследовать карту или начать «Новый поход»
          в таверне.
        </div>
      ) : null}

      <div className="travel-layout">
        <div className="travel-map-col">
          <div className="travel-board" aria-label="Карта регионов и узлов">
            <div className="travel-viewport" ref={viewportRef}>
              <div className="travel-camera" style={cameraStyle}>
                <div className="travel-world" ref={worldRef}>
                  <TravelGround />
                  <svg
                    className="travel-roads"
                    viewBox={`0 0 ${TRAVEL_WORLD_WIDTH} ${TRAVEL_WORLD_HEIGHT}`}
                    preserveAspectRatio="none"
                    aria-hidden="true"
                    focusable="false"
                  >
                    {roadEdges.map((edge) => (
                      <g
                        key={edge.key}
                        className={`travel-road-group travel-road-group--${edge.kind}`}
                      >
                        <path
                          d={edge.d}
                          className={`travel-road__bank travel-road__bank--${edge.kind}`}
                          vectorEffect="non-scaling-stroke"
                        />
                        <path
                          d={edge.d}
                          className={`travel-road travel-road--${edge.kind}${edge.active ? " travel-road--active" : ""}`}
                          vectorEffect="non-scaling-stroke"
                        />
                        <path
                          d={edge.d}
                          className={`travel-road__crown travel-road__crown--${edge.kind}`}
                          vectorEffect="non-scaling-stroke"
                        />
                        <path
                          d={edge.d}
                          className={`travel-road__stones travel-road__stones--${edge.kind}`}
                          vectorEffect="non-scaling-stroke"
                        />
                        {edge.kind === "traversed" ? (
                          <>
                            <path
                              d={edge.d}
                              className="travel-road__glow"
                              vectorEffect="non-scaling-stroke"
                            />
                            <path
                              d={edge.d}
                              className="travel-road__lights travel-road__lights--traversed"
                              vectorEffect="non-scaling-stroke"
                            />
                          </>
                        ) : null}
                        {edge.kind === "available" ? (
                          <path
                            d={edge.d}
                            className="travel-road__lights travel-road__lights--available"
                            vectorEffect="non-scaling-stroke"
                          />
                        ) : null}
                      </g>
                    ))}
                  </svg>
                  {TRAVEL_REGIONS.map((region) => {
                    const anchor = REGION_LABEL_AT[region.id];
                    return (
                      <span
                        key={region.id}
                        className={`travel-region travel-region--${region.id}`}
                        data-region={region.id}
                        style={worldPercent(anchor.x, anchor.y)}
                        aria-hidden="true"
                      >
                        <span className="travel-region__name">
                          {region.icon} {region.name}
                        </span>
                      </span>
                    );
                  })}
                  <div className="travel-landmarks" aria-hidden="true">
                    {TRAVEL_NODES.map((node) => {
                      const status = travelNodeStatus(travel, node.id);
                      if (status === "fog") return null;
                      const point = projectTravelPoint(node.x, node.y);
                      const active =
                        hoverId === node.id || node.id === selectedNode.id;
                      const distance = nodeDistances[node.id] ?? 0;
                      const current = node.id === travel.currentId;
                      const hazy = !current && distance === 2;
                      const far = !current && distance >= 3;
                      return (
                        <span
                          key={`${node.id}-landmark`}
                          className={`travel-node__landmark${active ? " is-active" : ""}${hazy ? " travel-node__landmark--haze" : ""}${far ? " travel-node__landmark--far" : ""}`}
                          style={{
                            ...worldPercent(point.x, point.y),
                            zIndex: Math.round(point.y),
                          }}
                        >
                          <TravelLandmark node={node} />
                        </span>
                      );
                    })}
                  </div>
                  {TRAVEL_NODES.map((node) => {
                    const status = travelNodeStatus(travel, node.id);
                    const fog = status === "fog";
                    const current = node.id === travel.currentId;
                    const isSelected = node.id === selectedNode.id;
                    const typeInfo = getTravelNodeType(node.type);
                    const regionInfo = getTravelRegion(node.region);
                    const resolved = isNodeResolved(travel, node.id);
                    const threat = TRAVEL_THREAT[node.type];
                    const upgrade = travel.upgrades[node.heroId] ?? 0;
                    const distance = nodeDistances[node.id] ?? 0;
                    const hazy = !fog && !current && distance === 2;
                    const far = !fog && !current && distance >= 3;
                    const label = fog
                      ? "Неизвестный узел в тумане войны"
                      : `${typeInfo.name}: ${node.name}. Регион ${regionInfo.name}. Угроза ${threat}.${
                          node.requiresClues
                            ? ` Нужно улик: ${node.requiresClues}.`
                            : ""
                        }${upgrade > 0 ? ` Усиление героя +${upgrade}.` : ""}${
                          current
                            ? " Вы здесь."
                            : resolved
                              ? " Узел пройден."
                              : ""
                        }`;
                    return (
                      <button
                        key={`${node.id}-${fog ? "fog" : "open"}`}
                        type="button"
                        className={`travel-node travel-node--${node.type} travel-node--${status}${isSelected ? " is-selected" : ""}${current ? " travel-node--current" : ""}${hazy ? " travel-node--haze" : ""}${far ? " travel-node--far" : ""}`}
                        style={projectedPercent(node.x, node.y)}
                        data-node={node.id}
                        data-type={node.type}
                        data-region={node.region}
                        data-status={status}
                        aria-label={label}
                        aria-pressed={fog ? undefined : isSelected}
                        disabled={fog}
                        onMouseEnter={() => setHoverId(node.id)}
                        onMouseLeave={() =>
                          setHoverId((prev) => (prev === node.id ? null : prev))
                        }
                        onFocus={() => setHoverId(node.id)}
                        onBlur={() =>
                          setHoverId((prev) => (prev === node.id ? null : prev))
                        }
                        onClick={() => chooseNode(node)}
                      >
                        <span className="travel-node__figure">
                          {fog ? (
                            <span
                              className="travel-node__fog"
                              aria-hidden="true"
                            >
                              <span className="travel-node__fog-puff travel-node__fog-puff--1" />
                              <span className="travel-node__fog-puff travel-node__fog-puff--2" />
                              <span className="travel-node__fog-puff travel-node__fog-puff--3" />
                              <span className="travel-node__fog-puff travel-node__fog-puff--4" />
                              <span className="travel-node__fog-mark">?</span>
                            </span>
                          ) : (
                            <>
                              <span
                                className="travel-node__ring"
                                aria-hidden="true"
                              />
                              <span
                                className="travel-node__power"
                                aria-hidden="true"
                                title={`Угроза ${threat}`}
                              >
                                {threat}
                              </span>
                              {node.type === "boss" ? (
                                <span
                                  className="travel-node__crown"
                                  aria-hidden="true"
                                >
                                  👑
                                </span>
                              ) : null}
                              {resolved ? (
                                <span
                                  className="travel-node__done"
                                  aria-hidden="true"
                                >
                                  ✓
                                </span>
                              ) : null}
                              {upgrade > 0 ? (
                                <span
                                  className="travel-node__upgrade"
                                  aria-hidden="true"
                                >
                                  +{upgrade}
                                </span>
                              ) : null}
                              <span
                                className="travel-node__icons"
                                aria-hidden="true"
                              >
                                <span className="travel-node__icon">
                                  {typeInfo.icon}
                                </span>
                                <span className="travel-node__icon travel-node__icon--region">
                                  {regionInfo.icon}
                                </span>
                              </span>
                            </>
                          )}
                        </span>
                        {!fog ? (
                          <span className="travel-node__name">{node.name}</span>
                        ) : null}
                      </button>
                    );
                  })}
                  <span
                    ref={caravanRef}
                    className={`travel-caravan${marching ? " travel-caravan--moving" : ""}`}
                    style={{ left: heroLeft, top: heroTop }}
                    aria-hidden="true"
                  >
                    <span className="travel-caravan__token">
                      <TravelHeroToken />
                    </span>
                    <span className="travel-caravan__text">Вы здесь</span>
                  </span>
                  {tooltip ? (
                    <div
                      className={`travel-tooltip${tooltip.below ? " travel-tooltip--below" : ""}`}
                      role="tooltip"
                      style={{ left: tooltip.left, top: tooltip.top }}
                    >
                      <div className="travel-tooltip__head">
                        <strong className="travel-tooltip__name">
                          {tooltip.node.name}
                        </strong>
                        <span className="travel-tooltip__type">
                          {tooltip.typeInfo.icon} {tooltip.typeInfo.name}
                        </span>
                      </div>
                      <div className="travel-tooltip__meta">
                        <span>
                          {tooltip.regionInfo.icon} {tooltip.regionInfo.name}
                        </span>
                        <span>Угроза {tooltip.threat}</span>
                        <span>{tooltip.statusLabel}</span>
                      </div>
                      <p className="travel-tooltip__desc">
                        {tooltip.node.description}
                      </p>
                      {tooltip.stakes.reward || tooltip.stakes.penalty ? (
                        <div className="travel-tooltip__stakes">
                          {tooltip.stakes.reward ? (
                            <p className="travel-tooltip__reward">
                              <span>Награда:</span> {tooltip.stakes.reward}
                            </p>
                          ) : null}
                          {tooltip.stakes.penalty ? (
                            <p className="travel-tooltip__penalty">
                              <span>Расплата:</span> {tooltip.stakes.penalty}
                            </p>
                          ) : null}
                        </div>
                      ) : null}
                      {tooltip.ambushChance !== undefined ? (
                        <p className="travel-tooltip__ambush">
                          Шанс засады: {tooltip.ambushChance}%
                        </p>
                      ) : null}
                      <p
                        className={`travel-tooltip__step${
                          !tooltip.atCurrent &&
                          tooltip.adjacent &&
                          !tooltip.check.ok
                            ? " travel-tooltip__step--blocked"
                            : ""
                        }`}
                      >
                        {tooltip.atCurrent
                          ? "Вы здесь — изучите дороги из узла."
                          : !tooltip.adjacent
                            ? "Не соседний узел: двигайтесь по дорогам шаг за шагом."
                            : tooltip.check.ok
                              ? `Шаг: ${formatMoveCost(tooltip.check.cost)}`
                              : `Шаг недоступен: ${tooltip.check.reason}`}
                      </p>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
            <div className="travel-board__fog" aria-hidden="true" />
            <div
              className="travel-minimap"
              role="img"
              aria-label={`Миникарта похода: открыто ${travel.revealed.length} из ${TRAVEL_NODE_COUNT}, текущий узел — ${currentTravelNode.name}`}
            >
              <svg
                viewBox={`0 0 ${TRAVEL_WORLD_WIDTH / 10} ${TRAVEL_WORLD_HEIGHT / 10}`}
                aria-hidden="true"
                focusable="false"
              >
                {roadEdges.map((edge) => (
                  <line
                    key={`mini-road-${edge.key}`}
                    x1={(edge.a.x / 10).toFixed(1)}
                    y1={(edge.a.y / 10).toFixed(1)}
                    x2={(edge.b.x / 10).toFixed(1)}
                    y2={(edge.b.y / 10).toFixed(1)}
                    className={`travel-minimap__road travel-minimap__road--${edge.kind}`}
                  />
                ))}
                {TRAVEL_NODES.map((node) => {
                  const status = travelNodeStatus(travel, node.id);
                  const point = projectTravelPoint(node.x, node.y);
                  const current = node.id === travel.currentId;
                  const visited = travel.visited.includes(node.id);
                  const marker = current
                    ? "current"
                    : status === "fog"
                      ? "fog"
                      : visited
                        ? "visited"
                        : "open";
                  return (
                    <circle
                      key={`mini-node-${node.id}`}
                      cx={(point.x / 10).toFixed(1)}
                      cy={(point.y / 10).toFixed(1)}
                      r={node.type === "boss" ? 2.6 : 1.9}
                      className={`travel-minimap__node travel-minimap__node--${marker}${node.type === "boss" ? " travel-minimap__node--boss" : ""}`}
                    />
                  );
                })}
              </svg>
            </div>
            <div className="travel-region-badge" aria-hidden="true">
              <span className="travel-region-badge__icon">
                {currentRegion.icon}
              </span>
              <span className="travel-region-badge__name">
                {currentRegion.name}
              </span>
            </div>
            <div className="travel-compass" aria-hidden="true">
              <span className="travel-compass__arrow">✦</span>
              <span className="travel-compass__n">N</span>
            </div>
            <span className="travel-board__count" aria-hidden="true">
              Открыто {travel.revealed.length} из {TRAVEL_NODE_COUNT}
            </span>
            <div
              className="travel-zoom"
              role="group"
              aria-label="Масштаб карты"
              title="Колесо мыши — плавный зум 100–200%"
            >
              <button
                type="button"
                className="travel-zoom-btn"
                onClick={() => changeZoom(-1)}
                disabled={zoom <= ZOOM_MIN + 0.0001}
                aria-label="Уменьшить масштаб"
              >
                −
              </button>
              <button
                type="button"
                className="travel-zoom-btn travel-zoom-btn--value"
                onClick={() => setZoom(ZOOM_MIN)}
                aria-label="Сбросить масштаб"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                className="travel-zoom-btn"
                onClick={() => changeZoom(1)}
                disabled={zoom >= ZOOM_MAX - 0.0001}
                aria-label="Приблизить карту"
              >
                +
              </button>
            </div>
          </div>
          <div className="travel-legend" aria-label="Легенда карты">
            <span className="travel-legend__item">
              <i className="travel-legend__road travel-legend__road--traversed" />
              Пройденный тракт
            </span>
            <span className="travel-legend__item">
              <i className="travel-legend__road travel-legend__road--available" />
              Доступный шаг
            </span>
            <span className="travel-legend__item">
              <i className="travel-legend__road travel-legend__road--hidden" />
              Дорога в туман
            </span>
            <span className="travel-legend__item">
              <i className="travel-legend__fog" />
              Туман войны
            </span>
            <span className="travel-legend__item travel-legend__item--story">
              📜 События
            </span>
            <span className="travel-legend__item travel-legend__item--story">
              ⚖ Базар
            </span>
            <span className="travel-legend__item travel-legend__item--story">
              🌿 Алтарь
            </span>
            <span className="travel-legend__item travel-legend__item--story">
              👑 Босс
            </span>
          </div>
        </div>

        <aside className="travel-panel" aria-label="Сведения об узле">
          <div className="travel-panel__head">
            <span className="travel-panel__type">
              {selectedType.icon} {selectedType.name}
            </span>
            <span className="travel-panel__region">
              {selectedRegion.icon} {selectedRegion.name}
            </span>
          </div>
          <h2 className="travel-panel__name">{selectedNode.name}</h2>
          <div className="travel-panel__badges">
            <span
              className={`travel-badge travel-badge--${selectedStatus}`}
              data-status={selectedStatus}
            >
              {stateLabel(travel, selectedNode)}
            </span>
            <span className="travel-badge travel-badge--threat">
              Угроза {TRAVEL_THREAT[selectedNode.type]}
            </span>
            {selectedUpgrade > 0 ? (
              <span className="travel-badge travel-badge--upgrade">
                Герой +{selectedUpgrade}/{TRAVEL_MAX_UPGRADE}
              </span>
            ) : null}
            {selectedNode.requiresClues ? (
              <span className="travel-badge travel-badge--clues">
                Нужно улик: {selectedNode.requiresClues}
              </span>
            ) : null}
          </div>
          <p className="travel-panel__desc">{selectedNode.description}</p>
          {selectedNode.quote ? (
            <blockquote className="travel-quote">
              <p>«{selectedNode.quote.text}»</p>
              <cite>{selectedNode.quote.speaker}</cite>
            </blockquote>
          ) : null}
          <div className="travel-panel__hero">
            <img
              className="travel-panel__hero-art"
              src={cardArt(selectedNode.heroId)}
              alt=""
              draggable={false}
            />
            <span className="travel-panel__hero-body">
              <span className="travel-panel__hero-label">Шаблон узла</span>
              <strong className="travel-panel__hero-name">
                {getCardDisplayName(selectedNode.heroId)}
              </strong>
              <span className="travel-panel__round">
                {roundLabel(selectedNode)}
              </span>
            </span>
          </div>
          <div className="travel-actions">{renderSelectedActions()}</div>
          <p
            className={`travel-notice travel-notice--${notice.kind}`}
            role="status"
            aria-live="polite"
          >
            {notice.text}
          </p>
          <div className="travel-links">
            <h3 className="travel-links__title">Дороги из текущего узла</h3>
            <div className="travel-links__row">
              {getTravelNode(travel.currentId)?.neighbors.map((neighborId) => {
                const neighbor = getTravelNode(neighborId);
                if (!neighbor) return null;
                const revealed = travel.revealed.includes(neighborId);
                const check = canMoveTo(travel, neighborId, profile);
                const neighborType = getTravelNodeType(neighbor.type);
                const reward = isBattleNode(neighbor)
                  ? TRAVEL_BATTLE_REWARD[
                      neighbor.type as "battle" | "elite" | "boss"
                    ]
                  : null;
                return (
                  <button
                    key={neighborId}
                    type="button"
                    className={`travel-link${revealed ? "" : " travel-link--fog"}`}
                    data-neighbor={neighborId}
                    onClick={() =>
                      revealed ? moveToNeighbor(neighbor) : undefined
                    }
                    disabled={!revealed || !check.ok}
                    title={
                      revealed
                        ? check.ok
                          ? `${neighbor.name} · ${formatMoveCost(check.cost)}`
                          : check.reason
                        : "Туман войны"
                    }
                  >
                    {revealed ? (
                      <>
                        <span className="travel-link__title">
                          {neighborType.icon} {neighbor.name}
                        </span>
                        <span className="travel-link__meta">
                          {neighborType.name} · Угроза{" "}
                          {TRAVEL_THREAT[neighbor.type]}
                        </span>
                        {reward ? (
                          <span className="travel-link__reward">
                            Награда: +{reward.gold} золота
                            {reward.essence > 0
                              ? `, +${reward.essence} эссенции`
                              : ""}
                            {reward.levels > 0
                              ? `, +${reward.levels} уровень`
                              : ""}
                          </span>
                        ) : null}
                        <span className="travel-link__cost">
                          {check.ok ? formatMoveCost(check.cost) : check.reason}
                        </span>
                      </>
                    ) : (
                      <span>? Туман войны</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
          <details className="travel-log">
            <summary>Журнал похода ({travel.log.length})</summary>
            <ol>
              {[...travel.log].reverse().map((line, index) => (
                <li key={`${travel.steps}-${index}`}>{line}</li>
              ))}
            </ol>
          </details>
        </aside>
      </div>

      {dialog === "market" ? (
        <div
          className="travel-dialog-overlay"
          data-dialog="market"
          onClick={closeDialog}
        >
          <div
            className="travel-dialog travel-dialog--market"
            role="dialog"
            aria-modal="true"
            aria-labelledby="travel-dialog-title"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="travel-dialog__head">
              <div>
                <p className="travel-dialog__kicker">
                  {selectedType.icon} {selectedType.name} ·{" "}
                  {selectedRegion.name}
                </p>
                <h2 id="travel-dialog-title" className="travel-dialog__title">
                  {pickMode === "smith"
                    ? "Кузнец: выберите героя"
                    : selectedNode.name}
                </h2>
              </div>
              <button
                type="button"
                className="travel-dialog__close"
                onClick={closeDialog}
                aria-label="Закрыть"
              >
                ✕
              </button>
            </header>
            {pickMode === "smith" ? (
              <>
                <p className="travel-dialog__text">
                  Усиление +1 к силе героя в боях (максимум +
                  {TRAVEL_MAX_UPGRADE}) стоит 40 золота. У вас {profile.gold}{" "}
                  золота.
                </p>
                <div className="travel-pick-grid" role="list">
                  {heroDeck.length === 0 ? (
                    <p className="travel-dialog__text">
                      В колоде нет героев для усиления — откройте «Колоду» и
                      соберите колоду.
                    </p>
                  ) : (
                    heroDeck.map((cardId) => {
                      const card = cardById(cardId);
                      const level = travel.upgrades[cardId] ?? 0;
                      const maxed = level >= TRAVEL_MAX_UPGRADE;
                      const poor = profile.gold < 40;
                      return (
                        <button
                          key={cardId}
                          type="button"
                          role="listitem"
                          className="travel-pick"
                          data-card={cardId}
                          disabled={maxed || poor}
                          onClick={() => forgeCard(cardId)}
                        >
                          <img
                            className="travel-pick__art"
                            src={cardArt(cardId)}
                            alt=""
                            draggable={false}
                          />
                          <span className="travel-pick__body">
                            <span className="travel-pick__name">
                              {card.name}
                            </span>
                            <span className="travel-pick__meta">
                              Сила {card.power + level}
                              {level > 0
                                ? ` (база ${card.power} +${level})`
                                : ""}
                              {" · "}
                              {maxed
                                ? "максимум"
                                : poor
                                  ? "нужно 40 золота"
                                  : "40 золота"}
                            </span>
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
                <div className="travel-dialog__actions">
                  <button
                    type="button"
                    className="travel-btn"
                    onClick={() => setPickMode(null)}
                  >
                    ← Назад к товарам
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="travel-dialog__text">
                  Золото: <strong>{profile.gold}</strong> · Эссенция:{" "}
                  <strong>{profile.essence}</strong>. Выбор товара не закрывает
                  лавку.
                </p>
                <div className="travel-offers">
                  {TRAVEL_MARKET_ITEMS.map((item) => {
                    const check = canTradeAtMarket(
                      travel,
                      selectedNode.id,
                      item.id,
                      profile,
                    );
                    const sell = item.gold > 0;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={`travel-offer${sell ? " travel-offer--sell" : ""}`}
                        data-item={item.id}
                        disabled={!check.ok}
                        onClick={() => buyMarketItem(item.id)}
                      >
                        <span className="travel-offer__name">{item.name}</span>
                        <span className="travel-offer__hint">{item.hint}</span>
                        <span className="travel-offer__price">
                          {sell
                            ? `+${item.gold} 🪙`
                            : check.ok
                              ? `${-item.gold} 🪙`
                              : check.reason}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {notice ? (
                  <p
                    className={`travel-dialog__notice travel-notice--${notice.kind}`}
                  >
                    {notice.text}
                  </p>
                ) : null}
                <div className="travel-dialog__actions">
                  <button
                    type="button"
                    className="travel-btn travel-btn--primary"
                    onClick={closeDialog}
                  >
                    Готово
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}

      {dialog === "event" && event ? (
        <div
          className="travel-dialog-overlay"
          data-dialog="event"
          onClick={closeDialog}
        >
          <div
            className="travel-dialog travel-dialog--event"
            role="dialog"
            aria-modal="true"
            aria-labelledby="travel-dialog-title"
            onClick={(e) => e.stopPropagation()}
          >
            <header className="travel-dialog__head">
              <div>
                <p className="travel-dialog__kicker">
                  📜 Событие · {selectedRegion.name}
                </p>
                <h2 id="travel-dialog-title" className="travel-dialog__title">
                  {event.title}
                </h2>
              </div>
              <button
                type="button"
                className="travel-dialog__close"
                onClick={closeDialog}
                aria-label="Закрыть"
              >
                ✕
              </button>
            </header>
            <p className="travel-dialog__text">{event.text}</p>
            {eventResult ? (
              <>
                <p className="travel-dialog__result" role="status">
                  {eventResult}
                </p>
                <div className="travel-dialog__actions">
                  <button
                    type="button"
                    className="travel-btn travel-btn--primary"
                    onClick={closeDialog}
                  >
                    Дальше в путь
                  </button>
                </div>
              </>
            ) : (
              <div className="travel-choices">
                {event.choices.map((choice) => {
                  const goldCost = -(choice.effects.gold ?? 0);
                  const poor = goldCost > 0 && profile.gold < goldCost;
                  return (
                    <button
                      key={choice.id}
                      type="button"
                      className="travel-choice"
                      data-choice={choice.id}
                      disabled={poor}
                      onClick={() => pickEventChoice(choice.id)}
                    >
                      <span className="travel-choice__label">
                        {choice.label}
                      </span>
                      <span className="travel-choice__hint">{choice.hint}</span>
                      <span className="travel-choice__effects">
                        {formatEffects(choice.effects)}
                        {poor ? " · не хватает золота" : ""}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {dialog === "altar" ? (
        <div
          className="travel-dialog-overlay"
          data-dialog="altar"
          onClick={closeDialog}
        >
          <div
            className="travel-dialog travel-dialog--altar"
            role="dialog"
            aria-modal="true"
            aria-labelledby="travel-dialog-title"
            onClick={(e) => e.stopPropagation()}
          >
            <header className="travel-dialog__head">
              <div>
                <p className="travel-dialog__kicker">
                  🌿 Алтарь · {selectedRegion.name}
                </p>
                <h2 id="travel-dialog-title" className="travel-dialog__title">
                  {pickMode === "altar-forest"
                    ? "Путь Леса: выберите героя"
                    : selectedNode.name}
                </h2>
              </div>
              <button
                type="button"
                className="travel-dialog__close"
                onClick={closeDialog}
                aria-label="Закрыть"
              >
                ✕
              </button>
            </header>
            {pickMode === "altar-forest" ? (
              <>
                <p className="travel-dialog__text">
                  Спишется 1 эссенция. Герой получит +1 к силе в боях (максимум
                  +{TRAVEL_MAX_UPGRADE}). Эссенция профиля:{" "}
                  <strong>{profile.essence}</strong>.
                </p>
                <div className="travel-pick-grid" role="list">
                  {heroDeck.length === 0 ? (
                    <p className="travel-dialog__text">
                      В колоде нет героев — откройте «Колоду» и добавьте героев.
                    </p>
                  ) : (
                    heroDeck.map((cardId) => {
                      const card = cardById(cardId);
                      const level = travel.upgrades[cardId] ?? 0;
                      const maxed = level >= TRAVEL_MAX_UPGRADE;
                      return (
                        <button
                          key={cardId}
                          type="button"
                          role="listitem"
                          className="travel-pick"
                          data-card={cardId}
                          disabled={maxed}
                          onClick={() => forgeCard(cardId)}
                        >
                          <img
                            className="travel-pick__art"
                            src={cardArt(cardId)}
                            alt=""
                            draggable={false}
                          />
                          <span className="travel-pick__body">
                            <span className="travel-pick__name">
                              {card.name}
                            </span>
                            <span className="travel-pick__meta">
                              Сила {card.power + level}
                              {level > 0
                                ? ` (база ${card.power} +${level})`
                                : ""}
                              {" · "}
                              {maxed ? "максимум" : "выбрать"}
                            </span>
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
                <div className="travel-dialog__actions">
                  <button
                    type="button"
                    className="travel-btn"
                    onClick={() => setPickMode(null)}
                  >
                    ← Назад к алтарю
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="travel-dialog__text">
                  Алтарь отвечает один раз за поход. Эссенция профиля:{" "}
                  <strong>{profile.essence}</strong> · здоровье:{" "}
                  <strong>{travel.health}</strong> · обет:{" "}
                  <strong>
                    {travel.bloodOath}/{TRAVEL_MAX_BLOOD_OATH}
                  </strong>
                  .
                </p>
                <div className="travel-choices travel-choices--altar">
                  <button
                    type="button"
                    className="travel-choice travel-choice--forest"
                    data-path="forest"
                    disabled={profile.essence < TRAVEL_ALTAR_FOREST_ESSENCE}
                    onClick={() => setPickMode("altar-forest")}
                  >
                    <span className="travel-choice__label">🌿 Путь Леса</span>
                    <span className="travel-choice__hint">
                      {TRAVEL_ALTAR_CHOICES[0].hint}
                    </span>
                    <span className="travel-choice__effects">
                      {profile.essence < TRAVEL_ALTAR_FOREST_ESSENCE
                        ? "Нужна 1 эссенция"
                        : "Древесный сок · усиление героя"}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="travel-choice travel-choice--blood"
                    data-path="blood"
                    disabled={
                      travel.health <= TRAVEL_ALTAR_BLOOD_HEALTH ||
                      travel.bloodOath >= TRAVEL_MAX_BLOOD_OATH
                    }
                    onClick={pickAltarBlood}
                  >
                    <span className="travel-choice__label">🩸 Путь Крови</span>
                    <span className="travel-choice__hint">
                      {TRAVEL_ALTAR_CHOICES[1].hint}
                    </span>
                    <span className="travel-choice__effects">
                      {travel.health <= TRAVEL_ALTAR_BLOOD_HEALTH
                        ? "Нужно больше 2 здоровья"
                        : travel.bloodOath >= TRAVEL_MAX_BLOOD_OATH
                          ? "Дар уже на максимуме"
                          : "−2 здоровья · +1 эссенция · +1 обет"}
                    </span>
                  </button>
                </div>
                <div className="travel-dialog__actions">
                  <button
                    type="button"
                    className="travel-btn"
                    onClick={closeDialog}
                  >
                    Отойти от алтаря
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}

      <span className="travel-sr">
        Сторона: {side === "radiant" ? "Свет" : "Тьма"} · текущий узел:{" "}
        {currentType.name}
      </span>
    </section>
  );
}
