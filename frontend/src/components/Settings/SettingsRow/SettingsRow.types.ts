// description: Props de una fila de ajuste: etiqueta, ayuda y control a la derecha.
// context: U-009.2.

import type { ReactNode } from "react";

export interface SettingsRowProps {
  label: string;
  hint?: string;
  /** Control del esqueleto (input, switch, botón…); todavía sin lógica. */
  control: ReactNode;
}
