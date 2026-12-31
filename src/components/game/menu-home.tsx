"use client";

import { useEffect, useState } from "react";
import { App } from "@capacitor/app";
import {
  MENU_DIFFICULTIES,
  MENU_NEWS,
  MENU_PATCH_VERSION,
  MENU_STYLES,
  type MenuDifficulty,
  type MenuProfile,
  type MenuStyle,
} from "../../game/menu-profile";

export type MenuTabId = "deck" | "bestiary" | "factions" | "rules" | "settings";

type HomeDialog = "new" | "shop" | "news" | "exit" | null;

type MenuHomeProps = {
  profile: MenuProfile;
  onProfileChange: (profile: MenuProfile) => void;
  onOpenBook: (tab: MenuTabId) => void;
  onOpenTravel?: () => void;
  onNewJourney?: () => void;
};

type GlyphName =
  | "play"
  | "new"
  | "cards"
  | "shop"
  | "settings"
  | "exit"
  | "news"
  | "back"
  | "coin"
  | "essence"
  | "close";

function MenuGlyph({ name }: { name: GlyphName }) {
  const common = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    focusable: false,
  };
  switch (name) {
    case "play":
      return (
        <svg {...common}>
          <path d="M8 4.8v14.4L19.2 12 8 4.8Z" fill="currentColor" />
        </svg>
      );
    case "new":
      return (
        <svg {...common}>
          <path d="M12 3.5 14 9l5.5 2-5.5 2-2 5.5-2-5.5L4.5 11 10 9l2-5.5Z" />
          <path d="M18.5 3.5v3M17 5h3" />
        </svg>
      );
    case "cards":
      return (
        <svg {...common}>
          <rect x="7.5" y="4" width="10" height="14" rx="1.6" />
          <path d="M5 7.2 3.8 8.2 5.6 16l2 .7M16.5 5.8 19 6.8l1 8-2.4.9" />
          <path d="M12 7.4 13.5 11 12 14.6 10.5 11 12 7.4Z" />
        </svg>
      );
    case "shop":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8" />
          <path d="M12 7.5v9M9.4 9.6c.6-.8 4.6-.9 4.6 1.1 0 2.2-4.8.9-4.8 3.1 0 2 4 2.1 4.9 1.2" />
        </svg>
      );
    case "settings":
      return (
        <svg {...common}>
          <path d="M4 7h8M16 7h4M4 12h3M11 12h9M4 17h9M17 17h3" />
          <circle cx="14" cy="7" r="2" />
          <circle cx="9" cy="12" r="2" />
          <circle cx="15" cy="17" r="2" />
        </svg>
      );
    case "exit":
      return (
        <svg {...common}>
          <path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9" />
        </svg>
      );
    case "news":
      return (
        <svg {...common}>
          <path d="M5 5h11a2 2 0 0 1 2 2v10H7a2 2 0 0 1-2-2V5Z" />
          <path d="M8 8.5h7M8 11.5h7M8 14.5h4.5M18 9h2v6a2 2 0 0 1-2 2" />
        </svg>
      );
    case "back":
      return (
        <svg {...common}>
          <path d="M14 6l-6 6 6 6M8 12h11" />
        </svg>
      );
    case "coin":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8" />
          <circle cx="12" cy="12" r="4.2" />
          <path d="M12 6v2M12 16v2M6 12h2M16 12h2" />
        </svg>
      );
    case "essence":
      return (
        <svg {...common}>
          <path d="M12 3.5c4 4.6 6 7.2 6 10.2a6 6 0 0 1-12 0c0-3 2-5.6 6-10.2Z" />
          <path d="M12 9.5c1.6 2 2.3 3.1 2.3 4.4a2.3 2.3 0 0 1-4.6 0c0-1.3.7-2.4 2.3-4.4Z" />
        </svg>
      );
    case "close":
      return (
        <svg {...common}>
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      );
  }
}

const PATCH_TAG = MENU_PATCH_VERSION;

export function MenuHome({
  profile,
  onProfileChange,
  onOpenBook,
  onOpenTravel,
  onNewJourney,
}: MenuHomeProps) {
  const [dialog, setDialog] = useState<HomeDialog>(null);
  const [draftName, setDraftName] = useState(profile.name);
  const [draftDifficulty, setDraftDifficulty] = useState<MenuDifficulty>(
    profile.difficulty,
  );

  const activeStyle =
    MENU_STYLES.find((item) => item.id === profile.style) ?? MENU_STYLES[0];

  useEffect(() => {
    if (!dialog) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setDialog(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [dialog]);

  const openDialog = (next: HomeDialog) => {
    if (next === "new") {
      setDraftName(profile.name);
      setDraftDifficulty(profile.difficulty);
    }
    setDialog(next);
  };

  const chooseStyle = (style: MenuStyle) => {
    if (style === profile.style) return;
    onProfileChange({ ...profile, style });
  };

  const startNewGame = () => {
    onNewJourney?.();
    onProfileChange({
      ...profile,
      name: draftName.trim().slice(0, 24) || "Странник",
      difficulty: draftDifficulty,
      level: 1,
      gold: 120,
      essence: 0,
    });
    setDialog(null);
    onOpenBook("deck");
  };

  const exitGame = () => {
    setDialog(null);
    try {
      void Promise.resolve(App.exitApp()).catch(() => {});
    } catch {
      // Веб-версия: приложение не нативное, закроем вкладку ниже.
    }
    window.setTimeout(() => {
      try {
        window.close();
      } catch {
        // Браузер может запретить закрытие вкладки, открытой не скриптом.
      }
    }, 60);
  };

  return (
    <section className="menu-home" aria-label="Главное меню">
      <div className="menu-home__brand">
        <img
          className="menu-home__logo"
          src="/logo/logo-horizontal.svg"
          alt="Game 1 — Партии Судьбы"
          draggable={false}
        />
      </div>

      <div className="menu-home__top">
        <button
          type="button"
          className="menu-home__news-btn"
          onClick={() => openDialog("news")}
          aria-label="Новости и патчноут"
        >
          <MenuGlyph name="news" />
          <span>Новости</span>
        </button>
        <button
          type="button"
          className="menu-home__profile"
          onClick={() => openDialog("new")}
          aria-label={`Профиль: ${profile.name}, уровень ${profile.level}, ${profile.gold} золота, ${profile.essence} эссенции. Открыть профиль и сложность`}
          title="Профиль странника"
        >
          <span className="menu-home__avatar" aria-hidden="true">
            {profile.name.slice(0, 1).toUpperCase()}
          </span>
          <span className="menu-home__who">
            <span className="menu-home__name">{profile.name}</span>
            <span className="menu-home__level">Уровень {profile.level}</span>
          </span>
          <span className="menu-home__wallet">
            <span className="menu-home__stat menu-home__stat--gold">
              <MenuGlyph name="coin" />
              <span className="menu-home__stat-num">{profile.gold}</span>
            </span>
            <span className="menu-home__stat menu-home__stat--essence">
              <MenuGlyph name="essence" />
              <span className="menu-home__stat-num">{profile.essence}</span>
            </span>
          </span>
        </button>
      </div>

      <div className="menu-home__left">
        <nav className="menu-home__nav" aria-label="Главное меню">
          <button
            type="button"
            className="menu-home__btn menu-home__btn--primary"
            data-action="play"
            onClick={() => (onOpenTravel ? onOpenTravel() : onOpenBook("deck"))}
          >
            <span className="menu-home__btn-icon" aria-hidden="true">
              <MenuGlyph name="play" />
            </span>
            <span className="menu-home__btn-text">
              <span className="menu-home__btn-label">Играть</span>
              <span className="menu-home__btn-sub">Продолжить путешествие</span>
            </span>
          </button>

          <button
            type="button"
            className="menu-home__btn"
            data-action="new-game"
            onClick={() => openDialog("new")}
          >
            <span className="menu-home__btn-icon" aria-hidden="true">
              <MenuGlyph name="new" />
            </span>
            <span className="menu-home__btn-text">
              <span className="menu-home__btn-label">Новая игра</span>
              <span className="menu-home__btn-sub">Сложность и профиль</span>
            </span>
          </button>

          <button
            type="button"
            className="menu-home__btn"
            data-action="collection"
            onClick={() => onOpenBook("deck")}
          >
            <span className="menu-home__btn-icon" aria-hidden="true">
              <MenuGlyph name="cards" />
            </span>
            <span className="menu-home__btn-text">
              <span className="menu-home__btn-label">Коллекция карт</span>
              <span className="menu-home__btn-sub">Колоды и бестиарий</span>
            </span>
          </button>

          <button
            type="button"
            className="menu-home__btn"
            data-action="shop"
            onClick={() => openDialog("shop")}
          >
            <span className="menu-home__btn-icon" aria-hidden="true">
              <MenuGlyph name="shop" />
            </span>
            <span className="menu-home__btn-text">
              <span className="menu-home__btn-label">Магазин / Лавка</span>
              <span className="menu-home__btn-sub">
                Карты, наборы, косметика
              </span>
            </span>
          </button>

          <button
            type="button"
            className="menu-home__btn"
            data-action="settings"
            onClick={() => onOpenBook("settings")}
          >
            <span className="menu-home__btn-icon" aria-hidden="true">
              <MenuGlyph name="settings" />
            </span>
            <span className="menu-home__btn-text">
              <span className="menu-home__btn-label">Настройки</span>
              <span className="menu-home__btn-sub">Звук, графика, язык</span>
            </span>
          </button>

          <button
            type="button"
            className="menu-home__btn"
            data-action="exit"
            onClick={() => openDialog("exit")}
          >
            <span className="menu-home__btn-icon" aria-hidden="true">
              <MenuGlyph name="exit" />
            </span>
            <span className="menu-home__btn-text">
              <span className="menu-home__btn-label">Выход</span>
              <span className="menu-home__btn-sub">Закрыть игру</span>
            </span>
          </button>
        </nav>

        <div className="menu-home__styles" role="group" aria-label="Стиль игры">
          <span className="menu-home__styles-label">Стиль игры</span>
          <div className="menu-home__style-row">
            {MENU_STYLES.map((item) => {
              const active = item.id === profile.style;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`menu-home__style ${active ? "is-active" : ""}`}
                  data-style-option={item.id}
                  aria-pressed={active}
                  title={`${item.name} · ${item.latin}: ${item.hint}`}
                  onClick={() => chooseStyle(item.id)}
                >
                  {item.name}
                </button>
              );
            })}
          </div>
          <p className="menu-home__style-hint">
            <strong>{activeStyle.name}</strong> · {activeStyle.latin}
            <span> — {activeStyle.hint}</span>
          </p>
        </div>
      </div>

      <aside className="menu-home__news" aria-label="Новости и патчноут">
        <div className="menu-home__news-head">
          <span className="menu-home__news-kicker">Вестник перекрёстка</span>
          <span className="menu-home__news-ver">{PATCH_TAG}</span>
        </div>
        <ul className="menu-home__news-list">
          {MENU_NEWS.map((item) => (
            <li key={item.title}>
              <strong>{item.title}</strong>
              <span>{item.text}</span>
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="menu-home__news-more"
          onClick={() => openDialog("news")}
        >
          Все новости <MenuGlyph name="news" />
        </button>
      </aside>

      {dialog ? (
        <div
          className="menu-dialog-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setDialog(null);
          }}
        >
          <div
            className="menu-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="menuDialogTitle"
            data-dialog={dialog}
          >
            <button
              type="button"
              className="menu-dialog__close"
              aria-label="Закрыть окно"
              onClick={() => setDialog(null)}
            >
              <MenuGlyph name="close" />
            </button>

            {dialog === "new" ? (
              <>
                <p className="menu-dialog__kicker">Профиль странника</p>
                <h2 className="menu-dialog__title" id="menuDialogTitle">
                  Новая игра
                </h2>
                <p className="menu-dialog__lead">
                  Имя странника и сложность можно изменить позже. Новая партия
                  начнёт путь с первой главы.
                </p>
                <label className="menu-dialog__field">
                  <span>Имя странника</span>
                  <input
                    type="text"
                    value={draftName}
                    maxLength={24}
                    onChange={(event) => setDraftName(event.target.value)}
                    placeholder="Странник"
                    autoComplete="off"
                  />
                </label>
                <div
                  className="menu-dialog__options"
                  role="radiogroup"
                  aria-label="Сложность"
                >
                  {MENU_DIFFICULTIES.map((item) => {
                    const active = item.id === draftDifficulty;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        className={`menu-dialog__option ${active ? "is-active" : ""}`}
                        data-difficulty={item.id}
                        onClick={() => setDraftDifficulty(item.id)}
                      >
                        <strong>{item.name}</strong>
                        <span>{item.hint}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="menu-dialog__actions">
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => setDialog(null)}
                  >
                    Назад
                  </button>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={startNewGame}
                  >
                    Начать путь
                  </button>
                </div>
              </>
            ) : null}

            {dialog === "shop" ? (
              <>
                <p className="menu-dialog__kicker">Лавка у перекрёстка</p>
                <h2 className="menu-dialog__title" id="menuDialogTitle">
                  Магазин / Лавка
                </h2>
                <p className="menu-dialog__lead">
                  Торговец ещё не разложил товар: ассортимент из 6–9 слотов,
                  бустеры, продажа карт и «сделка с торговцем» появятся на этапе
                  4. Кошелёк уже готов.
                </p>
                <div className="menu-dialog__wallet">
                  <span>
                    <MenuGlyph name="coin" /> Золото:{" "}
                    <strong>{profile.gold}</strong>
                  </span>
                  <span>
                    <MenuGlyph name="essence" /> Эссенция:{" "}
                    <strong>{profile.essence}</strong>
                  </span>
                </div>
                <ul className="menu-dialog__teasers">
                  <li>
                    <strong>Слот торговца</strong>
                    <span>Случайная карта дня — скоро</span>
                  </li>
                  <li>
                    <strong>Набор странника</strong>
                    <span>Пять карт и редкая гарантия — скоро</span>
                  </li>
                  <li>
                    <strong>Сделка с торговцем</strong>
                    <span>Обмен двух одинаковых карт — скоро</span>
                  </li>
                </ul>
                <div className="menu-dialog__actions">
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => setDialog(null)}
                  >
                    Понятно
                  </button>
                </div>
              </>
            ) : null}

            {dialog === "news" ? (
              <>
                <p className="menu-dialog__kicker">{PATCH_TAG}</p>
                <h2 className="menu-dialog__title" id="menuDialogTitle">
                  Вестник перекрёстка
                </h2>
                <ul className="menu-dialog__news-list">
                  {MENU_NEWS.map((item) => (
                    <li key={item.title}>
                      <strong>{item.title}</strong>
                      <p>{item.text}</p>
                    </li>
                  ))}
                </ul>
                <div className="menu-dialog__actions">
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => setDialog(null)}
                  >
                    Закрыть
                  </button>
                </div>
              </>
            ) : null}

            {dialog === "exit" ? (
              <>
                <p className="menu-dialog__kicker">Выход из игры</p>
                <h2 className="menu-dialog__title" id="menuDialogTitle">
                  Выйти из игры?
                </h2>
                <p className="menu-dialog__lead">
                  В приложении игра закроется сразу. В браузере вкладку нужно
                  закрыть вручную, если она не закроется сама.
                </p>
                <div className="menu-dialog__actions">
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => setDialog(null)}
                  >
                    Остаться
                  </button>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={exitGame}
                  >
                    Выйти
                  </button>
                </div>
              </>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
