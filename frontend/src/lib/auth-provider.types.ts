// description: Tipos compartidos por la capa de sesión (fachada y proveedores web/Android): sesión normalizada, resultado de login y contrato del proveedor de plataforma.
// context: M-001.3; sin DOM ni dependencias de Next/Capacitor para que la fachada y el núcleo Android se prueben con dobles puros.

import type { AuthUserInfo } from "./auth-user";

/** Lo que la UI necesita de la sesión: identidad normalizada y token Bearer. */
export interface AuthSessionInfo {
  user: AuthUserInfo | null;
  accessToken: string | null;
}

/** Resultado de un intento de inicio de sesión. */
export type SignInResult =
  | { ok: true }
  | { ok: false; code?: string; message?: string };

/** Opciones del login con contraseña (el autologin solo se usa en desarrollo). */
export interface SignInOptions {
  autologin?: boolean;
}

/**
 * Proveedor de sesión de una plataforma. La web mantiene NextAuth; Android
 * habla directo con FastAPI y guarda el token en el almacén seguro nativo.
 */
export interface AuthProvider {
  /** Lee la sesión actual (web: GET /api/auth/session; Android: almacén seguro). */
  readSession(): Promise<AuthSessionInfo>;
  /** Token Bearer actual (en Android comprueba la caducidad local en cada llamada). */
  getToken(): Promise<string | null>;
  signInWithPassword(
    email: string,
    password: string,
    options?: SignInOptions,
  ): Promise<SignInResult>;
  signInWithGoogle(): Promise<SignInResult>;
  signOut(): Promise<void>;
  /**
   * Limpia la sesión ante un 401 o un token inválido: en web cierra NextAuth
   * y recarga; en Android borra el almacén seguro y notifica a los suscriptores.
   */
  invalidate(): Promise<void>;
  /** Vuelca la caché propia del proveedor (se pide desde resetSignedIn). */
  reset(): void;
  /** Suscripción a cambios de sesión (solo Android emite; la web recarga). */
  subscribe(listener: (session: AuthSessionInfo) => void): () => void;
  /** true si el cambio de sesión provoca recarga completa de la página (web). */
  readonly reloadsOnChange: boolean;
  /** true si el proveedor comprueba la caducidad local del token en getToken (Android). */
  readonly usesLocalExpiry: boolean;
}

export const ANONYMOUS_SESSION: AuthSessionInfo = {
  user: null,
  accessToken: null,
};

const AUTH_TOKEN_ERROR_CODES = new Set([
  "auth_invalid_token",
  "auth_invalid_header",
  "auth_missing_header",
]);

/** true para los errores auth_* que significan token ausente, mal formado o caducado. */
export function isInvalidAuthError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" && AUTH_TOKEN_ERROR_CODES.has(code);
}
