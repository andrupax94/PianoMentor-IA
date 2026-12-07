// description: Hook suscrito al rango visible con useSyncExternalStore y snapshot de servidor.
// context: B-007.3; seguro con SSR de Next.js (en el servidor pinta el rango por defecto).

// el rango por defecto y tras la hidratación llega el rango medido.

import { useSyncExternalStore } from "react";

import { DEFAULT_RANGE } from "./visible-range";
import { getVisibleRange, subscribeVisibleRange } from "./visible-range-store";

/** Siempre el mismo objeto: evita desajuste de hidratación. */
const SERVER_RANGE = DEFAULT_RANGE;

export function useVisibleRange() {
  return useSyncExternalStore(subscribeVisibleRange, getVisibleRange, () => SERVER_RANGE);
}
