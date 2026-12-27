// description: Catálogo de secciones de /ajustes (slug, etiqueta, icono, grupo y fase) y helpers de ruta y de sección activa.
// context: U-009.2; lo consumen el sidebar, la página catch-all y los tests. Etiquetas e iconos vienen de la carátula de Stitch (U-009.1). M-001.2: la ruta depende del target (path en web, query `?s=` en la app) y la sección activa se resuelve también desde la ubicación query.

import {
  APP_TARGET,
  SETTINGS_ROUTE,
  settingsRoute,
  settingsSlugFromLocation,
  type AppTarget,
  type RouteLocation,
} from "../../lib/app-routes";

/** Los dos bloques del panel: lo del usuario y lo de administración. */
export type SettingsGroupId = "user" | "admin";

export interface SettingsGroup {
  id: SettingsGroupId;
  label: string;
  icon: string;
  /** El bloque de administración se marca con candado en el sidebar. */
  locked?: boolean;
}

export interface SettingsSectionDef {
  /** Segmento de URL bajo /ajustes (puede llevar barra: "admin/piezas"). */
  slug: string;
  label: string;
  icon: string;
  group: SettingsGroupId;
  /** Subtítulo corto de la cabecera de la sección. */
  summary: string;
  /** Sub-issue que completará la sección. */
  phase: string;
}

/** Sección por defecto cuando se entra a /ajustes sin segmento. */
export const DEFAULT_SETTINGS_SLUG = "cuenta";

export const SETTINGS_GROUPS: readonly SettingsGroup[] = [
  { id: "user", label: "Tu cuenta", icon: "person" },
  { id: "admin", label: "Administración", icon: "admin_panel_settings", locked: true },
];

export const SETTINGS_SECTIONS: readonly SettingsSectionDef[] = [
  {
    slug: "cuenta",
    label: "Cuenta",
    icon: "account_circle",
    group: "user",
    summary: "Tu identidad, tu seguridad y la sesión.",
    phase: "U-009.4",
  },
  {
    slug: "perfil",
    label: "Perfil musical",
    icon: "music_note",
    group: "user",
    summary: "Lo que orienta tu aprendizaje.",
    phase: "U-009.4",
  },
  {
    slug: "practica",
    label: "Práctica",
    icon: "tune",
    group: "user",
    summary: "Cómo se abre una pieza y cómo suena.",
    phase: "U-009.5",
  },
  {
    slug: "apariencia",
    label: "Apariencia",
    icon: "palette",
    group: "user",
    summary: "Movimiento, lectura y sonidos de la interfaz.",
    phase: "U-009.6",
  },
  {
    slug: "notificaciones",
    label: "Notificaciones",
    icon: "notifications",
    group: "user",
    summary: "Recordatorios y avisos por correo.",
    phase: "U-009.10",
  },
  {
    slug: "privacidad",
    label: "Privacidad y datos",
    icon: "shield",
    group: "user",
    summary: "Tus datos, tus consentimientos y tu cuenta.",
    phase: "U-009.10",
  },
  {
    slug: "ayuda",
    label: "Ayuda",
    icon: "help",
    group: "user",
    summary: "Versión, atajos, documentación y contacto.",
    phase: "U-009.10",
  },
  {
    slug: "admin",
    label: "Resumen",
    icon: "dashboard",
    group: "admin",
    summary: "Estado del sistema y accesos rápidos.",
    phase: "U-009.7",
  },
  {
    slug: "admin/piezas",
    label: "Catálogo de piezas",
    icon: "library_music",
    group: "admin",
    summary: "Metadatos, visibilidad y caché del catálogo.",
    phase: "U-009.7",
  },
  {
    slug: "admin/usuarios",
    label: "Usuarios",
    icon: "group",
    group: "admin",
    summary: "Cuentas, roles y verificación.",
    phase: "U-009.8",
  },
  {
    slug: "admin/sesiones",
    label: "Sesiones",
    icon: "history",
    group: "admin",
    summary: "Actividad, informes y progreso.",
    phase: "U-009.8",
  },
  {
    slug: "admin/agente",
    label: "Agente y LLM",
    icon: "smart_toy",
    group: "admin",
    summary: "Proveedor, cola y decisiones del agente.",
    phase: "U-009.9",
  },
  {
    slug: "admin/legal",
    label: "Legal",
    icon: "gavel",
    group: "admin",
    summary: "Versiones de términos y aceptaciones.",
    phase: "U-009.9",
  },
  {
    slug: "admin/feedback",
    label: "Feedback",
    icon: "chat_bubble",
    group: "admin",
    summary: "Mensajes recibidos y respuestas.",
    phase: "U-009.9",
  },
  {
    slug: "admin/salud",
    label: "Salud",
    icon: "monitor_heart",
    group: "admin",
    summary: "Migraciones, almacenamiento y errores.",
    phase: "U-009.9",
  },
];

/** Ruta canónica de una sección según el target (web `/ajustes/{slug}`, app `/ajustes?s={slug}`). */
export function settingsHref(slug: string, target: AppTarget = APP_TARGET): string {
  return settingsRoute(slug, target);
}

/** Sección por slug (con barra incluida) o undefined si no existe. */
export function findSettingsSection(slug: string | undefined): SettingsSectionDef | undefined {
  if (!slug) return undefined;
  return SETTINGS_SECTIONS.find((section) => section.slug === slug);
}

/** Secciones de un bloque, en el orden del catálogo. */
export function sectionsOf(group: SettingsGroupId): SettingsSectionDef[] {
  return SETTINGS_SECTIONS.filter((section) => section.group === group);
}

/**
 * Slug activo a partir del pathname de Next.
 * `/ajustes` y `/ajustes/` devuelven la sección por defecto; una ruta
 * desconocida devuelve undefined para no marcar nada.
 */
export function resolveActiveSlug(pathname: string): string | undefined {
  const match = /^\/ajustes(?:\/(.*?))?\/?$/.exec(pathname);
  if (!match) return undefined;
  const slug = match[1] ?? "";
  if (!slug) return DEFAULT_SETTINGS_SLUG;
  return findSettingsSection(slug)?.slug;
}

/** Resultado de resolver la página /ajustes desde la ubicación visible. */
export type SettingsPageResolution =
  | { kind: "default" }
  | { kind: "section"; section: SettingsSectionDef }
  | { kind: "missing" };

/**
 * Resuelve la página de ajustes desde la ubicación (M-001.2): sin slug en una
 * ruta `/ajustes` pide la redirección canónica (`default`); un slug del
 * catálogo devuelve su sección; un slug desconocido o una ruta que no es de
 * ajustes es `missing`.
 */
export function resolveSettingsPage(
  location: RouteLocation,
  target: AppTarget = APP_TARGET,
): SettingsPageResolution {
  const onSettings =
    target === "android"
      ? location.pathname === SETTINGS_ROUTE ||
        location.pathname === `${SETTINGS_ROUTE}/`
      : /^\/ajustes(?:\/.*)?\/?$/.test(location.pathname);
  if (!onSettings) return { kind: "missing" };
  const raw = settingsSlugFromLocation(location, target);
  if (raw === null) return { kind: "default" };
  const section = findSettingsSection(raw);
  return section ? { kind: "section", section } : { kind: "missing" };
}

/**
 * Sección activa a partir de la ubicación visible (M-001.2): en la web usa el
 * path `/ajustes/{slug}`; en la app el query `/ajustes?s={slug}`. Sin slug en
 * una ruta de ajustes devuelve la sección por defecto; un slug desconocido o
 * una ruta que no es de ajustes devuelve undefined.
 */
export function resolveActiveSlugFromLocation(
  location: RouteLocation,
  target: AppTarget = APP_TARGET,
): string | undefined {
  const page = resolveSettingsPage(location, target);
  if (page.kind === "default") return DEFAULT_SETTINGS_SLUG;
  return page.kind === "section" ? page.section.slug : undefined;
}
