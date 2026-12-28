// description: Decisión pura del botón atrás nativo (M-001.5): historial primero, salida directa en raíz sin práctica y doble pulsación para salir con práctica activa.
// context: La usa native-shell.android.ts al recibir el evento backButton de @capacitor/app; separada para probar la regla sin WebView ni Android.

/** Margen para confirmar la salida con una segunda pulsación (ms). */
export const EXIT_CONFIRM_MS = 2000;

export type BackDecision = "history" | "confirm" | "exit";

export interface BackActionInput {
  /** ¿La WebView tiene historial hacia atrás? */
  canGoBack: boolean;
  /** ¿Hay una práctica abierta en la ubicación o en session-store? */
  hasActiveSession: boolean;
  /** Marca de la primera pulsación de salida en raíz con práctica activa. */
  lastExitPressAt: number | null;
  /** Reloj actual en ms. */
  now: number;
}

export interface BackActionResult {
  action: BackDecision;
  lastExitPressAt: number | null;
}

/**
 * - Con historial: navega atrás (no cierra la app).
 * - En raíz sin práctica: sale directamente.
 * - En raíz con práctica: la primera pulsación pide confirmación y la segunda
 *   dentro de EXIT_CONFIRM_MS sale; pasado el margen vuelve a pedir confirmación.
 */
export function decideBackAction(input: BackActionInput): BackActionResult {
  if (input.canGoBack) {
    return { action: "history", lastExitPressAt: input.lastExitPressAt };
  }
  if (!input.hasActiveSession) {
    return { action: "exit", lastExitPressAt: null };
  }
  if (
    input.lastExitPressAt !== null &&
    input.now >= input.lastExitPressAt &&
    input.now - input.lastExitPressAt <= EXIT_CONFIRM_MS
  ) {
    return { action: "exit", lastExitPressAt: null };
  }
  return { action: "confirm", lastExitPressAt: input.now };
}
