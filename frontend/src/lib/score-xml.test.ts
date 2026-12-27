// description: Tests de la caché de MusicXML y del estado de la franja: pide una vez y cachea por pieza (misma referencia), un error no deja caché caliente, isScoreUnsupported, y el almacén de la franja (arranca desplegada, toggle alterna, avisa solo al cambiar).
// context: B-037.2; api-client se dobla con vi.mock, sin red.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "./api-client";
import {
  getScoreStripSnapshot,
  resetScoreStrip,
  setScoreStripExpanded,
  subscribeScoreStrip,
  toggleScoreStrip,
} from "./score-strip-store";
import { getScoreXml, isScoreUnsupported, resetScoreXmlCache } from "./score-xml";

// api-client se dobla entero: getPieceScore es el único contacto con la red.
const getPieceScoreMock = vi.hoisted(() => vi.fn());
vi.mock("./api-client", async (importOriginal) => {
  const original = await importOriginal<typeof import("./api-client")>();
  return {
    ...original,
    getPieceScore: (...args: unknown[]) => getPieceScoreMock(...args),
  };
});

beforeEach(() => {
  resetScoreStrip();
  resetScoreXmlCache();
  getPieceScoreMock.mockReset();
});

describe("score-strip-store", () => {
  it("arranca desplegada y toggle alterna", () => {
    expect(getScoreStripSnapshot().expanded).toBe(true);
    toggleScoreStrip();
    expect(getScoreStripSnapshot().expanded).toBe(false);
    toggleScoreStrip();
    expect(getScoreStripSnapshot().expanded).toBe(true);
  });

  it("avisa solo cuando cambia", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeScoreStrip(listener);
    setScoreStripExpanded(false);
    setScoreStripExpanded(false);
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });
});

describe("score-xml", () => {
  it("pide una vez y cachea por pieza", async () => {
    getPieceScoreMock.mockResolvedValue({
      piece_id: "p01",
      format: "musicxml",
      musicxml: "<score-partwise/>",
      total_measures: 32,
      title: "Minuet in G major",
      composer: "Johann Sebastian Bach",
    });

    const first = await getScoreXml("p01");
    const second = await getScoreXml("p01");

    expect(getPieceScoreMock).toHaveBeenCalledTimes(1);
    expect(second).toBe(first); // misma referencia: sin re-peticiones
    expect(first.total_measures).toBe(32);
  });

  it("un error no deja caché caliente", async () => {
    getPieceScoreMock.mockRejectedValueOnce(
      new ApiError("score_unsupported", "sin pentagrama doble", 400),
    );
    await expect(getScoreXml("p03")).rejects.toMatchObject({ code: "score_unsupported" });

    getPieceScoreMock.mockResolvedValueOnce({
      piece_id: "p03",
      format: "musicxml",
      musicxml: "<score-partwise/>",
      total_measures: 1,
      title: null,
      composer: null,
    });
    await expect(getScoreXml("p03")).resolves.toMatchObject({ total_measures: 1 });
  });

  it("isScoreUnsupported reconoce el código estable del backend", () => {
    expect(isScoreUnsupported("score_unsupported")).toBe(true);
    expect(isScoreUnsupported("score_conversion_failed")).toBe(false);
    expect(isScoreUnsupported(undefined)).toBe(false);
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});
