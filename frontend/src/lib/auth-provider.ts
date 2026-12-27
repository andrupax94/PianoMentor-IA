// description: Proveedor de sesión web: mantiene NextAuth (GET /api/auth/session y signIn/signOut de next-auth/react) detrás de la fachada común.
// context: M-001.3; es el único fichero de cliente que importa next-auth/react. El build Android resuelve auth-provider a auth-provider.android.ts (resolveExtensions), así que este módulo no entra en el bundle de la app.

import { signIn, signOut } from "next-auth/react";

import {
  ANONYMOUS_SESSION,
  type AuthProvider,
  type AuthSessionInfo,
  type SignInOptions,
  type SignInResult,
} from "./auth-provider.types";
import { toAuthUserInfo, type AuthSessionRaw } from "./auth-user";

function reloadPage(): void {
  if (typeof window !== "undefined") window.location.reload();
}

/** true si NextAuth devolvió un error (excepción o { error }). */
function failedSignInResult(result: unknown): boolean {
  if (!result) return false;
  if (result instanceof Error) return true;
  return (
    typeof result === "object" &&
    Boolean((result as { error?: unknown }).error)
  );
}

/** Proveedor web: NextAuth sin cambios de comportamiento, pero tras la fachada. */
export const webAuthProvider: AuthProvider = {
  reloadsOnChange: true,
  usesLocalExpiry: false,

  async readSession(): Promise<AuthSessionInfo> {
    try {
      const response = await fetch("/api/auth/session", {
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      if (!response.ok) return ANONYMOUS_SESSION;
      const raw = (await response.json()) as AuthSessionRaw | null;
      return toAuthUserInfo(raw);
    } catch {
      // Sin verdades de red, la UI se comporta como anónima.
      return ANONYMOUS_SESSION;
    }
  },

  async getToken(): Promise<string | null> {
    return (await this.readSession()).accessToken;
  },

  async signInWithPassword(
    email: string,
    password: string,
    options?: SignInOptions,
  ): Promise<SignInResult> {
    if (options?.autologin) {
      const autologinResult: unknown = await signIn("credentials", { autologin: "1" }).catch(
        (reason: unknown) => reason,
      );
      return failedSignInResult(autologinResult) ? { ok: false } : { ok: true };
    }

    // redirect: false deja la respuesta en la página; fallar devuelve error
    // y acertar recarga para que la UI lea la nueva sesión.
    const result: unknown = await signIn("credentials", {
      email,
      password,
      redirect: false,
    }).catch((reason: unknown) => reason);
    if (failedSignInResult(result)) {
      return { ok: false };
    }
    reloadPage();
    return { ok: true };
  },

  async signInWithGoogle(): Promise<SignInResult> {
    try {
      // Redirect completo al consentimiento de Google y vuelta a la web.
      await signIn("google");
      return { ok: true };
    } catch {
      return { ok: false };
    }
  },

  async signOut(): Promise<void> {
    await signOut().catch(() => undefined);
    reloadPage();
  },

  async invalidate(): Promise<void> {
    await signOut({ redirect: false }).catch(() => undefined);
    reloadPage();
  },

  reset(): void {
    // Sin caché propia: la fachada guarda la promesa por visita.
  },

  subscribe(): () => void {
    // En web cualquier cambio de sesión recarga la página; no hay eventos.
    return () => undefined;
  },
};

export default webAuthProvider;
