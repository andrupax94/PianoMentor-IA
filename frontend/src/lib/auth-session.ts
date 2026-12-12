// description: Consulta única por visita a /api/auth/session para saber si hay una sesión activa (la usa la cabecera para ocultar «Opciones» sin usuario); un solo fetch compartido y caché por visita.
// context: U-009.2; el guardia real de /ajustes es el layout servidor (auth() + redirect). El sign-in/sign-out recargan la página, así que la caché no se queda obsoleta.

import { toAuthUserInfo, type AuthSessionRaw } from "./auth-user";

let signedInPromise: Promise<boolean> | null = null;

/**
 * true solo si /api/auth/session devuelve identidad y token, con el mismo
 * criterio que la cabecera (`toAuthUserInfo`). Ante cualquier fallo de red
 * se responde false: sin verdades, la UI se comporta como anónima.
 */
export function fetchSignedIn(): Promise<boolean> {
  if (!signedInPromise) {
    signedInPromise = fetch("/api/auth/session", {
      cache: "no-store",
      headers: { Accept: "application/json" },
    })
      .then((response) =>
        response.ok ? (response.json() as Promise<AuthSessionRaw | null>) : null,
      )
      .then((session) => toAuthUserInfo(session).user !== null)
      .catch(() => false);
  }
  return signedInPromise;
}

/** Vuelca la caché por visita: la piden los tests y, si hiciera falta, un cierre de sesión sin recarga. */
export function resetSignedIn(): void {
  signedInPromise = null;
}
