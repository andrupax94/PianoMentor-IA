// description: Partitura grabada en memoria (B-037.2): MusicXML por pieza, pedido una vez y cacheado mientras dura la visita.
// context: Módulo puro sin DOM; la franja ScoreStrip lo consume y el componente no vuelve a pedir la pieza al cambiar el modo inmersivo. El XML es pesado (la pieza entera): la caché evita repeticiones en cada despliegue.

import { getPieceScore, type PieceScoreResponse } from "./api-client";

/** MusicXML de una pieza ya resuelta (el contrato del backend, B-037.1). */
export interface ScoreXml {
  musicxml: string;
  total_measures: number;
  title: string | null;
  composer: string | null;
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
