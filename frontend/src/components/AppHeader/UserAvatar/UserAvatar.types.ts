// description: Props del avatar (initial).
// context: B-006.4.

export interface UserAvatarProps {
  /** Inicial mostrada en el avatar. */
  initial?: string;
  /** Color de la burbuja (#rrggbb); hace falta el amarillo del armazón. */
  color?: string | null;
  /** URL de la foto de perfil; si existe, se muestra en lugar de la inicial. */
  src?: string | null;
}
