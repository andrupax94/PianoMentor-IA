// description: Tests de apariencia (U-009.6): normalización de defaults, parseo de localStorage, atributos data-*, script de arranque y ciclo hidratar/guardar/restablecer.
// context: Sin DOM real; se inyectan documentos y almacenes falsos para probar la persistencia y el script inline.

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  APPEARANCE_BOOT_SCRIPT,
  APPEARANCE_STORAGE_KEY,
  DEFAULT_APPEARANCE,
  MENTOR_BUBBLE_RESET_EVENT,
  MENTOR_BUBBLE_STORAGE_KEY,
  appearanceAttributes,
  applyAppearanceToDocument,
  getAppearanceSnapshot,
  hydrateAppearance,
  normalizeAppearance,
  parseAppearanceStorage,
  resetAppearance,
  resetMentorBubblePosition,
  saveAppearance,
  type AppearancePreferences,
} from "./appearance-store";

function fakeDocument() {
  const attributes: Record<string, string> = {};
  const documentElement = {
    lang: "",
    setAttribute: (name: string, value: string) => {
      attributes[name] = value;
    },
  };
  return { documentElement, attributes };
}

function fakeStorage(initial?: Record<string, string>) {
  const values = new Map(Object.entries(initial ?? {}));
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
    removeItem: (key: string) => {
      values.delete(key);
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  resetAppearance();
});

describe("normalizeAppearance", () => {
  it("rellena defaults y descarta valores desconocidos", () => {
    expect(normalizeAppearance(undefined)).toEqual(DEFAULT_APPEARANCE);
    expect(
      normalizeAppearance({
        reduce_motion: true,
        text_size: "gigante",
        high_contrast: "sí",
        cascade_density: "compact",
        bubble_position: "arriba",
        ui_sounds: true,
        language: "en",
      }),
    ).toEqual({
      reduce_motion: true,
      text_size: "normal",
      high_contrast: false,
      cascade_density: "compact",
      bubble_position: "bottom-right",
      ui_sounds: true,
      language: "es",
    });
  });

  it("parsea JSON corrupto o vacío a los defaults", () => {
    expect(parseAppearanceStorage(null)).toEqual(DEFAULT_APPEARANCE);
    expect(parseAppearanceStorage("{no es json")).toEqual(DEFAULT_APPEARANCE);
    expect(
      parseAppearanceStorage(JSON.stringify({ text_size: "large", bubble_position: "hidden" })),
    ).toEqual({ ...DEFAULT_APPEARANCE, text_size: "large", bubble_position: "hidden" });
  });
});

describe("appearanceAttributes", () => {
  it("traduce las preferencias a los atributos data-* de <html>", () => {
    const prefs: AppearancePreferences = {
      reduce_motion: true,
      text_size: "large",
      high_contrast: true,
      cascade_density: "compact",
      bubble_position: "bottom-left",
      ui_sounds: true,
      language: "es",
    };
    expect(appearanceAttributes(prefs)).toEqual({
      "data-reduce-motion": "true",
      "data-text-size": "large",
      "data-high-contrast": "true",
      "data-cascade-density": "compact",
      "data-bubble-position": "bottom-left",
      "data-ui-sounds": "true",
      "data-language": "es",
    });
  });

  it("escribe atributos e idioma en el documento", () => {
    const doc = fakeDocument();
    applyAppearanceToDocument(
      { ...DEFAULT_APPEARANCE, reduce_motion: true },
      doc,
    );
    expect(doc.attributes["data-reduce-motion"]).toBe("true");
    expect(doc.attributes["data-text-size"]).toBe("normal");
    expect(doc.documentElement.lang).toBe("es");
  });
});

describe("APPEARANCE_BOOT_SCRIPT", () => {
  it("aplica las preferencias guardadas antes de pintar", () => {
    const doc = fakeDocument();
    const storage = fakeStorage({
      [APPEARANCE_STORAGE_KEY]: JSON.stringify({
        reduce_motion: true,
        text_size: "large",
        high_contrast: true,
        cascade_density: "compact",
        bubble_position: "hidden",
        ui_sounds: true,
        language: "es",
      }),
    });

    new Function("localStorage", "document", APPEARANCE_BOOT_SCRIPT)(storage, doc);

    expect(doc.attributes).toEqual(
      appearanceAttributes({
        reduce_motion: true,
        text_size: "large",
        high_contrast: true,
        cascade_density: "compact",
        bubble_position: "hidden",
        ui_sounds: true,
        language: "es",
      }),
    );
    expect(doc.documentElement.lang).toBe("es");
  });

  it("con almacenamiento vacío deja los defaults", () => {
    const doc = fakeDocument();
    const storage = fakeStorage();

    new Function("localStorage", "document", APPEARANCE_BOOT_SCRIPT)(storage, doc);

    expect(doc.attributes).toEqual(appearanceAttributes(DEFAULT_APPEARANCE));
  });
});

describe("store de apariencia", () => {
  it("hidrata desde localStorage, guarda y aplica en <html>", () => {
    const doc = fakeDocument();
    const storage = fakeStorage({
      [APPEARANCE_STORAGE_KEY]: JSON.stringify({ text_size: "large" }),
    });
    vi.stubGlobal("window", { localStorage: storage });
    vi.stubGlobal("document", doc);

    const hydrated = hydrateAppearance();
    expect(hydrated).toEqual({ ...DEFAULT_APPEARANCE, text_size: "large" });
    expect(getAppearanceSnapshot().text_size).toBe("large");
    expect(doc.attributes["data-text-size"]).toBe("large");

    const saved = saveAppearance({ high_contrast: true, bubble_position: "bottom-left" });
    expect(saved.text_size).toBe("large");
    expect(saved.high_contrast).toBe(true);
    expect(JSON.parse(storage.getItem(APPEARANCE_STORAGE_KEY) ?? "{}")).toEqual(saved);
    expect(doc.attributes["data-high-contrast"]).toBe("true");
    expect(doc.attributes["data-bubble-position"]).toBe("bottom-left");
  });

  it("restablece defaults y borra la clave local", () => {
    const doc = fakeDocument();
    const storage = fakeStorage({
      [APPEARANCE_STORAGE_KEY]: JSON.stringify({ ui_sounds: true }),
    });
    vi.stubGlobal("window", { localStorage: storage });
    vi.stubGlobal("document", doc);

    hydrateAppearance();
    expect(getAppearanceSnapshot().ui_sounds).toBe(true);

    resetAppearance();
    expect(getAppearanceSnapshot()).toEqual(DEFAULT_APPEARANCE);
    expect(storage.getItem(APPEARANCE_STORAGE_KEY)).toBeNull();
    expect(doc.attributes["data-ui-sounds"]).toBe("false");
  });

  it("restablece la burbuja: borra su esquina guardada y emite el evento", () => {
    const storage = fakeStorage({
      [MENTOR_BUBBLE_STORAGE_KEY]: "tl",
    });
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", { localStorage: storage, dispatchEvent });

    resetMentorBubblePosition();

    expect(storage.getItem(MENTOR_BUBBLE_STORAGE_KEY)).toBeNull();
    expect(dispatchEvent).toHaveBeenCalledTimes(1);
    expect(dispatchEvent.mock.calls[0][0]).toBeInstanceOf(Event);
    expect((dispatchEvent.mock.calls[0][0] as Event).type).toBe(MENTOR_BUBBLE_RESET_EVENT);
  });
});
