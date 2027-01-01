/* Псевдо-3D ориентиры, фон и фишка героя для карты путешествий (этап 3).
   Только SVG/CSS и существующие арты героев: без растровых новинок и filter. */

import { memo, type ReactNode } from "react";
import {
  TRAVEL_WORLD_HEIGHT,
  TRAVEL_WORLD_WIDTH,
  projectTravelPoint,
  type TravelNodeInfo,
  type TravelRegionId,
} from "../../game/travel";

export type TravelLandmarkKind =
  | "tavern"
  | "forest-grove"
  | "forest-camp"
  | "forest-glade"
  | "forest-altar"
  | "forest-lair"
  | "druid-grove"
  | "city-gate"
  | "market"
  | "city-inn"
  | "city-altar"
  | "city-spires"
  | "vampire-keep"
  | "pass-camp"
  | "pass-bridge"
  | "pass-wagon"
  | "pass-altar"
  | "ruins-gate"
  | "ruins-tent"
  | "ruins-altar"
  | "ruins-boss";

export type TravelResourceKind =
  | "candles"
  | "provisions"
  | "health"
  | "vigor"
  | "clues"
  | "gold"
  | "essence"
  | "oath";

const LANDMARK_BY_NODE: Record<string, TravelLandmarkKind> = {
  tavern: "tavern",
  "forest-edge": "forest-grove",
  "forest-camp": "forest-camp",
  "forest-glade": "forest-glade",
  "forest-altar": "forest-altar",
  "forest-elite": "forest-lair",
  "forest-boss": "druid-grove",
  "city-gate": "city-gate",
  "city-market": "market",
  "city-camp": "city-inn",
  "city-altar": "city-altar",
  "city-elite": "city-spires",
  "city-boss": "vampire-keep",
  "pass-camp": "pass-camp",
  "pass-ridge": "pass-bridge",
  "pass-event": "pass-wagon",
  "pass-altar": "pass-altar",
  "ruins-gate": "ruins-gate",
  "ruins-market": "ruins-tent",
  "ruins-altar": "ruins-altar",
  "ruins-boss": "ruins-boss",
};

export function landmarkKindFor(node: TravelNodeInfo): TravelLandmarkKind {
  return LANDMARK_BY_NODE[node.id] ?? "tavern";
}

/* ---------- Примитивы ориентиров ---------- */

function Fir({
  x,
  y,
  h,
  className,
}: {
  x: number;
  y: number;
  h: number;
  className?: string;
}) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-2} y={-h * 0.18} width={4} height={h * 0.22} fill="#241810" />
      <g className={className}>
        <polygon
          points={`0,${-h} ${-h * 0.3},${-h * 0.46} ${h * 0.3},${-h * 0.46}`}
          fill="#173425"
        />
        <polygon
          points={`0,${-h * 0.78} ${-h * 0.4},${-h * 0.18} ${h * 0.4},${-h * 0.18}`}
          fill="#1e4530"
        />
        <polygon
          points={`0,${-h * 0.56} ${-h * 0.46},${-h * 0.02} ${h * 0.46},${-h * 0.02}`}
          fill="#143020"
        />
        <polygon
          points={`0,${-h} ${-h * 0.12},${-h * 0.62} ${h * 0.05},${-h * 0.66}`}
          fill="#3d6f50"
          opacity="0.45"
        />
      </g>
    </g>
  );
}

function Tent({
  x,
  y,
  s = 1,
  cloth = "#6b5738",
  trim = "#3b2e1e",
}: {
  x: number;
  y: number;
  s?: number;
  cloth?: string;
  trim?: string;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <polygon points="0,-42 -29,0 29,0" fill={cloth} />
      <polygon points="0,-42 -29,0 -7,0" fill="#000000" opacity="0.22" />
      <polygon points="0,-42 29,0 9,0" fill={trim} opacity="0.6" />
      <polygon points="0,-24 9,0 -9,0" fill="#15100b" />
      <line x1="0" y1="-43" x2="0" y2="-51" stroke="#c9a86c" strokeWidth="2" />
      <polygon points="0,-51 9,-48 0,-45" fill="#b3452f" />
    </g>
  );
}

function Flame({
  x,
  y,
  s = 1,
  color = "#f0a43a",
  core = "#ffe08a",
  className = "",
}: {
  x: number;
  y: number;
  s?: number;
  color?: string;
  core?: string;
  className?: string;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <polygon points="0,-25 8,-9 5,1 -5,1 -8,-9" fill={color} opacity="0.28" />
      <g className={`travel-flame ${className}`.trim()}>
        <polygon points="0,-22 8,-8 5,0 -5,0 -8,-8" fill={color} />
        <polygon points="0,-14 4,-5 2,0 -2,0 -4,-5" fill={core} />
      </g>
    </g>
  );
}

function Campfire({
  x,
  y,
  s = 1,
  color,
  core,
}: {
  x: number;
  y: number;
  s?: number;
  color?: string;
  core?: string;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx="0" cy="2" rx="14" ry="4" fill="#000000" opacity="0.35" />
      <path
        d="M-11 3 L11 -2 M-11 -2 L11 3"
        stroke="#3b2717"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <Flame x={0} y={-2} s={0.72} color={color} core={core} />
    </g>
  );
}

function Spire({
  x,
  y,
  w = 16,
  h = 54,
  roof = "#241b31",
  body = "#3b314e",
  lit = true,
  needle = 26,
}: {
  x: number;
  y: number;
  w?: number;
  h?: number;
  roof?: string;
  body?: string;
  lit?: boolean;
  needle?: number;
}) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-w / 2} y={-h} width={w} height={h} fill={body} />
      <rect
        x={-w / 2}
        y={-h}
        width={w * 0.36}
        height={h}
        fill="#000000"
        opacity="0.2"
      />
      <polygon
        points={`${-w / 2 - 3},${-h} 0,${-h - needle} ${w / 2 + 3},${-h}`}
        fill={roof}
      />
      <line
        x1="0"
        y1={-h - needle}
        x2="0"
        y2={-h - needle - 7}
        stroke="#c9a86c"
        strokeWidth="1.4"
      />
      {lit ? (
        <>
          <rect
            x={-2}
            y={-h + 12}
            width="4"
            height="8"
            rx="1.6"
            fill="#f0c66b"
            className="travel-window"
          />
          <rect
            x={-2}
            y={-h + 28}
            width="4"
            height="7"
            rx="1.6"
            fill="#c79a55"
            opacity="0.7"
          />
        </>
      ) : null}
    </g>
  );
}

function Column({
  x,
  y,
  h = 40,
  broken = false,
  tone = "#6f6048",
}: {
  x: number;
  y: number;
  h?: number;
  broken?: boolean;
  tone?: string;
}) {
  const top = broken ? h * 0.72 : h;
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-9} y={-4} width={18} height={5} fill="#3b3024" />
      <rect x={-6} y={-top} width={12} height={top - 4} fill={tone} />
      <rect
        x={-6}
        y={-top}
        width={4}
        height={top - 4}
        fill="#ffffff"
        opacity="0.1"
      />
      <line
        x1={-2}
        y1={-top + 4}
        x2={-2}
        y2={-6}
        stroke="#3c3125"
        strokeWidth="1"
        opacity="0.5"
      />
      <line
        x1={2}
        y1={-top + 4}
        x2={2}
        y2={-6}
        stroke="#3c3125"
        strokeWidth="1"
        opacity="0.5"
      />
      {broken ? (
        <polygon
          points={`-6,${-top} 0,${-top - 5} 2,${-top + 2} 6,${-top - 2} 6,${-top + 4} -6,${-top + 4}`}
          fill={tone}
        />
      ) : (
        <rect x={-9} y={-top - 4} width={18} height={5} fill={tone} />
      )}
    </g>
  );
}

function Banner({
  x,
  y,
  h = 22,
  color = "#a53a30",
  emblem = "#f0cf7a",
}: {
  x: number;
  y: number;
  h?: number;
  color?: string;
  emblem?: string;
}) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <line x1="0" y1="0" x2="0" y2={-h} stroke="#c9a86c" strokeWidth="1.6" />
      <polygon points={`0,${-h} 12,${-h + 4} 0,${-h + 8}`} fill={color} />
      <polygon
        points={`2,${-h + 10} 12,${-h + 7} 12,${-h + 20} 2,${-h + 16}`}
        fill={color}
        opacity="0.85"
      />
      <circle cx="7" cy={-h + 12.5} r="1.7" fill={emblem} />
    </g>
  );
}

/* ---------- Сцены ориентиров ---------- */

function TavernScene() {
  return (
    <>
      <Fir x={20} y={114} h={40} className="travel-foliage" />
      <Fir
        x={121}
        y={114}
        h={36}
        className="travel-foliage travel-foliage--late"
      />
      <g transform="translate(66 114)">
        <rect x="-48" y="-34" width="30" height="34" fill="#3d2b1b" />
        <polygon points="-52,-34 -33,-55 -14,-34" fill="#2a1c12" />
        <rect
          x="-42"
          y="-22"
          width="8"
          height="10"
          fill="#f4bf62"
          className="travel-window"
        />
        <rect x="-22" y="-48" width="56" height="48" fill="#5a3f26" />
        <rect
          x="-22"
          y="-48"
          width="56"
          height="8"
          fill="#2c1e12"
          opacity="0.55"
        />
        <path
          d="M-22 -20 H34 M-4 -48 V0 M15 -48 V0"
          stroke="#2b1d12"
          strokeWidth="2"
          opacity="0.6"
        />
        <polygon points="-28,-48 6,-82 40,-48" fill="#3b2416" />
        <polygon points="-28,-48 6,-82 6,-48" fill="#2a190f" opacity="0.55" />
        <rect x="1" y="-23" width="13" height="23" fill="#24160c" />
        <circle cx="11" cy="-11" r="1.2" fill="#f0cf7a" />
        <rect
          x="-17"
          y="-31"
          width="12"
          height="13"
          fill="#f4bf62"
          className="travel-window"
        />
        <path
          d="M-17 -24.5 H-5 M-11 -31 V-18"
          stroke="#3a2213"
          strokeWidth="1.6"
        />
        <rect
          x="17"
          y="-31"
          width="12"
          height="13"
          fill="#f4bf62"
          className="travel-window travel-window--late"
        />
        <path
          d="M17 -24.5 H29 M23 -31 V-18"
          stroke="#3a2213"
          strokeWidth="1.6"
        />
        <rect x="18" y="-78" width="9" height="26" fill="#4a3322" />
        <circle
          cx="22"
          cy="-84"
          r="4"
          fill="#d8d2c4"
          className="travel-smoke travel-smoke--1"
        />
        <circle
          cx="22"
          cy="-84"
          r="5"
          fill="#cfc9bb"
          className="travel-smoke travel-smoke--2"
        />
        <circle
          cx="22"
          cy="-84"
          r="3.4"
          fill="#e3ded2"
          className="travel-smoke travel-smoke--3"
        />
        <path d="M-41 -37 V-25" stroke="#2b1d12" strokeWidth="2" />
        <rect
          x="-51"
          y="-26"
          width="19"
          height="11"
          rx="2"
          fill="#2a1c12"
          stroke="#c9a86c"
          strokeWidth="1.4"
        />
        <circle cx="-41.5" cy="-20.5" r="2.6" fill="#e7b858" />
        <circle cx="32" cy="-36" r="5" fill="#f7c968" opacity="0.22" />
        <rect x="30.5" y="-38" width="3" height="5.5" fill="#ffe19a" />
        <rect x="42" y="-11" width="9" height="11" rx="2" fill="#4a2f1b" />
      </g>
    </>
  );
}

function ForestGroveScene() {
  return (
    <>
      <Fir x={36} y={114} h={78} className="travel-foliage" />
      <Fir
        x={64}
        y={112}
        h={54}
        className="travel-foliage travel-foliage--late"
      />
      <Fir x={102} y={114} h={82} className="travel-foliage" />
      <Fir
        x={122}
        y={115}
        h={40}
        className="travel-foliage travel-foliage--late"
      />
      <path
        d="M18 113 Q46 98 78 109 T126 112"
        stroke="#233d28"
        strokeWidth="10"
        strokeLinecap="round"
        fill="none"
        opacity="0.75"
      />
      <line
        x1="76"
        y1="108"
        x2="96"
        y2="74"
        stroke="#8a6a3b"
        strokeWidth="2.4"
      />
      <polygon points="96,74 101,77 92,92" fill="#b9a37e" />
      <circle cx="82" cy="101" r="1.8" fill="#f0a43a" className="travel-eye" />
      <circle
        cx="88"
        cy="100"
        r="1.8"
        fill="#f0a43a"
        className="travel-eye travel-eye--late"
      />
    </>
  );
}

function ForestCampScene() {
  return (
    <>
      <Fir x={22} y={114} h={46} className="travel-foliage" />
      <Fir
        x={118}
        y={114}
        h={50}
        className="travel-foliage travel-foliage--late"
      />
      <Tent x={70} y={112} s={0.95} cloth="#5d6b45" trim="#354028" />
      <Campfire x={38} y={110} s={0.9} />
      <rect x="100" y="102" width="12" height="7" rx="2" fill="#4c3520" />
    </>
  );
}

function ForestGladeScene() {
  return (
    <>
      <Fir x={20} y={110} h={38} className="travel-foliage" />
      <Fir
        x={120}
        y={112}
        h={42}
        className="travel-foliage travel-foliage--late"
      />
      <ellipse cx="70" cy="110" rx="42" ry="12" fill="#2a4a33" opacity="0.7" />
      <polygon points="36,106 44,82 54,104" fill="#6f7d6a" />
      <polygon points="86,104 96,78 108,106" fill="#5d6c5a" />
      <polygon points="56,100 70,68 84,100" fill="#7f8d78" />
      <circle
        cx="70"
        cy="86"
        r="5"
        fill="#8fe0c2"
        opacity="0.5"
        className="travel-wisp"
      />
      <circle cx="64" cy="74" r="7" fill="#8fe0c2" opacity="0.28" />
      <g className="travel-fireflies">
        <circle
          cx="40"
          cy="76"
          r="1.6"
          fill="#d9f28a"
          className="travel-firefly travel-firefly--1"
        />
        <circle
          cx="102"
          cy="70"
          r="1.6"
          fill="#d9f28a"
          className="travel-firefly travel-firefly--2"
        />
        <circle
          cx="88"
          cy="88"
          r="1.4"
          fill="#d9f28a"
          className="travel-firefly travel-firefly--3"
        />
        <circle
          cx="52"
          cy="62"
          r="1.4"
          fill="#d9f28a"
          className="travel-firefly travel-firefly--4"
        />
      </g>
    </>
  );
}

function ForestAltarScene() {
  return (
    <>
      <Fir x={24} y={114} h={52} className="travel-foliage" />
      <Fir
        x={116}
        y={114}
        h={44}
        className="travel-foliage travel-foliage--late"
      />
      <g transform="translate(70 112)">
        <path
          d="M-34 0 Q-26 -26 -12 -46 Q0 -62 12 -46 Q26 -26 34 0 Z"
          fill="#3a2b1c"
        />
        <path
          d="M-12 -46 Q0 -62 12 -46 Q4 -28 0 -6 Q-4 -28 -12 -46 Z"
          fill="#19120c"
        />
        <path
          d="M-34 0 Q-44 -16 -40 -26 M34 0 Q44 -14 40 -24"
          stroke="#4d3722"
          strokeWidth="4"
          fill="none"
          strokeLinecap="round"
        />
        <ellipse cx="0" cy="4" rx="26" ry="8" fill="#2a6b66" opacity="0.85" />
        <ellipse cx="0" cy="3" rx="15" ry="4.4" fill="#73d8c4" opacity="0.72" />
        <path
          d="M-16 -34 Q-20 -18 -12 -10 M16 -34 Q20 -18 12 -10"
          stroke="#5b7d4b"
          strokeWidth="2"
          fill="none"
          opacity="0.8"
        />
      </g>
      <g className="travel-fireflies">
        <circle
          cx="44"
          cy="82"
          r="1.5"
          fill="#b8f0d8"
          className="travel-firefly travel-firefly--2"
        />
        <circle
          cx="98"
          cy="78"
          r="1.5"
          fill="#b8f0d8"
          className="travel-firefly travel-firefly--4"
        />
      </g>
    </>
  );
}

function ForestLairScene() {
  return (
    <>
      <Fir x={30} y={114} h={86} className="travel-foliage" />
      <Fir
        x={58}
        y={113}
        h={64}
        className="travel-foliage travel-foliage--late"
      />
      <Fir x={104} y={114} h={90} className="travel-foliage" />
      <g transform="translate(78 112)">
        <ellipse cx="0" cy="-6" rx="24" ry="14" fill="#15120d" />
        <path d="M-22 0 Q0 -28 22 0 Z" fill="#2a2418" />
        <circle cx="-7" cy="-10" r="2" fill="#f2b24a" className="travel-eye" />
        <circle
          cx="7"
          cy="-10"
          r="2"
          fill="#f2b24a"
          className="travel-eye travel-eye--late"
        />
        <path
          d="M-4 -2 L-2 3 L2 -2"
          stroke="#d8c9a8"
          strokeWidth="1.6"
          fill="none"
        />
      </g>
      <path
        d="M96 110 L114 104 M98 105 L112 112"
        stroke="#d8c9a8"
        strokeWidth="2"
        opacity="0.7"
      />
    </>
  );
}

function DruidGroveScene() {
  return (
    <>
      <Fir x={18} y={114} h={46} className="travel-foliage" />
      <Fir
        x={124}
        y={114}
        h={42}
        className="travel-foliage travel-foliage--late"
      />
      <g transform="translate(70 114)">
        <path
          d="M-40 0 Q-30 -10 -8 -8 L-4 -62 Q0 -78 4 -62 L8 -8 Q30 -10 40 0 Z"
          fill="#3b2a1a"
        />
        <path
          d="M-8 -8 L-4 -62 Q0 -78 4 -62 L8 -8 Z"
          fill="#523b24"
          opacity="0.7"
        />
        <ellipse cx="0" cy="-50" rx="13" ry="9" fill="#1a120c" />
        <circle
          cx="-4"
          cy="-52"
          r="1.8"
          fill="#9be7b4"
          className="travel-eye"
        />
        <circle
          cx="4"
          cy="-52"
          r="1.8"
          fill="#9be7b4"
          className="travel-eye travel-eye--late"
        />
        <path
          d="M-22 -4 Q-28 -30 -18 -44 M22 -4 Q28 -30 18 -44"
          stroke="#6f5130"
          strokeWidth="3"
          fill="none"
          strokeLinecap="round"
        />
        <circle cx="0" cy="-80" r="22" fill="#1d4630" opacity="0.85" />
        <circle cx="-20" cy="-68" r="14" fill="#1a3f2b" opacity="0.85" />
        <circle cx="20" cy="-68" r="14" fill="#214d34" opacity="0.85" />
        <circle cx="0" cy="-78" r="9" fill="#2e5f41" opacity="0.55" />
      </g>
      <g className="travel-fireflies">
        <circle
          cx="42"
          cy="64"
          r="1.6"
          fill="#b9f2a0"
          className="travel-firefly travel-firefly--1"
        />
        <circle
          cx="102"
          cy="58"
          r="1.6"
          fill="#b9f2a0"
          className="travel-firefly travel-firefly--3"
        />
        <circle
          cx="94"
          cy="86"
          r="1.4"
          fill="#b9f2a0"
          className="travel-firefly travel-firefly--2"
        />
      </g>
    </>
  );
}

function CityGateScene() {
  return (
    <>
      <Banner x={32} y={72} h={24} color="#a53a30" />
      <Banner x={108} y={72} h={24} color="#a53a30" />
      <g transform="translate(70 114)">
        <rect x="-44" y="-42" width="24" height="42" fill="#3a3348" />
        <rect
          x="-44"
          y="-42"
          width="9"
          height="42"
          fill="#000000"
          opacity="0.18"
        />
        <rect x="20" y="-42" width="24" height="42" fill="#3a3348" />
        <rect
          x="35"
          y="-42"
          width="9"
          height="42"
          fill="#000000"
          opacity="0.18"
        />
        <rect x="-20" y="-34" width="40" height="34" fill="#2d2839" />
        <path d="M-16 0 L-16 -18 Q0 -36 16 -18 L16 0 Z" fill="#120e18" />
        <path
          d="M-16 -18 Q0 -36 16 -18"
          stroke="#6a5a86"
          strokeWidth="3"
          fill="none"
        />
        <polygon points="-46,-42 -32,-68 -18,-42" fill="#241b31" />
        <polygon points="18,-42 32,-68 46,-42" fill="#241b31" />
        <line
          x1="0"
          y1="-34"
          x2="0"
          y2="-46"
          stroke="#c9a86c"
          strokeWidth="2"
        />
        <polygon points="0,-46 10,-43 0,-40" fill="#b3452f" />
        <rect
          x="-36"
          y="-30"
          width="5"
          height="8"
          fill="#f0c66b"
          className="travel-window"
        />
        <rect
          x="31"
          y="-30"
          width="5"
          height="8"
          fill="#f0c66b"
          className="travel-window travel-window--late"
        />
        <circle cx="-12" cy="-22" r="4" fill="#f0a43a" opacity="0.35" />
        <rect x="-14" y="-27" width="4" height="7" fill="#f4c15a" />
      </g>
    </>
  );
}

function MarketScene() {
  return (
    <>
      <g transform="translate(42 110)">
        <rect x="-24" y="-30" width="48" height="30" fill="#33283f" />
        <polygon points="-30,-30 0,-44 30,-30" fill="#6a4b86" />
        <polygon points="-30,-30 -10,-30 0,-44" fill="#c9a86c" opacity="0.6" />
        <rect x="-20" y="-24" width="40" height="7" fill="#241b31" />
        <circle cx="-14" cy="-8" r="4" fill="#d98f4a" />
        <circle cx="-3" cy="-7" r="4" fill="#a8553c" />
        <rect x="8" y="-12" width="9" height="10" rx="2" fill="#4b7a5a" />
        <line
          x1="-22"
          y1="-44"
          x2="-22"
          y2="-34"
          stroke="#c9a86c"
          strokeWidth="2"
        />
        <circle
          cx="-22"
          cy="-33"
          r="3"
          fill="#ffd77a"
          className="travel-window"
        />
      </g>
      <g transform="translate(98 112)">
        <rect x="-22" y="-26" width="44" height="26" fill="#2c2437" />
        <polygon points="-28,-26 0,-40 28,-26" fill="#4b3a66" />
        <polygon points="-28,-26 -6,-26 0,-40" fill="#b98a4a" opacity="0.6" />
        <rect x="-16" y="-18" width="14" height="10" rx="2" fill="#3f2c1b" />
        <rect x="4" y="-16" width="10" height="9" rx="2" fill="#5a3a20" />
        <line
          x1="20"
          y1="-40"
          x2="20"
          y2="-30"
          stroke="#c9a86c"
          strokeWidth="2"
        />
        <circle
          cx="20"
          cy="-29"
          r="3"
          fill="#ffd77a"
          className="travel-window travel-window--late"
        />
      </g>
      <rect x="64" y="104" width="10" height="8" rx="2" fill="#4a3220" />
    </>
  );
}

function CityInnScene() {
  return (
    <>
      <g transform="translate(60 114)">
        <rect x="-26" y="-54" width="52" height="54" fill="#453953" />
        <rect
          x="-26"
          y="-54"
          width="52"
          height="7"
          fill="#2a2135"
          opacity="0.6"
        />
        <path
          d="M-26 -30 H26 M-26 -10 H26 M-9 -54 V-30 M9 -30 V-10"
          stroke="#261d31"
          strokeWidth="2"
        />
        <polygon points="-32,-54 0,-82 32,-54" fill="#2c213a" />
        <polygon points="-32,-54 0,-82 0,-54" fill="#1d1528" opacity="0.55" />
        <rect x="-12" y="-18" width="11" height="18" fill="#1c130d" />
        <rect
          x="10"
          y="-34"
          width="10"
          height="12"
          fill="#f0c66b"
          className="travel-window"
        />
        <rect
          x="-20"
          y="-34"
          width="10"
          height="12"
          fill="#f0c66b"
          className="travel-window travel-window--late"
        />
        <rect x="8" y="-78" width="8" height="22" fill="#3f3249" />
        <circle
          cx="12"
          cy="-84"
          r="3.6"
          fill="#d8d2c4"
          className="travel-smoke travel-smoke--1"
        />
        <circle
          cx="12"
          cy="-84"
          r="4.4"
          fill="#cfc9bb"
          className="travel-smoke travel-smoke--2"
        />
        <circle
          cx="12"
          cy="-84"
          r="3"
          fill="#e3ded2"
          className="travel-smoke travel-smoke--3"
        />
        <line
          x1="32"
          y1="-36"
          x2="32"
          y2="-48"
          stroke="#c9a86c"
          strokeWidth="2"
        />
        <rect
          x="26"
          y="-52"
          width="12"
          height="9"
          rx="2"
          fill="#2a1c12"
          stroke="#c9a86c"
          strokeWidth="1.2"
        />
      </g>
      <Fir x={122} y={114} h={36} className="travel-foliage" />
    </>
  );
}

function CityAltarScene() {
  return (
    <>
      <g transform="translate(70 114)">
        <path
          d="M-34 0 L-34 -30 Q-34 -52 0 -74 Q34 -52 34 -30 L34 0 Z"
          fill="#2c2438"
        />
        <path
          d="M-24 0 L-24 -28 Q-24 -44 0 -62 Q24 -44 24 -28 L24 0 Z"
          fill="#160f1d"
        />
        <path
          d="M-12 0 L-12 -26 Q-12 -38 0 -48 Q12 -38 12 -26 L12 0 Z"
          fill="#7a2a33"
          opacity="0.8"
        />
        <rect x="-28" y="-4" width="56" height="6" fill="#4b3e60" />
        <rect x="-20" y="-10" width="12" height="8" fill="#3b314e" />
        <rect x="8" y="-10" width="12" height="8" fill="#3b314e" />
        <circle cx="-26" cy="-22" r="6" fill="#f0a43a" opacity="0.22" />
        <circle cx="26" cy="-22" r="6" fill="#f0a43a" opacity="0.22" />
        <Campfire x={0} y={4} s={0.95} color="#f08a3a" core="#ffd27a" />
      </g>
    </>
  );
}

function CitySpiresScene() {
  return (
    <>
      <g transform="translate(70 114)">
        <rect x="-38" y="-34" width="76" height="34" fill="#2f2740" />
        <polygon points="-40,-34 -26,-46 -12,-34" fill="#241b31" />
        <polygon points="12,-34 26,-46 40,-34" fill="#241b31" />
        <Spire x={-28} y={-32} w={14} h={46} needle={30} body="#3b314e" />
        <Spire x={28} y={-32} w={14} h={40} needle={26} body="#352b47" />
        <Spire x={0} y={-34} w={18} h={58} needle={34} body="#40345a" />
        <circle cx="0" cy="-22" r="9" fill="#7b2e45" />
        <circle
          cx="0"
          cy="-22"
          r="6.4"
          fill="#e0a85a"
          opacity="0.85"
          className="travel-window"
        />
        <path
          d="M0 -28 V-16 M-6 -22 H6 M-4 -27 L4 -17 M4 -27 L-4 -17"
          stroke="#3a1d2c"
          strokeWidth="1.3"
        />
        <rect
          x="-22"
          y="-18"
          width="5"
          height="9"
          fill="#f0c66b"
          className="travel-window travel-window--late"
        />
        <rect
          x="17"
          y="-18"
          width="5"
          height="9"
          fill="#c79a55"
          opacity="0.7"
        />
      </g>
    </>
  );
}

function VampireKeepScene() {
  return (
    <>
      <g transform="translate(70 114)">
        <path
          d="M-46 0 L-46 -44 L-30 -48 L-26 -68 L-14 -58 L-8 -92 L0 -112 L8 -92 L14 -58 L26 -68 L30 -48 L46 -44 L46 0 Z"
          fill="#2a2038"
        />
        <path
          d="M-46 0 L-46 -44 L-30 -48 L-26 -68 L-14 -58 L-8 -92 L0 -112 L8 -92 L14 -58 L26 -68 L30 -48 L46 -44 L46 0 Z"
          fill="#000000"
          opacity="0.12"
        />
        <polygon points="-8,-92 0,-112 8,-92" fill="#1c1528" />
        <path d="M-16 0 L-16 -20 Q0 -38 16 -20 L16 0 Z" fill="#120c19" />
        <rect x="-5" y="-42" width="10" height="16" rx="5" fill="#a63a46" />
        <rect
          x="-3"
          y="-39"
          width="6"
          height="10"
          rx="3"
          fill="#f08a7a"
          className="travel-window"
        />
        <rect
          x="-38"
          y="-36"
          width="5"
          height="9"
          fill="#d05a54"
          className="travel-window travel-window--late"
        />
        <rect
          x="33"
          y="-36"
          width="5"
          height="9"
          fill="#d05a54"
          className="travel-window travel-window--late"
        />
        <line
          x1="0"
          y1="-112"
          x2="0"
          y2="-124"
          stroke="#c9a86c"
          strokeWidth="1.6"
        />
        <polygon points="0,-124 12,-120 0,-116" fill="#8f2f3a" />
        <circle cx="0" cy="-52" r="12" fill="#d05a54" opacity="0.12" />
      </g>
      <g className="travel-fireflies">
        <circle
          cx="34"
          cy="64"
          r="1.5"
          fill="#e09a8a"
          className="travel-firefly travel-firefly--2"
        />
        <circle
          cx="108"
          cy="72"
          r="1.5"
          fill="#e09a8a"
          className="travel-firefly travel-firefly--4"
        />
      </g>
    </>
  );
}

function PassCampScene() {
  return (
    <>
      <polygon points="24,114 42,88 60,114" fill="#5d6c7c" />
      <polygon points="42,88 48,98 44,99 40,93 35,99 31,98" fill="#e2e9ef" />
      <Fir x={112} y={114} h={44} className="travel-foliage" />
      <Tent x={76} y={112} s={0.92} cloth="#77664c" trim="#443a2b" />
      <Campfire x={44} y={110} s={0.86} color="#ffa63a" core="#ffe6a6" />
      <polygon points="96,114 112,96 128,114" fill="#51606f" />
      <polygon
        points="112,96 118,105 113,106 110,101 105,106 102,105"
        fill="#e2e9ef"
      />
    </>
  );
}

function PassBridgeScene() {
  return (
    <>
      <polygon points="16,112 42,62 68,112" fill="#5b6b7d" />
      <polygon points="42,62 54,84 47,86 42,76 34,86 28,84" fill="#e6edf3" />
      <polygon points="92,112 116,70 140,112" fill="#4d5d6f" />
      <polygon
        points="116,70 126,88 120,90 116,82 109,90 104,88"
        fill="#e6edf3"
      />
      <path
        d="M28 112 Q70 82 112 112"
        stroke="#8b7b62"
        strokeWidth="6"
        fill="none"
      />
      <path
        d="M32 100 Q70 74 108 100"
        stroke="#c9a86c"
        strokeWidth="2"
        fill="none"
        strokeDasharray="5 4"
      />
      <path
        d="M52 82 V94 M70 76 V88 M88 82 V94"
        stroke="#8b7b62"
        strokeWidth="2.4"
      />
      <path
        d="M20 114 H126"
        stroke="#e2e9ef"
        strokeWidth="2"
        opacity="0.3"
        strokeDasharray="4 6"
      />
    </>
  );
}

function PassWagonScene() {
  return (
    <>
      <polygon points="88,114 108,86 128,114" fill="#5f6f80" />
      <polygon
        points="108,86 114,96 109,98 106,92 100,98 97,96"
        fill="#e6edf3"
      />
      <g transform="translate(58 108)">
        <rect x="-34" y="-26" width="68" height="22" rx="3" fill="#4a3423" />
        <path d="M-34 -26 Q-34 -48 0 -50 Q34 -48 34 -26 Z" fill="#c9b58e" />
        <path
          d="M-20 -46 Q-24 -34 -24 -26 M0 -50 V-26 M20 -46 Q24 -34 24 -26"
          stroke="#8b7554"
          strokeWidth="2"
          fill="none"
        />
        <circle cx="-22" cy="0" r="9" fill="#2c1d12" />
        <circle cx="-22" cy="0" r="4" fill="#8b714a" />
        <circle cx="22" cy="0" r="9" fill="#2c1d12" />
        <circle cx="22" cy="0" r="4" fill="#8b714a" />
        <line
          x1="34"
          y1="-22"
          x2="46"
          y2="-22"
          stroke="#c9a86c"
          strokeWidth="2.4"
        />
        <line
          x1="-38"
          y1="-24"
          x2="-38"
          y2="-54"
          stroke="#c9a86c"
          strokeWidth="2"
        />
        <polygon points="-38,-54 -26,-50 -38,-46" fill="#b3452f" />
        <rect x="-30" y="10" width="16" height="10" rx="2" fill="#5a3d24" />
        <rect x="14" y="12" width="18" height="9" rx="2" fill="#4c3320" />
      </g>
      <g className="travel-fireflies">
        <circle
          cx="34"
          cy="72"
          r="1.4"
          fill="#cfe4f2"
          className="travel-firefly travel-firefly--1"
        />
        <circle
          cx="108"
          cy="66"
          r="1.4"
          fill="#cfe4f2"
          className="travel-firefly travel-firefly--3"
        />
      </g>
    </>
  );
}

function PassAltarScene() {
  return (
    <>
      <polygon points="12,114 56,54 100,114" fill="#55657a" />
      <polygon points="56,54 70,78 62,80 56,68 46,80 40,78" fill="#e6edf3" />
      <polygon points="84,114 112,74 140,114" fill="#49586b" />
      <polygon
        points="112,74 122,92 116,94 112,86 105,94 100,92"
        fill="#e6edf3"
      />
      <g transform="translate(78 106)">
        <polygon points="-14,6 0,-50 14,6" fill="#6b7787" />
        <polygon points="-14,6 0,-50 -2,6" fill="#000000" opacity="0.16" />
        <path
          d="M-5 -12 L0 -18 L5 -12 M-5 -24 L0 -30 L5 -24 M0 -38 V-8"
          stroke="#8fe0e6"
          strokeWidth="2"
          fill="none"
          className="travel-rune"
        />
        <ellipse cx="0" cy="6" rx="18" ry="4" fill="#8fe0e6" opacity="0.2" />
      </g>
      <path
        d="M20 86 Q30 82 38 86 M104 96 Q114 92 122 96"
        stroke="#dfe9f2"
        strokeWidth="1.6"
        fill="none"
        opacity="0.45"
      />
    </>
  );
}

function RuinsGateScene() {
  return (
    <>
      <Column x={28} y={114} h={58} tone="#786348" />
      <Column x={112} y={114} h={44} broken tone="#6c5940" />
      <g transform="translate(70 114)">
        <path
          d="M-32 0 L-32 -34 Q-32 -56 0 -68 Q32 -56 32 -34 L32 0 L20 0 L20 -32 Q20 -48 0 -56 Q-20 -48 -20 -32 L-20 0 Z"
          fill="#6d5a41"
        />
        <path
          d="M-32 0 L-32 -34 Q-32 -56 0 -68 Q0 -58 -4 -48 L-8 0 Z"
          fill="#8a7354"
          opacity="0.5"
        />
        <polygon points="24,0 44,-8 56,2 30,8" fill="#4c3f2f" />
        <polygon points="-56,2 -38,-6 -26,4 -46,9" fill="#463a2b" />
      </g>
      <path
        d="M48 112 L62 104 M86 108 L98 114"
        stroke="#3a2f23"
        strokeWidth="2"
      />
    </>
  );
}

function RuinsTentScene() {
  return (
    <>
      <Column x={118} y={114} h={38} broken tone="#6a573f" />
      <g transform="translate(62 112)">
        <polygon points="0,-44 -34,0 34,0" fill="#5e4a37" />
        <polygon points="0,-44 -34,0 -10,0" fill="#000000" opacity="0.2" />
        <polygon points="0,-44 34,0 12,0" fill="#3e3022" opacity="0.65" />
        <polygon points="0,-26 10,0 -10,0" fill="#17110b" />
        <path
          d="M-18 -14 L-6 -30 M8 -12 L18 -26"
          stroke="#8e7652"
          strokeWidth="1.5"
        />
        <line
          x1="0"
          y1="-44"
          x2="0"
          y2="-54"
          stroke="#c9a86c"
          strokeWidth="2"
        />
        <circle
          cx="0"
          cy="-55"
          r="3.4"
          fill="#ffd77a"
          className="travel-window"
        />
      </g>
      <rect x="94" y="102" width="14" height="10" rx="2" fill="#4a3421" />
      <rect x="93" y="99" width="16" height="4" rx="1.5" fill="#6b4f2e" />
      <circle cx="101" cy="106" r="1.5" fill="#f0cf7a" />
      <g className="travel-fireflies">
        <circle
          cx="32"
          cy="78"
          r="1.4"
          fill="#a9e3b5"
          className="travel-firefly travel-firefly--2"
        />
        <circle
          cx="116"
          cy="72"
          r="1.4"
          fill="#a9e3b5"
          className="travel-firefly travel-firefly--4"
        />
      </g>
    </>
  );
}

function RuinsAltarScene() {
  return (
    <>
      <Column x={24} y={114} h={48} broken tone="#715c42" />
      <Column x={118} y={114} h={64} tone="#715c42" />
      <g transform="translate(70 114)">
        <polygon points="-28,-6 -20,-30 20,-30 28,-6" fill="#5d4a36" />
        <rect x="-16" y="-42" width="32" height="12" fill="#776048" />
        <polygon points="-16,-42 0,-54 16,-42" fill="#8b7253" />
        <path
          d="M-12 -42 L-6 -34 M8 -42 L2 -34"
          stroke="#2a2017"
          strokeWidth="1.6"
        />
        <ellipse cx="0" cy="-46" rx="12" ry="4" fill="#2f5a42" opacity="0.6" />
        <Flame x={0} y={-46} s={0.9} color="#5fc487" core="#c6f5d2" />
        <circle cx="0" cy="-58" r="9" fill="#5fc487" opacity="0.18" />
      </g>
    </>
  );
}

function RuinsBossScene() {
  return (
    <>
      <Column x={20} y={114} h={62} broken tone="#67533d" />
      <Column x={122} y={114} h={70} tone="#67533d" />
      <g transform="translate(70 114)">
        <path
          d="M-44 0 L-44 -44 Q-44 -84 0 -104 Q44 -84 44 -44 L44 0 L30 0 L30 -44 Q30 -72 0 -86 Q-30 -72 -30 -44 L-30 0 Z"
          fill="#3c3147"
        />
        <path
          d="M-44 0 L-44 -44 Q-44 -84 0 -104 L-36 -70 L-36 0 Z"
          fill="#000000"
          opacity="0.2"
        />
        <ellipse
          cx="0"
          cy="-36"
          rx="22"
          ry="24"
          fill="#5fc487"
          opacity="0.16"
        />
        <path
          d="M0 -66 Q14 -52 14 -30 Q14 -12 0 -8 Q-14 -12 -14 -30 Q-14 -52 0 -66 Z"
          fill="#8a6a3f"
          opacity="0.9"
        />
        <path
          d="M-12 -44 L0 -66 L12 -44 L4 -40 L0 -52 L-4 -40 Z"
          fill="#1d1626"
        />
        <path
          d="M-22 -20 Q0 -28 22 -20"
          stroke="#c9a86c"
          strokeWidth="2"
          fill="none"
        />
        <circle cx="-7" cy="-36" r="2" fill="#8fe0a6" className="travel-eye" />
        <circle
          cx="7"
          cy="-36"
          r="2"
          fill="#8fe0a6"
          className="travel-eye travel-eye--late"
        />
        <polygon points="-38,0 -30,-10 -22,0" fill="#4f3c65" />
        <polygon points="22,0 30,-10 38,0" fill="#4f3c65" />
        <rect x="-8" y="-8" width="16" height="8" rx="2" fill="#5b4126" />
        <circle cx="0" cy="-5" r="1.8" fill="#f0cf7a" />
      </g>
    </>
  );
}

function sceneForKind(kind: TravelLandmarkKind): ReactNode {
  switch (kind) {
    case "tavern":
      return <TavernScene />;
    case "forest-grove":
      return <ForestGroveScene />;
    case "forest-camp":
      return <ForestCampScene />;
    case "forest-glade":
      return <ForestGladeScene />;
    case "forest-altar":
      return <ForestAltarScene />;
    case "forest-lair":
      return <ForestLairScene />;
    case "druid-grove":
      return <DruidGroveScene />;
    case "city-gate":
      return <CityGateScene />;
    case "market":
      return <MarketScene />;
    case "city-inn":
      return <CityInnScene />;
    case "city-altar":
      return <CityAltarScene />;
    case "city-spires":
      return <CitySpiresScene />;
    case "vampire-keep":
      return <VampireKeepScene />;
    case "pass-camp":
      return <PassCampScene />;
    case "pass-bridge":
      return <PassBridgeScene />;
    case "pass-wagon":
      return <PassWagonScene />;
    case "pass-altar":
      return <PassAltarScene />;
    case "ruins-gate":
      return <RuinsGateScene />;
    case "ruins-tent":
      return <RuinsTentScene />;
    case "ruins-altar":
      return <RuinsAltarScene />;
    case "ruins-boss":
      return <RuinsBossScene />;
  }
}

export const TravelLandmark = memo(function TravelLandmark({
  node,
}: {
  node: TravelNodeInfo;
}) {
  const kind = landmarkKindFor(node);
  return (
    <svg
      className={`travel-landmark travel-landmark--${kind}`}
      viewBox="0 0 140 130"
      aria-hidden="true"
      focusable="false"
    >
      <ellipse
        className="travel-landmark__shadow"
        cx="70"
        cy="116"
        rx="48"
        ry="9"
      />
      <g className="travel-landmark__art">{sceneForKind(kind)}</g>
    </svg>
  );
});

/* ---------- Фишка героя ---------- */

export const TravelHeroToken = memo(function TravelHeroToken() {
  return (
    <svg
      className="travel-hero-token"
      viewBox="0 0 90 120"
      aria-hidden="true"
      focusable="false"
    >
      <ellipse cx="45" cy="112" rx="30" ry="7" fill="#000000" opacity="0.42" />
      {/* конь */}
      <g className="travel-hero-token__horse">
        <path
          d="M22 78 Q14 66 24 58 Q34 52 44 56 L58 44 Q66 36 74 42 L80 54 Q72 56 66 62 Q72 76 68 94 L74 106 L66 108 L60 94 Q52 98 42 94 L36 104 L28 102 L34 86 Q26 84 22 78 Z"
          fill="#4a3220"
        />
        <path d="M74 42 Q82 38 86 46 L82 56 Q76 54 72 48 Z" fill="#5a3d27" />
        <path
          d="M64 48 Q58 60 56 70"
          stroke="#2a1b10"
          strokeWidth="3"
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M30 86 L24 104 M40 90 L34 104 M60 92 L62 106 M68 88 L72 104"
          stroke="#3a2718"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M20 74 Q10 80 8 92"
          stroke="#2a1b10"
          strokeWidth="3"
          fill="none"
          strokeLinecap="round"
        />
      </g>
      {/* всадник в плаще */}
      <g className="travel-hero-token__rider">
        <path
          d="M40 72 Q34 50 44 34 Q52 24 62 32 Q70 40 66 56 L68 76 Q54 82 40 72 Z"
          fill="#1f4a45"
        />
        <path
          d="M44 68 Q38 48 48 36 Q56 28 62 34 Q50 40 50 58 L52 72 Z"
          fill="#2d6a60"
          opacity="0.8"
        />
        <path
          d="M46 36 Q52 20 64 30 Q68 38 62 44 Q54 38 46 36 Z"
          fill="#173934"
        />
        <circle cx="56" cy="34" r="4.4" fill="#d9b891" />
        <path
          d="M52 32 Q56 28 62 32"
          stroke="#173934"
          strokeWidth="3"
          fill="none"
        />
        {/* фонарь */}
        <g className="travel-hero-token__lantern">
          <line
            x1="37"
            y1="56"
            x2="29"
            y2="58"
            stroke="#c9a86c"
            strokeWidth="2"
          />
          <circle cx="26" cy="64" r="9" fill="#ffcf6e" opacity="0.22" />
          <rect x="22" y="59" width="8" height="10" rx="2" fill="#ffe19a" />
          <rect x="21" y="57" width="10" height="3" rx="1" fill="#8b6b3a" />
        </g>
        {/* древко с флажком */}
        <line
          x1="68"
          y1="64"
          x2="82"
          y2="22"
          stroke="#c9a86c"
          strokeWidth="2.2"
        />
        <polygon points="82,22 68,20 76,32" fill="#b8742f" />
        <circle cx="68" cy="64" r="2.4" fill="#f0cf7a" />
      </g>
    </svg>
  );
});

/* ---------- Ресурсные иконки HUD ---------- */

export function TravelResourceIcon({ kind }: { kind: TravelResourceKind }) {
  let content: ReactNode;
  switch (kind) {
    case "candles":
      content = (
        <>
          <rect x="9" y="10" width="6" height="11" rx="1" fill="#e8d6a8" />
          <path d="M12 10 Q9 7 12 4 Q15 7 12 10 Z" fill="#f6b24a" />
          <path d="M7 21 H17" stroke="#c9a86c" strokeWidth="1.6" />
        </>
      );
      break;
    case "provisions":
      content = (
        <>
          <path
            d="M5 12 Q7 6 13 8 Q19 6 20 12 Q19 19 12 20 Q6 18 5 12 Z"
            fill="#9b5c3a"
          />
          <path
            d="M15 11 Q18 13 17 17"
            stroke="#e6d3a8"
            strokeWidth="1.6"
            fill="none"
          />
          <line
            x1="15"
            y1="18"
            x2="20"
            y2="21"
            stroke="#e6d3a8"
            strokeWidth="2"
          />
        </>
      );
      break;
    case "health":
      content = (
        <>
          <path
            d="M12 20 Q4 14 4 9 Q4 5 8 5 Q10 5 12 8 Q14 5 16 5 Q20 5 20 9 Q20 14 12 20 Z"
            fill="#c64b45"
          />
          <path
            d="M8 10 Q10 8 11 10"
            stroke="#f3b0a4"
            strokeWidth="1.4"
            fill="none"
          />
        </>
      );
      break;
    case "vigor":
      content = (
        <>
          <polygon points="13,3 6,13 11,13 9,21 18,10 13,10" fill="#e9c25c" />
        </>
      );
      break;
    case "clues":
      content = (
        <>
          <circle
            cx="10.5"
            cy="10.5"
            r="6"
            fill="none"
            stroke="#c9d6e4"
            strokeWidth="2"
          />
          <line
            x1="15"
            y1="15"
            x2="20.5"
            y2="20.5"
            stroke="#c9a86c"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M8 10 Q10.5 7.6 13 10"
            stroke="#8fb3d9"
            strokeWidth="1.4"
            fill="none"
          />
        </>
      );
      break;
    case "gold":
      content = (
        <>
          <circle cx="12" cy="12" r="8" fill="#c9973c" />
          <circle cx="12" cy="12" r="5.4" fill="#f0cf7a" />
          <path
            d="M12 8.6 V15.4 M9.8 10.4 H14.2 M9.8 13.6 H14.2"
            stroke="#6b4a1a"
            strokeWidth="1.4"
          />
        </>
      );
      break;
    case "essence":
      content = (
        <>
          <path
            d="M10 3 H14 V8 L18 15 Q18 20 12 20 Q6 20 6 15 L10 8 Z"
            fill="#7bc49a"
          />
          <path
            d="M9 15 Q12 13 15 15"
            stroke="#d7f5df"
            strokeWidth="1.4"
            fill="none"
          />
          <ellipse cx="12" cy="17.6" rx="3.6" ry="1.4" fill="#3c7a57" />
        </>
      );
      break;
    case "oath":
      content = (
        <>
          <path
            d="M12 3 L14.8 8.2 L20 9.4 L16 13.4 L16.8 19 L12 16.2 L7.2 19 L8 13.4 L4 9.4 L9.2 8.2 Z"
            fill="#b93f3f"
          />
          <circle cx="12" cy="11.2" r="2.2" fill="#f3c4b8" />
        </>
      );
      break;
  }
  return (
    <svg
      className={`travel-res-icon travel-res-icon--${kind}`}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      {content}
    </svg>
  );
}

/* ---------- Земля, биомы, граница Ковена и Кланов, декор ---------- */

type Point = { x: number; y: number };

/** Бюджет одновременных частиц земли (мгла, светлячки, угли, снег, пыль). */
export const PARTICLE_BUDGET = 48;

/** Органичный замкнутый контур биома: замкнутый сплайн Катмулла — Рома. */
function organicBlobPath(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  seed = 1,
  lobes = 10,
): string {
  const points: Point[] = [];
  for (let i = 0; i < lobes; i += 1) {
    const angle = (i / lobes) * Math.PI * 2;
    const wobble =
      1 +
      Math.sin(angle * 3 + seed * 1.7) * 0.11 +
      Math.cos(angle * 2 - seed * 0.9) * 0.07;
    points.push({
      x: cx + Math.cos(angle) * rx * wobble,
      y: cy + Math.sin(angle) * ry * wobble,
    });
  }
  const fixed = (value: number) => value.toFixed(1);
  const count = points.length;
  let d = `M${fixed(points[0].x)} ${fixed(points[0].y)}`;
  for (let i = 0; i < count; i += 1) {
    const p0 = points[(i - 1 + count) % count];
    const p1 = points[i];
    const p2 = points[(i + 1) % count];
    const p3 = points[(i + 2) % count];
    d += ` C${fixed(p1.x + (p2.x - p0.x) / 6)} ${fixed(p1.y + (p2.y - p0.y) / 6)} ${fixed(p2.x - (p3.x - p1.x) / 6)} ${fixed(p2.y - (p3.y - p1.y) / 6)} ${fixed(p2.x)} ${fixed(p2.y)}`;
  }
  return `${d} Z`;
}

function GroundSignpost({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <line x1="0" y1="0" x2="0" y2="-26" stroke="#6b4d2e" strokeWidth="3" />
      <polygon points="-13,-24 8,-24 13,-19 8,-14 -13,-14" fill="#a8875a" />
      <polygon points="-2,-13 14,-13 18,-8 14,-3 -2,-3" fill="#8b6a41" />
      <circle cx="0" cy="-29" r="3" fill="#ffcf6e" className="travel-window" />
      <circle cx="0" cy="-29" r="7" fill="#ffcf6e" opacity="0.16" />
    </g>
  );
}

function GroundFire({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx="0" cy="3" rx="16" ry="5" fill="#ffb14a" opacity="0.14" />
      <ellipse cx="0" cy="2" rx="9" ry="3" fill="#000000" opacity="0.35" />
      <path
        d="M-9 2 L9 -2 M-9 -2 L9 2"
        stroke="#3b2717"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <Flame x={0} y={-1} s={0.62} />
    </g>
  );
}

function GroundChest({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx="0" cy="6" rx="13" ry="4" fill="#000000" opacity="0.35" />
      <rect x="-11" y="-5" width="22" height="11" rx="2" fill="#5d3d21" />
      <path d="M-11 -5 Q0 -14 11 -5 Z" fill="#7a522c" />
      <rect
        x="-11"
        y="-5"
        width="22"
        height="3"
        fill="#c9a86c"
        opacity="0.65"
      />
      <rect x="-2" y="-5" width="4" height="6" rx="1" fill="#f0cf7a" />
    </g>
  );
}

function GroundStatue({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx="0" cy="4" rx="13" ry="4" fill="#000000" opacity="0.35" />
      <rect x="-9" y="-4" width="18" height="8" fill="#5a5145" />
      <rect x="-6" y="-32" width="12" height="28" fill="#7d7466" />
      <path d="M-8 -30 Q0 -42 8 -30 Z" fill="#8b8274" />
      <path
        d="M-9 -24 L-14 -38 M9 -24 L14 -38"
        stroke="#9a9080"
        strokeWidth="2"
      />
      <path d="M0 -24 V-6" stroke="#51483d" strokeWidth="1.4" />
    </g>
  );
}

function GroundGraves({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx="0" cy="4" rx="20" ry="5" fill="#000000" opacity="0.3" />
      <path
        d="M-14 2 V-12 Q-14 -17 -10 -17 Q-6 -17 -6 -12 V2 Z"
        fill="#6c655b"
      />
      <path d="M-11 -11 H-9 M-11 -7 H-9" stroke="#2f2a24" strokeWidth="1.4" />
      <path d="M2 2 V-8 Q2 -12 5 -12 Q8 -12 8 -8 V2 Z" fill="#57514a" />
      <path d="M14 2 V-16 M10 -11 H18" stroke="#5f5850" strokeWidth="2.4" />
    </g>
  );
}

function GroundGhost({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g className="travel-ghost">
        <path
          d="M0 -26 Q12 -26 12 -12 L12 6 Q8 2 5 6 Q2 2 0 6 Q-2 2 -5 6 Q-8 2 -12 6 L-12 -12 Q-12 -26 0 -26 Z"
          fill="#bfe3df"
          opacity="0.55"
        />
        <circle cx="-4" cy="-14" r="1.8" fill="#10201f" />
        <circle cx="4" cy="-14" r="1.8" fill="#10201f" />
      </g>
    </g>
  );
}

function GroundHill({
  x,
  y,
  rx,
  ry,
  tone = "#2a3a26",
}: {
  x: number;
  y: number;
  rx: number;
  ry: number;
  tone?: string;
}) {
  return (
    <g transform={`translate(${x} ${y})`} className="travel-hill">
      <ellipse
        cx="0"
        cy={ry * 0.36}
        rx={rx}
        ry={ry * 0.7}
        fill="#000000"
        opacity="0.16"
      />
      <ellipse cx="0" cy="0" rx={rx} ry={ry} fill={tone} opacity="0.72" />
      <path
        d={`M${(-rx * 0.86).toFixed(1)} ${(ry * 0.12).toFixed(1)} Q0 ${(-ry * 1.25).toFixed(1)} ${(rx * 0.86).toFixed(1)} ${(ry * 0.12).toFixed(1)}`}
        fill="none"
        stroke="#efe2bb"
        strokeWidth="1.4"
        opacity="0.16"
      />
      <ellipse
        cx={rx * 0.22}
        cy={ry * 0.34}
        rx={rx * 0.62}
        ry={ry * 0.4}
        fill="#000000"
        opacity="0.18"
      />
    </g>
  );
}

function GroundMossStone({
  x,
  y,
  s = 1,
}: {
  x: number;
  y: number;
  s?: number;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx="0" cy="5" rx="15" ry="4.5" fill="#000000" opacity="0.34" />
      <polygon points="-13,3 -10,-7 2,-11 12,-5 14,3" fill="#4b4d46" />
      <polygon points="-10,-7 2,-11 4,-2 -9,-1" fill="#66695c" />
      <polygon points="-8,-6 -3,-8 0,-4 -6,-3" fill="#5b8a4a" opacity="0.85" />
      <polygon points="4,-4 10,-5 8,-1 3,-1" fill="#4c7a41" opacity="0.7" />
      <polygon points="12,-5 14,3 6,4 7,-2" fill="#35362f" />
    </g>
  );
}

function GroundReeds({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g
      transform={`translate(${x} ${y}) scale(${s})`}
      stroke="#7e9a5c"
      strokeWidth="1.6"
      fill="none"
      opacity="0.7"
      strokeLinecap="round"
    >
      <path d="M-9 2 Q-10 -8 -6 -15 M-3 3 Q-4 -7 0 -16 M3 3 Q4 -6 8 -13 M9 2 Q10 -5 13 -10" />
      <ellipse cx="-6" cy="-16" rx="1.8" ry="4" fill="#a98352" stroke="none" />
      <ellipse cx="0" cy="-17" rx="1.8" ry="4" fill="#a98352" stroke="none" />
    </g>
  );
}

function GroundBrokenColumn({
  x,
  y,
  s = 1,
  tilt = 0,
}: {
  x: number;
  y: number;
  s?: number;
  tilt?: number;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx="0" cy="6" rx="18" ry="5" fill="#000000" opacity="0.32" />
      <rect x="-14" y="-4" width="28" height="8" rx="2" fill="#5a5145" />
      <g transform={`rotate(${tilt} 0 0)`}>
        <rect x="-9" y="-34" width="18" height="30" fill="#7c705f" />
        <rect
          x="-9"
          y="-34"
          width="6"
          height="30"
          fill="#938672"
          opacity="0.6"
        />
        <line
          x1="-3"
          y1="-33"
          x2="-3"
          y2="-5"
          stroke="#4f473b"
          strokeWidth="1.4"
        />
        <line
          x1="2"
          y1="-33"
          x2="2"
          y2="-5"
          stroke="#4f473b"
          strokeWidth="1.4"
        />
        <ellipse cx="0" cy="-34" rx="9" ry="3.4" fill="#a2947f" />
      </g>
      <path d="M13 3 Q22 0 28 4 L24 7 L14 6 Z" fill="#5f564a" />
    </g>
  );
}

function GroundBrokenArch({
  x,
  y,
  s = 1,
}: {
  x: number;
  y: number;
  s?: number;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx="0" cy="4" rx="34" ry="8" fill="#000000" opacity="0.28" />
      <rect x="-30" y="-30" width="10" height="34" fill="#6b6154" />
      <rect x="20" y="-22" width="10" height="26" fill="#5a5147" />
      <path
        d="M-30 -30 Q-26 -52 -4 -58 L-4 -48 Q-18 -44 -20 -28 Z"
        fill="#7b6f5f"
      />
      <path
        d="M20 -22 Q24 -42 31 -49 L33 -39 Q27 -30 30 -20 Z"
        fill="#655b4e"
      />
      <path
        d="M-20 -30 Q0 -48 20 -22"
        fill="none"
        stroke="#8b7e6b"
        strokeWidth="2"
        opacity="0.45"
      />
    </g>
  );
}

function GroundGothicArch({
  x,
  y,
  s = 1,
  flip = false,
}: {
  x: number;
  y: number;
  s?: number;
  flip?: boolean;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      <ellipse cx="0" cy="4" rx="22" ry="5" fill="#000000" opacity="0.3" />
      <path
        d="M-17 2 L-17 -26 Q-17 -42 0 -52 Q17 -42 17 -26 L17 2 L10 2 L10 -25 Q10 -35 0 -43 Q-10 -35 -10 -25 L-10 2 Z"
        fill="#3d3552"
      />
      <path
        d="M-10 -25 Q-10 -35 0 -43 Q10 -35 10 -25 L10 0 L-10 0 Z"
        fill="#261f36"
      />
      <polygon
        points="0,-40 0,-21 -8,-21"
        fill="#b25a7e"
        className="travel-window"
        opacity="0.75"
      />
      <polygon
        points="0,-40 0,-21 8,-21"
        fill="#5f8fb8"
        className="travel-window travel-window--late"
        opacity="0.72"
      />
      <polygon points="0,-20 0,-6 -8,-11" fill="#d1a04c" opacity="0.7" />
      <polygon points="0,-20 0,-6 8,-11" fill="#8b4d88" opacity="0.65" />
      <circle cx="0" cy="-4" r="4.2" fill="#ffcf6e" opacity="0.5" />
      <rect x="-3" y="-2" width="6" height="6" fill="#e8d8b0" />
    </g>
  );
}

function GroundCandles({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx="0" cy="2" rx="11" ry="4" fill="#ffcf6e" opacity="0.14" />
      <rect x="-7" y="-7" width="4" height="9" fill="#e6d7ae" />
      <rect x="0" y="-10" width="4" height="12" fill="#f0e3c2" />
      <rect x="6" y="-5" width="3.5" height="7" fill="#d9c79f" />
      <ellipse
        cx="-5"
        cy="-10"
        rx="2"
        ry="3.4"
        fill="#ffd27a"
        className="travel-flame"
      />
      <ellipse
        cx="2"
        cy="-13"
        rx="2"
        ry="3.4"
        fill="#ffe08a"
        className="travel-flame"
      />
    </g>
  );
}

function GroundCobweb({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g
      transform={`translate(${x} ${y}) scale(${s})`}
      className="travel-cobweb"
      fill="none"
      stroke="#d8d2c4"
      strokeWidth="1"
      opacity="0.32"
    >
      <path d="M0 0 L-20 -12 M0 0 L-6 -22 M0 0 L10 -18 M0 0 L18 -4" />
      <path d="M-14 -8 Q-9 -13 -5 -15 M-4 -15 Q0 -17 5 -13 M4 -13 Q8 -10 11 -6" />
      <path d="M-17 -11 Q-12 -18 -10 -20 M-10 -20 Q-2 -23 6 -19" />
    </g>
  );
}

const FOREST_BACK_TREES: Point[] = [
  { x: 118, y: 214 },
  { x: 156, y: 330 },
  { x: 182, y: 452 },
  { x: 214, y: 148 },
  { x: 252, y: 494 },
  { x: 302, y: 132 },
  { x: 344, y: 474 },
  { x: 374, y: 388 },
  { x: 420, y: 168 },
  { x: 452, y: 428 },
  { x: 472, y: 132 },
  { x: 208, y: 556 },
];

const FIREFLY_POINTS: Array<{
  x: number;
  y: number;
  tone: string;
  mod: number;
}> = [
  { x: 306, y: 250, tone: "#d9f28a", mod: 1 },
  { x: 344, y: 336, tone: "#d9f28a", mod: 2 },
  { x: 264, y: 364, tone: "#b9f2a0", mod: 3 },
  { x: 392, y: 292, tone: "#d9f28a", mod: 4 },
  { x: 322, y: 436, tone: "#b9f2a0", mod: 2 },
  { x: 430, y: 344, tone: "#d9f28a", mod: 3 },
  { x: 224, y: 300, tone: "#b9f2a0", mod: 1 },
];

/* Частицы земли: 6 мгл + 7 светлячков + 6 углей + 12 снежинок + 4 позёмки + 6 пылинок = 41 ≤ PARTICLE_BUDGET. */
const MIST_PUFFS: Array<{
  x: number;
  y: number;
  rx: number;
  ry: number;
  delay: number;
}> = [
  { x: 236, y: 446, rx: 76, ry: 24, delay: 0 },
  { x: 336, y: 528, rx: 88, ry: 26, delay: -2.4 },
  { x: 404, y: 462, rx: 62, ry: 21, delay: -4.1 },
  { x: 466, y: 236, rx: 54, ry: 18, delay: -1.3 },
  { x: 632, y: 304, rx: 58, ry: 20, delay: -3.2 },
  { x: 760, y: 348, rx: 74, ry: 22, delay: -1.8 },
];

const EMBER_POINTS: Array<{ x: number; y: number; delay: number }> = [
  { x: 314, y: 238, delay: 0 },
  { x: 322, y: 236, delay: -0.8 },
  { x: 329, y: 240, delay: -1.5 },
  { x: 318, y: 232, delay: -2.1 },
  { x: 326, y: 230, delay: -2.8 },
  { x: 334, y: 236, delay: -3.4 },
];

const SNOWFLAKES: Array<{
  x: number;
  y: number;
  r: number;
  delay: number;
}> = [
  { x: 664, y: 120, r: 1.6, delay: 0 },
  { x: 702, y: 170, r: 1.2, delay: -1.1 },
  { x: 736, y: 112, r: 1.8, delay: -2.2 },
  { x: 770, y: 186, r: 1.4, delay: -0.6 },
  { x: 804, y: 132, r: 1.7, delay: -3 },
  { x: 838, y: 214, r: 1.2, delay: -1.7 },
  { x: 868, y: 118, r: 1.9, delay: -2.6 },
  { x: 902, y: 176, r: 1.4, delay: -0.9 },
  { x: 930, y: 244, r: 1.6, delay: -3.3 },
  { x: 956, y: 156, r: 1.3, delay: -1.4 },
  { x: 884, y: 286, r: 1.5, delay: -2 },
  { x: 736, y: 252, r: 1.3, delay: -3.7 },
];

const BLIZZARD_STREAKS: Array<{
  x: number;
  y: number;
  len: number;
  delay: number;
}> = [
  { x: 690, y: 148, len: 46, delay: 0 },
  { x: 812, y: 172, len: 58, delay: -1.4 },
  { x: 904, y: 214, len: 52, delay: -2.7 },
  { x: 756, y: 232, len: 40, delay: -3.6 },
];

const DUST_MOTES: Array<{
  x: number;
  y: number;
  r: number;
  delay: number;
}> = [
  { x: 676, y: 430, r: 2, delay: 0 },
  { x: 716, y: 404, r: 1.5, delay: -1.2 },
  { x: 754, y: 456, r: 2.2, delay: -2.1 },
  { x: 802, y: 412, r: 1.6, delay: -0.7 },
  { x: 846, y: 528, r: 2, delay: -2.9 },
  { x: 902, y: 456, r: 1.5, delay: -1.8 },
];

export const TravelGround = memo(function TravelGround() {
  const biomeShapes: Array<{
    id: TravelRegionId;
    fill: string;
    path: string;
  }> = [
    {
      id: "tavern",
      fill: "url(#tg-tavern)",
      path: organicBlobPath(150, 292, 158, 198, 1.3),
    },
    {
      id: "forest",
      fill: "url(#tg-forest)",
      path: organicBlobPath(278, 330, 224, 286, 2.1, 12),
    },
    {
      id: "city",
      fill: "url(#tg-city)",
      path: organicBlobPath(544, 300, 172, 236, 3.4, 11),
    },
    {
      id: "pass",
      fill: "url(#tg-pass)",
      path: organicBlobPath(806, 220, 216, 174, 4.2, 11),
    },
    {
      id: "ruins",
      fill: "url(#tg-ruins)",
      path: organicBlobPath(820, 488, 202, 176, 5.3, 12),
    },
  ];
  const terrainPatches: Array<{ fill: string; path: string }> = [
    { fill: "#26331f", path: organicBlobPath(250, 300, 170, 190, 6.1) },
    { fill: "#2d2438", path: organicBlobPath(548, 290, 138, 190, 7.4) },
    { fill: "#39485a", path: organicBlobPath(830, 188, 170, 120, 8.2) },
    { fill: "#4b3220", path: organicBlobPath(838, 506, 160, 122, 9.1) },
    { fill: "#3b2c1b", path: organicBlobPath(130, 320, 130, 170, 10.3) },
  ];
  const snowDrifts: Array<{ path: string; opacity: number }> = [
    { path: organicBlobPath(716, 150, 52, 18, 1.2), opacity: 0.42 },
    { path: organicBlobPath(864, 238, 64, 20, 2.8), opacity: 0.36 },
    { path: organicBlobPath(928, 196, 44, 16, 3.7), opacity: 0.34 },
    { path: organicBlobPath(786, 116, 46, 14, 4.4), opacity: 0.3 },
  ];
  const swampShapes: string[] = [
    organicBlobPath(392, 424, 62, 30, 2.3),
    organicBlobPath(342, 476, 46, 22, 4.1),
    organicBlobPath(446, 486, 32, 16, 5.2),
  ];
  const riverMain =
    "M556 28 C542 90 528 128 508 166 C488 206 472 238 456 272 C438 310 430 334 422 360 C408 402 392 442 372 486 C356 522 344 562 336 628";
  const riverGlint =
    "M550 36 C536 96 522 134 502 172 C482 212 466 242 450 276 C432 314 424 338 416 364 C402 406 386 446 366 490 C350 526 338 566 330 624";
  const forestEdgePath =
    "M298 61 C288 118 270 158 255 208 C240 252 232 276 222 318 C212 360 196 404 176 446 C162 474 148 500 138 558";
  const wallPath =
    "M508 60 C506 126 492 184 472 238 C454 292 442 342 422 402 C404 452 388 502 366 584";
  const mistBorderPath =
    "M648 318 C712 330 786 344 866 356 C904 362 940 368 978 378";
  const sign = projectTravelPoint(10, 42);
  const fire = projectTravelPoint(21, 39);
  const chest = projectTravelPoint(59, 64);
  const statue = projectTravelPoint(86, 21);
  const graves = projectTravelPoint(83, 61);
  const ghostA = projectTravelPoint(72, 59);
  const ghostB = projectTravelPoint(31, 58);
  const tavernPoint = projectTravelPoint(5, 50);
  const cityLightA = projectTravelPoint(49, 22);
  const cityLightB = projectTravelPoint(54, 48);
  const forestAltarPoint = projectTravelPoint(30, 22);
  const passAltarPoint = projectTravelPoint(81, 30);
  const ruinsAltarPoint = projectTravelPoint(88, 46);
  return (
    <svg
      className="travel-ground"
      viewBox={`0 0 ${TRAVEL_WORLD_WIDTH} ${TRAVEL_WORLD_HEIGHT}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="tg-night" x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0%" stopColor="#0d1311" />
          <stop offset="48%" stopColor="#16140f" />
          <stop offset="100%" stopColor="#21160e" />
        </linearGradient>
        <radialGradient id="tg-tavern" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#c79a55" stopOpacity="0.55" />
          <stop offset="68%" stopColor="#7a5a2b" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#7a5a2b" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="tg-forest" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#2f6038" stopOpacity="0.76" />
          <stop offset="68%" stopColor="#1c3c25" stopOpacity="0.44" />
          <stop offset="100%" stopColor="#1c3c25" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="tg-city" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#5d4f7c" stopOpacity="0.72" />
          <stop offset="68%" stopColor="#3a2f4f" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#3a2f4f" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="tg-pass" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#8296ab" stopOpacity="0.64" />
          <stop offset="68%" stopColor="#516171" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#516171" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="tg-ruins" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#8a5a36" stopOpacity="0.66" />
          <stop offset="68%" stopColor="#54331d" stopOpacity="0.36" />
          <stop offset="100%" stopColor="#54331d" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="tg-river" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#27424d" />
          <stop offset="52%" stopColor="#3a6574" />
          <stop offset="100%" stopColor="#22323e" />
        </linearGradient>
        <radialGradient id="tg-swamp" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#4a5c34" stopOpacity="0.74" />
          <stop offset="62%" stopColor="#253a26" stopOpacity="0.5" />
          <stop offset="100%" stopColor="#1b2a1c" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="tg-snow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#e3edf5" stopOpacity="0.58" />
          <stop offset="68%" stopColor="#b9c9d8" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#b9c9d8" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="tg-green-mist" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#9fce9d" stopOpacity="0.4" />
          <stop offset="56%" stopColor="#5a8a66" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#3a5a44" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="tg-vignette" cx="50%" cy="48%" r="72%">
          <stop offset="55%" stopColor="#050403" stopOpacity="0" />
          <stop offset="100%" stopColor="#050403" stopOpacity="0.72" />
        </radialGradient>
        <radialGradient id="tg-light-warm" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffca78" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#ffca78" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="tg-light-green" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#9fe0a2" stopOpacity="0.46" />
          <stop offset="100%" stopColor="#9fe0a2" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="tg-light-violet" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#a584d8" stopOpacity="0.44" />
          <stop offset="100%" stopColor="#a584d8" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="tg-light-cold" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#b8d4ee" stopOpacity="0.44" />
          <stop offset="100%" stopColor="#b8d4ee" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="tg-light-amber" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#f0a85c" stopOpacity="0.46" />
          <stop offset="100%" stopColor="#f0a85c" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect
        x="0"
        y="0"
        width={TRAVEL_WORLD_WIDTH}
        height={TRAVEL_WORLD_HEIGHT}
        fill="url(#tg-night)"
      />
      <g className="travel-terrain">
        {terrainPatches.map((patch, index) => (
          <path
            key={`terrain-${index}`}
            d={patch.path}
            fill={patch.fill}
            opacity="0.34"
          />
        ))}
      </g>
      <g className="travel-biomes">
        {biomeShapes.map((biome) => (
          <path
            key={biome.id}
            className={`travel-biome travel-biome--${biome.id}`}
            d={biome.path}
            fill={biome.fill}
          />
        ))}
      </g>
      <g className="travel-hills">
        <GroundHill x={126} y={404} rx={64} ry={26} tone="#24351f" />
        <GroundHill x={208} y={222} rx={54} ry={22} tone="#263a22" />
        <GroundHill x={312} y={196} rx={66} ry={24} tone="#203420" />
        <GroundHill x={446} y={404} rx={50} ry={20} tone="#2a3a22" />
        <GroundHill x={606} y={178} rx={58} ry={20} tone="#2c2740" />
        <GroundHill x={616} y={430} rx={62} ry={22} tone="#2a2638" />
        <GroundHill x={682} y={252} rx={56} ry={20} tone="#3f4d5e" />
        <GroundHill x={868} y={300} rx={62} ry={22} tone="#3b4857" />
        <GroundHill x={742} y={592} rx={72} ry={24} tone="#4a3221" />
        <GroundHill x={938} y={466} rx={52} ry={20} tone="#45301f" />
        <GroundHill x={660} y={438} rx={54} ry={20} tone="#3d2c1e" />
        <GroundHill x={120} y={350} rx={62} ry={24} tone="#3a2c1c" />
        <GroundHill x={200} y={190} rx={46} ry={18} tone="#332a1a" />
      </g>
      {/* биом Перевала: снежные наносы */}
      <g className="travel-snow">
        {snowDrifts.map((drift, index) => (
          <path
            key={`snow-${index}`}
            d={drift.path}
            fill="url(#tg-snow)"
            opacity={drift.opacity}
          />
        ))}
      </g>
      {/* река и болото между Тёмным лесом и Готическим городом */}
      <g className="travel-river">
        <path
          d={riverMain}
          fill="none"
          stroke="#0f1a1e"
          strokeWidth="27"
          strokeLinecap="round"
          opacity="0.5"
        />
        <path
          d={riverMain}
          fill="none"
          stroke="url(#tg-river)"
          strokeWidth="19"
          strokeLinecap="round"
          opacity="0.88"
        />
        <path
          d={riverGlint}
          fill="none"
          stroke="#a7c9d9"
          strokeWidth="3.2"
          strokeLinecap="round"
          opacity="0.3"
          strokeDasharray="16 22"
        />
        {swampShapes.map((shape, index) => (
          <path
            key={`swamp-${index}`}
            className="travel-swamp"
            d={shape}
            fill="url(#tg-swamp)"
          />
        ))}
      </g>
      {/* овраги */}
      <g className="travel-ravines">
        <path
          d="M530 540 L566 558 L594 580 L650 592 L676 610 L640 606 L584 592 L554 568 Z"
          fill="#080807"
          opacity="0.78"
        />
        <path
          d="M530 540 L566 558 L594 580 L650 592 L676 610"
          fill="none"
          stroke="#9a7f57"
          strokeWidth="1.6"
          opacity="0.32"
        />
        <path
          d="M640 188 Q662 202 684 230 L694 248 L684 246 Q662 220 634 198 Z"
          fill="#0a0908"
          opacity="0.72"
        />
        <path
          d="M640 188 Q662 202 684 230"
          fill="none"
          stroke="#d8c9a4"
          strokeWidth="1.4"
          opacity="0.26"
        />
        <path
          d="M90 430 L128 446 L166 478 L146 482 L112 462 L86 446 Z"
          fill="#090b08"
          opacity="0.68"
        />
      </g>
      {/* мшистые валуны и кривые ели Тёмного леса */}
      <g className="travel-decor travel-decor--forest">
        {FOREST_BACK_TREES.map((tree, index) => (
          <Fir
            key={`back-tree-${index}`}
            x={tree.x}
            y={tree.y}
            h={34 + (index % 4) * 9}
            className="travel-foliage travel-foliage--far"
          />
        ))}
        <GroundMossStone x={190} y={330} s={0.9} />
        <GroundMossStone x={350} y={400} s={0.75} />
        <GroundMossStone x={280} y={500} s={1.05} />
        <GroundMossStone x={395} y={235} s={0.7} />
      </g>
      {/* далёкие шпили, готические арки, витражи и свечи */}
      <g className="travel-decor travel-decor--skyline" fill="#171320">
        <polygon points="468,176 468,132 478,104 488,132 488,176" />
        <polygon points="492,176 492,142 500,118 508,142 508,176" />
        <polygon points="516,176 516,128 526,96 536,128 536,176" />
        <polygon points="544,176 544,140 552,114 560,140 560,176" />
        <polygon points="570,176 570,136 580,108 590,136 590,176" />
        <polygon points="600,176 600,146 608,124 616,146 616,176" />
        <polygon points="630,176 630,138 640,112 650,138 650,176" />
      </g>
      <g className="travel-decor travel-decor--city">
        <GroundGothicArch x={526} y={174} s={0.95} />
        <GroundGothicArch x={628} y={256} s={0.86} flip />
        <GroundCandles x={558} y={244} s={0.95} />
        <GroundCandles x={606} y={360} s={0.85} />
      </g>
      {/* горные гряды и снежные пики Перевала */}
      <g className="travel-decor travel-decor--ridges">
        <path
          d="M610 190 L652 128 L692 164 L730 104 L774 182 L610 196 Z"
          fill="#344151"
          opacity="0.88"
        />
        <path
          d="M652 128 L672 160 L654 166 L642 152 L634 162 Z"
          fill="#d7e2ec"
          opacity="0.85"
        />
        <path
          d="M730 104 L756 150 L740 156 L730 142 L716 150 Z"
          fill="#e1eaf2"
          opacity="0.85"
        />
        <path
          d="M720 196 L770 146 L808 178 L850 122 L900 190 L720 202 Z"
          fill="#3c4b5d"
          opacity="0.82"
        />
        <path
          d="M770 146 L792 172 L778 176 L768 166 L756 172 Z"
          fill="#d6e1eb"
          opacity="0.8"
        />
        <path
          d="M850 122 L876 158 L862 164 L850 150 L838 160 Z"
          fill="#e4edf4"
          opacity="0.84"
        />
        <path
          d="M780 300 L826 262 L874 292 L924 254 L984 312 L780 318 Z"
          fill="#2f3a48"
          opacity="0.62"
        />
      </g>
      <g className="travel-decor travel-decor--peaks">
        <polygon points="806,196 840,136 874,196" fill="#4e5d6e" />
        <polygon
          points="840,136 856,162 846,166 840,156 830,166 824,162"
          fill="#d9e3ec"
        />
        <polygon points="862,198 902,132 942,198" fill="#43536a" />
        <polygon
          points="902,132 920,160 910,164 902,152 890,164 884,160"
          fill="#e3ebf2"
        />
        <polygon points="926,204 956,158 986,204" fill="#526277" />
        <polygon
          points="956,158 968,178 960,181 956,172 949,181 944,178"
          fill="#d9e3ec"
        />
      </g>
      {/* руины: трещины, обломки, колонны, арки, могильники */}
      <g
        className="travel-decor travel-decor--ruins"
        fill="none"
        stroke="#2b1f15"
        strokeWidth="2"
        opacity="0.55"
      >
        <path d="M712 430 L740 442 L752 462 M842 470 L862 492 L888 494" />
        <path d="M744 430 L754 438 M846 476 L858 482" strokeWidth="1.4" />
        <path d="M908 420 L924 446" />
      </g>
      <g className="travel-decor travel-decor--ruins-structures">
        <GroundBrokenColumn x={668} y={548} s={0.95} tilt={-6} />
        <GroundBrokenColumn x={806} y={590} s={1.05} tilt={8} />
        <GroundBrokenColumn x={918} y={508} s={0.85} tilt={-3} />
        <GroundBrokenArch x={908} y={410} s={0.95} />
        <GroundBrokenArch x={742} y={566} s={0.82} />
        <GroundCobweb x={922} y={396} s={1.05} />
        <GroundCobweb x={704} y={556} s={0.85} />
      </g>
      {/* магические границы: корни и туман Ковена, мгла Перевала и Руин */}
      <g className="travel-wall">
        <path
          d={forestEdgePath}
          stroke="#241b12"
          strokeWidth="8"
          fill="none"
          opacity="0.55"
          strokeLinecap="round"
        />
        <path
          d={forestEdgePath}
          stroke="#9fe0c2"
          strokeWidth="1.8"
          fill="none"
          opacity="0.42"
          strokeDasharray="3 8"
          className="travel-wall-glow travel-wall-glow--soft"
        />
        <path
          d={wallPath}
          stroke="#241811"
          strokeWidth="11"
          fill="none"
          opacity="0.68"
          strokeLinecap="round"
        />
        <path
          d={wallPath}
          stroke="#3f6f5a"
          strokeWidth="5.5"
          fill="none"
          opacity="0.55"
          strokeDasharray="14 8"
          strokeLinecap="round"
        />
        <path
          d={wallPath}
          stroke="#8fe6c7"
          strokeWidth="2.4"
          fill="none"
          opacity="0.72"
          strokeDasharray="8 9"
          className="travel-wall-glow"
        />
        <path
          d="M512 180 Q498 164 480 170 M472 250 Q452 240 440 252 M430 340 Q448 348 454 366 M400 430 Q382 438 376 456 M368 500 Q348 500 338 514"
          stroke="#3b2a1a"
          strokeWidth="3"
          fill="none"
          strokeLinecap="round"
          opacity="0.7"
        />
        <path
          d="M262 150 Q244 146 232 160 M232 292 Q214 300 206 318 M196 428 Q176 430 166 446"
          stroke="#1d2b1c"
          strokeWidth="3"
          fill="none"
          strokeLinecap="round"
          opacity="0.8"
        />
        <path
          d={mistBorderPath}
          stroke="#c8d6e6"
          strokeWidth="24"
          fill="none"
          opacity="0.1"
          strokeLinecap="round"
        />
        <path
          d={mistBorderPath}
          stroke="#dce6f0"
          strokeWidth="1.6"
          fill="none"
          opacity="0.36"
          strokeDasharray="5 10"
          className="travel-wall-glow travel-wall-glow--soft"
        />
      </g>
      {/* мост через реку на дороге к городу */}
      <g className="travel-bridge">
        <path
          d="M424 320 Q450 302 478 316"
          fill="none"
          stroke="#5c4a32"
          strokeWidth="11"
          strokeLinecap="round"
        />
        <path
          d="M424 316 Q450 299 477 312"
          fill="none"
          stroke="#b8a17a"
          strokeWidth="2.4"
          strokeLinecap="round"
          opacity="0.8"
        />
        <path
          d="M430 320 L430 330 M450 310 L450 320 M470 314 L470 324"
          stroke="#6b583f"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </g>
      {/* декор: указатель, костёр, сундук, статуя, могилы, духи, камыши */}
      <g className="travel-props">
        <GroundSignpost x={sign.x} y={sign.y} s={0.92} />
        <GroundFire x={fire.x} y={fire.y} s={0.95} />
        <GroundChest x={chest.x} y={chest.y} s={0.9} />
        <GroundStatue x={statue.x} y={statue.y} s={0.95} />
        <GroundGraves x={graves.x} y={graves.y} s={0.9} />
        <GroundReeds x={368} y={426} s={0.95} />
        <GroundReeds x={414} y={444} s={0.85} />
        <GroundReeds x={332} y={474} s={0.9} />
        <g className="travel-decor travel-decor--ghosts">
          <GroundGhost x={ghostA.x} y={ghostA.y} s={0.82} />
          <GroundGhost x={ghostB.x} y={ghostB.y} s={0.62} />
        </g>
      </g>
      {/* динамические источники света: окна таверны, костёр, алтари, город */}
      <g className="travel-lights">
        <circle
          className="travel-light travel-light--warm"
          cx={tavernPoint.x}
          cy={tavernPoint.y - 8}
          r="104"
          fill="url(#tg-light-warm)"
        />
        <circle
          className="travel-light travel-light--warm"
          cx={fire.x}
          cy={fire.y - 4}
          r="44"
          fill="url(#tg-light-warm)"
        />
        <circle
          className="travel-light travel-light--green"
          cx={forestAltarPoint.x}
          cy={forestAltarPoint.y}
          r="52"
          fill="url(#tg-light-green)"
        />
        <circle
          className="travel-light travel-light--violet"
          cx={cityLightA.x}
          cy={cityLightA.y}
          r="60"
          fill="url(#tg-light-violet)"
        />
        <circle
          className="travel-light travel-light--violet"
          cx={cityLightB.x}
          cy={cityLightB.y}
          r="58"
          fill="url(#tg-light-violet)"
        />
        <circle
          className="travel-light travel-light--cold"
          cx={passAltarPoint.x}
          cy={passAltarPoint.y}
          r="48"
          fill="url(#tg-light-cold)"
        />
        <circle
          className="travel-light travel-light--amber"
          cx={ruinsAltarPoint.x}
          cy={ruinsAltarPoint.y}
          r="52"
          fill="url(#tg-light-amber)"
        />
      </g>
      {/* VFX: зелёная мгла низин и границ */}
      <g className="travel-mist">
        {MIST_PUFFS.map((puff, index) => (
          <ellipse
            key={`mist-${index}`}
            className="travel-mist__puff"
            cx={puff.x}
            cy={puff.y}
            rx={puff.rx}
            ry={puff.ry}
            fill="url(#tg-green-mist)"
            style={{ animationDelay: `${puff.delay}s` }}
          />
        ))}
      </g>
      <g className="travel-fireflies travel-fireflies--ground">
        {FIREFLY_POINTS.map((fly, index) => (
          <circle
            key={`fly-${index}`}
            cx={fly.x}
            cy={fly.y}
            r={index % 2 === 0 ? 2 : 1.6}
            fill={fly.tone}
            className={`travel-firefly travel-firefly--${fly.mod}`}
          />
        ))}
      </g>
      {/* VFX: угли и искры костра */}
      <g className="travel-embers">
        {EMBER_POINTS.map((ember, index) => (
          <circle
            key={`ember-${index}`}
            className="travel-ember"
            cx={ember.x}
            cy={ember.y}
            r={index % 2 === 0 ? 1.7 : 1.3}
            fill={index % 2 === 0 ? "#ffb14a" : "#ffe08a"}
            style={{ animationDelay: `${ember.delay}s` }}
          />
        ))}
      </g>
      {/* VFX: снег и метель Перевала */}
      <g className="travel-snowfall">
        {BLIZZARD_STREAKS.map((streak, index) => (
          <path
            key={`blizzard-${index}`}
            className="travel-snow-streak"
            d={`M${streak.x} ${streak.y} l${streak.len} -8`}
            stroke="#e6f0f8"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.3"
            style={{ animationDelay: `${streak.delay}s` }}
          />
        ))}
        {SNOWFLAKES.map((flake, index) => (
          <circle
            key={`snow-${index}`}
            className="travel-snowflake"
            cx={flake.x}
            cy={flake.y}
            r={flake.r}
            fill="#eef5fb"
            style={{ animationDelay: `${flake.delay}s` }}
          />
        ))}
      </g>
      {/* VFX: пыль и паутина Руин */}
      <g className="travel-dust">
        {DUST_MOTES.map((mote, index) => (
          <circle
            key={`dust-${index}`}
            className="travel-dust-mote"
            cx={mote.x}
            cy={mote.y}
            r={mote.r}
            fill="#e0c9a2"
            style={{ animationDelay: `${mote.delay}s` }}
          />
        ))}
      </g>
      <rect
        x="0"
        y="0"
        width={TRAVEL_WORLD_WIDTH}
        height={TRAVEL_WORLD_HEIGHT}
        fill="url(#tg-vignette)"
        pointerEvents="none"
      />
    </svg>
  );
});
