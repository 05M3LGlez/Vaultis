import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";

const root = process.cwd();
const packageJson = JSON.parse(await readFile(join(root, "package.json"), "utf8"));
const appVersion = packageJson.version;
if (typeof appVersion !== "string" || appVersion.split(".").length !== 3) throw new Error("Invalid package version.");
const manifestPath = join(root, "android/app/src/main/AndroidManifest.xml");
const variablesPath = join(root, "android/variables.gradle");
const gradlePath = join(root, "android/app/build.gradle");
const activityPath = join(root, "android/app/src/main/java/com/vaultis/app/MainActivity.java");

async function readRequired(path) {
  try { return await readFile(path, "utf8"); }
  catch { throw new Error("No se encontró el archivo Android esperado: " + path); }
}
function setAttribute(tag, name, value) {
  const marker = name + '="';
  const start = tag.indexOf(marker);
  if (start >= 0) {
    const end = tag.indexOf('"', start + marker.length);
    return tag.slice(0, start) + marker + value + '"' + tag.slice(end + 1);
  }
  return tag.replace(/>$/, ' ' + marker + value + '">');
}

let manifest = await readRequired(manifestPath);
manifest = manifest.replace(/<uses-permission\b[^>]*android:name="android\.permission\.INTERNET"[^>]*\/>\s*/g, "");
manifest = manifest.replace(/<application\b[^>]*>/, tag => {
  let result = setAttribute(tag, "android:allowBackup", "false");
  result = setAttribute(result, "android:usesCleartextTraffic", "false");
  result = setAttribute(result, "android:label", "OrionGuard");
  result = setAttribute(result, "android:icon", "@mipmap/ic_launcher");
  result = setAttribute(result, "android:roundIcon", "@mipmap/ic_launcher_round");
  return result;
});
if (!manifest.includes('xmlns:tools="http://schemas.android.com/tools"')) {
  manifest = manifest.replace("<manifest", '<manifest xmlns:tools="http://schemas.android.com/tools"');
}
if (!manifest.includes('android.permission.USE_BIOMETRIC')) {
  manifest = manifest.replace("<application", '<uses-permission android:name="android.permission.USE_BIOMETRIC" />\n    <application');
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
gradle = gradle.replace(/\bversionName\s+["'][^"']+["']/, 'versionName "' + appVersion + '-preview.' + runNumber + '"');
await writeFile(gradlePath, gradle);

await mkdir(dirname(activityPath), { recursive: true });
const javaSource = [
  "package com.vaultis.app;",
  "",
  "import android.os.Bundle;",
  "import android.view.WindowManager;",
  "import com.getcapacitor.BridgeActivity;",
  "",
  "/** Native entry point: blocks screenshots and screen recordings while OrionGuard is open. */",
  "public class MainActivity extends BridgeActivity {",
  "  @Override",
  "  public void onCreate(Bundle savedInstanceState) {",
  "    getWindow().setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE);",
  "    super.onCreate(savedInstanceState);",
  "  }",
  "}",
  ""
].join("\n");
await writeFile(activityPath, javaSource);

const res = join(root, "android/app/src/main/res");
const iconBytes = await readFile(join(root, "public/orionguard-icon.png"));
await mkdir(join(res, "drawable-nodpi"), { recursive: true });
await mkdir(join(res, "mipmap-nodpi"), { recursive: true });
await mkdir(join(res, "mipmap-anydpi-v26"), { recursive: true });
await mkdir(join(res, "values"), { recursive: true });
await writeFile(join(res, "drawable-nodpi/orionguard_icon.png"), iconBytes);
await writeFile(join(res, "mipmap-nodpi/ic_launcher.png"), iconBytes);
await writeFile(join(res, "mipmap-nodpi/ic_launcher_round.png"), iconBytes);
await writeFile(join(res, "values/orionguard_colors.xml"), '<resources><color name="orionguard_icon_background">#03090F</color></resources>');
const adaptive = '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@color/orionguard_icon_background"/><foreground android:drawable="@drawable/orionguard_icon"/></adaptive-icon>';
await writeFile(join(res, "mipmap-anydpi-v26/ic_launcher.xml"), adaptive);
await writeFile(join(res, "mipmap-anydpi-v26/ic_launcher_round.xml"), adaptive);
console.log("OrionGuard launcher icon installed; label updated; INTERNET removed, backup disabled, FLAG_SECURE enabled, SDK 36.");
