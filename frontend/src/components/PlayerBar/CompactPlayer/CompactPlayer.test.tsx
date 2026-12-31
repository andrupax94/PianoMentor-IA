// description: Tests del reproductor compacto flotante de tablet/móvil: portada/título/glifo y botón único play/pausa con estado deshabilitado si no hay duración.
// context: 2026-12-31; renderToStaticMarkup sin DOM, contrato del componente que sustituye a PlayerBar en ≤1200 px.

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type { PlaybackHandle } from "../../../lib/usePlayback";
import { CompactPlayer } from "./CompactPlayer";

function fakePlayer(overrides: Partial<Record<string, unknown>> = {}): PlaybackHandle {
  return {
    status: "stopped",
    duration_s: 41,
    play: vi.fn(() => Promise.resolve()),
    pause: vi.fn(),
    ...overrides,
  } as unknown as PlaybackHandle;
}

describe("CompactPlayer", () => {
  it("muestra portada, título y botón Reproducir cuando está parado", () => {
    const html = renderToStaticMarkup(
      <CompactPlayer player={fakePlayer()} songTitle="Minueto en Sol" songCover="/assets/covers/bach.jpg" />,
    );
    expect(html).toContain("Minueto en Sol");
    expect(html).toContain('src="/assets/covers/bach.jpg"');
    expect(html).toContain('aria-label="Reproducir"');
    expect(html).not.toContain('aria-label="Pausar"');
  });

  it("cambia a Pausar mientras suena y usa el glifo sin portada", () => {
    const html = renderToStaticMarkup(
      <CompactPlayer
        player={fakePlayer({ status: "playing" })}
        songTitle="Estudio.mid"
        songCover={null}
      />,
    );
    expect(html).toContain('aria-label="Pausar"');
    expect(html).toContain("♫");
    expect(html).not.toContain("<img");
  });

  it("deshabilita el botón si aún no hay duración", () => {
    const html = renderToStaticMarkup(
      <CompactPlayer player={fakePlayer({ duration_s: 0 })} songTitle="Cargando" songCover={null} />,
    );
    expect(html).toMatch(/<button[^>]*disabled/);
  });
});
