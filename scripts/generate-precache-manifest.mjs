import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, relative, resolve, sep } from "node:path";

const root = process.cwd();
const dist = resolve(root, process.env.ORIONGUARD_DIST_DIR || "dist");

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const absolute = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await walk(absolute));
    else if (entry.isFile()) files.push(absolute);
  }
  return files;
}

const packageJson = JSON.parse(await readFile(join(root, "package.json"), "utf8"));
const files = await walk(dist);
const assets = new Set(["./", "./index.html", "./manifest.webmanifest"]);
for (const absolute of files) {
  const rel = relative(dist, absolute).split(sep).join("/");
  if (rel !== "offline-assets.json") assets.add("./" + rel);
}
assets.add("./offline-assets.json");
const manifest = { version: packageJson.version, assets: [...assets].sort() };
await writeFile(join(dist, "offline-assets.json"), JSON.stringify(manifest, null, 2) + "\n", "utf8");
console.log("Offline precache manifest: " + manifest.assets.length + " assets for OrionGuard " + packageJson.version + ".");
