// description: Consulta única por visita a /api/auth/session para saber si hay una sesión activa (la usa la cabecera para ocultar «Opciones» sin usuario) y para leer el usuario normalizado (nombre, correo, foto y color); un solo fetch compartido y caché por visita.
// context: U-009.2; la usan la cabecera (ocultar «Opciones» sin usuario) y el guard cliente de /ajustes (M-001.2, SettingsGuard). El sign-in/sign-out recargan la página, así que la caché no se queda obsoleta. U-009.4 reutiliza la misma lectura para pintar la sección Cuenta sin otra petición.

import {
  toAuthUserInfo,
  type AuthSessionRaw,
  type AuthUserInfo,
} from "./auth-user";

/** Lo que la UI necesita de la sesión: identidad normalizada y token Bearer. */
export interface AuthSessionInfo {
  user: AuthUserInfo | null;
  accessToken: string | null;
}

let sessionPromise: Promise<AuthSessionInfo> | null = null;

/**
 * Lee /api/auth/session una sola vez por visita y normaliza la identidad con el
 * mismo criterio que la cabecera (`toAuthUserInfo`). Ante cualquier fallo de red
 * responde sin usuario ni token: sin verdades, la UI se comporta como anónima.
 */
export function fetchAuthSession(): Promise<AuthSessionInfo> {
  if (!sessionPromise) {
    sessionPromise = fetch("/api/auth/session", {
      cache: "no-store",
      headers: { Accept: "application/json" },
    })
      .then((response) =>
        response.ok ? (response.json() as Promise<AuthSessionRaw | null>) : null,
      )
      .then((session) => toAuthUserInfo(session))
      .catch(() => ({ user: null, accessToken: null }));
  }
  return sessionPromise;
}

/**
 * true solo si /api/auth/session devuelve identidad y token, con el mismo
 * criterio que la cabecera (`toAuthUserInfo`).
 */
export function fetchSignedIn(): Promise<boolean> {
  return fetchAuthSession().then((session) => session.user !== null);
}

/** Vuelca la caché por visita: la piden los tests y, si hiciera falta, un cierre de sesión sin recarga. */
export function resetSignedIn(): void {
  sessionPromise = null;
}
