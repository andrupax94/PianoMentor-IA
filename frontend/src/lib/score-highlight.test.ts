// description: Tests del diff de resaltado (B-037.3): añade las que empiezan a sonar y quita las que cesan, no toca nada si el conjunto repite, vacío quita todo (stop), desde vacío añade todo e ignora duplicados del timemap.
// context: Confianza en que el DOM del pentagrama solo se toca cuando cambia el conjunto de notas sonando.

import { describe, expect, it } from "vitest";

import { diffSounding, idsStartingBetween } from "./score-highlight";

describe("diffSounding", () => {
  it("añade las que empiezan a sonar y quita las que cesan", () => {
    const { add, remove } = diffSounding(new Set(["a", "b"]), ["b", "c"]);
    expect(add).toEqual(["c"]);
    expect(remove).toEqual(["a"]);
  });

  it("no toca nada si el instante repite el mismo conjunto", () => {
    const { add, remove } = diffSounding(new Set(["a", "b"]), ["b", "a"]);
    expect(add).toEqual([]);
    expect(remove).toEqual([]);
  });

  it("con el conjunto vacío quita todo (fin de nota o stop)", () => {
    const { add, remove } = diffSounding(new Set(["a", "b"]), []);
    expect(add).toEqual([]);
    expect(remove).toEqual(["a", "b"]);
  });

  it("con nada resaltado añade todo", () => {
    const { add, remove } = diffSounding(new Set(), ["x", "y"]);
    expect(add).toEqual(["x", "y"]);
    expect(remove).toEqual([]);
  });

  it("ignora duplicados del timemap", () => {
    const { add } = diffSounding(new Set(), ["a", "a", "b"]);
    expect(add).toEqual(["a", "b"]);
  });
});

describe("idsStartingBetween (timemap de onsets, B-037.3)", () => {
  const TIMEMAP = [
    { tstamp: 0, on: ["n1", "n2"] },
    { tstamp: 500, on: ["n3"] },
    { tstamp: 1000, on: ["n4", "n5"] },
    { tstamp: 1500, on: [] },
  ];

  it("devuelve solo los ids que empiezan en la ventana", () => {
    expect(idsStartingBetween(TIMEMAP, 0, 600)).toEqual(["n1", "n2", "n3"]);
    expect(idsStartingBetween(TIMEMAP, 900, 1100)).toEqual(["n4", "n5"]);
  });

  it("los bordes incluidos: el instante exacto de la aguja está dentro", () => {
    expect(idsStartingBetween(TIMEMAP, 1000, 1000)).toEqual(["n4", "n5"]);
  });

  it("ventana sin onsets o fuera del timemap: vacío", () => {
    expect(idsStartingBetween(TIMEMAP, 1400, 1499)).toEqual([]);
    expect(idsStartingBetween(TIMEMAP, 5000, 6000)).toEqual([]);
    expect(idsStartingBetween([], 0, 100)).toEqual([]);
  });

  it("ventana invertida: vacío (guarda, no excepción)", () => {
    expect(idsStartingBetween(TIMEMAP, 1000, 500)).toEqual([]);
  });
});
