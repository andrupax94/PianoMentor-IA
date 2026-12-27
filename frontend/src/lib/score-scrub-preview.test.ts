// description: Tests del store de vista previa del scrub: publicar/leer posicion, avisar solo al cambiar activo/inactivo, aceptar null/NaN como inactivo y easing monotono en ambos sentidos.
// context: Logica pura y de modulo; el DOM/rAF de NoteFallGrid no se testea aqui.

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  getScoreScrubPreview,
  isScoreScrubPreviewActive,
  resetScoreScrubPreview,
  scrubEasePosition,
  setScoreScrubPreview,
  subscribeScoreScrubPreview,
} from "./score-scrub-preview";

afterEach(() => resetScoreScrubPreview());

describe("score-scrub-preview", () => {
  it("publica la posicion y avisa solo al pasar de inactivo a activo y viceversa", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeScoreScrubPreview(listener);

    setScoreScrubPreview(1.5);
    expect(getScoreScrubPreview()).toBe(1.5);
    expect(isScoreScrubPreviewActive()).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);

    // Mover el valor con el scrub ya activo no re-renderiza
    setScoreScrubPreview(2.25);
    expect(getScoreScrubPreview()).toBe(2.25);
    expect(listener).toHaveBeenCalledTimes(1);

    setScoreScrubPreview(null);
    expect(getScoreScrubPreview()).toBeNull();
    expect(isScoreScrubPreviewActive()).toBe(false);
    expect(listener).toHaveBeenCalledTimes(2);

    // null repetido no avisa otra vez
    setScoreScrubPreview(null);
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
  });

  it("trata NaN como inactivo", () => {
    setScoreScrubPreview(3);
    setScoreScrubPreview(Number.NaN);
    expect(getScoreScrubPreview()).toBeNull();
    expect(isScoreScrubPreviewActive()).toBe(false);
  });
});

describe("scrubEasePosition", () => {
  it("avanza hacia delante y hacia atras sin pasarse", () => {
    const forward = scrubEasePosition(0, 10, 0.08, 0.08);
    expect(forward).toBeGreaterThan(0);
    expect(forward).toBeLessThan(10);

    const backward = scrubEasePosition(10, 0, 0.08, 0.08);
    expect(backward).toBeGreaterThan(0);
    expect(backward).toBeLessThan(10);
  });

  it("sin tiempo o con tau invalido no mueve la posicion", () => {
    expect(scrubEasePosition(4, 10, 0)).toBe(4);
    expect(scrubEasePosition(4, 10, 0.016, 0)).toBe(4);
  });
});
