// description: Build de release Android firmado (M-001.8): export estático con URLs de producción, cap sync, Gradle assembleRelease/bundleRelease con el keystore de release fuera del repo, verificación de firma (apksigner/jarsigner) y copia de artefactos a frontend/android/dist con SHA-256.
// context: `npm run android:release` (APK + AAB), `android:apk:release` (solo APK) y `android:aab:release` (solo AAB). Requiere JAVA_HOME (JDK 21) o java en el PATH y el Android SDK; la firma se lee de frontend/android/keystore.properties (git-ignorado) o variables PM_KEYSTORE_*.

import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const frontendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const androidDir = path.join(frontendDir, "android");
const appDir = path.join(androidDir, "app");

const PROD_API = "https://api.pianomentoria.com";
const PROD_WS = "wss://api.pianomentoria.com";

const args = new Set(process.argv.slice(2));
const buildApk = args.has("--apk") || !args.has("--aab");
const buildAab = args.has("--aab") || !args.has("--apk");

function fail(message) {
  console.error(`build:android:release: ${message}`);
  process.exit(1);
}

function run(command, commandArgs, options = {}) {
  const result = spawnSync(command, commandArgs, {
    stdio: "inherit",
    ...options,
  });
  if (result.error) fail(`${command}: ${result.error.message}`);
  if (result.status !== 0) process.exit(result.status ?? 1);
  return result;
}

function runCapture(command, commandArgs, options = {}) {
  const result = spawnSync(command, commandArgs, {
    encoding: "utf8",
    ...options,
  });
  if (result.error) fail(`${command}: ${result.error.message}`);
  return result;
}

function isJavaHome(dir) {
  if (!dir) return false;
  const javaBin = process.platform === "win32" ? "java.exe" : "java";
  return existsSync(path.join(dir, "bin", javaBin));
}

function resolveJavaHome() {
  if (isJavaHome(process.env.JAVA_HOME)) return process.env.JAVA_HOME;
  // El shell puede traer un JAVA_HOME obsoleto; si `java` del PATH es un JDK,
  // se usa su raíz (bin/..).
  const which = runCapture(process.platform === "win32" ? "where.exe" : "which", ["java"]);
  if (which.status === 0) {
    const first = which.stdout.split(/\r?\n/).map((line) => line.trim()).find(Boolean);
    if (first) {
      const candidate = path.resolve(path.dirname(first), "..");
      if (isJavaHome(candidate)) return candidate;
    }
  }
  fail(
    "no hay un JDK válido: define JAVA_HOME (JDK 21) o pon `java` en el PATH antes de compilar el release",
  );
}

function readProperties(file) {
  const props = {};
  if (!existsSync(file)) return props;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("!")) continue;
    const idx = trimmed.search(/[=:]/);
    if (idx < 0) continue;
    const key = trimmed.slice(0, idx).trim();
    // Desescapa como java.util.Properties (local.properties usa E\:\\Android\\...).
    const value = trimmed.slice(idx + 1).trim().replace(/\\(.)/g, (_, ch) => {
      if (ch === "n") return "\n";
      if (ch === "t") return "\t";
      if (ch === "r") return "\r";
      return ch;
    });
    props[key] = value;
  }
  return props;
}

function resolveSdkDir() {
  const fromEnv = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
  if (fromEnv && existsSync(fromEnv)) return fromEnv;
  const local = readProperties(path.join(androidDir, "local.properties"));
  if (local["sdk.dir"] && existsSync(local["sdk.dir"])) return local["sdk.dir"];
  fail("no se encuentra el Android SDK: define ANDROID_HOME/ANDROID_SDK_ROOT o local.properties");
}

function latestBuildToolFile(sdkDir, relPath) {
  const buildToolsDir = path.join(sdkDir, "build-tools");
  if (!existsSync(buildToolsDir)) return null;
  const versions = readdirSync(buildToolsDir).sort((a, b) => {
    const pa = a.split(".").map(Number);
    const pb = b.split(".").map(Number);
    for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
      const diff = (pb[i] || 0) - (pa[i] || 0);
      if (diff !== 0) return diff;
    }
    return 0;
  });
  for (const version of versions) {
    const full = path.join(buildToolsDir, version, relPath);
    if (existsSync(full)) return full;
  }
  return null;
}

function sha256(file) {
  return createHash("sha256").update(readFileSync(file)).digest("hex").toUpperCase();
}

const javaHome = resolveJavaHome();
const sdkDir = resolveSdkDir();
const env = {
  ...process.env,
  JAVA_HOME: javaHome,
  ANDROID_HOME: sdkDir,
  ANDROID_SDK_ROOT: sdkDir,
  // M-001.8: un release siempre apunta a producción, aunque .env.local apunte
  // al backend de desarrollo del worktree.
  NEXT_PUBLIC_API_URL: PROD_API,
  NEXT_PUBLIC_WS_URL: PROD_WS,
};
delete env.ANDROID_ALLOW_LOCAL_API;

// 1. Export estático con las comprobaciones de assets y fugas de build-android.mjs.
console.log(`build:android:release: export estático (${PROD_API} / ${PROD_WS})`);
run(process.execPath, [path.join(frontendDir, "scripts", "build-android.mjs")], {
  cwd: frontendDir,
  env,
});

// 2. Copiar out/ al proyecto Android.
console.log("build:android:release: cap sync android");
run(process.execPath, [path.join(frontendDir, "node_modules", "@capacitor", "cli", "bin", "capacitor"), "sync", "android"], {
  cwd: frontendDir,
  env,
});

// 3. Gradle: falla si no hay firma de release (guard en app/build.gradle).
const tasks = [];
if (buildApk) tasks.push("assembleRelease");
if (buildAab) tasks.push("bundleRelease");
console.log(`build:android:release: gradlew ${tasks.join(" ")}`);
if (process.platform === "win32") {
  run("cmd.exe", ["/d", "/s", "/c", "gradlew.bat", ...tasks, "--console=plain"], {
    cwd: androidDir,
    env,
  });
} else {
  run("./gradlew", [...tasks, "--console=plain"], { cwd: androidDir, env });
}

const version = readProperties(path.join(androidDir, "version.properties"));
const versionName = version.versionName || "1.0.0";
const versionCode = version.versionCode || "1";
const distDir = path.join(androidDir, "dist");
mkdirSync(distDir, { recursive: true });

const apkPath = path.join(appDir, "build", "outputs", "apk", "release", "app-release.apk");
const aabPath = path.join(appDir, "build", "outputs", "bundle", "release", "app-release.aab");

if (buildApk) {
  if (!existsSync(apkPath)) fail(`no se generó el APK: ${apkPath}`);
  const apksignerJar = latestBuildToolFile(sdkDir, path.join("lib", "apksigner.jar"));
  if (!apksignerJar) fail("no se encontró apksigner.jar en el Android SDK (build-tools/*/lib)");
  const javaExe = path.join(javaHome, "bin", process.platform === "win32" ? "java.exe" : "java");
  console.log("build:android:release: verificando firma del APK con apksigner");
  const verify = runCapture(javaExe, ["-jar", apksignerJar, "verify", "--verbose", "--print-certs", apkPath], { env });
  if (verify.stdout) console.log(verify.stdout.trim());
  if (verify.status !== 0) fail(`apksigner verify falló:\n${verify.stderr || ""}`);
  const apkOut = path.join(distDir, `PianoMentor-AI-${versionName}-${versionCode}-release.apk`);
  copyFileSync(apkPath, apkOut);
  console.log(`APK: ${apkOut}`);
  console.log(`  bytes=${statSync(apkOut).size} sha256=${sha256(apkOut)}`);
}

if (buildAab) {
  if (!existsSync(aabPath)) fail(`no se generó el AAB: ${aabPath}`);
  const jarsignerName = process.platform === "win32" ? "jarsigner.exe" : "jarsigner";
  const jarsigner = path.join(javaHome, "bin", jarsignerName);
  console.log("build:android:release: verificando firma del AAB con jarsigner");
  const verify = runCapture(jarsigner, ["-verify", aabPath], { env });
  const verified = /jar verified/i.test(verify.stdout || "");
  if (verify.status !== 0 || !verified) {
    fail(`jarsigner -verify falló:\n${verify.stdout || ""}${verify.stderr || ""}`);
  }
  console.log("jarsigner: jar verified");
  const aabOut = path.join(distDir, `PianoMentor-AI-${versionName}-${versionCode}-release.aab`);
  copyFileSync(aabPath, aabOut);
  console.log(`AAB: ${aabOut}`);
  console.log(`  bytes=${statSync(aabOut).size} sha256=${sha256(aabOut)}`);
}

console.log("build:android:release: OK");
