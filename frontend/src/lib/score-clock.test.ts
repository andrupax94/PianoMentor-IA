// description: Tests del mapa onset→x desde el timemap (plan B, B-037.5): renormalización
//   por compás (relojes desalineados como Ase's Death caen a las anclas de la rejilla),
//   ritmo intra-compás conservado, caso ideal degenerado (relojes iguales → mismas x que
//   el lineal), preroll extrapolado, saturaciones, ventana de ids del oro, inversa de la
//   interacción y fallbacks (sin timemap, sin x, anclas no-monótonas filtradas).
// context: Criterio de B-037.5 (issue #150); puro y sin DOM, igual que score-diagnostics.test.ts.

import { describe, expect, it } from "vitest";

import type { TimemapEntry } from "./score-diagnostics";
import type { MeasureBox } from "./score-scroll";
import {
  buildOnsetMap,
  onsetIdsInWindow,
  onsetTimeAt,
  onsetXAt,
} from "./score-clock";

/** Rejilla uniforme de `n` compases de `span` s. */
function uniformStarts(n: number, span = 4.8): number[] {
  return Array.from({ length: n }, (_, i) => i * span);
}

function uniformBoxes(n: number, width = 100, left0 = 0): MeasureBox[] {
  return Array.from({ length: n }, (_, i) => ({ left: left0 + i * width, width }));
}

/** Timemap donde cada compás empieza en su instante Verovio (driftMs*k) con 2 onsets. */
function driftingTimemap(n: number, driftPerMeasure = 0): TimemapEntry[] {
  const entries: TimemapEntry[] = [];
  for (let k = 0; k < n; k += 1) {
    const start = (k * 4.8 + k * driftPerMeasure) * 1000;
    entries.push({ tstamp: start, on: [`m${k}a`] });
    entries.push({ tstamp: start + 2400, on: [`m${k}b`] });
  }
  return entries;
}

function maps(n: number, driftPerMeasure = 0) {
  const timemap = driftingTimemap(n, driftPerMeasure);
  const noteMeasure = new Map<string, number>();
  const noteX = new Map<string, number>();
  for (const entry of timemap) {
    for (const id of entry.on) {
      const k = Number(id.slice(1, -1));
      noteMeasure.set(id, k);
      // la b del compás pinta 50 px a la derecha de la a
      noteX.set(id, k * 100 + (id.endsWith("b") ? 50 : 0));
    }
  }
  return buildOnsetMap({
    timemap,
    noteMeasure,
    noteX,
    starts_s: uniformStarts(n),
    boxes: uniformBoxes(n),
  });
}

describe("buildOnsetMap", () => {
  it("devuelve null sin timemap, sin rejilla o sin cajas", () => {
    expect(buildOnsetMap({ timemap: [], noteMeasure: new Map(), noteX: new Map(), starts_s: uniformStarts(3), boxes: uniformBoxes(3) })).toBeNull();
    const tm = driftingTimemap(3);
    const nm = new Map([["m0a", 0]]);
    const nx = new Map([["m0a", 0]]);
    expect(buildOnsetMap({ timemap: tm, noteMeasure: nm, noteX: nx, starts_s: [], boxes: uniformBoxes(3) })).toBeNull();
    expect(buildOnsetMap({ timemap: tm, noteMeasure: nm, noteX: nx, starts_s: uniformStarts(3), boxes: [] })).toBeNull();
  });

  it("con relojes iguales (caso ideal), los onsets caen en sus segundos Verovio", () => {
    const map = maps(5, 0);
    expect(map).not.toBeNull();
    const first = map!.anchors[0];
    const second = map!.anchors[1];
    expect(first.t_s).toBeCloseTo(0, 5);
    expect(second.t_s).toBeCloseTo(2.4, 5); // mitad del compás de 4.8 s
  });

  it("con relojes desalineados (Ase's Death), renormaliza: el primer onset de cada compás cae en su gridStart", () => {
    // Verovio añade 4.8 s extra cada 4 compases (drift lineal por compás simplificado)
    const map = maps(9, 4.8 / 4);
    expect(map).not.toBeNull();
    for (let k = 0; k < 9; k += 1) {
      const anchor = map!.anchors.find((a) => a.ids.includes(`m${k}a`));
      expect(anchor).toBeDefined();
      expect(anchor!.t_s).toBeCloseTo(k * 4.8, 5); // bajo el RELOJ DE LA REJILLA
    }
  });

  it("conserva el ritmo intra-compás: el onset b (2.4 s de un compás escrito de 6 s) cae al 40 % del tramo de rejilla", () => {
    const map = maps(9, 4.8 / 4);
    const mid = map!.anchors.find((a) => a.ids.includes("m5b"));
    // el compás 5 va de verovio 30 s a 36 s (desbordado); b está 2.4 s dentro → 40 %
    expect(mid!.t_s).toBeCloseTo(5 * 4.8 + (2400 / 6000) * 4.8, 5);
  });

  it("excluye de xAnchors las anclas sin x pintada y las que rompen la monotonía en x", () => {
    const timemap = driftingTimemap(3, 0);
    const noteMeasure = new Map<string, number>();
    const noteX = new Map<string, number>();
    for (const entry of timemap) {
      for (const id of entry.on) {
        const k = Number(id.slice(1, -1));
        noteMeasure.set(id, k);
        noteX.set(id, id.endsWith("b") ? 150 : k * 100); // m1b (150) va ANTES que m2a (200): ok;
      }
    }
    // m2a pintada a la izquierda de m1b: rompe la monotonía y debe filtrarse
    noteX.set("m2a", 20);
    const map = buildOnsetMap({ timemap, noteMeasure, noteX, starts_s: uniformStarts(3), boxes: uniformBoxes(3) });
    expect(map).not.toBeNull();
    const xs = map!.xAnchors.map((a) => a.x);
    for (let i = 1; i < xs.length; i += 1) {
      expect(xs[i]).toBeGreaterThanOrEqual(xs[i - 1]);
    }
  });
});

describe("onsetXAt", () => {
  it("en el instante de una ancla devuelve su x pintada exacta", () => {
    const map = maps(5, 4.8 / 4)!;
    const anchor = map.anchors.find((a) => a.ids.includes("m3a"))!;
    expect(onsetXAt(anchor.t_s, map)).toBe(anchor.x);
  });

  it("a mitad de camino entre dos onsets interpola entre sus x", () => {
    const map = maps(5, 0)!;
    const a = map.anchors[0]; // t 0, x 0
    const b = map.anchors[1]; // t 2.4, x 50
    expect(onsetXAt((a.t_s + b.t_s) / 2, map)).toBeCloseTo(25, 5);
  });

  it("el preroll negativo extrapola hacia atrás con la pendiente del primer tramo", () => {
    const map = maps(5, 0)!; // primer tramo: 0 s → 2.4 s, x 0 → 50 (≈20.83 px/s)
    const x = onsetXAt(-4.8, map);
    expect(x).toBeLessThan(0);
    expect(x).toBeCloseTo(-100, 1);
  });

  it("pasado el fin se planta en la última ancla", () => {
    const map = maps(5, 0)!;
    const last = map.xAnchors[map.xAnchors.length - 1];
    expect(onsetXAt(9999, map)).toBe(last.x);
  });

  it("sin anclas con x devuelve null", () => {
    const timemap = driftingTimemap(2, 0);
    const noteMeasure = new Map<string, number>([["m0a", 0], ["m0b", 0], ["m1a", 1], ["m1b", 1]]);
    const map = buildOnsetMap({ timemap, noteMeasure, noteX: new Map(), starts_s: uniformStarts(2), boxes: uniformBoxes(2) });
    expect(map).not.toBeNull();
    expect(map!.xAnchors).toHaveLength(0);
    expect(onsetXAt(1, map!)).toBeNull();
  });
});

describe("onsetIdsInWindow", () => {
  it("devuelve los ids que empiezan dentro de la ventana de REJILLA", () => {
    const map = maps(9, 4.8 / 4)!;
    // ventana de 1 s dentro del compás 5 de rejilla: solo el onset a (m5b cae después)
    const ids = onsetIdsInWindow(map, 24_000, 25_000);
    expect(ids).toContain("m5a");
    expect(ids).not.toContain("m5b");
    expect(ids).not.toContain("m4a");
    expect(ids).not.toContain("m6a");
  });

  it("ventana vacía o invertida, vacío", () => {
    const map = maps(3, 0)!;
    expect(onsetIdsInWindow(map, 5_000, 5_000)).toEqual([]);
    expect(onsetIdsInWindow(map, 9_000, 1_000)).toEqual([]);
  });
});

describe("onsetTimeAt (inversa para la interacción)", () => {
  it("la x de una ancla devuelve su instante de rejilla", () => {
    const map = maps(5, 4.8 / 4)!;
    const anchor = map.anchors.find((a) => a.ids.includes("m3a"))!;
    expect(onsetTimeAt(anchor.x!, map)).toBeCloseTo(anchor.t_s, 5);
  });

  it("satura fuera del tramo pintado (ni antes del primer onset ni después del último)", () => {
    const map = maps(5, 0)!;
    expect(onsetTimeAt(-500, map)).toBeCloseTo(map.xAnchors[0].t_s, 5);
    expect(onsetTimeAt(99_999, map)).toBeCloseTo(map.xAnchors[map.xAnchors.length - 1].t_s, 5);
  });

  it("ida y vuelta: onsetXAt(onsetTimeAt(x)) devuelve la x", () => {
    const map = maps(5, 4.8 / 4)!;
    const probe = map.xAnchors[2].x + (map.xAnchors[3].x - map.xAnchors[2].x) * 0.3;
    const t = onsetTimeAt(probe, map);
    expect(t).not.toBeNull();
    expect(onsetXAt(t!, map)).toBeCloseTo(probe, 5);
  });
});
