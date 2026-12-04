export function analyzePasswordSecurity(entries, minimumLength = 12) {
  if (!Array.isArray(entries)) throw new TypeError("Las entradas deben ser una lista.");
  if (!Number.isInteger(minimumLength) || minimumLength < 1) {
    throw new RangeError("La longitud mínima de referencia no es válida.");
  }

  const credentials = entries.filter(entry =>
    entry && entry.category === "login" &&
    typeof entry.secret === "string" && entry.secret.length > 0 &&
    (typeof entry.id === "string" || typeof entry.id === "number")
  );
  const shortIds = new Set();
  const duplicateIds = new Set();
  const ownersBySecret = new Map();

  for (const entry of credentials) {
    if (entry.secret.length < minimumLength) shortIds.add(entry.id);
    const owner = ownersBySecret.get(entry.secret);
    if (owner !== undefined) {
      duplicateIds.add(owner);
      duplicateIds.add(entry.id);
    } else {
      ownersBySecret.set(entry.secret, entry.id);
    }
  }

  return { analyzedCount: credentials.length, shortIds, duplicateIds };
}
