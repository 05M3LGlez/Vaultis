const STORAGE_KEY = "vaultis.preferences.v1";
const ALLOWED_IDLE_MINUTES = new Set([1, 3, 5, 10]);
const ALLOWED_THEMES = new Set(["system", "light", "dark"]);
export const DEFAULT_PREFERENCES = Object.freeze({ idleMinutes: 5, theme: "system" });
export function normalizePreferences(value) {
  const idleMinutes = Number(value?.idleMinutes);
  const theme = ALLOWED_THEMES.has(value?.theme) ? value.theme : DEFAULT_PREFERENCES.theme;
  return { idleMinutes: ALLOWED_IDLE_MINUTES.has(idleMinutes) ? idleMinutes : DEFAULT_PREFERENCES.idleMinutes, theme };
}
export function loadPreferences(storage) {
  try {
    const target = storage ?? globalThis.localStorage;
    const serialized = target?.getItem(STORAGE_KEY);
    return serialized ? normalizePreferences(JSON.parse(serialized)) : { ...DEFAULT_PREFERENCES };
  } catch { return { ...DEFAULT_PREFERENCES }; }
}
export function savePreferences(value, storage) {
  const normalized = normalizePreferences(value);
  try {
    const target = storage ?? globalThis.localStorage;
    if (!target?.setItem) return false;
    target.setItem(STORAGE_KEY, JSON.stringify(normalized));
    return true;
  } catch { return false; }
}
