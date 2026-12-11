// description: Tests del umbral de tablet: isTabletWidth (≤1200 px sí
// context: por encima no) y que el umbral compartido sea el que usan modo inmersivo y columna/burbuja.

import { describe, expect, it } from "vitest";

import { isTabletWidth, TABLET_MAX_WIDTH_PX } from "./use-is-tablet";

describe("isTabletWidth", () => {
  it("por debajo y justo en el umbral es tablet", () => {
    expect(isTabletWidth(0)).toBe(true);
    expect(isTabletWidth(768)).toBe(true);
    expect(isTabletWidth(TABLET_MAX_WIDTH_PX)).toBe(true);
  });

  it("por encima del umbral ya no es tablet", () => {
    expect(isTabletWidth(TABLET_MAX_WIDTH_PX + 1)).toBe(false);
    expect(isTabletWidth(1440)).toBe(false);
  });

  it("el umbral compartido es el del modo inmersivo (1200 px)", () => {
    expect(TABLET_MAX_WIDTH_PX).toBe(1200);
  });
});
