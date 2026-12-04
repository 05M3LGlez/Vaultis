const SETS = Object.freeze({
  upper: "ABCDEFGHJKLMNPQRSTUVWXYZ",
  lower: "abcdefghijkmnopqrstuvwxyz",
  numbers: "23456789",
  symbols: "!@#$%^&*()-_=+[]{}:,.?"
});

function secureIndex(length) {
  if (!Number.isInteger(length) || length < 1 || length > 256) throw new RangeError("Alfabeto no válido.");
  const ceiling = Math.floor(256 / length) * length;
  const sample = new Uint8Array(1);
  let value;
  do { crypto.getRandomValues(sample); value = sample[0]; } while (value >= ceiling);
  return value % length;
}

export function generatePassword(length, options = {}) {
  if (!Number.isInteger(length) || length < 12 || length > 64) throw new RangeError("La longitud debe estar entre 12 y 64 caracteres.");
  const selected = Object.keys(SETS).filter(key => options[key] !== false);
  if (!selected.length) throw new Error("Selecciona al menos un conjunto de caracteres.");
  const groups = selected.map(key => {
    const base = SETS[key];
    if (options.excludeAmbiguous === false) return key === "upper" ? base + "IO" :
      key === "lower" ? base + "l" : key === "numbers" ? base + "01" : base;
    return base;
  });
  const alphabet = [...new Set(groups.join(""))].join("");
  const result = groups.map(group => group[secureIndex(group.length)]);
  while (result.length < length) result.push(alphabet[secureIndex(alphabet.length)]);
  for (let i = result.length - 1; i > 0; i--) {
    const j = secureIndex(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result.join("");
}