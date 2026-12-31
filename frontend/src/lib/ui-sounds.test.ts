// description: Tests de los sonidos de interfaz (U-009.6): solo suenan con la preferencia activa y no rompen sin Web Audio.
// context: Sin DOM real; se inyectan un AudioContext falso y el almacén de apariencia.

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  DEFAULT_APPEARANCE,
  hydrateAppearance,
  resetAppearance,
  saveAppearance,
} from "./appearance-store";
import { playUiSound, shouldPlayUiSound } from "./ui-sounds";

const started: string[] = [];
const stopped: number[] = [];

class FakeOscillator {
  type = "sine";
  frequency = { value: 0 };
  onended: (() => void) | null = null;
  connect = vi.fn();
  start = vi.fn(() => {
    started.push("start");
  });
  stop = vi.fn((when: number) => {
    stopped.push(when);
    this.onended?.();
  });
}

class FakeGain {
  gain = { value: 0 };
  connect = vi.fn();
}

class FakeAudioContext {
  currentTime = 1;
  destination = {};
  close = vi.fn(async () => undefined);
  createOscillator = () => new FakeOscillator();
  createGain = () => new FakeGain();
}

function stubBrowser(withAudio = true) {
  const doc = {
    documentElement: { lang: "", setAttribute: vi.fn() },
  };
  vi.stubGlobal("window", {
    localStorage: {
      getItem: () => null,
      setItem: vi.fn(),
      removeItem: vi.fn(),
    },
    ...(withAudio ? { AudioContext: FakeAudioContext } : {}),
  });
  vi.stubGlobal("document", doc);
}

afterEach(() => {
  vi.unstubAllGlobals();
  started.length = 0;
  stopped.length = 0;
  resetAppearance();
});

describe("ui-sounds", () => {
  it("está apagado por defecto y no toca Web Audio", () => {
    stubBrowser();
    hydrateAppearance();
    expect(shouldPlayUiSound()).toBe(false);
    expect(playUiSound("click")).toBe(false);
    expect(started).toEqual([]);
  });

  it("toca un tono corto cuando la preferencia está activa", () => {
    stubBrowser();
    hydrateAppearance();
    expect(DEFAULT_APPEARANCE.ui_sounds).toBe(false);
    saveAppearance({ ui_sounds: true });

    expect(shouldPlayUiSound()).toBe(true);
    expect(playUiSound("click")).toBe(true);
    expect(started).toEqual(["start"]);
    expect(stopped).toHaveLength(1);
    expect(stopped[0]).toBeGreaterThan(1);
  });

  it("sin AudioContext no falla aunque esté activado", () => {
    stubBrowser(false);
    hydrateAppearance();
    saveAppearance({ ui_sounds: true });
    expect(playUiSound("notice")).toBe(false);
  });
});
