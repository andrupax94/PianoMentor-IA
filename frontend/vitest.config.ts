// description: Configuración de Vitest del frontend: entorno node y tests de src/**/*.test.ts(x).
// context: La suite es pura (sin DOM ni red); fija el entorno y el patrón de ficheros para que npm test, el Explorador de pruebas de VS Code y vitest run coincidan.

// Explorador de pruebas de VS Code y `vitest run` desde la raíz del monorepo (vitest.rootConfig).

import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
  },
});
