// description: Tests de las reglas de cierre por puntero y por evento del foco (incluidas las combinaciones por defecto).
// context: Puro.

import { describe, expect, it } from "vitest";

import {
  isInsideSpotlightRect,
  shouldDismissOnPointer,
  shouldDismissOnTargetEvent,
} from "./spotlight-dismiss";

const TARGET = { left: 100, top: 100, width: 200, height: 100 };
const OUTSIDE = { x: 20, y: 20 };
const INSIDE = { x: 150, y: 150 };

describe("spotlight-dismiss", () => {
  it("reconoce el interior del foco", () => {
    expect(isInsideSpotlightRect(TARGET, INSIDE)).toBe(true);
    expect(isInsideSpotlightRect(TARGET, { x: 100, y: 100 })).toBe(true);
    expect(isInsideSpotlightRect(TARGET, { x: 99, y: 150 })).toBe(false);
    expect(isInsideSpotlightRect(TARGET, OUTSIDE)).toBe(false);
  });

  it("el margen del foco admite un inflado", () => {
    expect(isInsideSpotlightRect(TARGET, { x: 95, y: 150 }, 8)).toBe(true);
    expect(isInsideSpotlightRect(TARGET, { x: 88, y: 150 }, 8)).toBe(false);
  });

  it("por defecto un clic suelto fuera no cierra; el doble sí", () => {
    const rules = ["double-click-outside", "click-target"] as const;

    expect(shouldDismissOnPointer(rules, { point: OUTSIDE, doubleClick: false }, TARGET)).toBe(false);
    expect(shouldDismissOnPointer(rules, { point: OUTSIDE, doubleClick: true }, TARGET)).toBe(true);
  });

  it("por defecto un clic simple dentro del foco cierra", () => {
    const rules = ["double-click-outside", "click-target"] as const;

    expect(shouldDismissOnPointer(rules, { point: INSIDE, doubleClick: false }, TARGET)).toBe(true);
  });

  it("«cualquier clic fuera» cierra con un clic simple", () => {
    expect(
      shouldDismissOnPointer(["click-outside"], { point: OUTSIDE, doubleClick: false }, TARGET),
    ).toBe(true);
    expect(
      shouldDismissOnPointer(["click-outside"], { point: INSIDE, doubleClick: false }, TARGET),
    ).toBe(false);
  });

  it("sin reglas de puntero solo queda el botón «Cerrar» y Escape", () => {
    expect(shouldDismissOnPointer([], { point: OUTSIDE, doubleClick: true }, TARGET)).toBe(false);
    expect(shouldDismissOnPointer([], { point: INSIDE, doubleClick: true }, TARGET)).toBe(false);
  });

  it("un evento del foco cierra si está en las reglas", () => {
    const rules = [{ targetEvent: "note-on" }] as const;

    expect(shouldDismissOnTargetEvent(rules, "note-on")).toBe(true);
    expect(shouldDismissOnTargetEvent(rules, "note-off")).toBe(false);
    expect(shouldDismissOnTargetEvent(["click-target"], "note-on")).toBe(false);
  });

  it("las reglas de puntero y de evento conviven", () => {
    const rules = ["click-outside", { targetEvent: "note-on" }] as const;

    expect(shouldDismissOnPointer(rules, { point: OUTSIDE, doubleClick: false }, TARGET)).toBe(true);
    expect(shouldDismissOnTargetEvent(rules, "note-on")).toBe(true);
  });
});
