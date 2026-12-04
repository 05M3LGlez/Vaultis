import { argon2id } from "hash-wasm";

const FORMAT = "VAULTIS";
const VERSION = 1;
const KDF = Object.freeze({ name: "Argon2id", version: 19, memoryKiB: 65536, iterations: 3, parallelism: 1, hashLength: 32 });
const CIPHER = "AES-256-GCM";
const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });

export function randomBytes(length) {
  return crypto.getRandomValues(new Uint8Array(length));
}

function toBase64(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

function fromBase64(value, maxBytes = 20 * 1024 * 1024) {
  if (typeof value !== "string" || value.length > Math.ceil(maxBytes * 4 / 3) + 8 ||
      !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) {
    throw new Error("Archivo cifrado no válido.");
  }
  const binary = atob(value);
  if (binary.length > maxBytes) throw new Error("El archivo supera el tamaño permitido.");
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function aad(vaultId, purpose) {
  return encoder.encode("VAULTIS:v" + VERSION + ":" + vaultId + ":" + purpose);
}

async function deriveWrappingKey(password, salt) {
  if (typeof password !== "string" || password.length < 12 || password.length > 1024) {
    throw new Error("La contraseña maestra debe tener entre 12 y 1024 caracteres.");
  }
  const raw = await argon2id({
    password, salt, iterations: KDF.iterations, parallelism: KDF.parallelism,
    memorySize: KDF.memoryKiB, hashLength: KDF.hashLength, outputType: "binary"
  });
  try {
    return await crypto.subtle.importKey("raw", raw, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  } finally {
    raw.fill(0);
  }
}

async function aesEncrypt(key, plaintext, associatedData) {
  const iv = randomBytes(12);
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: associatedData, tagLength: 128 }, key, plaintext
  );
  return { iv: toBase64(iv), ciphertext: toBase64(new Uint8Array(ciphertext)) };
}

async function aesDecrypt(key, item, associatedData) {
  const iv = fromBase64(item?.iv, 12);
  const ciphertext = fromBase64(item?.ciphertext);
  if (iv.length !== 12 || ciphertext.length < 16) throw new Error("Datos cifrados incompletos.");
  return new Uint8Array(await crypto.subtle.decrypt(
    { name: "AES-GCM", iv, additionalData: associatedData, tagLength: 128 }, key, ciphertext
  ));
}

export function validateEnvelope(envelope) {
  if (!envelope || typeof envelope !== "object" || envelope.format !== FORMAT || envelope.formatVersion !== VERSION ||
      typeof envelope.vaultId !== "string" || !/^[0-9a-f-]{36}$/i.test(envelope.vaultId) ||
      envelope.cipher !== CIPHER || !envelope.kdf || envelope.kdf.name !== KDF.name ||
      envelope.kdf.version !== KDF.version || envelope.kdf.memoryKiB !== KDF.memoryKiB ||
      envelope.kdf.iterations !== KDF.iterations || envelope.kdf.parallelism !== KDF.parallelism ||
      envelope.kdf.hashLength !== KDF.hashLength || !envelope.keyWrap || !envelope.data) {
    throw new Error("Versión o parámetros criptográficos no compatibles.");
  }
  const salt = fromBase64(envelope.kdf.salt, 16);
  if (salt.length !== 16) throw new Error("Salt inválido.");
  return salt;
}

export async function createVault(password, initialPayload) {
  const vaultId = crypto.randomUUID();
  const salt = randomBytes(16);
  const wrappingKey = await deriveWrappingKey(password, salt);
  const rawVaultKey = randomBytes(32);
  try {
    const dataKey = await crypto.subtle.importKey("raw", rawVaultKey, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    const keyWrap = await aesEncrypt(wrappingKey, rawVaultKey, aad(vaultId, "key-wrap"));
    const data = await aesEncrypt(dataKey, encoder.encode(JSON.stringify(initialPayload)), aad(vaultId, "vault-data"));
    return {
      dataKey,
      envelope: {
        format: FORMAT, formatVersion: VERSION, vaultId, cipher: CIPHER,
        kdf: { ...KDF, salt: toBase64(salt) }, keyWrap, data,
        createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
      }
    };
  } finally {
    rawVaultKey.fill(0);
  }
}

export async function unlockVault(password, envelope) {
  const salt = validateEnvelope(envelope);
  const wrappingKey = await deriveWrappingKey(password, salt);
  const rawVaultKey = await aesDecrypt(wrappingKey, envelope.keyWrap, aad(envelope.vaultId, "key-wrap"));
  let dataKey;
  try {
    if (rawVaultKey.length !== 32) throw new Error("Clave de bóveda no válida.");
    dataKey = await crypto.subtle.importKey("raw", rawVaultKey, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  } finally {
    rawVaultKey.fill(0);
  }
  const rawPayload = await aesDecrypt(dataKey, envelope.data, aad(envelope.vaultId, "vault-data"));
  try {
    const payload = JSON.parse(decoder.decode(rawPayload));
    if (!payload || payload.schema !== 1 || !Array.isArray(payload.entries)) throw new Error("Contenido de bóveda no compatible.");
    return { dataKey, payload };
  } finally {
    rawPayload.fill(0);
  }
}

export async function encryptSnapshot(dataKey, envelope, payload) {
  validateEnvelope(envelope);
  const data = await aesEncrypt(dataKey, encoder.encode(JSON.stringify(payload)), aad(envelope.vaultId, "vault-data"));
  return { ...envelope, data, updatedAt: new Date().toISOString() };
}

export async function changeMasterPassword(envelope, oldPassword, newPassword) {
  const oldSalt = validateEnvelope(envelope);
  const oldWrappingKey = await deriveWrappingKey(oldPassword, oldSalt);
  const rawVaultKey = await aesDecrypt(oldWrappingKey, envelope.keyWrap, aad(envelope.vaultId, "key-wrap"));
  try {
    if (rawVaultKey.length !== 32) throw new Error("Clave de bóveda no válida.");
    const newSalt = randomBytes(16);
    const newWrappingKey = await deriveWrappingKey(newPassword, newSalt);
    const keyWrap = await aesEncrypt(newWrappingKey, rawVaultKey, aad(envelope.vaultId, "key-wrap"));
    return { ...envelope, kdf: { ...KDF, salt: toBase64(newSalt) }, keyWrap, updatedAt: new Date().toISOString() };
  } finally {
    rawVaultKey.fill(0);
  }
}

export const CRYPTO_POLICY = Object.freeze({ cipher: CIPHER, kdf: KDF, formatVersion: VERSION });