import test from "node:test";
import assert from "node:assert/strict";
import { shouldAutoUnlockBiometric } from "../src/biometric-flow.js";

const ready = {
  hasVault:true, enabled:true, available:true,
  unlocked:false, attempted:false, inProgress:false
};

test("auto-prompts when a saved vault and supported biometrics are ready", () => {
  assert.equal(shouldAutoUnlockBiometric(ready), true);
});

for (const [label, override] of [
  ["no vault exists", {hasVault:false}],
  ["biometric access is disabled", {enabled:false}],
  ["compatible biometrics are unavailable", {available:false}],
  ["the vault is already unlocked", {unlocked:true}],
  ["an attempt already occurred on this gate", {attempted:true}],
  ["an authentication is already in progress", {inProgress:true}]
]) {
  test("does not auto-prompt when " + label, () => {
    assert.equal(shouldAutoUnlockBiometric({...ready, ...override}), false);
  });
}
