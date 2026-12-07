// description: Switch «Modo espera» (B-033.2, petición del usuario): role=switch junto al tempo/firma del PlayerBar, activado por defecto; lee y escribe wait-mode-store.
// context: PlaybackArea multiplica el estado con el modo de práctica al configurar los gates del motor. Sin sesión el switch no cambia nada (los gates solo existen en práctica).

"use client";


import { useSyncExternalStore } from "react";

import { getWaitModeSnapshot, setWaitModeEnabled, subscribeWaitMode } from "../../../lib/wait-mode-store";
import styles from "./WaitModeSwitch.module.css";

export function WaitModeSwitch() {
  const wait = useSyncExternalStore(subscribeWaitMode, getWaitModeSnapshot, getWaitModeSnapshot);

  return (
    <button
      type="button"
      role="switch"
      aria-checked={wait.enabled}
      className={wait.enabled ? `${styles.switch} ${styles.on}` : styles.switch}
      onClick={() => setWaitModeEnabled(!wait.enabled)}
    >
      <span className={styles.track} aria-hidden="true">
        <span className={styles.knob} />
      </span>
      <span className={styles.label}>Modo espera</span>
    </button>
  );
}
