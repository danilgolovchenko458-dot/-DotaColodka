import type { CardDef } from "../../game/cards";

/**
 * Объёмная 3D-сцена внутри арта погодной карты или «Ясной погоды»:
 * слои неба, облаков, частиц, свечения и вспышки на разной глубине.
 */
export function WeatherScene({ def }: { def: CardDef }) {
  const kind =
    def.kind === "weather" && def.row
      ? def.row
      : def.kind === "clear"
        ? "clear"
        : null;
  if (!kind) return null;
  return (
    <span
      className={`weather-scene weather-scene--${kind}`}
      data-weather={kind}
      aria-hidden="true"
    >
      <span className="weather-sky" />
      <span className="weather-clouds" />
      <span className="weather-fx weather-fx--far" />
      <span className="weather-fx weather-fx--near" />
      <span className="weather-glow" />
      <span className="weather-flash" />
    </span>
  );
}
