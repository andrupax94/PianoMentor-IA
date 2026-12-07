// description: Estado del bocadillo: pointAt abre o reemplaza con el mensaje congelado, updateSpotlightText cambia solo el texto, dismissSpotlight cierra; ids monotónicos y reglas de cierre por defecto (doble clic fuera, clic sobre el foco).
// context: En memoria y sin persistencia, como chat-feed/session-store. Es la tercera vista del mensaje del mentor (skill piano-mentor-chat-burbuja): el bocadillo NO sigue a la conversación; congela lo que leyó al abrirse.

/** Los dos modos del bocadillo: solo señalizar o señalar y oscurecer el resto. */
export type SpotlightMode = "signal" | "focus";

/**
 * Formas de cerrar además del botón «Cerrar» y Escape (que siempre existen).
 * - `click-outside`: un clic simple fuera del foco (y fuera del bocadillo).
 * - `double-click-outside`: doble clic fuera (por defecto, menos accidental).
 * - `click-target`: clic simple sobre lo señalado (por defecto).
 * - `{ targetEvent }`: un evento ocurrido en el propio foco, p. ej. «note-on».
 */
export type SpotlightDismissRule =
  | "click-outside"
  | "double-click-outside"
  | "click-target"
  | { targetEvent: string };

/** Por defecto: el bocadillo aguanta un clic suelto y se va con intención. */
export const SPOTLIGHT_DEFAULT_DISMISS: readonly SpotlightDismissRule[] = [
  "double-click-outside",
  "click-target",
];

export interface SpotlightRequest {
  /** Nombre del catálogo (data-mentor-target), no un selector CSS. */
  target: string;
  /** @default "signal" */
  mode?: SpotlightMode;
  /** Mensaje a mostrar; se congela aquí y ya no sigue a la conversación. */
  text: string;
  /** @default SPOTLIGHT_DEFAULT_DISMISS */
  dismiss?: readonly SpotlightDismissRule[];
  /**
   * Modo update: si ya hay un bocadillo abierto sobre el mismo target, cambia
   * solo el texto (y lo que se pase explícitamente) sin reabrir ni reanimar.
   */
  update?: boolean;
}

/** Fotografía del bocadillo abierto. */
export interface SpotlightState {
  /** Monotónico: cambia al abrir/reemplazar y se conserva en un update. */
  id: number;
  target: string;
  mode: SpotlightMode;
  text: string;
  dismiss: readonly SpotlightDismissRule[];
}

let state: SpotlightState | null = null;
let nextId = 1;
const listeners = new Set<() => void>();

/** Fotografía vigente; null cuando no hay bocadillo. */
export function getSpotlightSnapshot(): SpotlightState | null {
  return state;
}

/** Suscribirse a los cambios del bocadillo; devuelve la baja. */
export function subscribeSpotlight(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notify(): void {
  for (const listener of [...listeners]) listener();
}

/**
 * Abre el bocadillo sobre `target` o reemplaza el que hubiera. El texto queda
 * congelado: después, cualquier mensaje del chat o del feed es ajeno a él.
 *
 * Devuelve la fotografía aplicada, o null si no hay nada que mostrar (target o
 * texto vacíos): el llamador no debe tratar eso como error visible.
 */
export function pointAt(request: SpotlightRequest): SpotlightState | null {
  const target = request.target.trim();
  const text = request.text.trim();
  if (target === "" || text === "") return null;

  const previous = state;
  const update = request.update === true && previous !== null && previous.target === target;

  const next: SpotlightState = {
    // Un update conserva el id (misma pieza montada, sin reanimar la entrada);
    // abrir o reemplazar estrena id para que la animación vuelva a correr.
    id: update ? previous.id : nextId,
    target,
    mode: request.mode ?? (update ? previous.mode : "signal"),
    text,
    dismiss: request.dismiss ?? (update ? previous.dismiss : SPOTLIGHT_DEFAULT_DISMISS),
  };
  if (!update) nextId += 1;

  state = next;
  notify();
  return next;
}

/**
 * Modo update: cambia el texto del bocadillo abierto conservando target, modo,
 * reglas e id. Devuelve false si no hay bocadillo o el texto está vacío, para
 * que un mensaje tardío no abra nada por sorpresa.
 */
export function updateSpotlightText(text: string): boolean {
  const trimmed = text.trim();
  if (state === null || trimmed === "" || trimmed === state.text) return false;
  state = { ...state, text: trimmed };
  notify();
  return true;
}

/** Cierra el bocadillo. Idempotente. */
export function dismissSpotlight(): void {
  if (state === null) return;
  state = null;
  notify();
}

/** Estado limpio para cada corrida de tests (también reinicia el id). */
export function resetSpotlightStore(): void {
  const had = state !== null;
  state = null;
  nextId = 1;
  if (had) notify();
}
