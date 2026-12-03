// description: Tests de la franja ScoreStrip (B-037.2): el objetivo de la pieza y los mensajes de error.
// context: La suite es sin DOM; aquí van los helpers puros exportados del componente. La aguja (score-scroll) y la caché (score-xml) tienen su propio test.

import { describe, expect, it } from "vitest";

import type { PianoPiece } from "../../lib/piece-store";
import { stripErrorMessage, stripTarget } from "./ScoreStrip";

const DEMO = "p01";

describe("stripTarget", () => {
  it("sin pieza usa la demo del catálogo (como PlaybackArea)", () => {
    expect(stripTarget(null, DEMO)).toEqual({ kind: "catalog", pieceId: DEMO });
  });

  it("piezas del catálogo: su id", () => {
    const piece: PianoPiece = { kind: "catalog", id: "p03", title: "Fur Elise", cover: null };
    expect(stripTarget(piece, DEMO)).toEqual({ kind: "catalog", pieceId: "p03" });
  });

  it("subidas a mano: no disponible (el preview es efímero)", () => {
    const piece: PianoPiece = {
      kind: "upload",
      filename: "mi.mid",
      tempo: null,
      duration_seconds: null,
      measures: null,
      notes: [],
    };
    expect(stripTarget(piece, DEMO)).toEqual({ kind: "upload" });
  });
});

describe("stripErrorMessage", () => {
  it("traduce los códigos estables de B-037.1", () => {
    expect(stripErrorMessage("score_unsupported")).toContain("partitura doble");
    expect(stripErrorMessage("score_conversion_failed")).toContain("grabar");
    expect(stripErrorMessage("network_error")).toContain("No se pudo");
    expect(stripErrorMessage(undefined)).toContain("No se pudo");
  });
});
