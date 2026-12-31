// description: Botón flotante reutilizable de «Aplicar cambios»: aparece solo cuando la sección activa tiene cambios pendientes y ejecuta la acción que le pasa esa sección.
// context: U-009.4; posición fija abajo a la derecha, desplazado para no tapar la burbuja del chat. Es presentacional: la sección decide visibilidad y qué guardar.

import { playUiClick } from "../../../lib/ui-sounds";
import styles from "./SettingsApplyBar.module.css";
import type { SettingsApplyBarProps } from "./SettingsApplyBar.types";

export function SettingsApplyBar({
  visible,
  onApply,
  applying = false,
  label = "Aplicar cambios",
}: SettingsApplyBarProps) {
  if (!visible) return null;

  return (
    <div className={styles.bar}>
      <button
        type="button"
        className={styles.button}
        onClick={() => {
          playUiClick();
          onApply();
        }}
        disabled={applying}
      >
        <span className={`material-symbols-outlined ${styles.icon}`} aria-hidden="true">
          save
        </span>
        {applying ? "Guardando…" : label}
      </button>
    </div>
  );
}
