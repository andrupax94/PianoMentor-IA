// description: Fachada web (no-op) del shell nativo Android (M-001.5): botón atrás, estado de la app y keep-awake no hacen nada en navegador.
// context: En el build Android next.config.ts resuelve native-shell.android.ts por el orden de extensiones; la web conserva su comportamiento (visibilitychange/blur en TransportProvider).

/** Registra el botón atrás nativo; devuelve la función de limpieza. */
export function initNativeShell(): () => void {
  return () => undefined;
}

/** Mantiene la pantalla encendida (solo Android). */
export function setKeepAwake(enabled: boolean): void {
  void enabled;
}

/** Suscripción a appStateChange (solo Android); en web no emite. */
export function subscribeNativeAppState(listener: (isActive: boolean) => void): () => void {
  void listener;
  return () => undefined;
}
