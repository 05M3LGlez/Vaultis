import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
globalThis.crypto = webcrypto;
const { generatePassword } = await import("../src/password-generator.js");

test("generates requested length and all selected groups", () => {
  const value = generatePassword(40, { upper: true, lower: true, numbers: true, symbols: true });
  assert.equal(value.length, 40);
  assert.match(value, /[A-Z]/); assert.match(value, /[a-z]/);
  assert.match(value, /[0-9]/); assert.match(value, /[^A-Za-z0-9]/);
});
test("excludes ambiguous characters when requested", () => {
  const value = generatePassword(64, { upper: true, lower: true, numbers: true, symbols: false, excludeAmbiguous: true });
  assert.doesNotMatch(value, /[0O1Il]/);
});
test("uses only selected groups", () => {
  assert.match(generatePassword(20, { upper: false, lower: false, numbers: true, symbols: false }), /^[23456789]+$/);
});
test("rejects invalid configuration", () => {
  assert.throws(() => generatePassword(8));
  assert.throws(() => generatePassword(24, { upper: false, lower: false, numbers: false, symbols: false }));
});