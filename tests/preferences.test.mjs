import test from "node:test";
import assert from "node:assert/strict";
import { loadPreferences, savePreferences, normalizePreferences } from "../src/preferences.js";

function createStorage() {
  const values = new Map();
  return {
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, String(value))
  };
}

test("persists and restores an allowed idle timeout", () => {
  const storage = createStorage();
  assert.equal(savePreferences({ idleMinutes: 3 }, storage), true);
  assert.deepEqual(loadPreferences(storage), { idleMinutes: 3 });
});

test("falls back to the safe default for malformed or unsupported preferences", () => {
  const storage = createStorage();
  storage.setItem("vaultis.preferences.v1", "{invalid");
  assert.deepEqual(loadPreferences(storage), { idleMinutes: 5 });
  assert.deepEqual(normalizePreferences({ idleMinutes: 999 }), { idleMinutes: 5 });
});

test("handles unavailable preference storage without breaking the app", () => {
  const storage = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } };
  assert.deepEqual(loadPreferences(storage), { idleMinutes: 5 });
  assert.equal(savePreferences({ idleMinutes: 10 }, storage), false);
});
