// description: Tests de la captura de partitura: mide el tamano del SVG de Verovio por width/height o viewBox, rechaza SVG sin tamano y fija el ancho maximo de captura.
// context: La rasterizacion (svgToPng) usa DOM/canvas y se prueba en el navegador; aqui solo la parte pura.

import { describe, expect, it } from "vitest";

import { MAX_CAPTURE_WIDTH, scoreSvgSize } from "./score-capture";

describe("scoreSvgSize", () => {
  it("lee width/height con sufijo px", () => {
    expect(scoreSvgSize('<svg width="4164px" height="247px" viewBox="0 0 1 1"></svg>')).toEqual({
      width: 4164,
      height: 247,
    });
  });

  it("cae al viewBox si faltan width/height", () => {
    expect(scoreSvgSize('<svg viewBox="0 0 1200 300"></svg>')).toEqual({ width: 1200, height: 300 });
  });

  it("lanza si el SVG no declara tamano", () => {
    expect(() => scoreSvgSize("<svg></svg>")).toThrow();
  });

  it("expone el ancho maximo de captura", () => {
    expect(MAX_CAPTURE_WIDTH).toBeGreaterThan(0);
  });
});
