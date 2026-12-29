// description: Datos compartidos de la navegación principal: items, iconos (SVG de la barra y Material Symbols del menú lateral) y filtrado por sesión; sin DOM para poder testearlo.
// context: 2026-12-29, adaptación responsive del header: MainNav (escritorio) y NavDrawer (tablet/móvil) consumen la misma lista para no divergir. Los iconos Material están en el subconjunto local de public/fonts.

import type { NavSection } from "./MainNav.types";

export interface MainNavItem {
  id: NavSection | "contact";
  label: string;
  /** Icono SVG de la barra de escritorio (`assets/icons/<icon>.svg`). */
  icon: string;
  /** Icono Material Symbols del menú lateral (debe estar en el subconjunto local). */
  drawerIcon: string;
  href: string | null;
  requiresSession: boolean;
  group: "explore" | "account";
}

export const NAV_GROUPS = [
  { id: "explore", label: "Explorar" },
  { id: "account", label: "Tu cuenta" },
] as const;

/* `href: null` marca las secciones que aún no tienen pantalla. */
export const MAIN_NAV_ITEMS: readonly MainNavItem[] = [
  {
    id: "learn",
    label: "Aprender",
    icon: "Learn",
    drawerIcon: "school",
    href: "/",
    requiresSession: false,
    group: "explore",
  },
  {
    id: "library",
    label: "Biblioteca",
    icon: "Library",
    drawerIcon: "library_music",
    href: "/library",
    requiresSession: false,
    group: "explore",
  },
  {
    id: "docs",
    label: "Docs",
    icon: "info",
    drawerIcon: "menu_book",
    href: "/documentacion",
    requiresSession: false,
    group: "explore",
  },
  {
    id: "progress",
    label: "Progreso",
    icon: "Lock",
    drawerIcon: "lock",
    href: null,
    requiresSession: false,
    group: "account",
  },
  {
    id: "settings",
    label: "Opciones",
    icon: "Settings",
    drawerIcon: "settings",
    href: "/ajustes",
    requiresSession: true,
    group: "account",
  },
];

/** Items visibles según haya sesión: «Opciones» solo aparece con sesión activa. */
export function visibleNavItems(
  signedIn: boolean,
  items: readonly MainNavItem[] = MAIN_NAV_ITEMS,
): MainNavItem[] {
  return items.filter((item) => !item.requiresSession || signedIn);
}
