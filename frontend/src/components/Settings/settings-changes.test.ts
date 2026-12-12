// description: Tests de los cambios pendientes de una sección: vacío o igual a lo guardado no cuenta; cualquier campo distinto sí.
// context: U-009.4; el botón «Aplicar cambios» solo se muestra cuando hasSettingsChanges devuelve true. Sin DOM.

import { describe, expect, it } from "vitest";

import { hasSettingsChanges } from "./settings-changes";

describe("hasSettingsChanges", () => {
  it("no hay cambios sin campos pendientes", () => {
    expect(hasSettingsChanges({}, {})).toBe(false);
    expect(hasSettingsChanges({}, { color: "#f5a623" })).toBe(false);
  });

  it("no hay cambios si el valor elegido es el guardado", () => {
    expect(hasSettingsChanges({ color: "#f5a623" }, { color: "#f5a623" })).toBe(false);
  });

  it("hay cambios si un campo difiere de lo guardado", () => {
    expect(hasSettingsChanges({ color: "#a4d1fd" }, { color: "#f5a623" })).toBe(true);
  });

  it("hay cambios si el campo aún no tenía valor guardado", () => {
    expect(hasSettingsChanges({ color: "#a4d1fd" }, {})).toBe(true);
  });

  it("basta con que uno de varios campos difiera", () => {
    expect(
      hasSettingsChanges(
        { color: "#f5a623", name: "Andrés" },
        { color: "#f5a623", name: "Andres" },
      ),
    ).toBe(true);
  });
});
