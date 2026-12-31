// description: Núcleo del proveedor de sesión Android sin dependencias nativas: login por contraseña contra FastAPI, canje del id_token de Google, caducidad del JWT, persistencia en almacén inyectado y suscripción a cambios.
// context: M-001.3; auth-provider.android.ts le inyecta los plugins de Capacitor (almacén Keystore y Credential Manager) y api-client; los tests le inyectan dobles y un reloj falso.

import {
  ANONYMOUS_SESSION,
  type AuthProvider,
  type AuthSessionInfo,
  type SignInOptions,
  type SignInResult,
} from "./auth-provider.types";
import type { AuthUser } from "./api-client";
import { toAuthUserInfo } from "./auth-user";

/** Almacén seguro nativo (en Android, SharedPreferences cifradas con Android Keystore). */
export interface SecureSessionStorage {
  get(): Promise<string | null>;
  set(value: string): Promise<void>;
  clear(): Promise<void>;
}

/** Puente al plugin nativo de Google (Credential Manager + Google ID). */
export interface GoogleSignInBridge {
  signIn(serverClientId: string): Promise<{ idToken: string }>;
}

/** Datos que se guardan en el almacén (JSON cifrado). */
export interface StoredSession {
  user: {
    id: string;
    name: string | null;
    email: string | null;
    picture: string | null;
    color: string | null;
    hasPassword?: boolean;
    googleLinked?: boolean;
    role?: "user" | "admin";
    level?: string | null;
  };
  accessToken: string;
  /** Milisegundos epoch del claim `exp` del JWT, o null si no se pudo leer. */
  expiresAt: number | null;
}

export interface AndroidAuthDeps {
  storage: SecureSessionStorage;
  google: GoogleSignInBridge;
  googleClientId: string;
  loginWithPassword(
    email: string,
    password: string,
    autologin: boolean,
  ): Promise<{ user: AuthUser; access_token: string }>;
  exchangeGoogleIdToken(idToken: string): Promise<AuthUser>;
  now?: () => number;
  /** Aviso de caducidad local del JWT (12 h) para pedir login de nuevo. */
  onExpired?: () => void;
}

/** Mensaje para errores de login/Google que no vienen del backend. */
const GENERIC_LOGIN_ERROR = "No se pudo iniciar sesión. Inténtalo de nuevo.";
const GOOGLE_ERROR_MESSAGE = "No se pudo iniciar sesión con Google. Inténtalo de nuevo.";
const GOOGLE_NO_ACCOUNTS_MESSAGE = "No hay cuentas de Google disponibles en este dispositivo.";
const GOOGLE_NOT_CONFIGURED_MESSAGE =
  "Este inicio de sesión con Google no está configurado en la app.";
const STORAGE_ERROR_MESSAGE = "No se pudo guardar la sesión de forma segura en el dispositivo.";

/**
 * Lee el claim `exp` (segundos) de un JWT y lo devuelve en milisegundos.
 * No valida la firma: es solo para caducidad local; la valida el backend.
 */
export function jwtExpiryMs(token: string): number | null {
  const parts = token.split(".");
  if (parts.length < 2) return null;
  try {
    const payload = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = payload + "=".repeat((4 - (payload.length % 4)) % 4);
    const text = atob(padded);
    const parsed = JSON.parse(text) as { exp?: unknown };
    return typeof parsed.exp === "number" && Number.isFinite(parsed.exp)
      ? parsed.exp * 1000
      : null;
  } catch {
    return null;
  }
}

function toSessionInfo(user: AuthUser, accessToken: string): AuthSessionInfo {
  return toAuthUserInfo({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      image: user.picture,
      color: user.bubble_color,
      hasPassword: user.has_password ?? false,
      googleLinked: user.google_linked ?? false,
      role: user.role === "admin" ? "admin" : "user",
      level: user.level ?? null,
    },
    accessToken,
  });
}

function toStoredUser(user: AuthUser): StoredSession["user"] {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    picture: user.picture,
    color: user.bubble_color,
    hasPassword: user.has_password ?? false,
    googleLinked: user.google_linked ?? false,
    role: user.role === "admin" ? "admin" : "user",
    level: user.level ?? null,
  };
}

function isStoredSession(value: unknown): value is StoredSession {
  if (!value || typeof value !== "object") return false;
  const record = value as { user?: unknown; accessToken?: unknown; expiresAt?: unknown };
  if (typeof record.accessToken !== "string" || record.accessToken.length === 0) return false;
  if (record.expiresAt !== null && typeof record.expiresAt !== "number") return false;
  if (!record.user || typeof record.user !== "object") return false;
  return typeof (record.user as { id?: unknown }).id === "string";
}

function apiFailure(error: unknown): SignInResult {
  const record = error && typeof error === "object" ? (error as { code?: unknown; message?: unknown }) : null;
  const code = typeof record?.code === "string" ? record.code : undefined;
  // Un Error sin código no viene de la API (red, programación): mensaje genérico.
  const message =
    code !== undefined && typeof record?.message === "string" && record.message.trim().length > 0
      ? record.message
      : GENERIC_LOGIN_ERROR;
  return { ok: false, code, message };
}

function googleFailure(error: unknown): SignInResult {
  const record = error && typeof error === "object" ? (error as { code?: unknown; message?: unknown }) : null;
  const code = typeof record?.code === "string" ? record.code : "";
  const message = typeof record?.message === "string" ? record.message : "";
  const combined = `${code} ${message}`.toLowerCase();
  if (combined.includes("cancel")) {
    return { ok: false, code: "cancelled" };
  }
  if (combined.includes("no_credentials")) {
    return { ok: false, code: "no_credentials", message: GOOGLE_NO_ACCOUNTS_MESSAGE };
  }
  if (code === "config") {
    return { ok: false, code: "auth_not_configured", message: GOOGLE_NOT_CONFIGURED_MESSAGE };
  }
  return { ok: false, code: code || undefined, message: GOOGLE_ERROR_MESSAGE };
}

/**
 * Proveedor Android: sesión persistida en almacén seguro, login directo
 * contra FastAPI y Google nativo con canje en /auth/session.
 */
export function createAndroidAuthProvider(deps: AndroidAuthDeps): AuthProvider {
  const now = deps.now ?? (() => Date.now());

  let cached: Promise<AuthSessionInfo> | null = null;
  let currentExpiresAt: number | null = null;
  let lastEmitted: AuthSessionInfo = ANONYMOUS_SESSION;
  const listeners = new Set<(session: AuthSessionInfo) => void>();

  function emit(session: AuthSessionInfo): void {
    lastEmitted = session;
    for (const listener of [...listeners]) {
      try {
        listener(session);
      } catch {
        // Un suscriptor roto no debe impedir avisar al resto.
      }
    }
  }

  function emitIfChanged(session: AuthSessionInfo): void {
    if (
      lastEmitted.accessToken === session.accessToken &&
      lastEmitted.user?.id === session.user?.id
    ) {
      return;
    }
    emit(session);
  }

  async function safeClear(): Promise<void> {
    try {
      await deps.storage.clear();
    } catch {
      // Si el almacén no responde, la sesión en memoria ya está limpia.
    }
  }

  async function clearSession(): Promise<AuthSessionInfo> {
    cached = Promise.resolve(ANONYMOUS_SESSION);
    currentExpiresAt = null;
    await safeClear();
    emit(ANONYMOUS_SESSION);
    return ANONYMOUS_SESSION;
  }

  /** Caducidad local del JWT: limpia, avisa a los suscriptores y pide login. */
  async function expireSession(): Promise<AuthSessionInfo> {
    cached = Promise.resolve(ANONYMOUS_SESSION);
    currentExpiresAt = null;
    await safeClear();
    try {
      deps.onExpired?.();
    } catch {
      // Un aviso fallido no impide limpiar la sesión caducada.
    }
    emit(ANONYMOUS_SESSION);
    return ANONYMOUS_SESSION;
  }

  async function readStored(): Promise<AuthSessionInfo> {
    if (cached) return cached;
    cached = (async () => {
      let raw: string | null = null;
      try {
        raw = await deps.storage.get();
      } catch {
        raw = null;
      }
      if (!raw) {
        currentExpiresAt = null;
        return ANONYMOUS_SESSION;
      }

      let parsed: unknown = null;
      try {
        parsed = JSON.parse(raw);
      } catch {
        parsed = null;
      }
      if (!isStoredSession(parsed)) {
        currentExpiresAt = null;
        await safeClear();
        return ANONYMOUS_SESSION;
      }

      currentExpiresAt = parsed.expiresAt;
      if (parsed.expiresAt !== null && parsed.expiresAt <= now()) {
        return expireSession();
      }

      const info: AuthSessionInfo = {
        user: {
          ...parsed.user,
          hasPassword: parsed.user.hasPassword === true,
          googleLinked: parsed.user.googleLinked === true,
          role: parsed.user.role === "admin" ? "admin" : "user",
          level: typeof parsed.user.level === "string" ? parsed.user.level : null,
        },
        accessToken: parsed.accessToken,
      };
      lastEmitted = info;
      return info;
    })();
    return cached;
  }

  async function readSession(): Promise<AuthSessionInfo> {
    const info = await readStored();
    if (info.accessToken && currentExpiresAt !== null && currentExpiresAt <= now()) {
      return expireSession();
    }
    return info;
  }

  async function persist(user: AuthUser, accessToken: string): Promise<void> {
    const expiresAt = jwtExpiryMs(accessToken);
    const stored: StoredSession = {
      user: toStoredUser(user),
      accessToken,
      expiresAt,
    };
    try {
      await deps.storage.set(JSON.stringify(stored));
    } catch {
      throw new Error(STORAGE_ERROR_MESSAGE);
    }
    const info = toSessionInfo(user, accessToken);
    currentExpiresAt = expiresAt;
    cached = Promise.resolve(info);
    emit(info);
  }

  const provider: AuthProvider = {
    reloadsOnChange: false,
    usesLocalExpiry: true,

    readSession,

    async getToken(): Promise<string | null> {
      const session = await readSession();
      if (session.accessToken) emitIfChanged(session);
      return session.accessToken;
    },

    async signInWithPassword(
      email: string,
      password: string,
      options?: SignInOptions,
    ): Promise<SignInResult> {
      try {
        const response = await deps.loginWithPassword(email, password, Boolean(options?.autologin));
        await persist(response.user, response.access_token);
        return { ok: true };
      } catch (error) {
        if (error instanceof Error && error.message === STORAGE_ERROR_MESSAGE) {
          return { ok: false, code: "storage_error", message: STORAGE_ERROR_MESSAGE };
        }
        return apiFailure(error);
      }
    },

    async signInWithGoogle(): Promise<SignInResult> {
      if (!deps.googleClientId.trim()) {
        return {
          ok: false,
          code: "auth_not_configured",
          message: GOOGLE_NOT_CONFIGURED_MESSAGE,
        };
      }
      let idToken: string;
      try {
        const result = await deps.google.signIn(deps.googleClientId);
        idToken = result.idToken;
      } catch (error) {
        return googleFailure(error);
      }
      if (!idToken) {
        return { ok: false, code: "cancelled" };
      }
      try {
        const user = await deps.exchangeGoogleIdToken(idToken);
        await persist(user, idToken);
        return { ok: true };
      } catch (error) {
        if (error instanceof Error && error.message === STORAGE_ERROR_MESSAGE) {
          return { ok: false, code: "storage_error", message: STORAGE_ERROR_MESSAGE };
        }
        return apiFailure(error);
      }
    },

    async signOut(): Promise<void> {
      cached = Promise.resolve(ANONYMOUS_SESSION);
      currentExpiresAt = null;
      await safeClear();
      emit(ANONYMOUS_SESSION);
    },

    async invalidate(): Promise<void> {
      cached = Promise.resolve(ANONYMOUS_SESSION);
      currentExpiresAt = null;
      emit(ANONYMOUS_SESSION);
      await safeClear();
    },

    reset(): void {
      cached = null;
      currentExpiresAt = null;
    },

    subscribe(listener: (session: AuthSessionInfo) => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };

  return provider;
}
