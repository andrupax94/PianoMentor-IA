// description: Almacén compartido del rango visible (publish/subscribe/get): el evento que dispara el teclado y escucha la cuadrícula.
// context: B-007.3; singleton en memoria, no notifica si el rango no cambia.

// NoteFallGrid se suscribe para recolocar su cuadrícula sin hilo de props.

import { DEFAULT_RANGE } from "./visible-range";
import type { KeyboardRange } from "./visible-range";

let current: KeyboardRange = DEFAULT_RANGE;
const listeners = new Set<() => void>();

/** Rango vigente. La referencia es estable entre publicaciones (para useSyncExternalStore). */
export function getVisibleRange(): KeyboardRange {
  return current;
}

/** Se suscribe a cambios; devuelve la función de baja. */
export function subscribeVisibleRange(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Publica un rango nuevo; no notifica si es idéntico al vigente. */
export function publishVisibleRange(range: KeyboardRange): void {
  if (range.fromKey === current.fromKey && range.toKey === current.toKey) return;
  current = range;
  listeners.forEach((listener) => listener());
}
