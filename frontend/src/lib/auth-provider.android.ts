// description: Proveedor de sesión Android que conecta el núcleo auth-android-provider con los plugins nativos de Capacitor (SecureSession con Keystore y GoogleAuth con Credential Manager) y con FastAPI vía api-client.
// context: M-001.3; el build Android resuelve ./auth-provider a este fichero (turbopack.resolveExtensions de next.config.ts) y nunca incluye next-auth/react.

import { registerPlugin } from "@capacitor/core";

import { loginWithPassword, registerAuthSession } from "./api-client";
import { createAndroidAuthProvider } from "./auth-android-provider";
import { requestLogin } from "./auth-events";

interface SecureSessionNative {
  get(): Promise<{ value?: string | null }>;
  set(options: { value: string }): Promise<void>;
  clear(): Promise<void>;
}

interface GoogleAuthNative {
  signIn(options: { serverClientId: string }): Promise<{ idToken: string }>;
}

/** Plugin propio (SecureSessionPlugin.java): JSON de sesión cifrado con AES-GCM y clave en Android Keystore. */
const SecureSession = registerPlugin<SecureSessionNative>("SecureSession");
/** Plugin propio (GoogleAuthPlugin.java): Credential Manager + Google ID token. */
const GoogleAuth = registerPlugin<GoogleAuthNative>("GoogleAuth");

export const androidAuthProvider = createAndroidAuthProvider({
  storage: {
    get: async () => {
      const result = await SecureSession.get();
      return typeof result?.value === "string" && result.value.length > 0 ? result.value : null;
    },
    set: async (value) => {
      await SecureSession.set({ value });
    },
    clear: async () => {
      await SecureSession.clear();
    },
  },
  google: {
    signIn: (serverClientId) => GoogleAuth.signIn({ serverClientId }),
  },
  googleClientId: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "",
  loginWithPassword,
  exchangeGoogleIdToken: (idToken) => registerAuthSession(idToken),
  onExpired: () => {
    // El JWT caducó (12 h): se limpia y se pide login de nuevo.
    requestLogin();
  },
});

export default androidAuthProvider;
