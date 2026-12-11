// description: Props de la tarjeta de ajustes: título, icono, descripción, variante de peligro y contenido.
// context: U-009.2.

import type { ReactNode } from "react";

export interface SettingsCardProps {
  title: string;
  icon?: string;
  description?: string;
  /** Zona peligrosa: borde y fondo rojizos. */
  danger?: boolean;
  children: ReactNode;
}
