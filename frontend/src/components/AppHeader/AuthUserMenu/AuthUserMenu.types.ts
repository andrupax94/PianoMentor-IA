// description: Tipos del menú de usuario: AuthUserMenuStatus y AuthUserMenuProps.
// context: U-005; triada de convención con el resto de componentes.

/** Estado interno del menú según la sesión resuelta por la fachada común (web/android). */
export type AuthUserMenuStatus = "loading" | "anonymous" | "signed";

export interface AuthUserMenuProps {
  /** Inicial del armazón estático (B-006.4) mientras la sesión no está clara. */
  fallbackInitial?: string;
}
