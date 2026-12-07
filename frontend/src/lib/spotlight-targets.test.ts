// description: Tests del catalogo de destinos: lista cerrada (logo y partitura, espejo del backend), validacion de nombres inventados y resolucion del elemento marcado (incluido el caso sin DOM).
// context: Puro; sin DOM real.

import { describe, expect, it } from "vitest";

import {
  SPOTLIGHT_TARGET_ATTRIBUTE,
  SPOTLIGHT_TARGETS,
  isSpotlightTargetName,
  resolveSpotlightTarget,
} from "./spotlight-targets";

describe("spotlight-targets", () => {
  it("acepta los destinos del catálogo", () => {
    for (const name of SPOTLIGHT_TARGETS) {
      expect(isSpotlightTargetName(name)).toBe(true);
    }
  });

  it("rechaza nombres libres, selectores y rutas", () => {
    expect(isSpotlightTargetName("score")).toBe(false);
    expect(isSpotlightTargetName("#score")).toBe(false);
    expect(isSpotlightTargetName("div > svg")).toBe(false);
    expect(isSpotlightTargetName("")).toBe(false);
  });

  it("el catálogo mantiene el espejo con el backend", () => {
    // La contraparte vive en POINT_AT_TARGETS (backend/src/piano_mentor/tools.py):
    // dos listas con los mismos nombres, en el mismo orden.
    expect(SPOTLIGHT_TARGETS).toEqual(["logo", "partitura"]);
  });

  it("no resuelve un nombre fuera del catálogo ni sin documento", () => {
    expect(resolveSpotlightTarget("#score")).toBeNull();
    expect(resolveSpotlightTarget("logo")).toBeNull(); // entorno node: sin DOM
  });

  it("el atributo es el contrato con los componentes", () => {
    expect(SPOTLIGHT_TARGET_ATTRIBUTE).toBe("data-mentor-target");
  });
});
