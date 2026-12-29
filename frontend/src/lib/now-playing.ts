// description: Datos de la pieza en reproducción (título, portada y autor) compartidos por la barra del reproductor y el mini reproductor del menú lateral; pura, sin DOM.
// context: 2026-12-29; extraído de PlaybackArea para que NavDrawer muestre exactamente la misma pieza que suena (demo, catálogo o subida) sin duplicar reglas.

import type { PianoPiece } from "./piece-store";

/** Título de la pieza demo mientras no hay pieza elegida. */
export const DEMO_SONG_TITLE = "Bach – Minuet in G major";

/** Autor de la pieza demo. */
export const DEMO_SONG_COMPOSER = "Johann Sebastian Bach";

/** Portada de la pieza demo (p01 del catálogo). */
export const DEMO_COVER = "/assets/covers/bach.jpg";

/**
 * Portada que acompaña al título en el reproductor: la de la pieza elegida en
 * la Library, la de la demo mientras no haya ninguna, o null cuando la pieza no
 * tiene (subidas): entonces SongInfo pinta su glifo de reserva.
 */
export function coverForPiece(piece: PianoPiece | null): string | null {
  if (piece === null) return DEMO_COVER;
  if (piece.kind === "upload") return null;
  return piece.cover;
}

export interface NowPlayingInfo {
  title: string;
  cover: string | null;
  composer: string | null;
}

/**
 * Título, portada y autor que anuncian la barra y el mini reproductor: siempre
 * la pieza que suena (demo, catálogo o subida), nunca un marcador.
 */
export function nowPlayingInfo(piece: PianoPiece | null, inSession: boolean): NowPlayingInfo {
  const title =
    piece === null
      ? inSession
        ? "Cargando pieza…"
        : DEMO_SONG_TITLE
      : piece.kind === "upload"
        ? piece.filename
        : piece.title;
  const composer =
    piece === null
      ? DEMO_SONG_COMPOSER
      : piece.kind === "catalog"
        ? piece.composer ?? null
        : null;
  return { title, cover: coverForPiece(piece), composer };
}
