// description: Tests de la geometría del bocadillo: lados preferidos y alternativos, clamp en los cuatro bordes, triángulo acotado y casos sin medida.
// context: Puro con rectángulos simulados.

import { describe, expect, it } from "vitest";

import {
  SPOTLIGHT_DEFAULT_GAP,
  SPOTLIGHT_DEFAULT_PAD,
  placeSpotlight,
  type SpotlightRect,
} from "./spotlight-placement";

const VIEW = { width: 1000, height: 800 };
const BUBBLE = { width: 240, height: 100 };

/** Rectángulo centrado en la pantalla: deja sitio por los cuatro lados. */
const CENTERED: SpotlightRect = { left: 400, top: 350, width: 200, height: 100 };

describe("placeSpotlight", () => {
  it("coloca arriba cuando hay sitio y centra el triángulo en el foco", () => {
    const placed = placeSpotlight(CENTERED, BUBBLE, VIEW);

    expect(placed).not.toBeNull();
    expect(placed?.side).toBe("top");
    expect(placed?.fits).toBe(true);
    // top = 350 - gap 14 - 100; left = centro 500 - 120
    expect(placed?.top).toBe(350 - SPOTLIGHT_DEFAULT_GAP - 100);
    expect(placed?.left).toBe(380);
    // El centro del foco (500) respecto al borde izquierdo de la burbuja (380)
    expect(placed?.arrowOffset).toBe(120);
  });

  it("baja al lado de abajo cuando arriba no cabe", () => {
    const target: SpotlightRect = { left: 400, top: 60, width: 200, height: 100 };
    const placed = placeSpotlight(target, BUBBLE, VIEW);

    expect(placed?.side).toBe("bottom");
    expect(placed?.top).toBe(60 + 100 + SPOTLIGHT_DEFAULT_GAP);
    expect(placed?.fits).toBe(true);
  });

  it("se va a la izquierda si el foco está pegado al borde derecho", () => {
    // Un foco alto pegado arriba y a la derecha: arriba/abajo no dejan sitio
    // (88px) y a la derecha tampoco (8px), pero a la izquierda sobran 588px.
    const target: SpotlightRect = { left: 600, top: 100, width: 380, height: 600 };
    const placed = placeSpotlight(target, BUBBLE, VIEW);

    expect(placed?.side).toBe("left");
    expect(placed?.left).toBe(600 - SPOTLIGHT_DEFAULT_GAP - BUBBLE.width);
    // El triángulo se mide en vertical: centro del foco (400) menos top (350)
    expect(placed?.arrowOffset).toBe(50);
  });

  it("respeta el orden de preferencia que se le pase", () => {
    const placed = placeSpotlight(CENTERED, BUBBLE, VIEW, { prefer: ["bottom"] });

    expect(placed?.side).toBe("bottom");
  });

  it("no se sale por la izquierda: ciñe el bocadillo al margen", () => {
    const target: SpotlightRect = { left: 0, top: 350, width: 20, height: 100 };
    const placed = placeSpotlight(target, BUBBLE, VIEW);

    expect(placed?.left).toBe(SPOTLIGHT_DEFAULT_PAD);
    // El triángulo no puede pegarse a la esquina redondeada
    expect(placed?.arrowOffset).toBe(20);
  });

  it("coloca a la derecha cuando el orden la prefiere y nunca se sale del borde", () => {
    const target: SpotlightRect = { left: 10, top: 350, width: 100, height: 100 };
    const placed = placeSpotlight(target, BUBBLE, VIEW, { prefer: ["right"] });

    expect(placed?.side).toBe("right");
    expect(placed?.left).toBe(10 + 100 + SPOTLIGHT_DEFAULT_GAP);
    expect((placed?.left ?? 0) + BUBBLE.width).toBeLessThanOrEqual(
      VIEW.width - SPOTLIGHT_DEFAULT_PAD,
    );
  });

  it("usa el respaldo centrado y sin flecha cuando el foco ocupa la pantalla", () => {
    const target: SpotlightRect = { left: 0, top: 0, width: 1000, height: 800 };
    const placed = placeSpotlight(target, BUBBLE, VIEW);

    expect(placed?.side).toBe("center");
    expect(placed?.arrowOffset).toBeNull();
    expect(placed?.fits).toBe(false);
    // Centrada en el foco, dentro del área segura
    expect(placed?.left).toBe(380);
    expect(placed?.top).toBe(350);
  });

  it("elige el lado con más hueco y avisa con fits:false cuando ninguno cabe entero", () => {
    // Burbuja alta (400px) sobre un foco ancho: ningún lado llega a los 414px
    // que pide, así que se ciñe al de más hueco (abajo, 388px).
    const target: SpotlightRect = { left: 50, top: 300, width: 900, height: 100 };
    const placed = placeSpotlight(target, { width: 260, height: 400 }, VIEW);

    expect(placed?.fits).toBe(false);
    expect(placed?.side).toBe("bottom");
    expect(placed?.top).toBeGreaterThanOrEqual(SPOTLIGHT_DEFAULT_PAD);
    expect(placed?.top).toBeLessThanOrEqual(VIEW.height - SPOTLIGHT_DEFAULT_PAD - 400);
    expect(placed?.arrowOffset).not.toBeNull();
  });

  it("el área segura admite insets por lado (cabecera sticky)", () => {
    const target: SpotlightRect = { left: 400, top: 140, width: 200, height: 100 };
    const withoutHeader = placeSpotlight(target, BUBBLE, VIEW);
    const withHeader = placeSpotlight(target, BUBBLE, VIEW, { insets: { top: 80 } });

    expect(withoutHeader?.side).toBe("top");
    expect(withHeader?.side).toBe("bottom");
  });

  it("el clamp del triángulo nunca lo despega del borde redondeado", () => {
    const target: SpotlightRect = { left: 100, top: 350, width: 700, height: 100 };
    const placed = placeSpotlight(target, BUBBLE, VIEW);

    expect(placed?.arrowOffset).toBeGreaterThanOrEqual(20);
    expect(placed?.arrowOffset).toBeLessThanOrEqual(BUBBLE.width - 20);
  });

  it("señala la parte visible cuando el foco asoma a medias por abajo", () => {
    const target: SpotlightRect = { left: 400, top: 750, width: 200, height: 100 };
    const placed = placeSpotlight(target, BUBBLE, VIEW);

    expect(placed?.side).toBe("top");
    // La flecha apunta al centro de la franja visible (750..788), no al del rect total
    expect(placed?.left).toBe(380);
    expect(placed?.arrowOffset).toBe(120);
  });

  it("renuncia si el elemento no es medible", () => {
    expect(placeSpotlight({ left: 10, top: 10, width: 0, height: 100 }, BUBBLE, VIEW)).toBeNull();
    expect(placeSpotlight({ left: 10, top: 10, width: 100, height: 0 }, BUBBLE, VIEW)).toBeNull();
    expect(
      placeSpotlight({ left: Number.NaN, top: 10, width: 100, height: 100 }, BUBBLE, VIEW),
    ).toBeNull();
  });

  it("renuncia si el elemento queda fuera de la vista", () => {
    expect(placeSpotlight({ left: 10, top: 1200, width: 100, height: 100 }, BUBBLE, VIEW)).toBeNull();
    expect(placeSpotlight({ left: 1200, top: 10, width: 100, height: 100 }, BUBBLE, VIEW)).toBeNull();
  });

  it("renuncia si el bocadillo o el viewport no tienen tamaño", () => {
    expect(placeSpotlight(CENTERED, { width: 0, height: 100 }, VIEW)).toBeNull();
    expect(placeSpotlight(CENTERED, BUBBLE, { width: 0, height: 0 })).toBeNull();
  });
});
