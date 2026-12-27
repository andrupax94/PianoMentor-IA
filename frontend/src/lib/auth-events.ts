// description: Señal de "pide login" entre la sesión y la cabecera: dispara piano-mentor:open-login y recuerda la petición si la cabecera aún no estaba montada.
// context: M-001.3; la usan la invalidación por 401 y la caducidad local del JWT. AuthUserMenu consume el aviso al abrir el modal.

let loginRequested = false;

/** Pide abrir el modal de inicio de sesión (p. ej. tras un 401 o JWT caducado). */
export function requestLogin(): void {
  loginRequested = true;
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("piano-mentor:open-login"));
  }
}

/** Devuelve y limpia la petición pendiente (la cabecera la consume al abrir el modal). */
export function consumeLoginRequest(): boolean {
  const pending = loginRequested;
  loginRequested = false;
  return pending;
}
