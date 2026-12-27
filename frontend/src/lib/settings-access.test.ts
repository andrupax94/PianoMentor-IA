// description: Tests puros del guard cliente de /ajustes: comprobando, permitido con sesión y redirección sin sesión.
// context: M-001.2; sin DOM ni hooks, se prueba la decisión que usa SettingsGuard.

import { describe, expect, it } from "vitest";

import { settingsAccessFromSignedIn } from "./settings-access";

describe("settingsAccessFromSignedIn", () => {
  it("mientras no hay respuesta de sesión se queda comprobando", () => {
    expect(settingsAccessFromSignedIn(null)).toBe("checking");
  });

  it("con sesión permite ver ajustes", () => {
    expect(settingsAccessFromSignedIn(true)).toBe("allowed");
  });

  it("sin sesión o con error redirige a la portada", () => {
    expect(settingsAccessFromSignedIn(false)).toBe("redirect");
  });
});
