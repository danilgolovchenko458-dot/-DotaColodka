"use client";

/* eslint-disable @next/next/no-img-element -- карты используют локальные статические JPEG из public/heroes и public/weather */

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { CARDS } from "../../game/cards";
import type { MenuProfile } from "../../game/menu-profile";
import {
  ECONOMY_BOOSTERS,
  ECONOMY_COSMETICS,
  SELL_ESSENCE_BY_RARITY,
  SHOP_REFRESH_GOLD,
  SHOP_SLOT_COUNT,
  buyBooster,
  buyCosmetic,
  buyShopSlot,
  cardName,
  cardRarity,
  cardRarityName,
  cardSchool,
  economyCardArt,
  equipCosmetic,
  getCollectionServerSnapshot,
  getCollectionSnapshot,
  refreshShop,
  refreshShopForProgress,
  saveCollection,
  sellCard,
  subscribeCollection,
  tradeCards,
  type EconomyActionResult,
  type EconomyBoosterId,
  type EconomyCosmeticId,
} from "../../game/economy";
import {
  getTravelServerSnapshot,
  getTravelSnapshot,
  subscribeTravel,
} from "../../game/travel";

type ShopTab = "cards" | "boosters" | "cosmetics" | "sell" | "trade";

type Notice = { text: string; kind: "ok" | "warn" };

const SHOP_TABS: readonly { id: ShopTab; label: string }[] = [
  { id: "cards", label: "Карты" },
  { id: "boosters", label: "Наборы" },
  { id: "cosmetics", label: "Косметика" },
  { id: "sell", label: "Продажа" },
  { id: "trade", label: "Сделка" },
];

type EconomyShopProps = {
  profile: MenuProfile;
  onProfileChange: (profile: MenuProfile) => void;
};

export function EconomyShop({ profile, onProfileChange }: EconomyShopProps) {
  const collection = useSyncExternalStore(
    subscribeCollection,
    getCollectionSnapshot,
    getCollectionServerSnapshot,
  );
  const [tab, setTab] = useState<ShopTab>("cards");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [lastPull, setLastPull] = useState<string[]>([]);
  const [tradeSource, setTradeSource] = useState("");
  const [tradeTarget, setTradeTarget] = useState("");

  const applyResult = (result: EconomyActionResult) => {
    setNotice({ text: result.message, kind: result.ok ? "ok" : "warn" });
    if (!result.ok) return;
    saveCollection(result.collection);
    if (
      result.profile.gold !== profile.gold ||
      result.profile.essence !== profile.essence
    ) {
      onProfileChange(result.profile);
    }
    if (result.cards) setLastPull(result.cards);
  };

  const duplicates = CARDS.filter(
    (card) => (collection.owned[card.id] ?? 0) >= 2,
  );
  const activeSource =
    duplicates.find((card) => card.id === tradeSource) ?? duplicates[0] ?? null;
  const tradeTargets = activeSource
    ? CARDS.filter(
        (card) => cardRarity(card.id) !== cardRarity(activeSource.id),
      )
    : [];
  const activeTarget =
    tradeTargets.find((card) => card.id === tradeTarget) ??
    tradeTargets[0] ??
    null;

  const ownedCosmetics = collection.cosmetics;

  return (
    <div className="econ-shop">
      <div className="econ-shop__head">
        <div className="econ-wallet" aria-label="Кошелёк">
          <span className="econ-wallet__gold">
            Золото: <strong>{profile.gold}</strong>
          </span>
          <span className="econ-wallet__essence">
            Эссенция: <strong>{profile.essence}</strong>
          </span>
        </div>
        <span className="econ-shop__slots">
          Слотов: {SHOP_SLOT_COUNT} · обновление {SHOP_REFRESH_GOLD} золота
        </span>
      </div>

      <div className="econ-tabs" role="tablist" aria-label="Разделы магазина">
        {SHOP_TABS.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`econ-tab ${active ? "is-active" : ""}`}
              data-econ-tab={item.id}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <p
        className={`econ-notice ${notice ? `econ-notice--${notice.kind}` : ""}`}
        role="status"
        aria-live="polite"
      >
        {notice?.text ??
          "Выберите товар: покупка списывает золото, продажа даёт эссенцию."}
      </p>

      {tab === "cards" ? (
        <section
          className="econ-panel"
          data-econ-panel="cards"
          aria-label="Карты в продаже"
        >
          <div className="econ-panel__bar">
            <p className="econ-panel__hint">
              Восемь слотов ассортимента. После партии или шага по карте
              ассортимент обновляется бесплатно.
            </p>
            <button
              type="button"
              className="econ-btn econ-btn--gold"
              onClick={() => applyResult(refreshShop(collection, profile))}
            >
              Обновить ассортимент · {SHOP_REFRESH_GOLD} золота
            </button>
          </div>
          <div className="econ-shop-grid">
            {collection.shop.slots.map((slot) => {
              const art = economyCardArt(slot.cardId);
              return (
                <article
                  key={`${collection.shop.rotation}:${slot.index}`}
                  className={`econ-slot ${slot.sold ? "is-sold" : ""}`}
                  data-slot-index={slot.index}
                  data-rarity={slot.rarity}
                  data-sold={slot.sold ? "true" : "false"}
                >
                  <div className="econ-slot__art">
                    {art ? <img src={art} alt="" draggable={false} /> : null}
                  </div>
                  <div className="econ-slot__body">
                    <strong title={cardName(slot.cardId)}>
                      {cardName(slot.cardId)}
                    </strong>
                    <span className="econ-slot__meta">
                      {cardRarityName(slot.cardId)}
                    </span>
                    <span className="econ-slot__price">
                      {slot.price} золота
                    </span>
                  </div>
                  <button
                    type="button"
                    className="econ-btn econ-btn--buy"
                    disabled={slot.sold}
                    onClick={() =>
                      applyResult(buyShopSlot(collection, profile, slot.index))
                    }
                  >
                    {slot.sold ? "Продано" : "Купить"}
                  </button>
                </article>
              );
            })}
          </div>
        </section>
      ) : null}

      {tab === "boosters" ? (
        <section
          className="econ-panel"
          data-econ-panel="boosters"
          aria-label="Наборы карт"
        >
          <div className="econ-boosters">
            {ECONOMY_BOOSTERS.map((booster) => (
              <article
                key={booster.id}
                className="econ-booster"
                data-booster={booster.id}
              >
                <div>
                  <p className="econ-kicker">Бустер · {booster.cards} карт</p>
                  <h3>{booster.name}</h3>
                  <p>{booster.text}</p>
                </div>
                <button
                  type="button"
                  className="econ-btn econ-btn--gold"
                  onClick={() =>
                    applyResult(
                      buyBooster(
                        collection,
                        profile,
                        booster.id as EconomyBoosterId,
                      ),
                    )
                  }
                >
                  Купить набор · {booster.price} золота
                </button>
              </article>
            ))}
          </div>
          {lastPull.length ? (
            <div className="econ-pull" aria-label="Последние карты из набора">
              <p className="econ-kicker">Из набора выпало</p>
              <ul>
                {lastPull.map((cardId, index) => (
                  <li key={`${cardId}-${index}`}>
                    <strong>{cardName(cardId)}</strong>
                    <span>{cardRarityName(cardId)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ) : null}

      {tab === "cosmetics" ? (
        <section
          className="econ-panel"
          data-econ-panel="cosmetics"
          aria-label="Косметика"
        >
          <div className="econ-cosmetics">
            {ECONOMY_COSMETICS.map((item) => {
              const owned = ownedCosmetics.includes(item.id);
              const equipped = collection.equippedCosmetic === item.id;
              return (
                <article
                  key={item.id}
                  className={`econ-cosmetic ${equipped ? "is-equipped" : ""}`}
                  data-cosmetic={item.id}
                >
                  <div>
                    <p className="econ-kicker">
                      {owned ? (equipped ? "Надето" : "Куплено") : "Косметика"}
                    </p>
                    <h3>{item.name}</h3>
                    <p>{item.text}</p>
                  </div>
                  <div className="econ-cosmetic__actions">
                    {owned ? (
                      <>
                        <button
                          type="button"
                          className="econ-btn"
                          onClick={() =>
                            applyResult(
                              equipCosmetic(
                                collection,
                                profile,
                                equipped
                                  ? null
                                  : (item.id as EconomyCosmeticId),
                              ),
                            )
                          }
                        >
                          {equipped ? "Снять" : "Надеть"}
                        </button>
                        <span className="econ-tag">
                          {equipped ? "Надето" : "В коллекции"}
                        </span>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="econ-btn econ-btn--gold"
                        onClick={() =>
                          applyResult(
                            buyCosmetic(
                              collection,
                              profile,
                              item.id as EconomyCosmeticId,
                            ),
                          )
                        }
                      >
                        Купить · {item.price} золота
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ) : null}

      {tab === "sell" ? (
        <section
          className="econ-panel"
          data-econ-panel="sell"
          aria-label="Продажа дубликатов"
        >
          <p className="econ-panel__hint">
            Дубликаты перерабатываются в эссенцию. Последний экземпляр продавать
            нельзя.
          </p>
          {duplicates.length ? (
            <div className="econ-list">
              {duplicates.map((card) => {
                const count = collection.owned[card.id] ?? 0;
                const essence = SELL_ESSENCE_BY_RARITY[cardRarity(card.id)];
                const art = economyCardArt(card.id);
                return (
                  <article
                    className="econ-row"
                    key={card.id}
                    data-card-id={card.id}
                  >
                    <div className="econ-row__art">
                      {art ? <img src={art} alt="" draggable={false} /> : null}
                    </div>
                    <div className="econ-row__body">
                      <strong>{card.name}</strong>
                      <span>
                        {cardRarityName(card.id)} · копий: {count}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="econ-btn econ-btn--essence"
                      onClick={() =>
                        applyResult(sellCard(collection, profile, card.id))
                      }
                    >
                      Переработать +{essence} эссенции
                    </button>
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="econ-empty">
              Дубликатов пока нет: откройте бустер или купите карту в
              ассортименте.
            </p>
          )}
        </section>
      ) : null}

      {tab === "trade" ? (
        <section
          className="econ-panel"
          data-econ-panel="trade"
          aria-label="Сделка с торговцем"
        >
          <p className="econ-panel__hint">
            «Сделка с торговцем»: 2 одинаковые карты меняются на 1 карту другой
            редкости.
          </p>
          {duplicates.length ? (
            <div className="econ-trade">
              <label className="econ-field">
                <span>Две одинаковые карты</span>
                <select
                  className="econ-select"
                  aria-label="Две одинаковые карты"
                  value={activeSource?.id ?? ""}
                  onChange={(event) => {
                    setTradeSource(event.target.value);
                    setTradeTarget("");
                  }}
                >
                  {duplicates.map((card) => (
                    <option key={card.id} value={card.id}>
                      {card.name} ×{collection.owned[card.id] ?? 0} ·{" "}
                      {cardRarityName(card.id)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="econ-field">
                <span>Получить карту другой редкости</span>
                <select
                  className="econ-select"
                  aria-label="Получить карту другой редкости"
                  value={activeTarget?.id ?? ""}
                  onChange={(event) => setTradeTarget(event.target.value)}
                >
                  {tradeTargets.map((card) => (
                    <option key={card.id} value={card.id}>
                      {card.name} · {cardRarityName(card.id)}
                    </option>
                  ))}
                </select>
              </label>
              <p className="econ-trade__preview">
                {activeSource && activeTarget
                  ? `2 × «${activeSource.name}» (${cardRarityName(activeSource.id)}) → «${activeTarget.name}» (${cardRarityName(activeTarget.id)})`
                  : "Выберите карты для сделки."}
              </p>
              <button
                type="button"
                className="econ-btn econ-btn--gold"
                disabled={!activeSource || !activeTarget}
                onClick={() => {
                  if (!activeSource || !activeTarget) return;
                  applyResult(
                    tradeCards(
                      collection,
                      profile,
                      activeSource.id,
                      activeTarget.id,
                    ),
                  );
                }}
              >
                Сделка с торговцем
              </button>
            </div>
          ) : (
            <p className="econ-empty">
              Для сделки нужны 2 одинаковые карты — сначала получите дубликат.
            </p>
          )}
        </section>
      ) : null}
    </div>
  );
}

type TravelMerchantShopProps = {
  profile: MenuProfile;
  onProfileChange: (profile: MenuProfile) => void;
};

const MERCHANT_TITLES: Record<string, { kicker: string; title: string }> = {
  "city-market": {
    kicker: "Готический город · Улица менял",
    title: "Базар теней",
  },
  "ruins-market": {
    kicker: "Руины · Палатка контрабандиста",
    title: "Лавка контрабандиста",
  },
};

/** Сюжетный торговец этапа 4 поверх карты путешествий (без правки travel-map). */
export function TravelMerchantShop({
  profile,
  onProfileChange,
}: TravelMerchantShopProps) {
  const travel = useSyncExternalStore(
    subscribeTravel,
    getTravelSnapshot,
    getTravelServerSnapshot,
  );
  const [open, setOpen] = useState(false);
  const lastStepsRef = useRef(travel.steps);

  useEffect(() => {
    if (travel.steps === lastStepsRef.current) return;
    lastStepsRef.current = travel.steps;
    refreshShopForProgress();
  }, [travel.steps]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const merchant = MERCHANT_TITLES[travel.currentId];
  if (!merchant) return null;
  return (
    <>
      <button
        type="button"
        className="econ-merchant-trigger"
        data-merchant={travel.currentId}
        onClick={() => setOpen(true)}
      >
        <span aria-hidden="true">🛒</span> Торговец · {merchant.title}
      </button>
      {open ? (
        <div
          className="econ-overlay"
          data-dialog="merchant-shop"
          onClick={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <div
            className="econ-dialog econ-dialog--merchant"
            role="dialog"
            aria-modal="true"
            aria-labelledby="econMerchantTitle"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="econ-dialog__close"
              aria-label="Закрыть окно торговца"
              onClick={() => setOpen(false)}
            >
              ✕
            </button>
            <p className="econ-kicker">{merchant.kicker}</p>
            <h2 id="econMerchantTitle" className="econ-dialog__title">
              {merchant.title}
            </h2>
            <EconomyShop profile={profile} onProfileChange={onProfileChange} />
          </div>
        </div>
      ) : null}
    </>
  );
}

export function economyShopSchoolLabel(cardId: string): string {
  const school = cardSchool(cardId);
  if (school === "forest") return "Лес";
  if (school === "night") return "Ночь";
  if (school === "gamble") return "Ставка";
  return "Особая";
}
