// description: Tests de nowPlayingInfo: demo sin pieza, catálogo con y sin autor/portada, subida y sesión cargando; y de coverForPiece.
// context: 2026-12-29; lo comparten PlaybackArea y el mini reproductor del menú lateral.

import { describe, expect, it } from "vitest";

import {
  DEMO_COVER,
  DEMO_SONG_COMPOSER,
  DEMO_SONG_TITLE,
  coverForPiece,
  nowPlayingInfo,
} from "./now-playing";
import type { PianoPiece } from "./piece-store";

describe("nowPlayingInfo", () => {
  it("sin pieza anuncia la demo", () => {
    expect(nowPlayingInfo(null, false)).toEqual({
      title: DEMO_SONG_TITLE,
      cover: DEMO_COVER,
      composer: DEMO_SONG_COMPOSER,
    });
  });

  it("en sesión sin pieza todavía anuncia que está cargando", () => {
    expect(nowPlayingInfo(null, true).title).toBe("Cargando pieza…");
  });

  it("una pieza del catálogo usa su título, portada y autor", () => {
    const piece: PianoPiece = {
      kind: "catalog",
      id: "p02",
      title: "Claro de Luna",
      cover: "/assets/covers/beethoven.jpg",
      composer: "L. van Beethoven",
    };
    expect(nowPlayingInfo(piece, false)).toEqual({
      title: "Claro de Luna",
      cover: "/assets/covers/beethoven.jpg",
      composer: "L. van Beethoven",
    });
  });

  it("una pieza del catálogo sin portada ni autor no inventa marcadores", () => {
    const piece: PianoPiece = {
      kind: "catalog",
      id: "p09",
      title: "Sin retrato",
      cover: null,
    };
    expect(nowPlayingInfo(piece, false)).toEqual({
      title: "Sin retrato",
      cover: null,
      composer: null,
    });
  });

  it("una subida usa el nombre del archivo y no tiene portada ni autor", () => {
    const piece: PianoPiece = {
      kind: "upload",
      filename: "estudio.mid",
      tempo: null,
      duration_seconds: null,
      measures: null,
      notes: [],
    };
    expect(nowPlayingInfo(piece, false)).toEqual({
      title: "estudio.mid",
      cover: null,
      composer: null,
      });
  });

  it("coverForPiece conserva la decisión de la barra", () => {
    expect(coverForPiece(null)).toBe(DEMO_COVER);
  });
});
