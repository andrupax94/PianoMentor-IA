// description: Props del aviso de sección pendiente: título, icono y sub-issue que la completará.
// context: U-009.2.

export interface SettingsPlaceholderProps {
  title: string;
  phase: string;
  icon?: string;
  /** Acciones previstas, en una línea cada una. */
  actions?: readonly string[];
}
