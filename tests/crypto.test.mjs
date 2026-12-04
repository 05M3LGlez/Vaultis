import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
globalThis.crypto = webcrypto;
globalThis.btoa ??= value => Buffer.from(value, "binary").toString("base64");
globalThis.atob ??= value => Buffer.from(value, "base64").toString("binary");
const { createVault, unlockVault, encryptSnapshot, changeMasterPassword, validateEnvelope } = await import("../src/crypto.js");

test("Argon2id + AES-GCM creates and unlocks a vault", async () => {
  const payload = { schema: 1, entries: [{ id: "1", title: "test", secret: "sensitive-value" }] };
  const created = await createVault("a sufficiently long master phrase", payload);
  assert.equal(created.envelope.kdf.name, "Argon2id");
  assert.equal(created.envelope.cipher, "AES-256-GCM");
  assert.equal(JSON.stringify(created.envelope).includes("sensitive-value"), false);
  const opened = await unlockVault("a sufficiently long master phrase", created.envelope);
  assert.deepEqual(opened.payload, payload);
});

test("wrong master password is rejected", async () => {
  const created = await createVault("a sufficiently long master phrase", { schema: 1, entries: [] });
  await assert.rejects(() => unlockVault("a different master password", created.envelope));
});

test("AES-GCM detects ciphertext tampering", async () => {
  const created = await createVault("a sufficiently long master phrase", { schema: 1, entries: [] });
  const changed = structuredClone(created.envelope);
  const raw = Buffer.from(changed.data.ciphertext, "base64"); raw[2] ^= 1; changed.data.ciphertext = raw.toString("base64");
  await assert.rejects(() => unlockVault("a sufficiently long master phrase", changed));
});

test("master password can be changed without re-encrypting the payload", async () => {
  const created = await createVault("a sufficiently long master phrase", { schema: 1, entries: [{ title: "kept" }] });
  const updated = await changeMasterPassword(created.envelope, "a sufficiently long master phrase", "another strong master phrase");
  assert.equal((await unlockVault("another strong master phrase", updated)).payload.entries[0].title, "kept");
  await assert.rejects(() => unlockVault("a sufficiently long master phrase", updated));
});

test("snapshot updates keep the same vault key wrapper and identity", async () => {
  const created = await createVault("a sufficiently long master phrase", { schema: 1, entries: [] });
  const next = await encryptSnapshot(created.dataKey, created.envelope, { schema: 1, entries: [{ title: "new" }] });
  assert.equal(next.vaultId, created.envelope.vaultId);
  assert.deepEqual(next.keyWrap, created.envelope.keyWrap);
  assert.equal((await unlockVault("a sufficiently long master phrase", next)).payload.entries.length, 1);
});

test("rejects unsupported Argon2 parameters", async () => {
  const created = await createVault("a sufficiently long master phrase", { schema: 1, entries: [] });
  const altered = { ...created.envelope, kdf: { ...created.envelope.kdf, memoryKiB: 1024 } };
  assert.throws(() => validateEnvelope(altered));
});