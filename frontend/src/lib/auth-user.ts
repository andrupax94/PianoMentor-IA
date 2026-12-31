// description: Puente de identidad: normaliza la sesión cruda de Auth.js (id, nombre, foto y color de burbuja) para la cabecera; el registro en el backend vive en los callbacks de lib/auth.ts, ya no aquí.
// context: U-005; también lo usan la vía de contraseña y el autologin; lo cubre auth-user.test.ts.

// pequeño para la cabecera. El registro en el backend ocurre una sola vez por
// login, en los callbacks jwt de lib/auth.ts (vía Google) o en authorize
// (vía contraseña), así que aquí no hay llamadas al backend.

import type { UserRole } from "./api-client";

/** Datos de usuario que muestra la cabecera; vacío cuando no hay sesión. */
export interface AuthUserInfo {
  id: string;
  name: string | null;
  email: string | null;
  picture: string | null;
  /** Color de la burbuja del usuario; null mientras el backend no lo asigne. */
  color: string | null;
  /** true si la cuenta ya tiene contraseña propia (U-009.4). */
  hasPassword: boolean;
  /** true si la cuenta está vinculada con Google (U-009.4). */
  googleLinked: boolean;
  /** Rol confirmado por el backend (U-009.3): decide el acceso al bloque admin. */
  role: UserRole;
  /** Nivel de piano de solo lectura (U-009.3). */
  level: string | null;
}

/** Lo que devuelve GET /api/auth/session con la sesión jwt de Auth.js. */
export interface AuthSessionRaw {
  user?: {
    /** `google_sub` de Google (o `manual:<email>`): Auth.js lo copia desde token.sub. */
    id?: string | null;
    name?: string | null;
    email?: string | null;
    image?: string | null;
    /** Color de la burbuja, expuesto por el callback `session` de Auth.js. */
    color?: string | null;
    /** Estado de seguridad de la cuenta (U-009.4). */
    hasPassword?: boolean;
    googleLinked?: boolean;
    /** Rol y nivel devueltos por el backend (U-009.3). */
    role?: string | null;
    level?: string | null;
  } | null;
  /** Token de identidad (id_token de Google o JWT del login) para el Bearer. */
  accessToken?: string | null;
}

/**
 * Estrecha la sesión cruda de Auth.js a lo que muestra la UI.
 * Sin token (login fallido o deprecado) no hay identidad que enseñar.
 */
export function toAuthUserInfo(session: AuthSessionRaw | null): {
  user: AuthUserInfo | null;
  accessToken: string | null;
} {
  if (!session?.accessToken || !session.user) {
    return { user: null, accessToken: null };
  }
  return {
    user: {
      id: session.user.id ?? session.user.email ?? "",
      name: session.user.name ?? null,
      email: session.user.email ?? null,
      picture: session.user.image ?? null,
      color: session.user.color ?? null,
      hasPassword: session.user.hasPassword ?? false,
      googleLinked: session.user.googleLinked ?? false,
      role: session.user.role === "admin" ? "admin" : "user",
      level: session.user.level ?? null,
    },
    accessToken: session.accessToken,
  };
}
