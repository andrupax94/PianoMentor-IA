// description: Estado puro de preferencias híbridas (U-009.3): práctica y perfil musical de GET /me, apariencia desde localStorage, estados de carga/guardado/error y mezcla de cambios para el guardado con debounce.
// context: Sin React; use-preferences lo consume con useSyncExternalStore. La apariencia vive en appearance-store y se refleja aquí para que la vista unificada sea coherente.

import {
  DEFAULT_APPEARANCE,
  getAppearanceSnapshot,
  type AppearancePreferences,
} from "./appearance-store";
import type {
  MePreferences,
  MeProfile,
  MusicProfile,
  PracticePreferences,
  PreferencesUpdate,
} from "./api-client";

export const DEFAULT_PRACTICE_PREFERENCES: PracticePreferences = {
  default_mode: "both_hands",
  wait_mode: true,
  initial_speed: 80,
  metronome_enabled: true,
  metronome_volume: 70,
  metronome_accent: true,
  piano_volume: 70,
  hand_colors: true,
  note_names: false,
};

export const DEFAULT_MUSIC_PROFILE: MusicProfile = {
  level: null,
  genres: [],
  default_hand: "both",
  weekly_goal_minutes: 90,
};

export type PreferencesStatus = "idle" | "loading" | "ready" | "error";

/** Fotografía unificada de preferencias de la cuenta + apariencia local. */
export interface PreferencesSnapshot {
  status: PreferencesStatus;
  userId: string | null;
  practice: PracticePreferences;
  musicProfile: MusicProfile;
  appearance: AppearancePreferences;
  saving: boolean;
  error: string | null;
}

function initialSnapshot(): PreferencesSnapshot {
  return {
    status: "idle",
    userId: null,
    practice: { ...DEFAULT_PRACTICE_PREFERENCES },
    musicProfile: { ...DEFAULT_MUSIC_PROFILE, genres: [] },
    appearance: { ...DEFAULT_APPEARANCE },
    saving: false,
    error: null,
  };
}

let snapshot: PreferencesSnapshot = initialSnapshot();
const listeners = new Set<() => void>();

/** Fotografía estable del servidor (SSR/hidratación) para useSyncExternalStore. */
const SERVER_SNAPSHOT: PreferencesSnapshot = initialSnapshot();

function setSnapshot(next: PreferencesSnapshot): PreferencesSnapshot {
  snapshot = next;
  for (const listener of [...listeners]) listener();
  return snapshot;
}

export function getPreferencesSnapshot(): PreferencesSnapshot {
  return snapshot;
}

export function getPreferencesServerSnapshot(): PreferencesSnapshot {
  return SERVER_SNAPSHOT;
}

export function subscribePreferences(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function beginPreferencesLoad(): PreferencesSnapshot {
  return setSnapshot({ ...snapshot, status: "loading", error: null });
}

/** Aplica GET /me: perfil musical, práctica y apariencia local (mezcla híbrida). */
export function applyPreferencesFromMe(
  me: MeProfile,
  appearance: AppearancePreferences = getAppearanceSnapshot(),
): PreferencesSnapshot {
  return setSnapshot({
    status: "ready",
    userId: me.id,
    practice: { ...DEFAULT_PRACTICE_PREFERENCES, ...me.preferences.practice },
    musicProfile: {
      ...DEFAULT_MUSIC_PROFILE,
      ...me.preferences.music_profile,
      genres: [...me.preferences.music_profile.genres],
    },
    appearance: { ...appearance },
    saving: false,
    error: null,
  });
}

/** Aplica la respuesta de PUT /me/preferences conservando usuario y apariencia. */
export function applySavedPreferences(preferences: MePreferences): PreferencesSnapshot {
  return setSnapshot({
    ...snapshot,
    status: "ready",
    practice: { ...DEFAULT_PRACTICE_PREFERENCES, ...preferences.practice },
    musicProfile: {
      ...DEFAULT_MUSIC_PROFILE,
      ...preferences.music_profile,
      genres: [...preferences.music_profile.genres],
    },
    saving: false,
    error: null,
  });
}

export function setPreferencesSaving(saving: boolean): PreferencesSnapshot {
  return setSnapshot({ ...snapshot, saving });
}

export function setPreferencesError(message: string): PreferencesSnapshot {
  return setSnapshot({
    ...snapshot,
    status: snapshot.status === "loading" ? "error" : snapshot.status,
    saving: false,
    error: message,
  });
}

export function updatePreferencesAppearance(
  appearance: AppearancePreferences,
): PreferencesSnapshot {
  return setSnapshot({ ...snapshot, appearance: { ...appearance } });
}

/** Limpia la sesión de preferencias; la apariencia local se conserva. */
export function resetPreferencesStore(): PreferencesSnapshot {
  return setSnapshot({
    ...initialSnapshot(),
    appearance: { ...getAppearanceSnapshot() },
  });
}

/** Mezcla cambios parciales de varias ediciones antes de guardar (debounce). */
export function mergePreferencesChanges(
  base: PreferencesUpdate | null,
  changes: PreferencesUpdate,
): PreferencesUpdate {
  const hasPractice = Boolean(base?.practice || changes.practice);
  const hasMusic = Boolean(base?.music_profile || changes.music_profile);
  const merged: PreferencesUpdate = {};
  if (hasPractice) {
    merged.practice = { ...(base?.practice ?? {}), ...(changes.practice ?? {}) };
  }
  if (hasMusic) {
    merged.music_profile = {
      ...(base?.music_profile ?? {}),
      ...(changes.music_profile ?? {}),
    };
  }
  return merged;
}
