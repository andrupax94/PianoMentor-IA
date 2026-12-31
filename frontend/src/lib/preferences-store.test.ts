// description: Tests del estado de preferencias híbridas (U-009.3): carga de GET /me, aplicación de PUT /me/preferences, mezcla de apariencia local, debounce y limpieza.
// context: Sin DOM ni React; el almacén es puro y se prueba con snapshots y suscripciones.

import { afterEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_APPEARANCE } from "./appearance-store";
import type { MePreferences, MeProfile } from "./api-client";
import {
  DEFAULT_MUSIC_PROFILE,
  DEFAULT_PRACTICE_PREFERENCES,
  applyPreferencesFromMe,
  applySavedPreferences,
  beginPreferencesLoad,
  getPreferencesServerSnapshot,
  getPreferencesSnapshot,
  mergePreferencesChanges,
  resetPreferencesStore,
  setPreferencesError,
  setPreferencesSaving,
  subscribePreferences,
  updatePreferencesAppearance,
} from "./preferences-store";

const PRACTICE = {
  ...DEFAULT_PRACTICE_PREFERENCES,
  wait_mode: false,
  piano_volume: 30,
};

const MUSIC = {
  ...DEFAULT_MUSIC_PROFILE,
  genres: ["Jazz"],
  default_hand: "left" as const,
  weekly_goal_minutes: 150,
};

const ME: MeProfile = {
  id: "manual:pref@ejemplo.com",
  email: "pref@ejemplo.com",
  name: "Pref",
  picture: null,
  bubble_color: "#f5a623",
  level: "basic",
  genres: ["Jazz"],
  role: "user",
  email_verified: true,
  preferences: { practice: PRACTICE, music_profile: MUSIC },
};

const SAVED: MePreferences = { practice: PRACTICE, music_profile: MUSIC };

afterEach(() => {
  resetPreferencesStore();
});

describe("preferences-store", () => {
  it("arranca con defaults y snapshot de servidor estable", () => {
    resetPreferencesStore();
    expect(getPreferencesSnapshot()).toMatchObject({
      status: "idle",
      userId: null,
      practice: DEFAULT_PRACTICE_PREFERENCES,
      musicProfile: DEFAULT_MUSIC_PROFILE,
      appearance: DEFAULT_APPEARANCE,
      saving: false,
      error: null,
    });
    expect(getPreferencesServerSnapshot()).toBe(getPreferencesServerSnapshot());
  });

  it("aplica GET /me mezclando la apariencia local", () => {
    const appearance = { ...DEFAULT_APPEARANCE, reduce_motion: true, text_size: "large" as const };
    const next = applyPreferencesFromMe(ME, appearance);

    expect(next.status).toBe("ready");
    expect(next.userId).toBe(ME.id);
    expect(next.practice).toEqual(PRACTICE);
    expect(next.musicProfile).toEqual(MUSIC);
    expect(next.appearance).toEqual(appearance);
    expect(next.error).toBeNull();
  });

  it("aplica la respuesta de PUT conservando usuario y apariencia", () => {
    applyPreferencesFromMe(ME, { ...DEFAULT_APPEARANCE, high_contrast: true });
    const next = applySavedPreferences({
      practice: { ...PRACTICE, note_names: true },
      music_profile: { ...MUSIC, weekly_goal_minutes: 200 },
    });

    expect(next.userId).toBe(ME.id);
    expect(next.appearance.high_contrast).toBe(true);
    expect(next.practice.note_names).toBe(true);
    expect(next.musicProfile.weekly_goal_minutes).toBe(200);
    expect(next.saving).toBe(false);
  });

  it("transiciona carga, guardado y error sin perder el estado listo", () => {
    applyPreferencesFromMe(ME);
    expect(beginPreferencesLoad().status).toBe("loading");
    expect(setPreferencesSaving(true).saving).toBe(true);
    const failed = setPreferencesError("sin red");
    expect(failed.saving).toBe(false);
    expect(failed.error).toBe("sin red");
  });

  it("marca error de carga si falla mientras cargaba", () => {
    beginPreferencesLoad();
    expect(setPreferencesError("caído").status).toBe("error");
  });

  it("actualiza la apariencia y notifica a los suscriptores", () => {
    const listener = vi.fn();
    const off = subscribePreferences(listener);
    const appearance = { ...DEFAULT_APPEARANCE, ui_sounds: true };
    updatePreferencesAppearance(appearance);

    expect(getPreferencesSnapshot().appearance).toEqual(appearance);
    expect(listener).toHaveBeenCalledTimes(1);
    off();
    updatePreferencesAppearance(DEFAULT_APPEARANCE);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("mezcla cambios parciales de práctica y perfil para el debounce", () => {
    expect(mergePreferencesChanges(null, { practice: { wait_mode: false } })).toEqual({
      practice: { wait_mode: false },
    });
    expect(
      mergePreferencesChanges(
        { practice: { wait_mode: false }, music_profile: { default_hand: "left" } },
        { practice: { piano_volume: 20 }, music_profile: { weekly_goal_minutes: 60 } },
      ),
    ).toEqual({
      practice: { wait_mode: false, piano_volume: 20 },
      music_profile: { default_hand: "left", weekly_goal_minutes: 60 },
    });
  });

  it("reset limpia la sesión y conserva la apariencia por defecto", () => {
    applyPreferencesFromMe(ME);
    const next = resetPreferencesStore();
    expect(next.userId).toBeNull();
    expect(next.status).toBe("idle");
    expect(next.practice).toEqual(DEFAULT_PRACTICE_PREFERENCES);
  });
});
