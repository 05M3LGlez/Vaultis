const STORAGE_KEY = "vaultis.preferences.v1";
const ALLOWED_IDLE_MINUTES = new Set([1, 2, 3, 5, 10, 15, 30]);
const ALLOWED_THEMES = new Set(["system", "carbon", "obsidian", "midnight", "evergreen", "porcelain"]);
const ALLOWED_ACCENTS = new Set(["gold", "blue", "emerald", "violet", "rose"]);
const ALLOWED_CLIPBOARD_SECONDS = new Set([0, 10, 20, 30, 60]);
const ALLOWED_BIOMETRIC_LEVELS = new Set(["strong", "extended"]);

export const DEFAULT_PREFERENCES = Object.freeze({
  idleMinutes: 5,
  theme: "carbon",
  accent: "gold",
  carbonFiber: true,
  compactMode: false,
  reduceMotion: false,
  lockOnBackground: true,
  clipboardClearSeconds: 20,
  biometricLevel: "strong",
  confirmDelete: true
});

export function normalizePreferences(value) {
  const idleMinutes = Number(value?.idleMinutes);
  const oldTheme = value?.theme;
  const theme = oldTheme === "dark" ? "carbon" : oldTheme === "light" ? "porcelain" : oldTheme;
  const clipboardClearSeconds = Number(value?.clipboardClearSeconds);
  return {
    idleMinutes: ALLOWED_IDLE_MINUTES.has(idleMinutes) ? idleMinutes : DEFAULT_PREFERENCES.idleMinutes,
    theme: ALLOWED_THEMES.has(theme) ? theme : DEFAULT_PREFERENCES.theme,
    accent: ALLOWED_ACCENTS.has(value?.accent) ? value.accent : DEFAULT_PREFERENCES.accent,
    carbonFiber: typeof value?.carbonFiber === "boolean" ? value.carbonFiber : DEFAULT_PREFERENCES.carbonFiber,
    compactMode: typeof value?.compactMode === "boolean" ? value.compactMode : DEFAULT_PREFERENCES.compactMode,
    reduceMotion: typeof value?.reduceMotion === "boolean" ? value.reduceMotion : DEFAULT_PREFERENCES.reduceMotion,
    lockOnBackground: typeof value?.lockOnBackground === "boolean" ? value.lockOnBackground : DEFAULT_PREFERENCES.lockOnBackground,
    clipboardClearSeconds: ALLOWED_CLIPBOARD_SECONDS.has(clipboardClearSeconds) ? clipboardClearSeconds : DEFAULT_PREFERENCES.clipboardClearSeconds,
    biometricLevel: ALLOWED_BIOMETRIC_LEVELS.has(value?.biometricLevel) ? value.biometricLevel : DEFAULT_PREFERENCES.biometricLevel,
    confirmDelete: typeof value?.confirmDelete === "boolean" ? value.confirmDelete : DEFAULT_PREFERENCES.confirmDelete
  };
}

export function loadPreferences(storage) {
  try {
    const target = storage ?? globalThis.localStorage;
    const serialized = target?.getItem(STORAGE_KEY);
    return serialized ? normalizePreferences(JSON.parse(serialized)) : { ...DEFAULT_PREFERENCES };
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export function savePreferences(value, storage) {
  const normalized = normalizePreferences(value);
  try {
    const target = storage ?? globalThis.localStorage;
    if (!target?.setItem) return false;
    target.setItem(STORAGE_KEY, JSON.stringify(normalized));
    return true;
  } catch {
    return false;
  }
}
