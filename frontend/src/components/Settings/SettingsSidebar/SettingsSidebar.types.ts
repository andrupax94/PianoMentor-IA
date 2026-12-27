// description: Props del sidebar de ajustes: slug activo opcional (si falta se deduce de la ubicación: path en web, query en la app).
// context: U-009.2; M-001.2.

export interface SettingsSidebarProps {
  /** Slug activo; si falta se deduce de la ubicación actual. */
  activeSlug?: string;
}
