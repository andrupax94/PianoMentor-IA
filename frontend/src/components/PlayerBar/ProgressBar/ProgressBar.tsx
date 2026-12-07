// description: Barra de progreso con porcentaje y rol progressbar.
// context: B-006.4; recibe el porcentaje ya redondeado que calcula PlayerBar.

import styles from "./ProgressBar.module.css";
import type { ProgressBarProps } from "./ProgressBar.types";

export function ProgressBar({ value = 75 }: ProgressBarProps) {
  const clamped = Math.min(Math.max(value, 0), 100);
  return (
    <div className={styles.wrap}>
      <div
        className={styles.track}
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Progreso de reproducción"
      >
        <span className={styles.fill} style={{ width: `${clamped}%` }} />
      </div>
      <strong>{clamped}%</strong>
    </div>
  );
}
