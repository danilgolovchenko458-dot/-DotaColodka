import type { CardDef, Row } from "../../game/cards";

import { FogCanvas } from "./fog-canvas";
import { RainCanvas } from "./rain-canvas";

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

/**
 * Поле погоды ряда: когда погода действует, поверх карт и дерева ряда
 * идут объёмные слои тумана или снега, а на ряду осады — canvas-ливень.
 * Для морозной погоды ближнего боя («Ледяной Шип» и «Буря Айсрока») под карты дополнительно кладётся
 * слой инея `.row-frost-layer` с панорамой кристаллов и отдельной кромкой.
 */
export function RowWeather({ row }: { row: Row }) {
  return (
    <>
      {row === "melee" ? (
        <span className="row-frost-layer" aria-hidden="true">
          <span className="row-frost-panorama" />
          <span className="row-frost-crust" />
        </span>
      ) : null}
      <span
        className={`weather-scene weather-scene--${row} row-weather row-weather--${row}`}
        data-weather={row}
        aria-hidden="true"
      >
        <span className="row-weather-haze" />
        <span className="row-weather-stage">
          {row === "siege" ? (
            <RainCanvas />
          ) : (
            <>
              {row === "ranged" ? <FogCanvas /> : null}
              <span className="row-weather-far" />
              <span className="row-weather-mid" />
              <span className="row-weather-near" />
              <span className="row-weather-glow" />
              <span className="row-weather-flash" />
            </>
          )}
        </span>
      </span>
    </>
  );
}
