"use client";

/* eslint-disable @next/next/no-img-element -- портреты героев — локальные статические PNG из public/heroes, оптимизатор Next для них не нужен */

import { useEffect, useRef } from "react";
import {
  ABILITY_INFO,
  ROW_INFO,
  RUNE_INFO,
  SIDE_INFO,
  SPECIAL_INFO,
  WEATHER_INFO,
  cardArt,
  cardById,
  cardIcon,
  cardRule,
  cardScope,
} from "../../game/cards";
import type { Side } from "../../game/cards";
import { CardFrame } from "./card-frame";
import { WeatherScene } from "./weather-scene";

export type ZoomOrigin = "hand" | "board" | "collection";

/** Снимок карты для крупного просмотра: что показать и откуда она. */
export type ZoomCard = {
  defId: string;
  /** Текущая сила (в руке или на поле); без неё показывается базовая сила карты. */
  power?: number;
  /** Сторона, на чьей половине стоит карта на поле. */
  owner?: Side;
  /** Карта на поле под погодой. */
  frozen?: boolean;
  origin: ZoomOrigin;
};

/** Крупный просмотр карты по Q: портрет, сила, ряд, способность, полное правило и лор. */
export function CardZoom({
  card,
  onClose,
}: {
  card: ZoomCard;
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const def = cardById(card.defId);

  useEffect(() => {
    const previous =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    closeRef.current?.focus();
    return () => previous?.focus?.();
  }, [card.defId]);

  const info = SIDE_INFO[def.side];
  const ability = ABILITY_INFO[def.ability];
  const specialKind = def.kind === "hero" ? null : def.kind;
  const kindInfo = specialKind ? SPECIAL_INFO[specialKind] : null;
  const special = specialKind !== null;
  const power = card.power ?? def.power;
  const rule = cardRule(def);
  const scope = cardScope(def);
  const ownerLine = card.owner
    ? `На поле · сторона «${SIDE_INFO[card.owner].name}»`
    : card.origin === "collection"
      ? `Коллекция · ${info.name}`
      : `В руке · ${info.name}`;
  const weatherName =
    def.kind === "weather" && def.row ? WEATHER_INFO[def.row].name : null;
  const runeName =
    def.kind === "rune" && def.row ? RUNE_INFO[def.row].name : null;
  const ruleTitle =
    def.kind === "hero"
      ? ability.name || "Без способности"
      : `${kindInfo?.icon ?? ""} ${def.name}`;
  const ruleText =
    def.kind === "hero"
      ? ability.text ||
        "Способности нет: карта просто добавляет силу в свой ряд."
      : rule;
  const extra =
    def.kind === "weather" && weatherName && weatherName !== def.name
      ? `Погода ряда: «${weatherName}».`
      : def.kind === "rune" && runeName && runeName !== def.name
        ? `Руна ряда: «${runeName}».`
        : null;

  return (
    <div
      className="overlay card-zoom-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="card-zoom"
        role="dialog"
        aria-modal="true"
        aria-label={`Карта «${def.name}» — крупный просмотр`}
        data-kind={def.kind}
        data-row={def.row ?? undefined}
        data-side={def.side}
        data-owner={card.owner}
      >
        <button
          ref={closeRef}
          type="button"
          className="card-zoom-close"
          onClick={onClose}
          aria-label="Закрыть просмотр (Esc)"
          title="Закрыть (Q или Esc)"
        >
          ✕
        </button>

        <div className={`cz-art cz-art--${def.kind}`}>
          {special ? (
            <>
              <WeatherScene def={def} />
              <span
                className={`cz-special-bg cz-special-bg--${def.kind}`}
                aria-hidden="true"
              />
              <span className="cz-sigil" aria-hidden="true">
                {cardIcon(def)}
              </span>
            </>
          ) : (
            <img
              className="cz-img"
              src={cardArt(def.id)}
              alt=""
              draggable={false}
            />
          )}
          <span className="cz-art-fade" aria-hidden="true" />
          {special ? (
            <span className="cz-power cz-power--kind">
              <span aria-hidden="true">{kindInfo?.icon}</span>
              {kindInfo?.name}
            </span>
          ) : (
            <span className="cz-power" title="Сила карты">
              {power}
            </span>
          )}
          {!special && ability.name ? (
            <span className="cz-ability">
              <span aria-hidden="true">{ability.icon}</span> {ability.name}
            </span>
          ) : null}
          <span className="cz-scope">{scope}</span>
        </div>

        <div className="cz-body">
          <p className="cz-kicker">
            {ownerLine}
            {card.frozen ? " · под погодой" : ""}
          </p>
          <h2 className="cz-name">{def.name}</h2>
          <p className="cz-latin">{def.latin}</p>

          <dl className="cz-stats">
            {special ? (
              <>
                <div>
                  <dt>Тип</dt>
                  <dd>{kindInfo?.name}</dd>
                </div>
                <div>
                  <dt>Ряд</dt>
                  <dd>
                    {def.row
                      ? ROW_INFO[def.row].name
                      : def.kind === "banner"
                        ? "любой свой ряд"
                        : "все ряды"}
                  </dd>
                </div>
                <div>
                  <dt>Сторона</dt>
                  <dd>{info.name}</dd>
                </div>
              </>
            ) : (
              <>
                <div>
                  <dt>Сила</dt>
                  <dd>
                    {power}
                    {card.power !== undefined && card.power !== def.power ? (
                      <span className="cz-stat-note"> (запас {def.power})</span>
                    ) : null}
                  </dd>
                </div>
                <div>
                  <dt>Ряд</dt>
                  <dd>{def.row ? ROW_INFO[def.row].name : "—"}</dd>
                </div>
                <div>
                  <dt>Сторона</dt>
                  <dd>{info.name}</dd>
                </div>
              </>
            )}
          </dl>

          <div className="cz-rule">
            <h3>{ruleTitle}</h3>
            <p>{ruleText}</p>
            {extra ? <p className="cz-extra">{extra}</p> : null}
          </div>

          <div className="cz-lore">
            <h3>Лор</h3>
            <p>{def.lore}</p>
          </div>

          <p className="cz-hint">Q или Esc — закрыть</p>
        </div>

        <CardFrame />
      </div>
    </div>
  );
}
