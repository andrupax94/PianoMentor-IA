// description: Estado del switch «Modo espera» del PlayerBar (B-033.2, petición del usuario): getWaitModeSnapshot/subscribeWaitMode y setWaitModeEnabled — con true (default) el transporte se congela en cada gate de práctica; con false la partitura no se congela y suena seguida (sin sesión no tiene efecto: el motor ya no congela fuera de práctica).
// context: Puro, sin DOM ni React, referencia estable para useSyncExternalStore; lo escribe WaitModeSwitch y lo multiplica PlaybackArea con el modo de práctica al configurar los gates. Vive en memoria: al recargar vuelve al default activado.

const listeners = new Set<() => void>();

/** Snapshot inmutable para useSyncExternalStore (referencia estable). */
let state: WaitModeState = { enabled: true };

export interface WaitModeState {
  /**
   * Con true (default) el transporte se congela en cada gate de práctica hasta
   * que el alumno toca. Con false la partitura no se congela: la cascada sigue
   * sola y las señales de práctica desaparecen (no hay gates que esperar).
   */
  enabled: boolean;
}

/** Lee el estado del switch «Modo espera». */
export function getWaitModeSnapshot(): WaitModeState {
  return state;
}

/** Se suscribe a los cambios del switch; devuelve la baja. */
export function subscribeWaitMode(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Cambia el estado del switch; avisa solo cuando cambia. */
export function setWaitModeEnabled(next: boolean): void {
  if (next === state.enabled) return;
  state = { enabled: next };
  for (const listener of listeners) listener();
}

/** Vuelve al estado inicial (solo tests: el switch es estado de módulo). */
export function resetWaitMode(): void {
  state = { enabled: true };
  listeners.clear();
}
