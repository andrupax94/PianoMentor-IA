// description: Tests de la decisión del botón atrás nativo (M-001.5): historial, salida sin práctica y doble pulsación con práctica activa.
// context: Función pura de native-back.ts; se ejecuta con npm test.

import { describe, expect, it } from "vitest";

import { decideBackAction, EXIT_CONFIRM_MS } from "./native-back";

describe("decideBackAction", () => {
  it("con historial navega atrás aunque haya práctica activa", () => {
    const result = decideBackAction({
      canGoBack: true,
      hasActiveSession: true,
      lastExitPressAt: 1000,
      now: 1500,
    });
    expect(result).toEqual({ action: "history", lastExitPressAt: 1000 });
  });

  it("en raíz sin práctica sale directamente", () => {
    const result = decideBackAction({
      canGoBack: false,
      hasActiveSession: false,
      lastExitPressAt: 1234,
      now: 5000,
    });
    expect(result).toEqual({ action: "exit", lastExitPressAt: null });
  });

  it("en raíz con práctica pide confirmación la primera vez", () => {
    const result = decideBackAction({
      canGoBack: false,
      hasActiveSession: true,
      lastExitPressAt: null,
      now: 5000,
    });
    expect(result).toEqual({ action: "confirm", lastExitPressAt: 5000 });
  });

  it("con práctica activa la segunda pulsación dentro del margen sale", () => {
    const first = decideBackAction({
      canGoBack: false,
      hasActiveSession: true,
      lastExitPressAt: null,
      now: 5000,
    });
    const second = decideBackAction({
      canGoBack: false,
      hasActiveSession: true,
      lastExitPressAt: first.lastExitPressAt,
      now: 5000 + EXIT_CONFIRM_MS,
    });
    expect(second).toEqual({ action: "exit", lastExitPressAt: null });
  });

  it("si pasa el margen vuelve a pedir confirmación", () => {
    const result = decideBackAction({
      canGoBack: false,
      hasActiveSession: true,
      lastExitPressAt: 5000,
      now: 5000 + EXIT_CONFIRM_MS + 1,
    });
    expect(result).toEqual({ action: "confirm", lastExitPressAt: 5000 + EXIT_CONFIRM_MS + 1 });
  });

  it("un reloj anterior al último aviso no confirma la salida", () => {
    const result = decideBackAction({
      canGoBack: false,
      hasActiveSession: true,
      lastExitPressAt: 5000,
      now: 4999,
    });
    expect(result).toEqual({ action: "confirm", lastExitPressAt: 4999 });
  });
});
