"use client";

/* eslint-disable @next/next/no-img-element -- портреты героев — локальные статические PNG из public/heroes, оптимизатор Next для них не нужен */

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ABILITY_INFO,
  CARDS,
  DECK_HERO_COUNT,
  DECK_SPECIAL_COUNT,
  ROW_INFO,
  SIDE_BUFF_INFO,
  SIDE_INFO,
  SIDES,
  SPECIAL_INFO,
  cardArt,
  cardById,
  cardIcon,
  cardRule,
  deckProblem,
  defaultDeckIds,
} from "../../game/cards";
import type { CardDef, Side } from "../../game/cards";
import { isCardZoomHotkey, isEditableTarget } from "../../game/hotkeys";
import { playHeroVoice, stopHeroVoice, warmHeroVoice } from "../../game/voice";
import { CardFrame } from "./card-frame";
import { CardZoom } from "./card-zoom";
import type { ZoomCard } from "./card-zoom";
import { MusicToggle, useMusicPreference } from "./music-toggle";

type GameMenuProps = {
  side: Side;
  initialDeck?: string[];
  hotkeysDisabled?: boolean;
  onSideChange: (side: Side) => void;
  onStart: (side: Side, deck: string[]) => void;
  onOpenRules: () => void;
};

function startingDeck(side: Side, initialDeck?: string[]): string[] {
  if (initialDeck && deckProblem(side, initialDeck) === null) {
    return [...initialDeck];
  }
  return defaultDeckIds(side);
}

export function GameMenu({
  side,
  initialDeck,
  hotkeysDisabled = false,
  onSideChange,
  onStart,
  onOpenRules,
}: GameMenuProps) {
  const [deck, setDeck] = useState<string[]>(() =>
    startingDeck(side, initialDeck),
  );
  const [hoverCard, setHoverCard] = useState<ZoomCard | null>(null);
  const [focusCard, setFocusCard] = useState<ZoomCard | null>(null);
  const [zoom, setZoom] = useState<ZoomCard | null>(null);
  const [musicEnabled, setMusicEnabled] = useMusicPreference();

  // Q открывает крупный просмотр карты под курсором или в фокусе; Esc закрывает.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (zoom) setZoom(null);
        return;
      }
      if (
        hotkeysDisabled ||
        !isCardZoomHotkey(event, {
          ctrlKey: event.ctrlKey,
          metaKey: event.metaKey,
          altKey: event.altKey,
          repeat: event.repeat,
          editable: isEditableTarget(event.target),
        })
      ) {
        return;
      }
      event.preventDefault();
      if (zoom) {
        setZoom(null);
        return;
      }
      const candidate = hoverCard ?? focusCard;
      if (candidate) setZoom(candidate);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [hotkeysDisabled, hoverCard, focusCard, zoom]);

  // Ушли из меню — реплика замолкает.
  useEffect(() => () => stopHeroVoice(), []);

  // Реплики героев из колоды подгружаются заранее.
  useEffect(() => {
    for (const id of deck) warmHeroVoice(id);
  }, [deck]);

  const pool = useMemo(
    () => CARDS.filter((card) => card.side === side),
    [side],
  );
  const heroes = useMemo(
    () => pool.filter((card) => card.kind === "hero"),
    [pool],
  );
  const specials = useMemo(
    () => pool.filter((card) => card.kind !== "hero"),
    [pool],
  );

  const selectedHeroes = deck.filter(
    (id) => cardById(id).kind === "hero",
  ).length;
  const selectedSpecials = deck.length - selectedHeroes;
  const heroesFull = selectedHeroes >= DECK_HERO_COUNT;
  const specialsFull = selectedSpecials >= DECK_SPECIAL_COUNT;
  const problem = deckProblem(side, deck);

  const chooseSide = (next: Side) => {
    if (next === side) return;
    stopHeroVoice();
    setHoverCard(null);
    setFocusCard(null);
    setZoom(null);
    onSideChange(next);
    setDeck(defaultDeckIds(next));
  };

  const toggleCard = (card: CardDef) => {
    if (deck.includes(card.id)) {
      stopHeroVoice();
      setDeck(deck.filter((id) => id !== card.id));
      return;
    }
    const heroesInDeck = deck.filter(
      (id) => cardById(id).kind === "hero",
    ).length;
    const specialsInDeck = deck.length - heroesInDeck;
    const limit = card.kind === "hero" ? DECK_HERO_COUNT : DECK_SPECIAL_COUNT;
    if ((card.kind === "hero" ? heroesInDeck : specialsInDeck) >= limit) return;
    if (card.kind === "hero") playHeroVoice(card.id);
    else stopHeroVoice();
    setDeck([...deck, card.id]);
  };

  const cardHover = (card: CardDef) => {
    const cardZoom: ZoomCard = {
      defId: card.id,
      power: card.power,
      origin: "collection",
    };
    return {
      onMouseEnter: () => setHoverCard(cardZoom),
      onMouseLeave: () => setHoverCard(null),
      onFocus: () => setFocusCard(cardZoom),
      onBlur: () => setFocusCard(null),
    };
  };

  const buff = SIDE_BUFF_INFO[side];

  return (
    <main className="game-page menu-page relative flex min-h-screen flex-col text-zinc-100">
      <header className="relative z-10 flex items-center justify-between gap-3 px-4 py-3 md:px-8">
        <Link href="/" className="game-title">
          Game 1 <span className="game-title-sub">· карточная партия</span>
        </Link>
        <div className="flex items-center gap-2">
          <MusicToggle
            enabled={musicEnabled}
            onToggle={() => setMusicEnabled(!musicEnabled)}
          />
          <button type="button" className="btn-ghost" onClick={onOpenRules}>
            Правила
          </button>
        </div>
      </header>

      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col px-3 pb-3 md:px-6">
        <section className="menu-panel" aria-label="Меню партии">
          <div className="menu-heading">
            <p className="menu-kicker">Свет против Тьмы</p>
            <h1 className="menu-title">Меню партии</h1>
            <p className="menu-sub">
              Выберите сторону со своим баффом и соберите колоду из предложенных
              карт.
            </p>
          </div>

          <div className="menu-grid">
            <div className="menu-sides" role="radiogroup" aria-label="Сторона">
              {SIDES.map((id) => {
                const info = SIDE_INFO[id];
                const sideBuff = SIDE_BUFF_INFO[id];
                const active = id === side;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`side-card side-card--${id} ${active ? "side-card--active" : ""}`}
                    data-side={id}
                    onClick={() => chooseSide(id)}
                  >
                    <span className="side-medallion" aria-hidden="true">
                      {sideBuff.icon}
                    </span>
                    <span className="side-card-body">
                      <span className="side-card-head">
                        <span className="side-card-name">{info.name}</span>
                        <span className="side-latin">{info.latin}</span>
                        {active ? (
                          <span className="side-card-picked">выбрано</span>
                        ) : null}
                      </span>
                      <span className="side-card-buff">
                        <span aria-hidden="true">{sideBuff.icon}</span>{" "}
                        {sideBuff.name}
                      </span>
                      <span className="side-card-text">{sideBuff.text}</span>
                    </span>
                  </button>
                );
              })}
              <p className="menu-note">
                Бот играет за другую сторону её набором по умолчанию. Первым в
                первом раунде ходит Свет.
              </p>
            </div>

            <div className="deck-panel">
              <div className="deck-head">
                <div className="deck-head-text">
                  <h2 className="deck-title">Колода: {SIDE_INFO[side].name}</h2>
                  <p className="deck-note">
                    21 карта: 16 героев и 5 особых. Отметьте нужные — лишние не
                    добавятся, пока не снимете выбранную. Наведите карту и
                    нажмите Q — откроется лор и правило.
                  </p>
                </div>
                <div className="deck-counters">
                  <span
                    className={`deck-counter ${selectedHeroes === DECK_HERO_COUNT ? "deck-counter--done" : ""}`}
                    data-counter="heroes"
                  >
                    Герои {selectedHeroes}/{DECK_HERO_COUNT}
                  </span>
                  <span
                    className={`deck-counter ${selectedSpecials === DECK_SPECIAL_COUNT ? "deck-counter--done" : ""}`}
                    data-counter="specials"
                  >
                    Особые {selectedSpecials}/{DECK_SPECIAL_COUNT}
                  </span>
                </div>
              </div>

              <div className="deck-scroll">
                <h3 className="deck-group-title">
                  Герои <span>{heroes.length} в коллекции</span>
                </h3>
                <div className="pick-grid pick-grid--heroes">
                  {heroes.map((card) => {
                    const selected = deck.includes(card.id);
                    const locked = !selected && heroesFull;
                    const ability = ABILITY_INFO[card.ability];
                    const rowName = card.row ? ROW_INFO[card.row].name : "";
                    const label = `${card.name}, сила ${card.power}, ${rowName}${ability.name ? `, ${ability.name}: ${cardRule(card)}` : ""}`;
                    return (
                      <button
                        key={card.id}
                        type="button"
                        className="pick-card pick-card--hero"
                        data-kind="hero"
                        data-row={card.row ?? undefined}
                        data-selected={selected ? "true" : "false"}
                        data-locked={locked ? "true" : "false"}
                        aria-pressed={selected}
                        aria-label={label}
                        title={`${label}${selected ? " · в колоде" : locked ? " · лимит героев заполнен" : ""} · Q — крупно: лор и правило`}
                        disabled={locked}
                        onClick={() => toggleCard(card)}
                        {...cardHover(card)}
                      >
                        <img
                          className="pick-face"
                          src={cardArt(card.id)}
                          alt=""
                          draggable={false}
                        />
                        <span className="pick-shade" aria-hidden="true" />
                        <span className="pick-power">{card.power}</span>
                        <span className="pick-name">
                          {ability.icon ? (
                            <span className="pick-ability" aria-hidden="true">
                              {ability.icon}
                            </span>
                          ) : null}
                          {card.name}
                        </span>
                        <span className="pick-check" aria-hidden="true">
                          ✓
                        </span>
                        <CardFrame />
                      </button>
                    );
                  })}
                </div>

                <h3 className="deck-group-title">
                  Особые карты <span>{specials.length} в коллекции</span>
                </h3>
                <div className="pick-grid pick-grid--specials">
                  {specials.map((card) => {
                    const selected = deck.includes(card.id);
                    const locked = !selected && specialsFull;
                    const specialKind = card.kind === "hero" ? null : card.kind;
                    const kindInfo = specialKind
                      ? SPECIAL_INFO[specialKind]
                      : null;
                    const label = `${card.name}, ${kindInfo?.name ?? ""}: ${cardRule(card)}`;
                    return (
                      <button
                        key={card.id}
                        type="button"
                        className={`pick-card pick-card--special pick-card--${card.kind}`}
                        data-kind={card.kind}
                        data-row={card.row ?? undefined}
                        data-selected={selected ? "true" : "false"}
                        data-locked={locked ? "true" : "false"}
                        aria-pressed={selected}
                        aria-label={label}
                        title={`${label}${selected ? " · в колоде" : locked ? " · лимит особых карт заполнен" : ""} · Q — крупно: лор и правило`}
                        disabled={locked}
                        onClick={() => toggleCard(card)}
                        {...cardHover(card)}
                      >
                        <span className="pick-sigil" aria-hidden="true">
                          {cardIcon(card)}
                        </span>
                        <span className="pick-special-body">
                          <span className="pick-special-name">{card.name}</span>
                          <span className="pick-special-meta">
                            {cardRule(card)}
                          </span>
                        </span>
                        <span className="pick-check" aria-hidden="true">
                          ✓
                        </span>
                        <CardFrame />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="deck-foot">
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setDeck(defaultDeckIds(side))}
                >
                  Сбросить
                </button>
                <span
                  className={`deck-problem ${problem ? "deck-problem--wait" : ""}`}
                  role="status"
                >
                  {problem ?? `Колода готова · ${buff.name}`}
                </span>
                <button
                  type="button"
                  className="btn-primary menu-start"
                  disabled={problem !== null}
                  onClick={() => {
                    if (problem === null) onStart(side, deck);
                  }}
                >
                  В бой!
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>
      {zoom ? <CardZoom card={zoom} onClose={() => setZoom(null)} /> : null}
    </main>
  );
}
