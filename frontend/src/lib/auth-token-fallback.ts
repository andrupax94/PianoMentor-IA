// description: Respaldo web/test del token de sesión cuando nadie ha registrado la fachada auth-session: lee GET /api/auth/session una sola vez por visita.
// context: M-001.3; el build Android lo sustituye por auth-token-fallback.android.ts (sin llamadas a la sesión de NextAuth).

let fallbackTokenPromise: Promise<string | null> | null = null;

/** Token de la sesión de Auth.js para usos aislados de api-client (web/tests). */
export function readFallbackToken(): Promise<string | null> {
  if (!fallbackTokenPromise) {
    fallbackTokenPromise = fetch("/api/auth/session", {
      headers: { Accept: "application/json" },
    })
      .then((response) =>
        response.ok ? (response.json() as Promise<{ accessToken?: string | null } | null>) : null,
      )
      .then((session) => session?.accessToken ?? null)
      .catch(() => null);
  }
  return fallbackTokenPromise;
}

/** Vuelca la caché del respaldo (la usan el cierre de sesión y los tests). */
export function resetFallbackTokenCache(): void {
  fallbackTokenPromise = null;
}
