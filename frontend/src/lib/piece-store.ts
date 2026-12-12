// description: Almacén en memoria de la pieza que debe sonar en el piano: PianoPiece = subida a mano (partitura completa) o pieza del catálogo (id, título y portada, cuyas notas pide el piano al backend), con autoPlay opcional. Expone publishPianoPiece, getPianoPiece, subscribePianoPiece, pieceIdFromUrl, pieceRequestFromUrl, clearPieceUrl y syncPieceUrl. B-037.5: la elección de catálogo se persiste en ?piece=<id> (replaceState, sin navegación) y se restaura en el arranque; el «Reproducir» de la Library navega a ?piece=<id>&play=1 y la portada la restaura sonando.
// context: B-027.3; mismo patrón que visible-range-store (useSyncExternalStore). El subidor y la Library publican, PlaybackArea se suscribe. Sin el parámetro (o en una subida efímera) una recarga vuelve a la demo, porque la subida no se persiste.

// rango visible del teclado. Vive solo en memoria del navegador: al recargar se pierde
// y vuelve la pieza demo, porque nada de esto se persiste.

import type { PieceMeasures, PlayableNote } from "./api-client";

/** Pieza demo (p01, Minuet in G major del catálogo) que suena mientras no se elige ninguna. */
export const DEMO_PIECE_ID = "p01";

/** Partitura efímera subida a mano: viaja entera, sin tocar el catálogo. */
export interface UploadedScore {
  kind: "upload";
  /** Nombre del archivo elegido, para mostrarlo en la interfaz. */
  filename: string;
  /** Tempo inicial del MIDI en BPM; null si el motor no lo sirve. */
  tempo: number | null;
  /** Duración del transporte en segundos; null si el motor no la sirve. */
  duration_seconds: number | null;
  /** Rejilla de compases para situar el compás actual; null si no hay. */
  measures: PieceMeasures | null;
  notes: PlayableNote[];
}

/** Pieza del catálogo elegida desde la Library: la partitura la pide el piano. */
export interface CatalogScore {
  kind: "catalog";
  /** Id en el catálogo; el piano pide sus notas con GET /pieces/{id}/notes. */
  id: string;
  /** Título con el que la barra del reproductor anuncia la pieza. */
  title: string;
  /** Ruta pública de la portada para esa misma barra; null si la pieza no la tiene. */
  cover: string | null;
  /** Autor de la pieza, subtítulo de la barra; null si no se sabe. */
  composer?: string | null;
}

/** Pieza que el piano debe cargar. Las interfaces completas van en el catálogo. */
export type PianoPiece = (UploadedScore | CatalogScore) & {
  /**
   * true cuando la pieza llega "para sonar": el piano la carga y arranca solo.
   * Con false (u omitido) queda cargada y espera al botón de reproducir.
   */
  autoPlay?: boolean;
};

let current: PianoPiece | null = null;
const listeners = new Set<() => void>();

/** Pieza vigente; null mientras no se haya elegido ninguna. Referencia estable entre publicaciones. */
export function getPianoPiece(): PianoPiece | null {
  return current;
}

/** Se suscribe a cambios; devuelve la función de baja. */
export function subscribePianoPiece(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Publica la pieza a reproducir; con null se vuelve a la pieza demo. */
export function publishPianoPiece(piece: PianoPiece | null): void {
  if (piece === current) return;
  current = piece;
  syncPieceUrl(piece);
  listeners.forEach((listener) => listener());
}

// --- Pieza en la URL (B-037.5, petición del usuario) ---------------------------
// La elección de pieza vive solo en memoria: una recarga (o un HMR que remonte
// el árbol) perdía la pieza y volvía la demo. Con ?piece=<id> en la URL la
// elección sobrevive: publishPianoPiece la escribe y el arranque la restaura.

/**
 * Id de pieza pedido por la URL (`?piece=<id>`), o null. Solo navegador:
 * en SSR no hay query y devuelve null.
 */
export function pieceIdFromUrl(): string | null {
  return pieceRequestFromUrl()?.id ?? null;
}

/** Petición de pieza hecha en la URL: la pieza y si hay que arrancarla sonando. */
export interface PieceUrlRequest {
  id: string;
  play: boolean;
}

/**
 * La petición completa de la URL: `?piece=<id>` y, si viene, `play=1` (el
 * «Reproducir» de la Library marca que la pieza arranque sonando; una
 * recarga sin play carga la pieza parada). Null sin parámetro. Solo navegador.
 */
export function pieceRequestFromUrl(): PieceUrlRequest | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const id = params.get("piece")?.trim();
  if (!id) return null;
  return { id, play: params.get("play") === "1" };
}

/** Quita `?piece=` de la URL (p. ej. id inexistente en una restauración). */
export function clearPieceUrl(): void {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (!url.searchParams.has("piece")) return;
  url.searchParams.delete("piece");
  window.history.replaceState(null, "", url.toString());
}

/**
 * Lleva la elección a la URL SIN navegación (replaceState): una pieza de
 * catálogo escribe `?piece=<id>` (la demo también: así una recarga la
 * conserva exactamente); con null o una subida efímera el parámetro se
 * quita (las subidas no sobreviven a una recarga por diseño). El `play=1`
 * es una petición de UNA sola vez: consumirla lo quita de la URL, así que
 * una recarga posterior restaura la pieza parada (el sonido no vuelve solo).
 */
function syncPieceUrl(piece: PianoPiece | null): void {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  const id = piece?.kind === "catalog" ? piece.id : null;
  if (id === null) url.searchParams.delete("piece");
  else url.searchParams.set("piece", id);
  url.searchParams.delete("play");
  const next = url.toString();
  if (next !== window.location.href) {
    window.history.replaceState(null, "", next);
  }
}
