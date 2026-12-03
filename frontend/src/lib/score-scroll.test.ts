// description: Tests de la aguja de la franja de partitura (B-037.2): x por compás y translate saturado.
// context: Lógica pura de src/lib/score-scroll; la misma rejilla que la cascada y el compás de la barra.

import { describe, expect, it } from "vitest";

import { NEEDLE_ANCHOR_RATIO, needleXAt, scoreXAt, scrollTranslate } from "./score-scroll";

/** 4 compases de 1 s (la pieza acaba en 4 s), cajas de 100 px en fila. */
const STARTS = [0, 1, 2, 3];
const END_S = 4;
const BOXES = [0, 1, 2, 3].map((i) => ({ left: i * 100, width: 100 }));

describe("scoreXAt", () => {
  it("devuelve null sin cajas o sin rejilla", () => {
    expect(scoreXAt(1, STARTS, [])).toBeNull();
    expect(scoreXAt(1, [], BOXES)).toBeNull();
    expect(scoreXAt(Number.NaN, STARTS, BOXES)).toBeNull();
  });

  it("el borde izquierdo de la caja es el inicio del compás", () => {
    expect(scoreXAt(0, STARTS, BOXES, END_S)).toBe(0);
    expect(scoreXAt(1, STARTS, BOXES, END_S)).toBe(100);
    expect(scoreXAt(3, STARTS, BOXES, END_S)).toBe(300);
  });

  it("interpola linealmente dentro del compás", () => {
    expect(scoreXAt(1.5, STARTS, BOXES, END_S)).toBeCloseTo(150);
    expect(scoreXAt(2.25, STARTS, BOXES, END_S)).toBeCloseTo(225);
  });

  it("el último compás usa el fin de la pieza como borde derecho", () => {
    expect(scoreXAt(3.5, STARTS, BOXES, END_S)).toBeCloseTo(350);
    expect(scoreXAt(4, STARTS, BOXES, END_S)).toBeCloseTo(400);
  });

  it("satura más allá del final", () => {
    expect(scoreXAt(99, STARTS, BOXES, END_S)).toBeCloseTo(400);
  });

  it("posiciones negativas (cuenta atrás): extrapola hacia la izquierda con la velocidad del compás 1 (B-038)", () => {
    expect(scoreXAt(-1, STARTS, BOXES, END_S)).toBeCloseTo(-100);
    expect(scoreXAt(-2, STARTS, BOXES, END_S)).toBeCloseTo(-200);
    expect(scoreXAt(-0.25, STARTS, BOXES, END_S)).toBeCloseTo(-25);
  });

  it("extrapolación negativa sin segundo compás usa el fin declarado", () => {
    expect(scoreXAt(-1, [0], BOXES.slice(0, 1), 4)).toBeCloseTo(-25);
  });

  it("extrapolación negativa sin nada que la mida: el borde del compás 1", () => {
    expect(scoreXAt(-1, [0], BOXES.slice(0, 1))).toBe(0);
  });

  it("sin fin declarado recorre la última caja entera", () => {
    expect(scoreXAt(3.5, STARTS, BOXES)).toBeCloseTo(350);
  });

  it("acepta cajas de más (compás final más largo en el dibujo)", () => {
    const extra = [...BOXES, { left: 400, width: 100 }];
    expect(scoreXAt(3.75, STARTS, extra, END_S)).toBeCloseTo(375);
  });
});

describe("scrollTranslate + needleXAt (modelo Flowkey, B-037.2)", () => {
  it("al principio la aguja viaja y el contenido va pegado a la izquierda", () => {
    expect(scrollTranslate(0, 400)).toBe(0);
    expect(scrollTranslate(150, 400)).toBe(0);
    expect(needleXAt(0, 400)).toBe(0);
    expect(needleXAt(150, 400)).toBe(150); // la aguja se mueve con la x
  });

  it("al alcanzar el ancla la aguja se planta y corre la partitura", () => {
    expect(scrollTranslate(1000, 400)).toBe(200 - 1000);
    expect(needleXAt(1000, 400)).toBe(200); // plantada en la mitad del contenedor
    expect(NEEDLE_ANCHOR_RATIO).toBe(0.5);
  });

  it("al final la cola pasa por delante de la aguja (sin saturar)", () => {
    expect(scrollTranslate(990, 400)).toBe(200 - 990);
    expect(needleXAt(990, 400)).toBe(200);
  });

  it("respeta un ancla distinto del centro", () => {
    expect(scrollTranslate(800, 400, 1)).toBe(400 - 800);
    expect(needleXAt(100, 400, 1)).toBe(100);
    expect(needleXAt(800, 400, 1)).toBe(400);
  });

  it("la aguja se satura a los bordes del contenedor (preroll incluido)", () => {
    expect(needleXAt(-50, 400)).toBe(0); // cuenta atrás: espera en la izquierda
  });
});
