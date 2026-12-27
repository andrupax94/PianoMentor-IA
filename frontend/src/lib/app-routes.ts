// description: Helpers puros de rutas de la app (web vs Android) para centralizar las URLs con path (web) y con query (app) sin repartir condiciones de plataforma por los componentes.
// context: M-001.2; la web conserva /{id}, /recuperar/{token} y /ajustes/{seccion}; el export estático Android usa /?session=, /recuperar?token= y /ajustes?s=.

/** Plataforma de compilación del frontend. */
export type AppTarget = "web" | "android";

/**
 * Target con el que se compila el bundle. `next.config.ts` fija
 * `NEXT_PUBLIC_APP_TARGET` en build (`android` en el export estático; `web` en
 * el resto, incluidos los tests).
 */
export const APP_TARGET: AppTarget =
  process.env.NEXT_PUBLIC_APP_TARGET === "android" ? "android" : "web";

/** Ruta de la portada (piano y práctica). */
export const HOME_ROUTE = "/";
/** Ruta base de recuperación de contraseña. */
export const RECOVER_ROUTE = "/recuperar";
/** Ruta base de ajustes. */
export const SETTINGS_ROUTE = "/ajustes";
/** Ruta antigua de práctica (compatibilidad). */
export const PRACTICE_ROUTE = "/practice";

const SESSION_UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Pathname y query visibles de la ubicación actual del navegador. */
export interface RouteLocation {
  pathname: string;
  /** Query con o sin `?` inicial; vacía si no hay. */
  search: string;
}

function readParam(search: string, name: string): string | null {
  if (!search) return null;
  const value = new URLSearchParams(search).get(name)?.trim();
  return value ? value : null;
}

function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/** Ruta de la portada. */
export function homeRoute(): string {
  return HOME_ROUTE;
}

/**
 * URL de una sesión de práctica: `/{id}` en la web y `/?session={id}` en la app.
 */
export function sessionRoute(
  sessionId: string,
  target: AppTarget = APP_TARGET,
): string {
  const id = encodeURIComponent(sessionId);
  return target === "android" ? `/?session=${id}` : `/${id}`;
}

/**
 * Id de sesión de la ubicación actual. En la app sale de `?session=`; en la web
 * se acepta también el path `/{uuid}` (las URLs actuales) y, como compatibilidad,
 * el mismo query de la app.
 */
export function sessionIdFromLocation(
  location: RouteLocation,
  target: AppTarget = APP_TARGET,
): string | null {
  const fromQuery = readParam(location.search, "session");
  if (fromQuery) return fromQuery;
  if (target === "web") {
    const match = /^\/([^/]+)\/?$/.exec(location.pathname);
    if (match && SESSION_UUID.test(match[1])) return match[1];
  }
  return null;
}

/** true si la ubicación es una sesión de práctica activa. */
export function isSessionLocation(
  location: RouteLocation,
  target: AppTarget = APP_TARGET,
): boolean {
  return sessionIdFromLocation(location, target) !== null;
}

/**
 * URL del formulario de nueva contraseña: `/recuperar/{token}` en la web y
 * `/recuperar?token={token}` en la app.
 */
export function resetPasswordRoute(
  token: string,
  target: AppTarget = APP_TARGET,
): string {
  const value = encodeURIComponent(token);
  return target === "android"
    ? `${RECOVER_ROUTE}?token=${value}`
    : `${RECOVER_ROUTE}/${value}`;
}

/**
 * Token de recuperación de la ubicación actual (path en web, query en app;
 * la web acepta también el query como compatibilidad).
 */
export function resetTokenFromLocation(
  location: RouteLocation,
  target: AppTarget = APP_TARGET,
): string | null {
  const fromQuery = readParam(location.search, "token");
  if (fromQuery) return fromQuery;
  if (target === "web") {
    const match = /^\/recuperar\/([^/]+)\/?$/.exec(location.pathname);
    if (match) return safeDecode(match[1]);
  }
  return null;
}

/**
 * URL de una sección de ajustes: `/ajustes/{slug}` en la web y
 * `/ajustes?s={slug}` en la app. Los slugs con barra (`admin/piezas`) se
 * codifican como valor de query en la app.
 */
export function settingsRoute(
  slug: string,
  target: AppTarget = APP_TARGET,
): string {
  if (target === "android") {
    return `${SETTINGS_ROUTE}?s=${encodeURIComponent(slug)}`;
  }
  const path = slug
    .split("/")
    .filter(Boolean)
    .map(encodeURIComponent)
    .join("/");
  return path ? `${SETTINGS_ROUTE}/${path}` : SETTINGS_ROUTE;
}

/**
 * Slug crudo de sección de ajustes de la ubicación actual (sin validar contra
 * el catálogo): `?s=` en la app y el path `/ajustes/{slug}` en la web; null si
 * no hay slug (la ruta base `/ajustes`). Devuelve null también en la app si no
 * viene el query.
 */
export function settingsSlugFromLocation(
  location: RouteLocation,
  target: AppTarget = APP_TARGET,
): string | null {
  const fromQuery = readParam(location.search, "s");
  if (fromQuery) return fromQuery;
  if (target === "web") {
    const match = /^\/ajustes(?:\/(.*?))?\/?$/.exec(location.pathname);
    if (!match) return null;
    const raw = (match[1] ?? "").replace(/\/+$/, "");
    if (!raw) return null;
    return raw
      .split("/")
      .map(safeDecode)
      .join("/");
  }
  return null;
}
