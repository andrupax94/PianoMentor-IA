// description: Respaldo Android del token de sesión: vacío, porque en la app la fachada auth-session siempre registra el proveedor nativo antes de cualquier llamada.
// context: M-001.3; el build Android resuelve ./auth-token-fallback a este fichero y el bundle no incluye ninguna referencia a /api/auth/session.

/** En Android no existe sesión web de Auth.js: sin proveedor registrado no hay token. */
export function readFallbackToken(): Promise<string | null> {
  return Promise.resolve(null);
}

/** Sin caché que volcar en Android. */
export function resetFallbackTokenCache(): void {
  // Intencionadamente vacío.
}
