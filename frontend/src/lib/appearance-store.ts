// description: Preferencias locales de apariencia y accesibilidad (U-009.6): tipos, defaults, validación, localStorage, atributos data-* de <html> y script de arranque para aplicarlas antes de la primera pintura.
// context: Store sin React (los componentes usan useSyncExternalStore); el script inline del layout lee la misma clave de localStorage. El consumo visual de densidad, burbuja, sonidos e idioma queda para la siguiente pasada.

export type AppearanceTextSize = "normal" | "large";
export type AppearanceCascadeDensity = "comfortable" | "compact";
export type AppearanceBubblePosition = "bottom-right" | "bottom-left" | "hidden";
export type AppearanceLanguage = "es";

/** Preferencias de apariencia persistidas solo en el navegador. */
export interface AppearancePreferences {
  reduce_motion: boolean;
  text_size: AppearanceTextSize;
  high_contrast: boolean;
  cascade_density: AppearanceCascadeDensity;
  bubble_position: AppearanceBubblePosition;
  ui_sounds: boolean;
  language: AppearanceLanguage;
}

export const APPEARANCE_STORAGE_KEY = "piano-mentor:appearance";

/** Clave de la esquina persistida de la burbuja del chat flotante (AgentDock). */
export const MENTOR_BUBBLE_STORAGE_KEY = "pm-bubble-corner-chat";

/** Evento de ventana que pide a las burbujas volver a su esquina inicial. */
export const MENTOR_BUBBLE_RESET_EVENT = "pm-bubble-reset";

export const DEFAULT_APPEARANCE: AppearancePreferences = {
  reduce_motion: false,
  text_size: "normal",
  high_contrast: false,
  cascade_density: "comfortable",
  bubble_position: "bottom-right",
  ui_sounds: false,
  language: "es",
};

const TEXT_SIZES: readonly AppearanceTextSize[] = ["normal", "large"];
const CASCADE_DENSITIES: readonly AppearanceCascadeDensity[] = ["comfortable", "compact"];
const BUBBLE_POSITIONS: readonly AppearanceBubblePosition[] = [
  "bottom-right",
  "bottom-left",
  "hidden",
];

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function normalizeOption<T extends string>(
  value: unknown,
  options: readonly T[],
  fallback: T,
): T {
  return typeof value === "string" && (options as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

/** Normaliza cualquier entrada (JSON guardado o parcial) a preferencias válidas. */
export function normalizeAppearance(value: unknown): AppearancePreferences {
  const data = asRecord(value);
  return {
    reduce_motion:
      typeof data.reduce_motion === "boolean"
        ? data.reduce_motion
        : DEFAULT_APPEARANCE.reduce_motion,
    text_size: normalizeOption(data.text_size, TEXT_SIZES, DEFAULT_APPEARANCE.text_size),
    high_contrast:
      typeof data.high_contrast === "boolean"
        ? data.high_contrast
        : DEFAULT_APPEARANCE.high_contrast,
    cascade_density: normalizeOption(
      data.cascade_density,
      CASCADE_DENSITIES,
      DEFAULT_APPEARANCE.cascade_density,
    ),
    bubble_position: normalizeOption(
      data.bubble_position,
      BUBBLE_POSITIONS,
      DEFAULT_APPEARANCE.bubble_position,
    ),
    ui_sounds:
      typeof data.ui_sounds === "boolean"
        ? data.ui_sounds
        : DEFAULT_APPEARANCE.ui_sounds,
    language: "es",
  };
}

/** Lee el JSON de localStorage; cualquier valor inválido cae a los defaults. */
export function parseAppearanceStorage(raw: string | null): AppearancePreferences {
  if (!raw) return DEFAULT_APPEARANCE;
  try {
    return normalizeAppearance(JSON.parse(raw));
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

export interface AppearanceAttributes {
  "data-reduce-motion": "true" | "false";
  "data-text-size": AppearanceTextSize;
  "data-high-contrast": "true" | "false";
  "data-cascade-density": AppearanceCascadeDensity;
  "data-bubble-position": AppearanceBubblePosition;
  "data-ui-sounds": "true" | "false";
  "data-language": AppearanceLanguage;
}

/** Atributos data-* que se escriben en <html> para que el CSS los consuma. */
export function appearanceAttributes(
  preferences: AppearancePreferences,
): AppearanceAttributes {
  return {
    "data-reduce-motion": preferences.reduce_motion ? "true" : "false",
    "data-text-size": preferences.text_size,
    "data-high-contrast": preferences.high_contrast ? "true" : "false",
    "data-cascade-density": preferences.cascade_density,
    "data-bubble-position": preferences.bubble_position,
    "data-ui-sounds": preferences.ui_sounds ? "true" : "false",
    "data-language": preferences.language,
  };
}

export interface AppearanceDocumentLike {
  documentElement: {
    setAttribute(name: string, value: string): void;
    lang: string;
  };
}

/** Aplica los atributos data-* y el idioma sobre <html>. */
export function applyAppearanceToDocument(
  preferences: AppearancePreferences,
  doc: AppearanceDocumentLike | null = typeof document !== "undefined"
    ? (document as unknown as AppearanceDocumentLike)
    : null,
): void {
  if (!doc) return;
  const attributes = appearanceAttributes(preferences);
  for (const [name, value] of Object.entries(attributes)) {
    doc.documentElement.setAttribute(name, value);
  }
  doc.documentElement.lang = preferences.language;
}

/**
 * Script mínimo que corre en <head> antes de la primera pintura. Repite a mano
 * la normalización para no depender del bundle de React.
 */
export const APPEARANCE_BOOT_SCRIPT = `(function(){try{var d=document.documentElement;var r=localStorage.getItem(${JSON.stringify(
  APPEARANCE_STORAGE_KEY,
)});var s=r?JSON.parse(r):{};var b=function(v,f){return typeof v==="boolean"?v:f};var e=function(v,o,f){return o.indexOf(v)>=0?v:f};d.setAttribute("data-reduce-motion",String(b(s.reduce_motion,false)));d.setAttribute("data-text-size",e(s.text_size,["normal","large"],"normal"));d.setAttribute("data-high-contrast",String(b(s.high_contrast,false)));d.setAttribute("data-cascade-density",e(s.cascade_density,["comfortable","compact"],"comfortable"));d.setAttribute("data-bubble-position",e(s.bubble_position,["bottom-right","bottom-left","hidden"],"bottom-right"));d.setAttribute("data-ui-sounds",String(b(s.ui_sounds,false)));d.setAttribute("data-language","es");d.lang="es";}catch(e){}})();`;

let currentAppearance: AppearancePreferences = DEFAULT_APPEARANCE;
const listeners = new Set<() => void>();

function emitAppearance(): void {
  for (const listener of listeners) listener();
}

function browserStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function getAppearanceSnapshot(): AppearancePreferences {
  return currentAppearance;
}

/** Fotografía del servidor: los defaults, para no romper la hidratación. */
export function getAppearanceServerSnapshot(): AppearancePreferences {
  return DEFAULT_APPEARANCE;
}

export function subscribeAppearance(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Carga localStorage, aplica <html> y avisa a los suscriptores. */
export function hydrateAppearance(): AppearancePreferences {
  const storage = browserStorage();
  let next = DEFAULT_APPEARANCE;
  if (storage) {
    try {
      next = parseAppearanceStorage(storage.getItem(APPEARANCE_STORAGE_KEY));
    } catch {
      next = DEFAULT_APPEARANCE;
    }
  }
  currentAppearance = next;
  applyAppearanceToDocument(next);
  emitAppearance();
  return next;
}

/** Mezcla y persiste los cambios; si localStorage falla, al menos aplica en memoria. */
export function saveAppearance(
  changes: Partial<AppearancePreferences>,
): AppearancePreferences {
  const next = normalizeAppearance({ ...currentAppearance, ...changes });
  currentAppearance = next;
  const storage = browserStorage();
  if (storage) {
    try {
      storage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Sin cuota o en modo privado: se mantiene aplicado en esta sesión.
    }
  }
  applyAppearanceToDocument(next);
  emitAppearance();
  return next;
}

/**
 * Borra la esquina persistida de la burbuja del mentor y avisa a las burbujas
 * montadas para que vuelvan a la esquina por defecto (abajo a la derecha).
 */
export function resetMentorBubblePosition(): void {
  const storage = browserStorage();
  if (storage) {
    try {
      storage.removeItem(MENTOR_BUBBLE_STORAGE_KEY);
    } catch {
      // Almacenamiento bloqueado: la burbuja se reancla en memoria.
    }
  }
  if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
    try {
      window.dispatchEvent(new Event(MENTOR_BUBBLE_RESET_EVENT));
    } catch {
      // Sin Event (entornos mínimos): no hay nada que emitir.
    }
  }
}

/** Vuelve a los defaults y borra la clave local. */
export function resetAppearance(): AppearancePreferences {
  currentAppearance = DEFAULT_APPEARANCE;
  const storage = browserStorage();
  if (storage) {
    try {
      storage.removeItem(APPEARANCE_STORAGE_KEY);
    } catch {
      // Nada que borrar.
    }
  }
  applyAppearanceToDocument(DEFAULT_APPEARANCE);
  emitAppearance();
  return DEFAULT_APPEARANCE;
}
