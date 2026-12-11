// description: Props de navegación (active) y tipo NavSection ('learn' | 'library') que comparten AppHeader y MainNav.
// context: B-006.4/B-027.3.

/** Secciones del nav principal; solo Progress sigue sin pantalla. */
export type NavSection = "learn" | "library" | "progress" | "settings" | "docs";

export interface MainNavProps {
  /** Sección activa. */
  active?: NavSection;
}
