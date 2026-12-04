import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_PREFERENCES, loadPreferences, savePreferences, normalizePreferences } from "../src/preferences.js";

function createStorage() {
  const values = new Map();
  return {
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, String(value))
  };
}

test("persists and restores the complete settings profile", () => {
  const storage = createStorage();
  const selected = {
    ...DEFAULT_PREFERENCES,
    idleMinutes: 15,
    theme: "midnight",
    accent: "violet",
    carbonFiber: false,
    compactMode: true,
    reduceMotion: true,
    lockOnBackground: false,
    clipboardClearSeconds: 60,
    biometricLevel: "extended",
    confirmDelete: false
  };
  assert.equal(savePreferences(selected, storage), true);
  assert.deepEqual(loadPreferences(storage), selected);
});

test("migrates older light and dark theme preferences", () => {
  const storage = createStorage();
  storage.setItem("vaultis.preferences.v1", JSON.stringify({ idleMinutes: 3, theme: "dark" }));
  assert.deepEqual(loadPreferences(storage), { ...DEFAULT_PREFERENCES, idleMinutes: 3, theme: "carbon" });
  storage.setItem("vaultis.preferences.v1", JSON.stringify({ idleMinutes: 1, theme: "light" }));
  assert.deepEqual(loadPreferences(storage), { ...DEFAULT_PREFERENCES, idleMinutes: 1, theme: "porcelain" });
});

test("normalizes invalid and missing settings to safe defaults", () => {
  assert.deepEqual(normalizePreferences({
    idleMinutes: 999,
    theme: "neon",
    accent: "unknown",
    carbonFiber: "yes",
    clipboardClearSeconds: 999,
    biometricLevel: "face-unrestricted"
  }), DEFAULT_PREFERENCES);
  const old = normalizePreferences({ idleMinutes: 10, theme: "carbon" });
  assert.equal(old.idleMinutes, 10);
  assert.equal(old.confirmDelete, true);
  assert.equal(old.lockOnBackground, true);
});

test("handles unavailable preference storage without breaking the app", () => {
  const storage = {
    getItem() { throw new Error("blocked"); },
    setItem() { throw new Error("blocked"); }
  };
  assert.deepEqual(loadPreferences(storage), DEFAULT_PREFERENCES);
  assert.equal(savePreferences({ ...DEFAULT_PREFERENCES, theme: "porcelain" }, storage), false);
});
