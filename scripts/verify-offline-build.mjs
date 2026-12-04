import { access, readFile } from "node:fs/promises";
import { resolve, join } from "node:path";

const dist = resolve(process.cwd(), "dist");
const manifestPath = join(dist, "offline-assets.json");
const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
if (!Array.isArray(manifest.assets) || manifest.assets.length < 4) {
  throw new Error("El manifiesto offline está vacío o incompleto.");
}
for (const asset of manifest.assets) {
  if (typeof asset !== "string" || !asset.startsWith("./") || asset.includes("..")) {
    throw new Error("Ruta de precache no permitida: " + String(asset));
  }
  const target = asset === "./" ? join(dist, "index.html") : join(dist, asset.slice(2));
  try { await access(target); }
  catch { throw new Error("Falta un recurso incluido en el precache: " + asset); }
}
for (const required of ["./index.html", "./sw.js", "./manifest.webmanifest", "./offline-assets.json"]) {
  if (!manifest.assets.includes(required)) throw new Error("Falta el recurso obligatorio " + required + ".");
}
const html = await readFile(join(dist, "index.html"), "utf8");
if (!html.includes("connect-src 'self'")) throw new Error("La CSP debe restringir las conexiones a recursos del mismo origen.");
if (html.includes('src="https://') || html.includes('href="https://')) {
  throw new Error("La interfaz contiene una dependencia externa en src/href.");
}
console.log("Offline build verified: " + manifest.assets.length + " bundled assets, local CSP, no external HTML dependencies.");
