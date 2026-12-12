// description: Tests del almacen del diagnostico: publicacion con deduplicacion, stamp creciente, limpieza avisada y peticion de re-medida.
// context: El reset limpia el estado de modulo entre tests.

import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";

import {
  clearScoreDiag,
  getScoreDiagSnapshot,
  publishScoreDiag,
  requestScoreDiagRemeasure,
  resetScoreDiag,
  subscribeScoreDiag,
  subscribeScoreDiagRemeasure,
} from "./score-diag-store";

const notaX = new Map([["n1", 466]]);
const notaM = new Map([["n1", 0]]);
const pentas = new Map([["n1", 0]]);
const cajas = [{ left: 466, width: 100 }];

beforeEach(() => resetScoreDiag());
afterEach(() => resetScoreDiag());

describe("score-diag-store", () => {
  it("publica y notifica una tanda nueva", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeScoreDiag(listener);
    publishScoreDiag(notaX, notaM, pentas, cajas);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(getScoreDiagSnapshot()?.stamp).toBe(1);
    expect(getScoreDiagSnapshot()?.noteX.get("n1")).toBe(466);
    unsubscribe();
  });

  it("no notifica si la medición es idéntica a la anterior", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeScoreDiag(listener);
    publishScoreDiag(notaX, notaM, pentas, cajas);
    publishScoreDiag(notaX, notaM, pentas, cajas);
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it("limpiar borra el snapshot y avisa", () => {
    publishScoreDiag(notaX, notaM, pentas, cajas);
    const listener = vi.fn();
    const unsubscribe = subscribeScoreDiag(listener);
    clearScoreDiag();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(getScoreDiagSnapshot()).toBeNull();
    unsubscribe();
  });

  it("la petición de re-medida llega a los suscritos de ScoreStrip", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeScoreDiagRemeasure(listener);
    requestScoreDiagRemeasure();
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it("el stamp crece entre tandas distintas", () => {
    publishScoreDiag(notaX, notaM, pentas, cajas);
    publishScoreDiag(new Map([["n2", 500]]), notaM, pentas, cajas);
    expect(getScoreDiagSnapshot()?.stamp).toBe(2);
  });
});

