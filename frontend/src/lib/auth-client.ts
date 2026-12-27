// description: Ficha de sesión común (getSession, fetchAuthSession, fetchSignedIn, getToken, signInWithPassword, signInWithGoogle, signOut, invalidateSession, subscribeAuthSession, resetSignedIn) parametrizada por un AuthProvider para poder probarla con dobles.
// context: M-001.3; auth-session.ts crea la instancia real con el proveedor de plataforma (web NextAuth o Android FastAPI) y registra el token en auth-token.ts.

import { requestLogin } from "./auth-events";
import {
  ANONYMOUS_SESSION,
  type AuthProvider,
  type AuthSessionInfo,
  type SignInOptions,
  type SignInResult,
} from "./auth-provider.types";

/**
 * Crea un cliente de sesión con caché por visita y suscripción a cambios.
 * La caché se comparte entre todas las lecturas (getSession, fetchSignedIn,
 * getToken) y se invalida al iniciar/cerrar sesión o al recibir un evento del
 * proveedor.
 */
export function createAuthSessionClient(provider: AuthProvider) {
  let sessionPromise: Promise<AuthSessionInfo> | null = null;
  let invalidating: Promise<void> | null = null;

  function getSession(): Promise<AuthSessionInfo> {
    if (!sessionPromise) {
      sessionPromise = provider.readSession().catch(() => ANONYMOUS_SESSION);
    }
    return sessionPromise;
  }

  /** Alias histórico de getSession que consumen cabecera, ajustes y cuenta. */
  function fetchAuthSession(): Promise<AuthSessionInfo> {
    return getSession();
  }

  /** true solo si la sesión trae identidad y token, con el criterio de toAuthUserInfo. */
  function fetchSignedIn(): Promise<boolean> {
    return getSession().then((session) => session.user !== null);
  }

  /**
   * Token Bearer para las llamadas REST. En Android el proveedor comprueba la
   * caducidad local en cada lectura; en web se reutiliza la caché de la visita.
   */
  function getToken(): Promise<string | null> {
    if (provider.usesLocalExpiry) return provider.getToken();
    return getSession().then((session) => session.accessToken);
  }

  /** Vuelca la caché por visita: la piden los tests y un cierre de sesión sin recarga. */
  function resetSignedIn(): void {
    sessionPromise = null;
    invalidating = null;
    provider.reset();
  }

  /** Suscribe a cambios de sesión (Android); la web recarga la página y no emite. */
  function subscribeAuthSession(listener: (session: AuthSessionInfo) => void): () => void {
    return provider.subscribe((session) => {
      sessionPromise = Promise.resolve(session);
      listener(session);
    });
  }

  async function signInWithPassword(
    email: string,
    password: string,
    options?: SignInOptions,
  ): Promise<SignInResult> {
    const result = await provider.signInWithPassword(email, password, options);
    if (result.ok) {
      sessionPromise = null;
      invalidating = null;
    }
    return result;
  }

  async function signInWithGoogle(): Promise<SignInResult> {
    const result = await provider.signInWithGoogle();
    if (result.ok) {
      sessionPromise = null;
      invalidating = null;
    }
    return result;
  }

  async function signOut(): Promise<void> {
    invalidating = null;
    await provider.signOut();
    sessionPromise = Promise.resolve(ANONYMOUS_SESSION);
  }

  /**
   * Limpia la sesión ante un 401/token caducado. Deduplica avisos
   * concurrentes; en Android, además, abre el modal de login para pedir
   * credenciales nuevas.
   */
  async function invalidateSession(): Promise<void> {
    sessionPromise = Promise.resolve(ANONYMOUS_SESSION);
    if (!invalidating) {
      invalidating = provider
        .invalidate()
        .catch(() => undefined)
        .then(() => {
          if (!provider.reloadsOnChange) requestLogin();
        });
    }
    await invalidating;
  }

  return {
    getSession,
    fetchAuthSession,
    fetchSignedIn,
    getToken,
    resetSignedIn,
    subscribeAuthSession,
    signInWithPassword,
    signInWithGoogle,
    signOut,
    invalidateSession,
  };
}

export type AuthSessionClient = ReturnType<typeof createAuthSessionClient>;
