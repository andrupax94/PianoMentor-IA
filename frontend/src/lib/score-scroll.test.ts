// description: Tests de la aguja y su inversa: bordes de compas, interpolacion lineal, ultimo compas con end_s y sin el, saturacion fuera de rango, cajas de mas, modelo Flowkey (scrollTranslate sin saturar, needleXAt a [0, ancla]) y timeAtX (B-037.4): mapeo x→tiempo, validacion de extremos (clic antes del inicio o pasado el fin satura), roundtrip con scoreXAt en todo el rango y compas unico sin fin.
// context: B-037.2/B-037.4; fija el contrato de la sincronia partitura ↔ transporte y de la interaccion clic/arrastre.

import { describe, expect, it } from "vitest";

import { NEEDLE_ANCHOR_RATIO, needleXAt, scoreXAt, scrollTranslate, timeAtX } from "./score-scroll";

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

describe("timeAtX (inversa para la interacción, B-037.4)", () => {
  it("devuelve null sin cajas o sin rejilla", () => {
    expect(timeAtX(150, STARTS, [])).toBeNull();
    expect(timeAtX(150, [], BOXES)).toBeNull();
    expect(timeAtX(Number.NaN, STARTS, BOXES)).toBeNull();
  });

  it("el borde izquierdo de la caja es el inicio del compás y dentro interpola", () => {
    expect(timeAtX(0, STARTS, BOXES, END_S)).toBe(0);
    expect(timeAtX(100, STARTS, BOXES, END_S)).toBe(1);
    expect(timeAtX(150, STARTS, BOXES, END_S)).toBeCloseTo(1.5);
    expect(timeAtX(225, STARTS, BOXES, END_S)).toBeCloseTo(2.25);
  });

  it("el último compás usa el fin de la pieza como borde derecho", () => {
    expect(timeAtX(350, STARTS, BOXES, END_S)).toBeCloseTo(3.5);
    expect(timeAtX(400, STARTS, BOXES, END_S)).toBeCloseTo(4);
  });

  it("validación de extremos: clic antes del inicio o pasado el fin satura (ni atrás del 0 ni más allá del final)", () => {
    expect(timeAtX(-500, STARTS, BOXES, END_S)).toBe(0);
    expect(timeAtX(9999, STARTS, BOXES, END_S)).toBe(4);
  });

  it("sin fin declarado, el último compás dura lo que el anterior (misma convención que scoreXAt)", () => {
    expect(timeAtX(400, STARTS, BOXES)).toBeCloseTo(4);
  });

  it("cajas de más: la x pasada del último compás grabado satura en el fin", () => {
    const extra = [...BOXES, { left: 400, width: 100 }];
    expect(timeAtX(450, STARTS, extra, END_S)).toBeCloseTo(4);
    expect(timeAtX(375, STARTS, extra, END_S)).toBeCloseTo(3.75);
  });

  it("va y viene con scoreXAt (roundtrip) en todo el rango", () => {
    for (const t of [0, 0.4, 1, 1.7, 2, 2.9, 3, 3.99, 4]) {
      const x = scoreXAt(t, STARTS, BOXES, END_S);
      expect(timeAtX(x ?? -1, STARTS, BOXES, END_S)).toBeCloseTo(t, 5);
    }
  });

  it("compás único sin fin: dura lo que su anchura (única referencia)", () => {
    expect(timeAtX(50, [0], BOXES.slice(0, 1))).toBeCloseTo(50);
  });
});
