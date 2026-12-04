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
  result = setAttribute(result, "android:label", "TANSORO");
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
  const pattern = new RegExp("\\b" + key + "\s*=\s*\\d+");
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
const signingConfigured = process.env.TANSORO_SIGNING_CONFIGURED === "true";
gradle = gradle.replace(
  /\bversionName\s+["'][^"']+["']/,
  'versionName "' + (signingConfigured ? "0.5.0" : "0.5.0-preview." + runNumber) + '"'
);
if (signingConfigured) {
  const required = ["TANSORO_RELEASE_STORE_FILE", "TANSORO_RELEASE_STORE_PASSWORD", "TANSORO_RELEASE_KEY_ALIAS", "TANSORO_RELEASE_KEY_PASSWORD"];
  for (const name of required) {
    if (!process.env[name]) throw new Error("Falta la variable de firma Android: " + name);
  }
  if (!/buildTypes\s*\{\s*release\s*\{/.test(gradle)) {
    throw new Error("No se encontró el bloque buildTypes.release esperado para configurar la firma.");
  }
  gradle = gradle.replace(
    /android\s*\{/,
    `android {
    signingConfigs {
        release {
            storeFile file(System.getenv("TANSORO_RELEASE_STORE_FILE"))
            storePassword System.getenv("TANSORO_RELEASE_STORE_PASSWORD")
            keyAlias System.getenv("TANSORO_RELEASE_KEY_ALIAS")
            keyPassword System.getenv("TANSORO_RELEASE_KEY_PASSWORD")
        }
    }`
  );
  gradle = gradle.replace(
    /(buildTypes\s*\{\s*release\s*\{)/,
    "$1\n            signingConfig signingConfigs.release"
  );
}
await writeFile(gradlePath, gradle);

await mkdir(dirname(activityPath), { recursive: true });
const javaSource = [
  "package com.vaultis.app;",
  "",
  "import android.os.Bundle;",
  "import android.view.WindowManager;",
  "import com.getcapacitor.BridgeActivity;",
  "",
  "/** Native entry point: blocks screenshots and screen recordings while TANSORO is open. */",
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
await mkdir(join(res, "drawable"), { recursive: true });
await mkdir(join(res, "mipmap-anydpi"), { recursive: true });
await mkdir(join(res, "mipmap-anydpi-v26"), { recursive: true });
await mkdir(join(res, "values"), { recursive: true });
const foreground = '<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108"><path android:fillColor="#112C26" android:strokeColor="#287F61" android:strokeWidth="2" android:pathData="M54,8 L88,25 L88,51 C88,73 75,90 54,101 C33,90 20,73 20,51 L20,25 Z"/><path android:fillColor="#00000000" android:strokeColor="#6EE7B7" android:strokeWidth="6.5" android:strokeLineCap="round" android:strokeLineJoin="round" android:pathData="M34,34 L74,34 M54,34 L54,45"/><path android:fillColor="#071712" android:strokeColor="#A5F4D7" android:strokeWidth="2" android:pathData="M54,43 C48,43 44,47 44,53 C44,57 46,60 50,62 L47,75 L61,75 L58,62 C62,60 64,57 64,53 C64,47 60,43 54,43 Z"/></vector>';
await writeFile(join(res, "drawable/tansoro_launcher_foreground.xml"), foreground);
await writeFile(join(res, "values/tansoro_colors.xml"), '<resources><color name="tansoro_icon_background">#0B1417</color></resources>');
const adaptive = '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@color/tansoro_icon_background"/><foreground android:drawable="@drawable/tansoro_launcher_foreground"/></adaptive-icon>';
await writeFile(join(res, "mipmap-anydpi-v26/ic_launcher.xml"), adaptive);
await writeFile(join(res, "mipmap-anydpi-v26/ic_launcher_round.xml"), adaptive);
const legacy = '<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="48dp" android:height="48dp" android:viewportWidth="108" android:viewportHeight="108"><path android:fillColor="#0B1417" android:pathData="M0,0h108v108h-108z"/><path android:fillColor="#112C26" android:strokeColor="#287F61" android:strokeWidth="2" android:pathData="M54,8 L88,25 L88,51 C88,73 75,90 54,101 C33,90 20,73 20,51 L20,25 Z"/><path android:fillColor="#00000000" android:strokeColor="#6EE7B7" android:strokeWidth="6.5" android:strokeLineCap="round" android:strokeLineJoin="round" android:pathData="M34,34 L74,34 M54,34 L54,45"/><path android:fillColor="#071712" android:strokeColor="#A5F4D7" android:strokeWidth="2" android:pathData="M54,43 C48,43 44,47 44,53 C44,57 46,60 50,62 L47,75 L61,75 L58,62 C62,60 64,57 64,53 C64,47 60,43 54,43 Z"/></vector>';
await writeFile(join(res, "mipmap-anydpi/ic_launcher.xml"), legacy);
await writeFile(join(res, "mipmap-anydpi/ic_launcher_round.xml"), legacy);
console.log("TANSORO launcher icon generated; INTERFACE 0.5.0; INTERNET removed, backup disabled, FLAG_SECURE enabled, SDK 36.");
