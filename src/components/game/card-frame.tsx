/**
 * Резная рама карты: некликабельный слой поверх содержимого.
 * Рисуется 9-slice SVG из public/frames/hs-card-frame.svg и не участвует в раскладке.
 */
export function CardFrame() {
  return <span className="card-frame" aria-hidden="true" />;
}
