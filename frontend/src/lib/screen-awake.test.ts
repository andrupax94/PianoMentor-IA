// description: Tests de la regla de pantalla encendida (M-001.5): sesión abierta o transporte activo.
// context: Función pura de screen-awake.ts; se ejecuta con npm test.

import { describe, expect, it } from "vitest";

import type { PlaybackStatus } from "./playback-engine";
import { shouldKeepScreenAwake } from "./screen-awake";

describe("shouldKeepScreenAwake", () => {
  const statuses: PlaybackStatus[] = ["stopped", "paused", "playing", "preroll", "waiting"];

  it("sin sesión solo mantiene la pantalla con el transporte en marcha", () => {
    const expected: Record<PlaybackStatus, boolean> = {
      stopped: false,
      paused: false,
      playing: true,
      preroll: true,
      waiting: true,
    };
    for (const status of statuses) {
      expect(shouldKeepScreenAwake(false, status)).toBe(expected[status]);
    }
  });

  it("con sesión abierta mantiene la pantalla en cualquier estado", () => {
    for (const status of statuses) {
      expect(shouldKeepScreenAwake(true, status)).toBe(true);
    }
  });
});
