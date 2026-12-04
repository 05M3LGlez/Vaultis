import test from "node:test";
import assert from "node:assert/strict";
import { analyzePasswordSecurity } from "../src/security-audit.js";

test("audits only login credentials and detects short and reused passwords", () => {
  const result = analyzePasswordSecurity([
    { id: "a", category: "login", secret: "short" },
    { id: "b", category: "login", secret: "a sufficiently long secret" },
    { id: "c", category: "login", secret: "a sufficiently long secret" },
    { id: "card", category: "card", secret: "1234" },
    { id: "note", category: "secure-note", secret: "tiny" }
  ]);
  assert.equal(result.analyzedCount, 3);
  assert.deepEqual([...result.shortIds], ["a"]);
  assert.deepEqual([...result.duplicateIds].sort(), ["b", "c"]);
});

test("rejects invalid audit inputs", () => {
  assert.throws(() => analyzePasswordSecurity(null), TypeError);
  assert.throws(() => analyzePasswordSecurity([], 0), RangeError);
});
