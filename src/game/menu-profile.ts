/**
 * Профиль игрока для главного меню (этап 1: витрина мета-слоя).
 * Числа — заглушки прототипа: уровень, золото и эссенция живут в localStorage
 * и позже будут заменены сохранением партии.
 */

export type MenuStyle = "forest" | "night" | "gamble";
export type MenuDifficulty = "wanderer" | "hunter" | "arbiter";

export type MenuProfile = {
  name: string;
  level: number;
  gold: number;
  essence: number;
  style: MenuStyle;
  difficulty: MenuDifficulty;
  seenPatch: string;
};

export type MenuStyleInfo = {
  id: MenuStyle;
  name: string;
  latin: string;
  hint: string;
};

export type MenuDifficultyInfo = {
  id: MenuDifficulty;
  name: string;
  hint: string;
};

export const MENU_PROFILE_STORAGE_KEY = "game1.menu-profile";
export const MENU_PATCH_VERSION = "Этап 3 · Карта путешествий";

export const MENU_STYLES: readonly MenuStyleInfo[] = [
  {
    id: "forest",
    name: "Лес",
    latin: "Coven of Nature",
    hint: "Друиды и лешие: разрастание, споры, кора.",
  },
  {
    id: "night",
    name: "Ночь",
    latin: "Clans of Night",
    hint: "Вампиры и аристократы: вампиризм, проклятия, контроль.",
  },
  {
    id: "gamble",
    name: "Ставка",
    latin: "Dark Merchant",
    hint: "Тёмный купец: монеты, блеф, риск и удвоение.",
  },
];

export const MENU_DIFFICULTIES: readonly MenuDifficultyInfo[] = [
  {
    id: "wanderer",
    name: "Странник",
    hint: "Спокойное путешествие: меньше урона, больше времени на выбор.",
  },
  {
    id: "hunter",
    name: "Охотник",
    hint: "Честная партия: соперник играет в полную силу.",
  },
  {
    id: "arbiter",
    name: "Арбитр",
    hint: "Судьба против вас: сильные боссы и скупые награды.",
  },
];

export const MENU_NEWS: readonly { title: string; text: string }[] = [
  {
    title: "Таверна у перекрёстка",
    text: "Друид и вампир сели за один стол. Исход партии решит Странник.",
  },
  {
    title: "Три стиля игры",
    text: "Лес, Ночь и Ставка — выберите покровителя в главном меню.",
  },
  {
    title: "Карта путешествий",
    text: "RTS-слой «Передышка»: 21 узел-герой, туман войны, алтари, события и боссы.",
  },
];

export const DEFAULT_MENU_PROFILE: MenuProfile = {
  name: "Странник",
  level: 1,
  gold: 120,
  essence: 0,
  style: "forest",
  difficulty: "wanderer",
  seenPatch: "",
};

function isMenuStyle(value: unknown): value is MenuStyle {
  return MENU_STYLES.some((item) => item.id === value);
}

function isMenuDifficulty(value: unknown): value is MenuDifficulty {
  return MENU_DIFFICULTIES.some((item) => item.id === value);
}

function safeText(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const text = value.trim().slice(0, 24);
  return text || fallback;
}

function safeInt(value: unknown, fallback: number, min: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.round(value));
}

/** Приводит любые данные из localStorage к целому профилю. */
export function sanitizeMenuProfile(value: unknown): MenuProfile {
  const source =
    value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};
  return {
    name: safeText(source.name, DEFAULT_MENU_PROFILE.name),
    level: safeInt(source.level, DEFAULT_MENU_PROFILE.level, 1),
    gold: safeInt(source.gold, DEFAULT_MENU_PROFILE.gold, 0),
    essence: safeInt(source.essence, DEFAULT_MENU_PROFILE.essence, 0),
    style: isMenuStyle(source.style)
      ? source.style
      : DEFAULT_MENU_PROFILE.style,
    difficulty: isMenuDifficulty(source.difficulty)
      ? source.difficulty
      : DEFAULT_MENU_PROFILE.difficulty,
    seenPatch:
      typeof source.seenPatch === "string"
        ? source.seenPatch.slice(0, 40)
        : DEFAULT_MENU_PROFILE.seenPatch,
  };
}

const profileListeners = new Set<() => void>();
let cachedProfile: MenuProfile = DEFAULT_MENU_PROFILE;
let cachedRaw: string | null = null;
let hasCache = false;
let memoryOnly = false;

function readRawProfile(): string | null {
  try {
    return window.localStorage.getItem(MENU_PROFILE_STORAGE_KEY);
  } catch {
    return null;
  }
}

/** Читает профиль из localStorage; без него возвращает профиль по умолчанию. */
export function readMenuProfile(): MenuProfile {
  if (typeof window === "undefined") return { ...DEFAULT_MENU_PROFILE };
  const raw = readRawProfile();
  if (!raw) return { ...DEFAULT_MENU_PROFILE };
  try {
    return sanitizeMenuProfile(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_MENU_PROFILE };
  }
}

/** Снимок профиля для useSyncExternalStore: стабильный объект без лишних рендеров. */
export function getMenuProfileSnapshot(): MenuProfile {
  if (typeof window === "undefined" || memoryOnly) return cachedProfile;
  const raw = readRawProfile();
  if (hasCache && raw === cachedRaw) return cachedProfile;
  cachedRaw = raw;
  hasCache = true;
  if (!raw) {
    cachedProfile = DEFAULT_MENU_PROFILE;
    return cachedProfile;
  }
  try {
    cachedProfile = sanitizeMenuProfile(JSON.parse(raw));
  } catch {
    cachedProfile = DEFAULT_MENU_PROFILE;
  }
  return cachedProfile;
}

/** Сервер и первая гидратация видят профиль по умолчанию, клиент — сохранённый. */
export function getMenuProfileServerSnapshot(): MenuProfile {
  return DEFAULT_MENU_PROFILE;
}

/** Подписка на изменения профиля в этой вкладке и в соседних. */
export function subscribeMenuProfile(listener: () => void): () => void {
  profileListeners.add(listener);
  if (typeof window === "undefined")
    return () => profileListeners.delete(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== MENU_PROFILE_STORAGE_KEY) return;
    memoryOnly = false;
    hasCache = false;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    profileListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Сохраняет профиль; ошибки приватного режима не ломают меню. */
export function saveMenuProfile(profile: MenuProfile): void {
  const next = sanitizeMenuProfile(profile);
  const raw = JSON.stringify(next);
  cachedProfile = next;
  cachedRaw = raw;
  hasCache = true;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(MENU_PROFILE_STORAGE_KEY, raw);
      memoryOnly = false;
    } catch {
      // Приватный режим или переполненное хранилище: профиль живёт до перезагрузки.
      memoryOnly = true;
    }
  }
  for (const listener of profileListeners) listener();
}
