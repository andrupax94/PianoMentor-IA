// description: Circulo de carga girando: el clasico del LoadingService DOM (aro dorado con el trazo que corre), extraido a componente compartido.
// context: Lo consume el overlay global de carga (LoadingOverlay, el que se ve al abrir la pagina) y los estados de carga locales como la franja de partitura mientras Verovio renderiza. La animacion viaja en su modulo CSS: la regla global que la sostenia se perdio en la migracion a Tailwind.

"use client";

import styles from "./Spinner.module.css";
import type { SpinnerProps } from "./Spinner.types";

export function Spinner({ size = 65 }: SpinnerProps) {
  return (
    <svg
      className={styles.spinner}
      width={size}
      height={size}
      viewBox="0 0 66 66"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <circle
        className={styles.path}
        fill="none"
        strokeWidth="6"
        strokeLinecap="round"
        cx="33"
        cy="33"
        r="30"
        stroke="var(--gold, #d4af37)"
      />
    </svg>
  );
}
