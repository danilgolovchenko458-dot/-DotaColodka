"use client";

import { useEffect } from "react";
import {
  ABILITY_INFO,
  ROW_INFO,
  SIDE_INFO,
  SPECIAL_INFO,
  cardRule,
  zoomArt,
} from "../../game/cards";
import type { CardDef } from "../../game/cards";

type Props = {
  card: CardDef;
  onPrev: () => void;
  onNext: () => void;
  onClose?: () => void;
};

const GOLD = "#c9a45c";
const CREAM = "#f4e6c8";
const MUTED = "#a8926a";
const BLOCK_TITLE = "#e2be6e";
const PANEL_BG = "#1b140d";
const MODAL_BG = "#17120c";

export function BestiarySpread({ card, onPrev, onNext, onClose }: Props) {
  const sideInfo = SIDE_INFO[card.side];
  const rowInfo = card.row ? ROW_INFO[card.row] : null;

  const isHero = card.kind === "hero";
  const ability = isHero ? ABILITY_INFO[card.ability] : null;
  const specialInfo =
    card.kind === "hero" ? null : SPECIAL_INFO[card.kind];
  const hasAbility = isHero && card.ability !== "none";

  const abilityTitle = isHero
    ? hasAbility
      ? `${ability!.icon} ${ability!.name}`
      : "БЕЗ СПОСОБНОСТИ"
    : `${specialInfo!.icon} ${specialInfo!.name}`;

  const abilityText = isHero
    ? hasAbility
      ? ability!.text
      : "Способности нет: карта просто добавляет силу в свой ряд."
    : cardRule(card);

  const rowLabel = rowInfo
    ? rowInfo.name
    : card.kind === "banner"
      ? "Любой свой ряд"
      : card.kind === "clear"
        ? "Все ряды"
        : "—";

  const art = zoomArt(card.id);
  const fallbackIcon = isHero
    ? ability?.icon || "✦"
    : specialInfo?.icon ?? "✦";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose?.();
      } else if (
        e.key === "q" ||
        e.key === "Q" ||
        e.code === "KeyQ" ||
        e.key === "ArrowLeft"
      ) {
        onPrev();
      } else if (
        e.key === "e" ||
        e.key === "E" ||
        e.code === "KeyE" ||
        e.key === "ArrowRight"
      ) {
        onNext();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onPrev, onNext, onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={card.name}
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 60,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
        background: "rgba(0, 0, 0, 0.75)",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: "relative",
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
          width: "min(94vw, 1000px)",
          height: "min(78vh, 620px)",
          background: MODAL_BG,
          border: `1px solid ${GOLD}b3`,
          borderRadius: 8,
          overflow: "hidden",
          boxShadow: "0 0 40px rgba(0, 0, 0, 0.85)",
        }}
      >
        {/* Левая половина: чистый арт без рамки */}
        <div
          style={{
            position: "relative",
            minWidth: 0,
            minHeight: 0,
            background: "#0d0a07",
            overflow: "hidden",
          }}
        >
          {art ? (
            <img
              src={art}
              alt={card.name}
              draggable={false}
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                objectFit: "cover",
                objectPosition: "center",
                userSelect: "none",
              }}
            />
          ) : (
            <div
              style={{
                display: "flex",
                height: "100%",
                width: "100%",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 16,
                padding: 32,
                textAlign: "center",
                background:
                  "linear-gradient(to bottom, #2a2115, #120e09)",
              }}
            >
              <span style={{ fontSize: 72, lineHeight: 1, color: GOLD }}>
                {fallbackIcon}
              </span>
              <span
                style={{
                  fontSize: 20,
                  fontWeight: 600,
                  color: CREAM,
                }}
              >
                {card.name}
              </span>
            </div>
          )}
          {/* Мягкий переход к правой панели */}
          <div
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              right: 0,
              width: 32,
              pointerEvents: "none",
              background:
                "linear-gradient(to left, rgba(23, 18, 12, 0.7), transparent)",
            }}
          />
        </div>

        {/* Правая половина: текст */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            minWidth: 0,
            minHeight: 0,
            overflowY: "auto",
            padding: "20px 22px",
            borderLeft: `1px solid ${GOLD}4d`,
            background: PANEL_BG,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "flex-start",
              justifyContent: "space-between",
              gap: 12,
              marginBottom: 2,
            }}
          >
            <div
              style={{
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: "0.18em",
                textTransform: "uppercase",
                color: GOLD,
              }}
            >
              КОЛЛЕКЦИЯ · {sideInfo.name.toUpperCase()}
            </div>
            {onClose ? (
              <button
                type="button"
                onClick={onClose}
                aria-label="Закрыть"
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 28,
                  height: 28,
                  flexShrink: 0,
                  borderRadius: 4,
                  border: `1px solid ${GOLD}99`,
                  background: "#251c11",
                  color: CREAM,
                  fontSize: 13,
                  cursor: "pointer",
                }}
              >
                ✕
              </button>
            ) : null}
          </div>

          <h2
            style={{
              margin: "2px 0 8px",
              fontSize: 28,
              fontWeight: 800,
              letterSpacing: "0.01em",
              color: CREAM,
            }}
          >
            {card.name}
          </h2>

          <div
            style={{
              position: "relative",
              height: 1,
              marginBottom: 14,
              background: `${GOLD}80`,
            }}
          >
            <span
              style={{
                position: "absolute",
                right: 0,
                top: -3,
                width: 7,
                height: 7,
                transform: "rotate(45deg)",
                border: `1px solid ${GOLD}`,
                background: PANEL_BG,
              }}
            />
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr 1fr",
              borderTop: `1px solid ${GOLD}40`,
              borderBottom: `1px solid ${GOLD}40`,
              padding: "10px 0",
              marginBottom: 16,
            }}
          >
            {[
              {
                label: "СИЛА",
                value: isHero ? String(card.power) : "—",
              },
              { label: "РЯД", value: rowLabel },
              { label: "СТОРОНА", value: sideInfo.name },
            ].map((stat, index) => (
              <div
                key={stat.label}
                style={{
                  paddingLeft: index === 0 ? 0 : 12,
                  paddingRight: 12,
                  borderLeft:
                    index === 0 ? "none" : `1px solid ${GOLD}33`,
                }}
              >
                <div
                  style={{
                    fontSize: 10,
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    color: MUTED,
                  }}
                >
                  {stat.label}
                </div>
                <div
                  style={{
                    marginTop: 2,
                    fontSize: 14,
                    fontWeight: 700,
                    color: CREAM,
                  }}
                >
                  {stat.value}
                </div>
              </div>
            ))}
          </div>

          <div
            style={{
              marginBottom: 16,
              border: `1px solid ${GOLD}59`,
              borderRadius: 4,
              background: "rgba(20, 15, 9, 0.8)",
              padding: "12px 14px",
            }}
          >
            <div
              style={{
                marginBottom: 4,
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                color: BLOCK_TITLE,
              }}
            >
              {abilityTitle}
            </div>
            <p
              style={{
                margin: 0,
                fontSize: 13,
                lineHeight: 1.4,
                color: "#e7dcc8",
              }}
            >
              {abilityText}
            </p>
          </div>

          <div style={{ marginBottom: 16 }}>
            <div
              style={{
                marginBottom: 6,
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                color: BLOCK_TITLE,
              }}
            >
              ЛОР
            </div>
            <p
              style={{
                margin: 0,
                fontSize: 13,
                fontStyle: "italic",
                lineHeight: 1.6,
                color: "#dfd3bd",
              }}
            >
              {card.lore}
            </p>
          </div>

          {card.tactics ? (
            <div style={{ marginBottom: 16 }}>
              <div
                style={{
                  marginBottom: 6,
                  fontSize: 11,
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  color: BLOCK_TITLE,
                }}
              >
                ТАКТИКА
              </div>
              <p
                style={{
                  margin: 0,
                  fontSize: 13,
                  lineHeight: 1.5,
                  color: "#e7dcc8",
                }}
              >
                {card.tactics}
              </p>
            </div>
          ) : null}

          {card.weakness ? (
            <div style={{ marginBottom: 16 }}>
              <div
                style={{
                  marginBottom: 6,
                  fontSize: 11,
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  color: "#d98c6a",
                }}
              >
                СЛАБОСТИ
              </div>
              <p
                style={{
                  margin: 0,
                  fontSize: 13,
                  lineHeight: 1.5,
                  color: "#e7dcc8",
                }}
              >
                {card.weakness}
              </p>
            </div>
          ) : null}

          <div
            style={{
              marginTop: "auto",
              paddingTop: 12,
              textAlign: "right",
              fontSize: 10,
              letterSpacing: "0.1em",
              textTransform: "uppercase",
              color: "#8f7d5e",
            }}
          >
            {onClose
              ? "Q / E — ЛИСТАТЬ · ESC — ЗАКРЫТЬ"
              : "Q / E — ЛИСТАТЬ"}
          </div>
        </div>
      </div>
    </div>
  );
}