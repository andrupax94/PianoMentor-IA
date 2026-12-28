// description: Runner del build Android (export estático): lanza `next build` con APP_TARGET=android y verifica que out/ tiene las páginas estáticas, que no se coló el servidor (route handler de NextAuth ni proxy), que el bundle no llama a NextAuth y que los assets locales (audio, Swiper, fuentes, docs, portadas) viajan sin fugas a Google Fonts, CDN ni localhost.
// context: M-001.2/M-001.3/M-001.4; `npm run build:android`. Capacitor copia out/ al APK con `npm run android:sync`.

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const frontendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const nextBin = path.join(frontendDir, "node_modules", "next", "dist", "bin", "next");

const build = spawnSync(process.execPath, [nextBin, "build"], {
  cwd: frontendDir,
  env: { ...process.env, APP_TARGET: "android" },
  stdio: "inherit",
});

if (build.status !== 0) {
  process.exit(build.status ?? 1);
}

const outDir = path.join(frontendDir, "out");
const requiredPages = [
  "index.html",
  "recuperar/index.html",
  "ajustes/index.html",
  "practice/index.html",
  "library/index.html",
  "registro/index.html",
  "documentacion/index.html",
  "legal/aviso-legal/index.html",
  "legal/cookies/index.html",
  "legal/privacidad/index.html",
  "legal/terminos/index.html",
];

const missing = requiredPages.filter((page) => !existsSync(path.join(outDir, page)));
if (missing.length > 0) {
  console.error("build:android: faltan páginas estáticas en out/:");
  for (const page of missing) console.error(`  - ${page}`);
  process.exit(1);
}

const forbiddenDirs = ["api"];
const leaked = forbiddenDirs.filter((dir) => existsSync(path.join(outDir, dir)));
if (leaked.length > 0) {
  console.error(`build:android: el export contiene directorios de servidor: ${leaked.join(", ")}`);
  process.exit(1);
}

const pathsManifest = path.join(frontendDir, ".next", "server", "app-paths-manifest.json");
if (existsSync(pathsManifest)) {
  const routes = Object.keys(JSON.parse(readFileSync(pathsManifest, "utf8")));
  const serverRoutes = routes.filter((route) => route.startsWith("/api/") || route.includes("route.web"));
  if (serverRoutes.length > 0) {
    console.error("build:android: el manifiesto Android incluye rutas de servidor:");
    for (const route of serverRoutes) console.error(`  - ${route}`);
    process.exit(1);
  }
}

const proxyManifest = path.join(frontendDir, ".next", "server", "middleware-manifest.json");
if (existsSync(proxyManifest)) {
  const manifest = JSON.parse(readFileSync(proxyManifest, "utf8"));
  const hasProxy =
    (manifest.middleware && Object.keys(manifest.middleware).length > 0) ||
    (manifest.functions && Object.keys(manifest.functions).length > 0);
  if (hasProxy) {
    console.error("build:android: el export incluye proxy/middleware de servidor");
    process.exit(1);
  }
}

// M-001.3: ningún chunk del export Android puede contener NextAuth ni llamar
// al endpoint de sesión web de Auth.js.
const forbiddenMarkers = ["/api/auth/session", "next-auth"];
function listFiles(dir) {
  const result = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) result.push(...listFiles(full));
    else result.push(full);
  }
  return result;
}
const nextDir = path.join(outDir, "_next");
const chunkFiles = existsSync(nextDir)
  ? listFiles(nextDir).filter((file) => file.endsWith(".js"))
  : [];
const leakedAuth = [];
for (const file of chunkFiles) {
  const content = readFileSync(file, "utf8");
  for (const marker of forbiddenMarkers) {
    if (content.includes(marker)) {
      leakedAuth.push(`${path.relative(outDir, file)} contiene ${marker}`);
    }
  }
}
if (leakedAuth.length > 0) {
  console.error("build:android: el bundle Android incluye código de NextAuth:");
  for (const item of leakedAuth) console.error(`  - ${item}`);
  process.exit(1);
}

// M-001.4: assets empaquetados. Todo lo que la interfaz necesita para arrancar
// y practicar (muestras, Swiper, fuentes, docs, portadas, iconos) debe estar en
// out/ con el casing exacto (Android assets es case-sensitive).
const publicDir = path.join(frontendDir, "public");
const requiredAssets = [
  "audio/piano/manifest.json",
  "vendor/swiper/swiper-bundle.esm.mjs",
  "vendor/swiper/swiper-bundle.min.css",
  "fonts/jetbrains-mono-latin-var.woff2",
  "fonts/material-symbols-outlined.woff2",
  "fonts/OFL-Manrope.txt",
  "fonts/OFL-JetBrainsMono.txt",
  "fonts/LICENSE-MaterialSymbols.txt",
  "assets/covers/bach.jpg",
  "assets/icons/Logo.svg",
  "assets/images/motivo.png",
  "docs/legal/terminos.md",
  "docs/project/readme.md",
];
const missingAssets = requiredAssets.filter((rel) => !existsSync(path.join(outDir, rel)));
if (missingAssets.length > 0) {
  console.error("build:android: faltan assets empaquetados en out/:");
  for (const rel of missingAssets) console.error(`  - ${rel}`);
  process.exit(1);
}

// El manifiesto de muestras y sus MP3 (nombres con casing exacto contra el
// listado real, porque en Windows existsSync sería case-insensitive).
const samplesDir = path.join(outDir, "audio/piano");
const sampleNames = new Set(readdirSync(samplesDir));
const manifestRaw = JSON.parse(readFileSync(path.join(samplesDir, "manifest.json"), "utf8"));
const sampleFiles = Array.isArray(manifestRaw.files) ? manifestRaw.files.map((f) => f.file) : [];
const missingSamples = sampleFiles.filter((file) => !sampleNames.has(file));
const mp3Count = [...sampleNames].filter((name) => name.toLowerCase().endsWith(".mp3")).length;
if (sampleFiles.length === 0 || missingSamples.length > 0 || mp3Count !== sampleFiles.length) {
  console.error(
    `build:android: muestras de piano incompletas (manifiesto=${sampleFiles.length}, mp3=${mp3Count}, faltan=${missingSamples.length})`,
  );
  for (const file of missingSamples.slice(0, 10)) console.error(`  - ${file}`);
  process.exit(1);
}

// Los docs que declara el registro deben existir en out/docs (el visor los
// carga desde /docs/... en local, sin depender del servidor web).
const registry = readFileSync(path.join(frontendDir, "src", "lib", "docs-registry.ts"), "utf8");
const docPaths = [...registry.matchAll(/path:\s*"\/docs\/([^"]+)"/g)].map((m) => m[1]);
const missingDocs = docPaths.filter((rel) => !sampleExistsWithCase(outDir, `docs/${rel}`));
if (docPaths.length === 0 || missingDocs.length > 0) {
  console.error("build:android: faltan documentos del registro en out/docs:");
  for (const rel of missingDocs) console.error(`  - docs/${rel}`);
  process.exit(1);
}

// Fuentes locales: Manrope la bundlea next/font/local en _next/static/media y
// el resto vive en out/fonts; todas deben estar presentes y no vacías.
const mediaDir = path.join(outDir, "_next", "static", "media");
const bundledFonts = existsSync(mediaDir)
  ? readdirSync(mediaDir).filter((name) => name.toLowerCase().endsWith(".woff2"))
  : [];
if (bundledFonts.length === 0) {
  console.error("build:android: next/font/local no bundleó Manrope en _next/static/media");
  process.exit(1);
}
for (const font of ["jetbrains-mono-latin-var.woff2", "material-symbols-outlined.woff2"]) {
  if (statSync(path.join(outDir, "fonts", font)).size === 0) {
    console.error(`build:android: fuente vacía en out/fonts/${font}`);
    process.exit(1);
  }
}

// M-001.4: release sin fugas. Ningún HTML, JS ni CSS del export puede pedir
// Google Fonts, una CDN externa ni un backend localhost. (Los .md de docs sí
// mencionan localhost como documentación de desarrollo: no son llamadas.)
// Única excepción: builds de desarrollo/E2E que apuntan a un backend local con
// ANDROID_ALLOW_LOCAL_API=1 (se avisa por consola). El build de producción NO
// define esa variable y falla si aparece http://localhost.
const allowLocalApi = process.env.ANDROID_ALLOW_LOCAL_API === "1";
if (allowLocalApi) {
  console.warn(
    "build:android: AVISO — ANDROID_ALLOW_LOCAL_API=1: se permite http://localhost (build de desarrollo, no de producción).",
  );
}
const forbiddenNetwork = [
  "fonts.googleapis.com",
  "fonts.gstatic.com",
  "cdn.jsdelivr.net",
  ...(allowLocalApi ? [] : ["http://localhost"]),
];
const webFiles = listFiles(outDir).filter((file) => /\.(html|js|css)$/i.test(file));
const leakedNetwork = [];
for (const file of webFiles) {
  const content = readFileSync(file, "utf8");
  for (const marker of forbiddenNetwork) {
    if (content.includes(marker)) {
      leakedNetwork.push(`${path.relative(outDir, file)} contiene ${marker}`);
    }
  }
}
if (leakedNetwork.length > 0) {
  console.error("build:android: el export Android contiene referencias de red no permitidas:");
  for (const item of leakedNetwork.slice(0, 20)) console.error(`  - ${item}`);
  process.exit(1);
}

// Verovio se importa dinámicamente; su chunk debe viajar en el export (WASM
// embebido en el módulo) para renderizar la partitura sin red.
const verovioChunk = chunkFiles.find((file) => {
  const content = readFileSync(file, "utf8");
  return content.includes("verovio") || content.includes("Verovio");
});
if (!verovioChunk) {
  console.error("build:android: no se encontró el chunk dinámico de Verovio en out/_next/static/chunks");
  process.exit(1);
}

function sampleExistsWithCase(baseDir, relPath) {
  const segments = relPath.split(/[\\/]+/).filter(Boolean);
  let current = baseDir;
  for (let i = 0; i < segments.length; i += 1) {
    const want = segments[i];
    const entries = readdirSync(current, { withFileTypes: true });
    const entry = entries.find((e) => e.name === want);
    if (!entry) return false;
    if (i === segments.length - 1) return entry.isFile();
    if (!entry.isDirectory()) return false;
    current = path.join(current, want);
  }
  return false;
}

console.log(
  `build:android: OK — ${requiredPages.length} páginas estáticas, ${mp3Count} muestras, ${docPaths.length} docs y fuentes locales en out/; sin route handlers, proxy ni NextAuth; sin Google Fonts ni CDN${allowLocalApi ? " (API local permitida para desarrollo)" : " ni localhost"}.`,
);
