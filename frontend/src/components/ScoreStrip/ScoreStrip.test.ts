// description: Tests de los helpers puros de la franja: stripTarget (sin pieza → demo del catalogo; catalogo → su id; subida → no disponible), stripErrorMessage (codigos estables a mensajes) y seekAllowed de B-037.4 (stopped/paused/playing admiten situar la partitura; preroll y waiting bloquean).
// context: La suite es sin DOM; la aguja (score-scroll) y la cache (score-xml) tienen su propio test.

import { describe, expect, it } from "vitest";

import type { PianoPiece } from "../../lib/piece-store";
import { seekAllowed, stripErrorMessage, stripTarget } from "./ScoreStrip";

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

describe("seekAllowed (interacción B-037.4)", () => {
  it("parado, pausado y sonando admiten situar la partitura", () => {
    expect(seekAllowed("stopped")).toBe(true);
    expect(seekAllowed("paused")).toBe(true);
    expect(seekAllowed("playing")).toBe(true);
  });

  it("preroll y espera bloquean (el seek se perdería o pisa un gate)", () => {
    expect(seekAllowed("preroll")).toBe(false);
    expect(seekAllowed("waiting")).toBe(false);
  });
});
