// description: Props de la barra de cambios: visibilidad, acción a ejecutar y estado de guardado.
// context: U-009.4; cada sección de ajustes pasa su propio `onApply`, así el mismo botón sirve para cualquier apartado.

export interface SettingsApplyBarProps {
  /** Solo se pinta cuando la sección tiene algún cambio sin guardar. */
  visible: boolean;
  /** Acción de la sección activa: guarda sus cambios pendientes. */
  onApply: () => void;
  /** Bloquea el botón mientras la sección guarda. */
  applying?: boolean;
  /** Texto del botón; por defecto «Aplicar cambios». */
  label?: string;
}
