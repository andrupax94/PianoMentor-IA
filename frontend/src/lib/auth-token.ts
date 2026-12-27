// description: Registro mínimo que conecta api-client con la sesión de la plataforma sin import circular; sin proveedor registrado usa el respaldo de la plataforma (web/tests: GET /api/auth/session; Android: sin token).
// context: M-001.3; api-client pide el token con getAccessToken y avisa de un 401 de token con notifyAuthInvalid. La fachada auth-session registra aquí su getToken e invalidate al cargarse.

import { readFallbackToken, resetFallbackTokenCache } from "./auth-token-fallback";

/** Origen de token y aviso de invalidación que registra la fachada de sesión. */
export interface AuthTokenSource {
  getToken(): Promise<string | null>;
  invalidate(): void;
}

let source: AuthTokenSource | null = null;

/** Registra el proveedor real de token (lo llama auth-session al cargarse); null lo desregistra. */
export function registerAuthTokenSource(next: AuthTokenSource | null): void {
  source = next;
  resetFallbackTokenCache();
}

/**
 * Token Bearer de la sesión actual. Sin proveedor registrado (tests de
 * api-client o uso aislado en web) delega en el respaldo de la plataforma.
 */
export function getAccessToken(): Promise<string | null> {
  if (source) return source.getToken();
  return readFallbackToken();
}

/** Vuelca la caché del respaldo (la usan el cierre de sesión y los tests). */
export function resetAuthTokenCache(): void {
  resetFallbackTokenCache();
}

/** Avisa a la sesión de que el backend ha rechazado el token (401 auth_*). */
export function notifyAuthInvalid(): void {
  source?.invalidate();
}
