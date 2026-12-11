// description: Guardián del casing de assets: cada ruta /assets/... referenciada en el
//   código debe existir en public/ con EXACTAMENTE las mismas mayúsculas y minúsculas,
//   y las plantillas dinámicas (p. ej. `icons/${icon}.svg`) deben apuntar a ficheros
//   que existan con el casing del literal. Incluye los nombres `icon: "X"` de los
//   componentes que montan la ruta por plantilla.
// context: El despliegue corre en Linux (case-sensitive) y el desarrollo en Windows
//   (case-insensitive): una referencia `Info.svg` para `info.svg` funciona en local y
//   da 404 en producción (Googlebot ya había indexado el 404 de /assets/icons/Info.svg).
//   Este test detecta el desajuste en local, donde el sistema de ficheros NO avisa.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const SRC_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC_DIR = resolve(SRC_DIR, "..", "public");

const SOURCE_EXTENSIONS = new Set([".ts", ".tsx", ".css"]);

/** Lee todos los ficheros fuente de frontend/src (ruta absoluta -> contenido). */
function readSources(): Map<string, string> {
  const sources = new Map<string, string>();
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
        continue;
      }
      if (!SOURCE_EXTENSIONS.has(`.${entry.name.slice(entry.name.lastIndexOf(".") + 1).toLowerCase()}`)) {
        continue;
      }
      // El propio guardián no se audita: contiene los patrones como texto.
      if (full.endsWith("assets-case.test.ts")) {
        continue;
      }
      sources.set(full, readFileSync(full, "utf8"));
    }
  };
  walk(SRC_DIR);
  return sources;
}

/**
 * ¿Existe `relPath` dentro de `baseDir` comparando cada segmento CASE-SENSITIVE?
 * El fs de Windows no distingue mayúsculas, así que la comparación es contra el
 * listado real del directorio, no contra stat.
 */
function existsWithCase(baseDir: string, relPath: string): boolean {
  const segments = relPath.split(/[\\/]+/).filter(Boolean);
  let current = baseDir;
  for (let i = 0; i < segments.length; i += 1) {
    const want = segments[i];
    if (i === segments.length - 1) {
      let isDir = false;
      try {
        isDir = statSync(join(current, want)).isDirectory();
      } catch {
        return false;
      }
      if (isDir) return true;
      // Fichero: comparar contra el listado real (case-sensitive).
      return readdirSync(current).some((name) => name === want);
    }
    const entry = readdirSync(current, { withFileTypes: true }).find((e) => e.name === want);
    if (!entry || !entry.isDirectory()) return false;
    current = join(current, want);
  }
  return true;
}

/** Rutas literales `/assets/...` en el código. Sin punto final (prosa en comentarios). */
const LITERAL_REF = /\/assets\/[A-Za-z0-9][A-Za-z0-9/._-]*/g;
/** Plantillas que montan una ruta de asset con una variable: /assets/icons/${icon}.svg */
const TEMPLATE_REF = /\/assets\/([A-Za-z0-9-]+)\/\$\{(\w+)\}\.(svg|png|jpg|jpeg|webp)/g;

describe("casing de assets de public/ (producción Linux es case-sensitive)", () => {
  const sources = readSources();

  it("hay código fuente que auditar (el guardián no puede quedar vacío)", () => {
    expect(sources.size).toBeGreaterThan(50);
  });

  it("cada ruta /assets/... literal existe en public/ con el casing exacto", () => {
    const misses: string[] = [];
    for (const [file, content] of sources) {
      const refs = content.match(LITERAL_REF) ?? [];
      for (const ref of refs) {
        const clean = ref.replace(/\.+$/, "").replace(/\/+$/, "");
        if (!existsWithCase(PUBLIC_DIR, clean.slice(1))) {
          misses.push(`${file}: ${clean} (revisa mayúsculas/minúsculas del fichero real)`);
        }
      }
    }
    expect(misses).toEqual([]);
  });

  it("los nombres de las plantillas dinámicas de assets existen con el casing exacto", () => {
    const misses: string[] = [];
    for (const [file, content] of sources) {
      for (const [, dirName, varName, ext] of content.matchAll(TEMPLATE_REF)) {
        // Solo tiene sentido auditar si el componente declara los valores de la
        // variable como literales `varName: "X"`.
        const values = [
          ...content.matchAll(new RegExp(`\\b${varName}:\\s*"([^"]+)"`, "g")),
        ].map((m) => m[1]);
        if (values.length === 0) continue;
        const dir = join(PUBLIC_DIR, "assets", dirName);
        for (const value of values) {
          if (!existsWithCase(dir, `${value}.${ext}`)) {
            misses.push(`${file}: ${dirName}/${varName} -> "${value}.${ext}" no existe con ese casing`);
          }
        }
      }
    }
    expect(misses).toEqual([]);
  });
});
