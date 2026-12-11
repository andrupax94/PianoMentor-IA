// description: Tests del diagnóstico de sincronía: cero ideal con geometría proporcional, crecimiento por tramos de la deriva de reloj, conteo desalineado y el delta en vivo.
// context: El informe es puro sobre datos crudos; aquí se fijan sus números con geometrías sintéticas.

import { describe, expect, it } from "vitest";

import { analyzeScoreSync, liveClockDelta } from "./score-diagnostics";

/** Cuatro compases de 100 px cada uno, rejilla de 1 s por compás. */
const BOXES = [0, 1, 2, 3].map((i) => ({ left: i * 100, width: 100 }));
const STARTS = [0, 1, 2, 3];

describe("analyzeScoreSync · cero ideal", () => {
  const noteX = new Map([
    ["n1", 0], // primera nota del compás 0: x = su borde
    ["n2", 100],
    ["n3", 200],
    ["n4", 300],
  ]);
  const noteMeasure = new Map([
    ["n1", 0],
    ["n2", 1],
    ["n3", 2],
    ["n4", 3],
  ]);
  const timemap = [
    { tstamp: 0, on: ["n1"] },
    { tstamp: 1000, on: ["n2"] },
    { tstamp: 2000, on: ["n3"] },
    { tstamp: 3000, on: ["n4"] },
  ];

  it("con relojes iguales y notas en su borde, deriva y error en cero", () => {
    const report = analyzeScoreSync({ starts_s: STARTS, boxes: BOXES, timemap, noteX, noteMeasure });
    expect(report.clockDrift.compared).toBe(4);
    expect(report.clockDrift.maxMs).toBeCloseTo(0, 6);
    expect(report.xError.maxPx).toBeCloseTo(0, 6);
    expect(report.countsMisaligned).toBe(false);
  });

  it("detecta el desfase creciente de un tempo divergente por tramos", () => {
    // Verovio va 0.1 s más lento por compás: la deriva crece lineal
    const timemapLento = timemap.map((e, i) => ({ tstamp: e.tstamp + i * 100, on: e.on }));
    const report = analyzeScoreSync({
      starts_s: STARTS,
      boxes: BOXES,
      timemap: timemapLento,
      noteX,
      noteMeasure,
    });
    expect(report.clockDrift.samples.map((s) => s.drift_ms)).toEqual([
      expect.closeTo(0, 6),
      expect.closeTo(100, 6),
      expect.closeTo(200, 6),
      expect.closeTo(300, 6),
    ]);
    expect(report.clockDrift.maxMs).toBeCloseTo(300, 6);
  });

  it("marca conteo desalineado cuando el grabado pinta otro número de compases", () => {
    const report = analyzeScoreSync({
      starts_s: STARTS,
      boxes: BOXES.slice(0, 3),
      timemap,
      noteX,
      noteMeasure,
    });
    expect(report.countsMisaligned).toBe(true);
  });

  it("cuantifica el error de x pintada (espaciado no lineal dentro del compás)", () => {
    // la nota del compás 1 está pintada 15 px más a la derecha de donde la
    // aguja la situaría con interpolación lineal
    const noteXDesplazada = new Map([["n2", 115]]);
    const report = analyzeScoreSync({
      starts_s: STARTS,
      boxes: BOXES,
      timemap: [{ tstamp: 1000, on: ["n2"] }],
      noteX: noteXDesplazada,
      noteMeasure: new Map([["n2", 1]]),
    });
    expect(report.xError.compared).toBe(1);
    expect(report.xError.maxPx).toBeCloseTo(15, 6);
    expect(report.xError.worst[0]?.id).toBe("n2");
  });

  it("compases sin onsets se saltan sin romper el informe", () => {
    const report = analyzeScoreSync({
      starts_s: STARTS,
      boxes: BOXES,
      timemap: [{ tstamp: 1000, on: ["n2"] }],
      noteX: new Map([["n2", 100]]),
      noteMeasure: new Map([["n2", 1]]),
    });
    expect(report.clockDrift.compared).toBe(1);
    expect(report.clockDrift.samples[0]?.measure).toBe(1);
  });
});

describe("liveClockDelta", () => {
  const timemap = [
    { tstamp: 0, on: ["a"] },
    { tstamp: 1000, on: ["b"] },
    { tstamp: 2100, on: ["c"] },
  ];

  it("delta contra el onset más cercano", () => {
    expect(liveClockDelta(timemap, 1.05)).toBeCloseTo(50, 6); // cerca de b
    expect(liveClockDelta(timemap, 2.0)).toBeCloseTo(-100, 6); // b es más cercano que c
    expect(liveClockDelta([], 1)).toBeNull();
  });
});
