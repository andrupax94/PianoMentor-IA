// description: Hook cliente de preferencias híbridas (U-009.3): carga GET /me al iniciar sesión, guarda PUT /me/preferences con debounce/ola de cambios y mezcla la apariencia local de localStorage.
// context: La caché de sesión de auth-session evita otra lectura; en Android la suscripción recarga o limpia al cambiar de cuenta. No pierde cambios pendientes al desmontar/navegar (flush al limpiar).

"use client";

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";

import { getSession, subscribeAuthSession } from "./auth-session";
import {
  getMe,
  updatePreferences as updatePreferencesRequest,
  type MePreferences,
  type PreferencesUpdate,
} from "./api-client";
import {
  getAppearanceSnapshot,
  hydrateAppearance,
  saveAppearance,
  subscribeAppearance,
  type AppearancePreferences,
} from "./appearance-store";
import {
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
  type PreferencesSnapshot,
} from "./preferences-store";

/** Margen de agrupación para ediciones seguidas (sliders, teclado). */
export const PREFERENCES_DEBOUNCE_MS = 400;

function messageFromError(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "No se pudieron guardar las preferencias.";
}

export interface UsePreferencesResult extends PreferencesSnapshot {
  /** Guarda ya (sin esperar al debounce) y devuelve lo guardado o null. */
  savePreferences: (changes: PreferencesUpdate) => Promise<MePreferences | null>;
  /** Agrupa cambios y los guarda tras el debounce. */
  schedulePreferencesSave: (changes: PreferencesUpdate) => void;
  /** Fuerza el guardado de lo que quede pendiente. */
  flushPreferences: () => Promise<void>;
  /** Cambia la apariencia local (localStorage + atributos de <html>). */
  setAppearance: (changes: Partial<AppearancePreferences>) => AppearancePreferences;
  /** Recarga GET /me (por ejemplo tras cambiar de cuenta). */
  reload: () => Promise<void>;
}

export function usePreferences(
  options: { debounceMs?: number } = {},
): UsePreferencesResult {
  const debounceMs = options.debounceMs ?? PREFERENCES_DEBOUNCE_MS;
  const snapshot = useSyncExternalStore(
    subscribePreferences,
    getPreferencesSnapshot,
    getPreferencesServerSnapshot,
  );
  const pendingRef = useRef<PreferencesUpdate | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  const persist = useCallback(
    async (changes: PreferencesUpdate): Promise<MePreferences | null> => {
      if (!changes.practice && !changes.music_profile) return null;
      setPreferencesSaving(true);
      try {
        const saved = await updatePreferencesRequest(changes);
        applySavedPreferences(saved);
        return saved;
      } catch (error) {
        setPreferencesError(messageFromError(error));
        return null;
      }
    },
    [],
  );

  const flushPreferences = useCallback(async (): Promise<void> => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const pending = pendingRef.current;
    pendingRef.current = null;
    if (pending) await persist(pending);
  }, [persist]);

  const schedulePreferencesSave = useCallback(
    (changes: PreferencesUpdate): void => {
      pendingRef.current = mergePreferencesChanges(pendingRef.current, changes);
      if (timerRef.current !== null) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        const pending = pendingRef.current;
        pendingRef.current = null;
        if (pending) void persist(pending);
      }, debounceMs);
    },
    [debounceMs, persist],
  );

  const reload = useCallback(async (): Promise<void> => {
    beginPreferencesLoad();
    try {
      const session = await getSession();
      if (!session.user) {
        resetPreferencesStore();
        return;
      }
      const me = await getMe();
      if (mountedRef.current) applyPreferencesFromMe(me);
    } catch (error) {
      if (mountedRef.current) setPreferencesError(messageFromError(error));
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    hydrateAppearance();
    const offAppearance = subscribeAppearance(() => {
      updatePreferencesAppearance(getAppearanceSnapshot());
    });
    void reload();
    const offSession = subscribeAuthSession((session) => {
      if (!session.user) {
        resetPreferencesStore();
        return;
      }
      void reload();
    });
    return () => {
      mountedRef.current = false;
      offAppearance();
      offSession();
      // Al navegar fuera con cambios pendientes se guardan en vez de perderse.
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      const pending = pendingRef.current;
      pendingRef.current = null;
      if (pending) void persist(pending);
    };
  }, [persist, reload]);

  const setAppearance = useCallback(
    (changes: Partial<AppearancePreferences>): AppearancePreferences => {
      const next = saveAppearance(changes);
      updatePreferencesAppearance(next);
      return next;
    },
    [],
  );

  return {
    ...snapshot,
    savePreferences: persist,
    schedulePreferencesSave,
    flushPreferences,
    setAppearance,
    reload,
  };
}
