/* Псевдо-3D ориентиры, фон и фишка героя для карты путешествий (этап 3).
   Только SVG/CSS и существующие арты героев: без растровых новинок и filter. */

import type { ReactNode } from "react";
import {
  TRAVEL_REGION_BOUNDS,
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

export function TravelLandmark({ node }: { node: TravelNodeInfo }) {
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
}

/* ---------- Фишка героя ---------- */

export function TravelHeroToken() {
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
}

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

function regionBlob(id: TravelRegionId): {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
} {
  const b = TRAVEL_REGION_BOUNDS[id];
  const corners = [
    projectTravelPoint(b.left, b.top),
    projectTravelPoint(b.left + b.width, b.top),
    projectTravelPoint(b.left, b.top + b.height),
    projectTravelPoint(b.left + b.width, b.top + b.height),
  ];
  const xs = corners.map((p) => p.x);
  const ys = corners.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  return {
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2,
    rx: ((maxX - minX) / 2) * 1.06,
    ry: ((maxY - minY) / 2) * 0.96,
  };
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

export function TravelGround() {
  const blobs: Array<{ id: TravelRegionId; fill: string }> = [
    { id: "tavern", fill: "url(#tg-tavern)" },
    { id: "forest", fill: "url(#tg-forest)" },
    { id: "city", fill: "url(#tg-city)" },
    { id: "pass", fill: "url(#tg-pass)" },
    { id: "ruins", fill: "url(#tg-ruins)" },
  ];
  const wallTop = projectTravelPoint(38, 0);
  const wallMid = projectTravelPoint(35, 50);
  const wallBottom = projectTravelPoint(38, 100);
  const wallPath = `M${wallTop.x} ${wallTop.y} Q${wallMid.x} ${wallMid.y} ${wallBottom.x} ${wallBottom.y}`;
  const borderRootTop = projectTravelPoint(11, 0);
  const borderRootMid = projectTravelPoint(13, 50);
  const borderRootBottom = projectTravelPoint(11, 100);
  const forestEdgePath = `M${borderRootTop.x} ${borderRootTop.y} Q${borderRootMid.x} ${borderRootMid.y} ${borderRootBottom.x} ${borderRootBottom.y}`;
  const grid: ReactNode[] = [];
  for (let i = 0; i <= 100; i += 10) {
    const a = projectTravelPoint(i, 0);
    const b = projectTravelPoint(i, 100);
    grid.push(<line key={`gx-${i}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />);
    const c = projectTravelPoint(0, i);
    const d = projectTravelPoint(100, i);
    grid.push(<line key={`gy-${i}`} x1={c.x} y1={c.y} x2={d.x} y2={d.y} />);
  }
  const sign = projectTravelPoint(10, 42);
  const fire = projectTravelPoint(21, 39);
  const chest = projectTravelPoint(59, 64);
  const statue = projectTravelPoint(86, 21);
  const graves = projectTravelPoint(83, 61);
  const ghostA = projectTravelPoint(72, 59);
  const ghostB = projectTravelPoint(31, 58);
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
          <stop offset="0%" stopColor="#0b1014" />
          <stop offset="52%" stopColor="#14120f" />
          <stop offset="100%" stopColor="#1c130d" />
        </linearGradient>
        <radialGradient id="tg-tavern" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#c79a55" stopOpacity="0.55" />
          <stop offset="70%" stopColor="#7a5a2b" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#7a5a2b" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="tg-forest" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#2f6038" stopOpacity="0.72" />
          <stop offset="72%" stopColor="#1c3c25" stopOpacity="0.42" />
          <stop offset="100%" stopColor="#1c3c25" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="tg-city" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#5d4f7c" stopOpacity="0.68" />
          <stop offset="72%" stopColor="#3a2f4f" stopOpacity="0.38" />
          <stop offset="100%" stopColor="#3a2f4f" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="tg-pass" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#8296ab" stopOpacity="0.58" />
          <stop offset="72%" stopColor="#516171" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#516171" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="tg-ruins" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#8a5a36" stopOpacity="0.62" />
          <stop offset="72%" stopColor="#54331d" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#54331d" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="tg-vignette" cx="50%" cy="48%" r="72%">
          <stop offset="55%" stopColor="#050403" stopOpacity="0" />
          <stop offset="100%" stopColor="#050403" stopOpacity="0.72" />
        </radialGradient>
      </defs>
      <rect
        x="0"
        y="0"
        width={TRAVEL_WORLD_WIDTH}
        height={TRAVEL_WORLD_HEIGHT}
        fill="url(#tg-night)"
      />
      <g
        className="travel-grid"
        stroke="rgba(214, 186, 128, 0.07)"
        strokeWidth="1"
      >
        {grid}
      </g>
      <g className="travel-biomes">
        {blobs.map(({ id, fill }) => {
          const blob = regionBlob(id);
          return (
            <ellipse
              key={id}
              className={`travel-biome travel-biome--${id}`}
              cx={blob.cx}
              cy={blob.cy}
              rx={blob.rx}
              ry={blob.ry}
              fill={fill}
            />
          );
        })}
      </g>
      {/* дальние ели Тёмного леса */}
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
      </g>
      {/* далёкие шпили Готического города */}
      <g className="travel-decor travel-decor--skyline" fill="#171320">
        <polygon points="468,176 468,132 478,104 488,132 488,176" />
        <polygon points="492,176 492,142 500,118 508,142 508,176" />
        <polygon points="516,176 516,128 526,96 536,128 536,176" />
        <polygon points="544,176 544,140 552,114 560,140 560,176" />
        <polygon points="570,176 570,136 580,108 590,136 590,176" />
        <polygon points="600,176 600,146 608,124 616,146 616,176" />
        <polygon points="630,176 630,138 640,112 650,138 650,176" />
      </g>
      {/* снежные пики Перевала */}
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
      {/* руины: трещины и обломки */}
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
      {/* магическая граница Ковена и Кланов: корни и туманное свечение */}
      <g className="travel-wall">
        <path
          d={forestEdgePath}
          stroke="#2a2016"
          strokeWidth="7"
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
          stroke="#2a1b12"
          strokeWidth="12"
          fill="none"
          opacity="0.75"
          strokeLinecap="round"
        />
        <path
          d={wallPath}
          stroke="#3f6f5a"
          strokeWidth="6"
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
      </g>
      {/* тёплое пятно таверны */}
      <ellipse
        cx={projectTravelPoint(5, 50).x}
        cy={projectTravelPoint(5, 50).y - 14}
        rx="104"
        ry="88"
        fill="url(#tg-tavern)"
        opacity="0.8"
      />
      {/* декор: указатель, костёр, сундук, статуя, могилы, духи */}
      <g className="travel-props">
        <GroundSignpost x={sign.x} y={sign.y} s={0.92} />
        <GroundFire x={fire.x} y={fire.y} s={0.95} />
        <GroundChest x={chest.x} y={chest.y} s={0.9} />
        <GroundStatue x={statue.x} y={statue.y} s={0.95} />
        <GroundGraves x={graves.x} y={graves.y} s={0.9} />
        <g className="travel-decor travel-decor--ghosts">
          <GroundGhost x={ghostA.x} y={ghostA.y} s={0.82} />
          <GroundGhost x={ghostB.x} y={ghostB.y} s={0.62} />
        </g>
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
}
