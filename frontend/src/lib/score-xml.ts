// description: MusicXML en memoria (B-037.2): getScoreXml(pieceId) pide GET /pieces/{id}/score una vez y cachea por pieza mientras dura la visita, incluida su simbología oculta por defecto (hidden_symbols, persistida por pieza en BD); isScoreUnsupported reconoce el código estable del backend y resetScoreXmlCache limpia la caché (tests).
// context: B-037.2; la respuesta es pesada (la pieza entera en XML) y la franja no debe repetir la petición en cada despliegue. Un error no deja caché caliente.

import { getPieceScore, type PieceScoreResponse } from "./api-client";

/** MusicXML de una pieza ya resuelta (el contrato del backend, B-037.1). */
export interface ScoreXml {
  musicxml: string;
  total_measures: number;
  title: string | null;
  composer: string | null;
  /** Símbolos ocultos por defecto de la pieza (persistidos en el backend). */
  hidden_symbols: string[];
}

const cache = new Map<string, ScoreXml>();

/** Resuelve el MusicXML de una pieza: caché primero, `GET /pieces/{id}/score` después. */
export async function getScoreXml(pieceId: string): Promise<ScoreXml> {
  const cached = cache.get(pieceId);
  if (cached) return cached;
  const response: PieceScoreResponse = await getPieceScore(pieceId);
  const score: ScoreXml = {
    musicxml: response.musicxml,
    total_measures: response.total_measures,
    title: response.title,
    composer: response.composer,
    hidden_symbols: response.hidden_symbols ?? [],
  };
  cache.set(pieceId, score);
  return score;
}

/** Dicen si un error es «esta pieza no tiene partitura doble» (B-037.1). */
export function isScoreUnsupported(code: string | undefined): boolean {
  return code === "score_unsupported";
}

/** Vacía la caché (solo tests: vive en memoria de módulo). */
export function resetScoreXmlCache(): void {
  cache.clear();
}
