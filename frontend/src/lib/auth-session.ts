// description: Fachada única de sesión para la UI: getSession, fetchAuthSession, fetchSignedIn, getToken, signInWithPassword, signInWithGoogle, signOut, invalidateSession, subscribeAuthSession y resetSignedIn; delega en el proveedor de la plataforma (web NextAuth o Android FastAPI).
// context: M-001.3; sustituye las lecturas directas a /api/auth/session y los imports de next-auth/react en componentes. La lógica vive en auth-client.ts y el proveedor se resuelve en build (auth-provider.ts en web/tests; auth-provider.android.ts en el export Android).

import authProvider from "./auth-provider";
import { createAuthSessionClient } from "./auth-client";
import { registerAuthTokenSource } from "./auth-token";

export type { AuthSessionInfo, SignInOptions, SignInResult } from "./auth-provider.types";
export { isInvalidAuthError } from "./auth-provider.types";

const client = createAuthSessionClient(authProvider);

/** Conecta api-client con la sesión real (token y aviso de 401). */
registerAuthTokenSource({
  getToken: client.getToken,
  invalidate: () => {
    void client.invalidateSession();
  },
});

/** true si el proveedor recarga la página al cambiar sesión (web); false en Android. */
export const authReloadsOnChange = authProvider.reloadsOnChange;

export const getSession = client.getSession;
export const fetchAuthSession = client.fetchAuthSession;
export const fetchSignedIn = client.fetchSignedIn;
export const getToken = client.getToken;
export const resetSignedIn = client.resetSignedIn;
export const subscribeAuthSession = client.subscribeAuthSession;
export const signInWithPassword = client.signInWithPassword;
export const signInWithGoogle = client.signInWithGoogle;
export const signOut = client.signOut;
export const invalidateSession = client.invalidateSession;
