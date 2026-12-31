// description: Tests de ScoreTools: píldora de tempo editable con el BPM real y botón switch de Modo espera junto a Símbolos.
// context: 2026-12-31; renderToStaticMarkup sin DOM; usan el wait-mode-store real (resetWaitMode entre pruebas).

import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { PlaybackHandle } from "../../../lib/usePlayback";
import { resetWaitMode, setWaitModeEnabled } from "../../../lib/wait-mode-store";
import { ScoreTools } from "./ScoreTools";

function fakePlayer(overrides: Partial<Record<string, unknown>> = {}): PlaybackHandle {
  return {
    tempo_bpm: 140,
    tempoFactor: 1,
    setTempoFactor: vi.fn(),
    ...overrides,
  } as unknown as PlaybackHandle;
}

describe("ScoreTools", () => {
  afterEach(() => resetWaitMode());

  it("pinta el tempo efectivo editable y el modo espera activado por defecto", () => {
    const html = renderToStaticMarkup(<ScoreTools player={fakePlayer()} />);
    expect(html).toContain("Tempo");
    expect(html).toContain('aria-label="Tempo en BPM"');
    expect(html).toContain('value="140"');
    expect(html).toContain('role="switch"');
    expect(html).toContain('aria-checked="true"');
    expect(html).toContain("Modo espera");
  });

  it("refleja el factor de tempo aplicado al BPM base", () => {
    const html = renderToStaticMarkup(
      <ScoreTools player={fakePlayer({ tempo_bpm: 120, tempoFactor: 1.5 })} />,
    );
    expect(html).toContain('value="180"');
  });

  it("refleja el modo espera desactivado y el tempo desconocido", () => {
    setWaitModeEnabled(false);
    const html = renderToStaticMarkup(
      <ScoreTools player={fakePlayer({ tempo_bpm: null })} />,
    );
    expect(html).toContain('aria-checked="false"');
    expect(html).not.toContain('aria-label="Tempo en BPM"');
    expect(html).toContain("–");
  });
});
