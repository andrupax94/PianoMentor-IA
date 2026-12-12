// description: Tests de cornerPosition: los márgenes X/Y independientes permiten alinear dos burbujas horizontalmente y separarlas en vertical; el margen único mantiene compatibilidad.
// context: B-033; la burbuja de depuración de tablet comparte X con el chat (8px) y se desplaza en Y (72px). Sin DOM.

import { describe, expect, it } from "vitest";

import { cornerPosition } from "./use-corner-bubble-drag";

describe("cornerPosition", () => {
  it("permite alinear en X y separar en Y desde abajo a la derecha", () => {
    expect(cornerPosition("br", 56, 56, 1178, 765, 8, 72)).toEqual({ x: 1114, y: 637 });
  });

  it("aplica los márgenes X/Y correctos en las cuatro esquinas", () => {
    expect(cornerPosition("tl", 56, 56, 1178, 765, 8, 72)).toEqual({ x: 8, y: 72 });
    expect(cornerPosition("tr", 56, 56, 1178, 765, 8, 72)).toEqual({ x: 1114, y: 72 });
    expect(cornerPosition("bl", 56, 56, 1178, 765, 8, 72)).toEqual({ x: 8, y: 637 });
  });

  it("mantiene el comportamiento anterior cuando recibe un solo margen", () => {
    expect(cornerPosition("br", 56, 56, 1178, 765, 16)).toEqual({ x: 1106, y: 693 });
  });
});
