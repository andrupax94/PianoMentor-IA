// description: Tests del store del bocadillo: apertura y reemplazo, congelado frente a mensajes posteriores, update sin reabrir, cierre idempotente y reset.
// context: Puro; el congelado es el criterio central.

import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  SPOTLIGHT_DEFAULT_DISMISS,
  dismissSpotlight,
  getSpotlightSnapshot,
  pointAt,
  resetSpotlightStore,
  subscribeSpotlight,
  updateSpotlightText,
} from "./spotlight-store";

describe("spotlight-store", () => {
  beforeEach(() => {
    resetSpotlightStore();
  });

  it("abre con modo señalizar y las reglas de cierre por defecto", () => {
    const opened = pointAt({ target: "score", text: "Fíjate en esta nota" });

    expect(opened).not.toBeNull();
    expect(getSpotlightSnapshot()).toBe(opened);
    expect(opened?.mode).toBe("signal");
    expect(opened?.target).toBe("score");
    expect(opened?.dismiss).toEqual(SPOTLIGHT_DEFAULT_DISMISS);
    expect(opened?.id).toBe(1);
  });

  it("acepta modo enfocar y reglas propias", () => {
    const opened = pointAt({
      target: "mode-selector",
      text: "Cambia aquí de mano",
      mode: "focus",
      dismiss: [{ targetEvent: "note-on" }],
    });

    expect(opened?.mode).toBe("focus");
    expect(opened?.dismiss).toEqual([{ targetEvent: "note-on" }]);
  });

  it("congela el texto: solo updateSpotlightText lo cambia", () => {
    pointAt({ target: "score", text: "Fíjate en esta nota" });

    // Otro mensaje de la conversación no toca el bocadillo: no hay API para ello
    expect(getSpotlightSnapshot()?.text).toBe("Fíjate en esta nota");

    expect(updateSpotlightText("Ahora mira el compás 3")).toBe(true);
    expect(getSpotlightSnapshot()?.text).toBe("Ahora mira el compás 3");
    expect(getSpotlightSnapshot()?.target).toBe("score");
  });

  it("el update conserva id, modo y reglas para no reanimar la entrada", () => {
    const opened = pointAt({
      target: "score",
      text: "Uno",
      mode: "focus",
      dismiss: ["click-outside"],
    });
    updateSpotlightText("Dos");

    const current = getSpotlightSnapshot();
    expect(current?.id).toBe(opened?.id);
    expect(current?.mode).toBe("focus");
    expect(current?.dismiss).toEqual(["click-outside"]);
  });

  it("pointAt con update sobre el mismo target cambia texto sin estrenar id", () => {
    const opened = pointAt({ target: "score", text: "Uno" });
    const updated = pointAt({ target: "score", text: "Dos", update: true });

    expect(updated?.id).toBe(opened?.id);
    expect(updated?.text).toBe("Dos");
  });

  it("pointAt con update sobre otro target abre uno nuevo", () => {
    const opened = pointAt({ target: "score", text: "Uno" });
    const other = pointAt({ target: "tempo", text: "Dos", update: true });

    expect(other?.id).toBeGreaterThan(opened?.id ?? 0);
    expect(other?.target).toBe("tempo");
  });

  it("pointAt reemplaza el bocadillo anterior aunque ya hubiera uno", () => {
    const first = pointAt({ target: "score", text: "Uno" });
    const second = pointAt({ target: "tempo", text: "Dos" });

    expect(second?.id).toBeGreaterThan(first?.id ?? 0);
    expect(getSpotlightSnapshot()?.text).toBe("Dos");
  });

  it("una petición sin target o sin texto no abre nada", () => {
    expect(pointAt({ target: "  ", text: "Hola" })).toBeNull();
    expect(pointAt({ target: "score", text: "   " })).toBeNull();
    expect(getSpotlightSnapshot()).toBeNull();
  });

  it("updateSpotlightText no abre el bocadillo si estaba cerrado", () => {
    expect(updateSpotlightText("Tarde")).toBe(false);
    expect(getSpotlightSnapshot()).toBeNull();
  });

  it("updateSpotlightText no avisa si el texto es el mismo", () => {
    pointAt({ target: "score", text: "Igual" });
    const listener = vi.fn();
    subscribeSpotlight(listener);

    expect(updateSpotlightText("Igual")).toBe(false);
    expect(listener).not.toHaveBeenCalled();
  });

  it("dismissSpotlight cierra y es idempotente", () => {
    const listener = vi.fn();
    subscribeSpotlight(listener);
    pointAt({ target: "score", text: "Uno" });

    dismissSpotlight();
    expect(getSpotlightSnapshot()).toBeNull();

    dismissSpotlight();
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("la baja deja de recibir avisos", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeSpotlight(listener);
    unsubscribe();

    pointAt({ target: "score", text: "Uno" });
    expect(listener).not.toHaveBeenCalled();
  });

  it("la fotografía mantiene la ref mientras no cambie nada", () => {
    pointAt({ target: "score", text: "Uno" });
    const before = getSpotlightSnapshot();

    expect(getSpotlightSnapshot()).toBe(before);
    expect(updateSpotlightText("Uno")).toBe(false);
    expect(getSpotlightSnapshot()).toBe(before);
  });
});
