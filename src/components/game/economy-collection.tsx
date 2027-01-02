"use client";

/* eslint-disable @next/next/no-img-element -- карты коллекции используют локальные статические JPEG из public/heroes и public/weather */

import { useEffect, useState, useSyncExternalStore } from "react";
import { CARDS } from "../../game/cards";
import type { MenuProfile } from "../../game/menu-profile";
import { battleCardParams } from "../../game/bosses";
import {
  ECONOMY_FRAME_NAMES,
  ECONOMY_LEVEL_ROMAN,
  ECONOMY_MODIFIERS,
  UPGRADE_ESSENCE_BY_LEVEL,
  cardName,
  cardRarityName,
  cardSchool,
  cardTypeName,
  economyCardArt,
  effectiveCardParams,
  frameForCard,
  getCardUpgrade,
  getCollectionServerSnapshot,
  getCollectionSnapshot,
  installModifier,
  rollUpgradeRisk,
  saveCollection,
  subscribeCollection,
  upgradeCard,
  type EconomyActionResult,
} from "../../game/economy";

type Notice = { text: string; kind: "ok" | "warn" };

type EconomyBookToolsProps = {
  profile: MenuProfile;
  onProfileChange: (profile: MenuProfile) => void;
};

export function EconomyBookTools({
  profile,
  onProfileChange,
}: EconomyBookToolsProps) {
  const collection = useSyncExternalStore(
    subscribeCollection,
    getCollectionSnapshot,
    getCollectionServerSnapshot,
  );
  const [open, setOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string>(CARDS[0].id);
  const [notice, setNotice] = useState<Notice | null>(null);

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
  };

  const selectedCard = CARDS.find((card) => card.id === selectedId) ?? CARDS[0];
  const upgrade = getCardUpgrade(collection, selectedCard.id);
  const base = battleCardParams(selectedCard.id);
  const effective = effectiveCardParams(selectedCard.id, upgrade);
  const frame = frameForCard(selectedCard.id, upgrade);
  const selectedCount = collection.owned[selectedCard.id] ?? 0;
  const school = cardSchool(selectedCard.id);
  const art = economyCardArt(selectedCard.id);
  const paramRows: readonly [string, number, number][] = [
    ["Стоимость", base.cost, effective.cost],
    ["Атака", base.attack, effective.attack],
    ["Здоровье", base.health, effective.health],
    ["Броня", base.armor, effective.armor],
    ["Скорость", base.speed, effective.speed],
  ];
  const nextLevel = upgrade.level === 1 ? 2 : 3;
  const nextCost = UPGRADE_ESSENCE_BY_LEVEL[upgrade.level as 1 | 2];

  return (
    <>
      <button
        type="button"
        className="econ-book-trigger"
        data-econ-trigger="collection"
        onClick={() => {
          setNotice(null);
          setOpen(true);
        }}
      >
        Коллекция и улучшения
        <span aria-hidden="true">
          {" "}
          · {collection.cosmetics.length ? "✨ " : ""}
          {upgrade.level ? ECONOMY_LEVEL_ROMAN[upgrade.level] : "I"}
        </span>
      </button>

      {open ? (
        <div
          className="econ-overlay"
          data-dialog="collection"
          onClick={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <div
            className="econ-dialog econ-dialog--collection"
            role="dialog"
            aria-modal="true"
            aria-labelledby="econCollectionTitle"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="econ-dialog__close"
              aria-label="Закрыть коллекцию и улучшения"
              onClick={() => setOpen(false)}
            >
              ✕
            </button>
            <p className="econ-kicker">Книга странника · коллекция этапа 4</p>
            <h2 id="econCollectionTitle" className="econ-dialog__title">
              Коллекция и улучшения
            </h2>
            <div className="econ-wallet" aria-label="Кошелёк">
              <span className="econ-wallet__gold">
                Золото: <strong>{profile.gold}</strong>
              </span>
              <span className="econ-wallet__essence">
                Эссенция: <strong>{profile.essence}</strong>
              </span>
            </div>

            <div className="econ-collection-layout">
              <div
                className="econ-collection-grid"
                aria-label="Карты коллекции"
              >
                {CARDS.map((card) => {
                  const count = collection.owned[card.id] ?? 0;
                  const cardUpgrade = getCardUpgrade(collection, card.id);
                  const cardFrame = frameForCard(card.id, cardUpgrade);
                  const cardArt = economyCardArt(card.id);
                  const selected = card.id === selectedCard.id;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      className={`econ-col-card econ-frame econ-frame--${cardFrame} ${selected ? "is-selected" : ""} ${count > 0 ? "" : "is-empty"}`}
                      data-card-id={card.id}
                      data-frame={cardFrame}
                      data-level={cardUpgrade.level}
                      aria-pressed={selected}
                      aria-label={`${card.name}, копий ${count}, ступень ${ECONOMY_LEVEL_ROMAN[cardUpgrade.level]}, рамка ${ECONOMY_FRAME_NAMES[cardFrame]}`}
                      onClick={() => {
                        setSelectedId(card.id);
                        setNotice(null);
                      }}
                    >
                      <span className="econ-col-card__art" aria-hidden="true">
                        {cardArt ? (
                          <img src={cardArt} alt="" draggable={false} />
                        ) : null}
                      </span>
                      <span className="econ-col-card__name">{card.name}</span>
                      <span className="econ-col-card__meta">
                        ×{count} · {ECONOMY_LEVEL_ROMAN[cardUpgrade.level]}
                      </span>
                    </button>
                  );
                })}
              </div>

              <aside
                className="econ-detail"
                aria-label="Улучшение выбранной карты"
              >
                <div
                  className={`econ-preview econ-frame econ-frame--${frame}`}
                  data-frame={frame}
                  data-level={upgrade.level}
                >
                  <div className="econ-preview__art">
                    {art ? <img src={art} alt="" draggable={false} /> : null}
                  </div>
                  <div className="econ-preview__body">
                    <p className="econ-kicker">
                      {cardTypeName(selectedCard.id)} ·{" "}
                      {cardRarityName(selectedCard.id)}
                    </p>
                    <h3>{cardName(selectedCard.id)}</h3>
                    <p className="econ-preview__tags">
                      <span>Ступень {ECONOMY_LEVEL_ROMAN[upgrade.level]}</span>
                      <span>Рамка: {ECONOMY_FRAME_NAMES[frame]}</span>
                      <span>Копий: {selectedCount}</span>
                      {upgrade.path ? (
                        <span>
                          Путь:{" "}
                          {upgrade.path === "power"
                            ? "силы (+2 атака/здоровье)"
                            : "стоимости (−1 стоимость)"}
                        </span>
                      ) : null}
                    </p>
                  </div>
                </div>

                <dl className="econ-params">
                  {paramRows.map(([label, from, to]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{from === to ? to : `${from} → ${to}`}</dd>
                    </div>
                  ))}
                </dl>

                <section
                  className="econ-detail__block"
                  aria-label="Прокачка карты"
                >
                  <h4>Прокачка I → II → III</h4>
                  <p className="econ-panel__hint">
                    Крафт: 2 одинаковые карты + эссенция = улучшенная версия.
                    Один экземпляр остаётся улучшенным, дубликат уходит в крафт.
                  </p>
                  {upgrade.level < 3 ? (
                    <div className="econ-upgrade-actions">
                      {upgrade.level === 1 ? (
                        <button
                          type="button"
                          className="econ-btn econ-btn--gold"
                          onClick={() =>
                            applyResult(
                              upgradeCard(collection, profile, selectedCard.id),
                            )
                          }
                        >
                          До II: 2 копии + {nextCost} эссенции (+1 атака и
                          здоровье)
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="econ-btn econ-btn--gold"
                            onClick={() =>
                              applyResult(
                                upgradeCard(
                                  collection,
                                  profile,
                                  selectedCard.id,
                                  "power",
                                ),
                              )
                            }
                          >
                            До III: путь силы — 2 копии + {nextCost} эссенции
                            (+2 атака и здоровье)
                          </button>
                          <button
                            type="button"
                            className="econ-btn econ-btn--gold"
                            onClick={() =>
                              applyResult(
                                upgradeCard(
                                  collection,
                                  profile,
                                  selectedCard.id,
                                  "cost",
                                ),
                              )
                            }
                          >
                            До III: путь стоимости — 2 копии + {nextCost}{" "}
                            эссенции (−1 стоимость)
                          </button>
                        </>
                      )}
                    </div>
                  ) : (
                    <p className="econ-tag">
                      Достигнут максимум III уровня
                      {upgrade.path === "power"
                        ? " · путь силы"
                        : " · путь стоимости"}
                      .
                    </p>
                  )}
                </section>

                <section
                  className="econ-detail__block"
                  aria-label="Модификаторы"
                >
                  <h4>Модификаторы / мутации</h4>
                  <div className="econ-mods">
                    {ECONOMY_MODIFIERS.map((modifier) => {
                      const installed = upgrade.modifiers.includes(modifier.id);
                      return (
                        <button
                          key={modifier.id}
                          type="button"
                          className={`econ-mod ${installed ? "is-active" : ""}`}
                          data-modifier={modifier.id}
                          disabled={installed}
                          onClick={() =>
                            applyResult(
                              installModifier(
                                collection,
                                profile,
                                selectedCard.id,
                                modifier.id,
                              ),
                            )
                          }
                        >
                          <strong>{modifier.name}</strong>
                          <span>{modifier.text}</span>
                          <em>
                            {installed
                              ? "Установлен"
                              : `${modifier.costEssence} эссенция · нужен II уровень`}
                          </em>
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section
                  className="econ-detail__block"
                  aria-label="Риск улучшения"
                >
                  <h4>Риск Ночи и Ставки</h4>
                  {school === "night" || school === "gamble" ? (
                    <div className="econ-risk">
                      <p className="econ-panel__hint">
                        Шанс успеха {school === "night" ? "45" : "55"}%: удача
                        даёт +1 к атаке и здоровью сверх лимита, провал — −1 к
                        атаке и здоровью. Доступно один раз на III уровне.
                      </p>
                      {upgrade.level < 3 ? (
                        <p className="econ-panel__hint">
                          Сначала доведите карту до III уровня.
                        </p>
                      ) : upgrade.risk === "none" ? (
                        <button
                          type="button"
                          className="econ-btn econ-btn--risk"
                          onClick={() =>
                            applyResult(
                              rollUpgradeRisk(
                                collection,
                                profile,
                                selectedCard.id,
                              ),
                            )
                          }
                        >
                          Испытать судьбу
                        </button>
                      ) : (
                        <p
                          className={`econ-tag ${upgrade.risk === "ascended" ? "is-good" : "is-bad"}`}
                        >
                          {upgrade.risk === "ascended"
                            ? "Возвышена: +1 атака и здоровье сверх лимита"
                            : "Расколота: −1 атака и здоровье"}
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="econ-panel__hint">
                      Риск доступен только картам школ Ночи и Ставки.
                    </p>
                  )}
                </section>
              </aside>
            </div>

            <p
              className={`econ-notice ${notice ? `econ-notice--${notice.kind}` : ""}`}
              role="status"
              aria-live="polite"
            >
              {notice?.text ??
                `Следующая ступень: ${ECONOMY_LEVEL_ROMAN[nextLevel]}. Кузнец ждёт дубликаты и эссенцию.`}
            </p>
          </div>
        </div>
      ) : null}
    </>
  );
}
