// description: Runner del build Android (export estático): lanza `next build` con APP_TARGET=android y verifica que out/ tiene las páginas estáticas y que no se coló el servidor (route handler de NextAuth ni proxy).
// context: M-001.2; `npm run build:android`. Capacitor copia out/ al APK con `npm run android:sync`.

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

console.log(
  `build:android: OK — ${requiredPages.length} páginas estáticas en out/ sin route handlers, proxy ni NextAuth.`,
);
