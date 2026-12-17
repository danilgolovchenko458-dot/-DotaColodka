export type CardZoomHotkeyInput = {
  key: string;
  code?: string;
};

export type CardZoomHotkeyOptions = {
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  repeat?: boolean;
  editable?: boolean;
};

/**
 * Клавиша Q открывает и закрывает крупный просмотр карты.
 * Работает и в русской раскладке (физическая Q даёт «й»), но не срабатывает
 * в полях ввода, с зажатыми модификаторами и при автоповторе удержания.
 */
export function isCardZoomHotkey(
  input: CardZoomHotkeyInput,
  options: CardZoomHotkeyOptions = {},
): boolean {
  if (
    options.ctrlKey ||
    options.metaKey ||
    options.altKey ||
    options.repeat ||
    options.editable
  ) {
    return false;
  }
  const key = input.key.toLowerCase();
  return input.code === "KeyQ" || key === "q" || key === "й";
}

/** Фокус стоит в поле ввода или редактируемой области — горячие клавиши карт молчат. */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== "object") return false;
  const element = target as { tagName?: unknown; isContentEditable?: unknown };
  const tag =
    typeof element.tagName === "string" ? element.tagName.toUpperCase() : "";
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    element.isContentEditable === true
  );
}
