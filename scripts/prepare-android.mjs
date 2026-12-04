import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";

const root = process.cwd();
const manifestPath = join(root, "android/app/src/main/AndroidManifest.xml");
const variablesPath = join(root, "android/variables.gradle");
const gradlePath = join(root, "android/app/build.gradle");
const activityPath = join(root, "android/app/src/main/java/com/vaultis/app/MainActivity.java");

async function readRequired(path) {
  try { return await readFile(path, "utf8"); }
  catch { throw new Error("No se encontró el archivo Android esperado: " + path); }
}
function setAttribute(tag, name, value) {
  const pattern = new RegExp("\\s" + name + "=\"[^\"]*\"");
  if (pattern.test(tag)) return tag.replace(pattern, " " + name + "=\"" + value + "\"");
  return tag.replace(/>$/, " " + name + "=\"" + value + "\">");
}

let manifest = await readRequired(manifestPath);
manifest = manifest.replace(/<uses-permission\b[^>]*android:name="android\.permission\.INTERNET"[^>]*\/>\s*/g, "");
manifest = manifest.replace(/<application\b[^>]*>/, tag => {
  let result = setAttribute(tag, "android:allowBackup", "false");
  result = setAttribute(result, "android:usesCleartextTraffic", "false");
  return result;
});
if (!manifest.includes('xmlns:tools="http://schemas.android.com/tools"')) {
  manifest = manifest.replace("<manifest", '<manifest xmlns:tools="http://schemas.android.com/tools"');
}
if (!manifest.includes('android.permission.USE_BIOMETRIC')) {
  manifest = manifest.replace(/<application\\b/, '<uses-permission android:name="android.permission.USE_BIOMETRIC" />\\n    <application');
}
if (!/tools:node="remove"/.test(manifest)) {
  manifest = manifest.replace(/<application\b/, '<uses-permission android:name="android.permission.INTERNET" tools:node="remove" />\n    <application');
}
await writeFile(manifestPath, manifest);

let variables = await readRequired(variablesPath);
for (const [key, value] of [["minSdkVersion",24],["compileSdkVersion",36],["targetSdkVersion",36]]) {
  const pattern = new RegExp("\\b" + key + "\\s*=\\s*\\d+");
  if (!pattern.test(variables)) throw new Error("No se encontró " + key + " en variables.gradle.");
  variables = variables.replace(pattern, key + " = " + value);
}
await writeFile(variablesPath, variables);

let gradle = await readRequired(gradlePath);
const runNumber = Number(process.env.GITHUB_RUN_NUMBER || 1);
if (!Number.isSafeInteger(runNumber) || runNumber < 1) throw new Error("GITHUB_RUN_NUMBER no válido.");
if (!/\bversionCode\s+\d+/.test(gradle)) throw new Error("No se encontró versionCode en app/build.gradle.");
gradle = gradle.replace(/\bversionCode\s+\d+/, "versionCode " + runNumber);
if (!/\bversionName\s+["'][^"']+["']/.test(gradle)) throw new Error("No se encontró versionName en app/build.gradle.");
gradle = gradle.replace(/\bversionName\s+["'][^"']+["']/, 'versionName "0.1.0-preview.' + runNumber + '"');
await writeFile(gradlePath, gradle);

await mkdir(dirname(activityPath), { recursive: true });
await writeFile(activityPath, 'package com.vaultis.app;\n\nimport android.os.Bundle;\nimport android.view.WindowManager;\nimport com.getcapacitor.BridgeActivity;\n\n/** Native entry point: blocks screenshots and screen recordings while VAULTIS is open. */\npublic class MainActivity extends BridgeActivity {\n  @Override\n  public void onCreate(Bundle savedInstanceState) {\n    getWindow().setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE);\n    super.onCreate(savedInstanceState);\n  }\n}\n');

const res = join(root, "android/app/src/main/res");
await mkdir(join(res, "drawable"), { recursive: true });
await mkdir(join(res, "mipmap-anydpi-v26"), { recursive: true });
await mkdir(join(res, "values"), { recursive: true });
await writeFile(join(res, "drawable/ic_vaultis_foreground.xml"),
  '<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108"><path android:fillColor="#0B3023" android:pathData="M54,10 L88,28 L88,53 C88,75 75,90 54,100 C33,90 20,75 20,53 L20,28 Z"/><path android:strokeColor="#6EE7B7" android:strokeWidth="7" android:strokeLineCap="round" android:pathData="M54,32 L54,76 M38,45 L70,45"/></vector>');
await writeFile(join(res, "values/vaultis_colors.xml"), '<resources><color name="vaultis_icon_background">#101419</color></resources>');
const adaptive = '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@color/vaultis_icon_background"/><foreground android:drawable="@drawable/ic_vaultis_foreground"/></adaptive-icon>';
await writeFile(join(res, "mipmap-anydpi-v26/ic_launcher.xml"), adaptive);
await writeFile(join(res, "mipmap-anydpi-v26/ic_launcher_round.xml"), adaptive);

console.log("Android hardening applied: INTERNET blocked by manifest merger, backup disabled, FLAG_SECURE enabled, SDK 36.");
