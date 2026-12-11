// description: Props del sidebar de ajustes: slug activo opcional (si falta se deduce del pathname).
// context: U-009.2.

export interface SettingsSidebarProps {
  /** Slug activo; la ruta lo deduce con usePathname cuando no se pasa. */
  activeSlug?: string;
}
