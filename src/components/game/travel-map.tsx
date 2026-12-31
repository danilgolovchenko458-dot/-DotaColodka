"use client";

/* eslint-disable @next/next/no-img-element -- иллюстрации героев — локальные статические JPEG из public/heroes, оптимизатор Next для них не нужен */

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { BOSS_CONFIGS, bossForStyle } from "../../game/bosses";
import { cardArt, cardById } from "../../game/cards";
import type { Side } from "../../game/cards";
import type { MenuProfile } from "../../game/menu-profile";
import {
  TRAVEL_ALTAR_CHOICES,
  TRAVEL_ALTAR_BLOOD_HEALTH,
  TRAVEL_ALTAR_FOREST_ESSENCE,
  TRAVEL_MARKET_ITEMS,
  TRAVEL_MAX_BLOOD_OATH,
  TRAVEL_MAX_CANDLES,
  TRAVEL_MAX_HEALTH,
  TRAVEL_MAX_PROVISIONS,
  TRAVEL_MAX_UPGRADE,
  TRAVEL_MAX_VIGOR,
  TRAVEL_NODES,
  TRAVEL_NODE_COUNT,
  TRAVEL_REGION_BOUNDS,
  TRAVEL_REGIONS,
  TRAVEL_TAVERN_REST_GOLD,
  TRAVEL_THREAT,
  canMoveTo,
  canTradeAtMarket,
  chooseAltar,
  getCardDisplayName,
  getTravelEvent,
  getTravelNode,
  getTravelNodeType,
  getTravelRegion,
  getTravelSnapshot,
  getTravelServerSnapshot,
  isHeroCardId,
  isJourneyComplete,
  isNodeResolved,
  marketTrade,
  moveTo,
  resetTravelState,
  resolveEvent,
  restAt,
  saveTravelState,
  subscribeTravel,
  travelNodeStatus,
  type TravelEventEffects,
  type TravelNodeInfo,
  type TravelState,
  type TravelStepCost,
} from "../../game/travel";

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
  const parts: string[] = [`${cost.candles} 🕯`];
  if (cost.provisions > 0) parts.push(`${cost.provisions} 🍖`);
  if (cost.gold > 0) parts.push(`${cost.gold} золота`);
  return parts.join(" · ");
}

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
  const [notice, setNotice] = useState<Notice>({
    text: "Выберите соседний открытый узел на карте или изучите текущий.",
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
  const selectedResolved = isNodeResolved(travel, selectedNode.id);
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
  const selectedNeighbors = selectedNode.neighbors
    .map((id) => getTravelNode(id))
    .filter((node): node is TravelNodeInfo => Boolean(node));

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
            Торговать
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

  const renderSelectedActions = () => {
    if (atCurrent) return renderCurrentActions(selectedNode);
    if (travel.revealed.includes(selectedNode.id)) {
      const adjacent = getTravelNode(travel.currentId)?.neighbors.includes(
        selectedNode.id,
      );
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
            В путь · {formatMoveCost(moveCheck.cost)}
          </button>
          <p
            className={`travel-hint ${moveCheck.ok ? "" : "travel-hint--warn"}`}
          >
            {moveCheck.ok
              ? moveCheck.cost.usesGoldForProvisions
                ? "Провизии нет: вместо неё оплата 4 золота."
                : moveCheck.cost.gold > 0
                  ? `Включая пошлину региона ${getTravelRegion(selectedNode.region).name}: ${moveCheck.cost.gold} золота.`
                  : "Внутри региона пошлины нет."
              : moveCheck.reason}
          </p>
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
          <li
            className="travel-res__item"
            data-stat="candles"
            title="Свечи: шаг стоит 1 свечу; максимум 9"
          >
            <span aria-hidden="true">🕯</span>
            <span className="travel-res__label">Свечи</span>
            <strong>
              {travel.candles}/{TRAVEL_MAX_CANDLES}
            </strong>
          </li>
          <li
            className="travel-res__item"
            data-stat="provisions"
            title="Провизия: шаг стоит 1 провизию или 4 золота; максимум 9"
          >
            <span aria-hidden="true">🍖</span>
            <span className="travel-res__label">Провизия</span>
            <strong>
              {travel.provisions}/{TRAVEL_MAX_PROVISIONS}
            </strong>
          </li>
          <li
            className="travel-res__item"
            data-stat="health"
            title="Здоровье: при 0 отряд возвращается в таверну; максимум 10"
          >
            <span aria-hidden="true">❤</span>
            <span className="travel-res__label">Здоровье</span>
            <strong>
              {travel.health}/{TRAVEL_MAX_HEALTH}
            </strong>
          </li>
          <li
            className="travel-res__item"
            data-stat="vigor"
            title="Силы: восстанавливаются у костра и в таверне; максимум 6"
          >
            <span aria-hidden="true">⚡</span>
            <span className="travel-res__label">Силы</span>
            <strong>
              {travel.vigor}/{TRAVEL_MAX_VIGOR}
            </strong>
          </li>
          <li
            className="travel-res__item"
            data-stat="clues"
            title="Улики: 2 нужны для входа к финальному боссу"
          >
            <span aria-hidden="true">🔎</span>
            <span className="travel-res__label">Улики</span>
            <strong>{travel.clues}/2</strong>
          </li>
          <li
            className="travel-res__item travel-res__item--gold"
            data-stat="gold"
            title="Золото профиля: общее для карты, базара и кузнеца"
          >
            <span aria-hidden="true">🪙</span>
            <span className="travel-res__label">Золото</span>
            <strong>{profile.gold}</strong>
          </li>
          <li
            className="travel-res__item travel-res__item--essence"
            data-stat="essence"
            title="Тёмная эссенция и древесный сок: редкий ресурс алтарей и кузнеца"
          >
            <span aria-hidden="true">🧪</span>
            <span className="travel-res__label">Эссенция</span>
            <strong>{profile.essence}</strong>
          </li>
          {travel.bloodOath > 0 ? (
            <li
              className="travel-res__item travel-res__item--oath"
              data-stat="blood-oath"
              title="Кровавый обет: +5 золота за уровень к каждой победе"
            >
              <span aria-hidden="true">🩸</span>
              <span className="travel-res__label">Обет</span>
              <strong>
                {travel.bloodOath}/{TRAVEL_MAX_BLOOD_OATH}
              </strong>
            </li>
          ) : null}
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
            <div className="travel-board__fog" aria-hidden="true" />
            {TRAVEL_REGIONS.map((region) => {
              const bounds = TRAVEL_REGION_BOUNDS[region.id];
              return (
                <div
                  key={region.id}
                  className={`travel-region travel-region--${region.id}`}
                  data-region={region.id}
                  style={{
                    left: `${bounds.left}%`,
                    top: `${bounds.top}%`,
                    width: `${bounds.width}%`,
                    height: `${bounds.height}%`,
                  }}
                  aria-hidden="true"
                >
                  <span className="travel-region__name">
                    {region.icon} {region.name}
                  </span>
                </div>
              );
            })}
            <svg
              className="travel-roads"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden="true"
              focusable="false"
            >
              {TRAVEL_NODES.flatMap((node) =>
                node.neighbors
                  .filter((neighborId) => node.id < neighborId)
                  .map((neighborId) => {
                    const other = getTravelNode(neighborId);
                    if (!other) return null;
                    const bothOpen =
                      travel.revealed.includes(node.id) &&
                      travel.revealed.includes(neighborId);
                    const frontier =
                      !bothOpen &&
                      (travel.revealed.includes(node.id) ||
                        travel.revealed.includes(neighborId));
                    const kind = bothOpen
                      ? "open"
                      : frontier
                        ? "frontier"
                        : "hidden";
                    const active =
                      node.id === travel.currentId ||
                      neighborId === travel.currentId;
                    return (
                      <line
                        key={`${node.id}-${neighborId}`}
                        x1={node.x}
                        y1={node.y}
                        x2={other.x}
                        y2={other.y}
                        className={`travel-road travel-road--${kind}${active ? " travel-road--active" : ""}`}
                        vectorEffect="non-scaling-stroke"
                      />
                    );
                  }),
              )}
            </svg>
            <div className="travel-compass" aria-hidden="true">
              <span>N</span>
              <span className="travel-compass__arrow">✦</span>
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
              const label = fog
                ? "Неизвестный узел в тумане войны"
                : `${typeInfo.name}: ${node.name}. Регион ${regionInfo.name}. Угроза ${threat}.${
                    node.requiresClues
                      ? ` Нужно улик: ${node.requiresClues}.`
                      : ""
                  }${upgrade > 0 ? ` Усиление героя +${upgrade}.` : ""}${
                    current ? " Вы здесь." : resolved ? " Узел пройден." : ""
                  }`;
              return (
                <button
                  key={node.id}
                  type="button"
                  className={`travel-node travel-node--${node.type} travel-node--${status}${isSelected ? " is-selected" : ""}${current ? " travel-node--current" : ""}`}
                  style={{ left: `${node.x}%`, top: `${node.y}%` }}
                  data-node={node.id}
                  data-type={node.type}
                  data-region={node.region}
                  data-status={status}
                  aria-label={label}
                  aria-pressed={fog ? undefined : isSelected}
                  disabled={fog}
                  onClick={() => chooseNode(node)}
                >
                  {fog ? (
                    <span className="travel-node__fog" aria-hidden="true">
                      <span className="travel-node__fog-mark">?</span>
                    </span>
                  ) : (
                    <>
                      <span className="travel-node__card">
                        <img
                          className="travel-node__art"
                          src={cardArt(node.heroId)}
                          alt=""
                          draggable={false}
                        />
                        <span
                          className="travel-node__shade"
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
                        <span className="travel-node__icons" aria-hidden="true">
                          <span className="travel-node__icon">
                            {typeInfo.icon}
                          </span>
                          <span className="travel-node__icon travel-node__icon--region">
                            {regionInfo.icon}
                          </span>
                        </span>
                      </span>
                      <span className="travel-node__name">{node.name}</span>
                      {current ? (
                        <span className="travel-caravan" aria-hidden="true">
                          <span className="travel-caravan__mark">⚑</span>
                          <span className="travel-caravan__text">Вы здесь</span>
                        </span>
                      ) : null}
                    </>
                  )}
                </button>
              );
            })}
            <span className="travel-board__count" aria-hidden="true">
              Открыто {travel.revealed.length} из {TRAVEL_NODE_COUNT}
            </span>
          </div>
          <div className="travel-legend" aria-label="Легенда карты">
            <span className="travel-legend__item">
              <i className="travel-legend__road travel-legend__road--open" />
              Открытая дорога
            </span>
            <span className="travel-legend__item">
              <i className="travel-legend__road travel-legend__road--frontier" />
              Дорога в туман
            </span>
            <span className="travel-legend__item">
              <i className="travel-legend__fog" />
              Туман войны
            </span>
            <span className="travel-legend__item travel-legend__item--story">
              📜 События · ⚖ Базар · 🌿 Алтарь · 👑 Босс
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
          {selectedNode.type !== "tavern" && atCurrent ? (
            <div className="travel-panel__hero">
              <span>Шаблон узла:</span>{" "}
              {getCardDisplayName(selectedNode.heroId)} ·{" "}
              <span className="travel-panel__round">
                {roundLabel(selectedNode)}
              </span>
            </div>
          ) : null}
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
                        <span>
                          {getTravelNodeType(neighbor.type).icon}{" "}
                          {neighbor.name}
                        </span>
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
