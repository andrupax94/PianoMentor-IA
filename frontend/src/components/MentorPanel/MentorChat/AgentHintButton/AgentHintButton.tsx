// description: Chip píldora del chat para acciones hacia el agente: por defecto «Pedir pista al agente» (B-012.6) y, desde B-032.7, reutilizado para las respuestas a la oferta del mentor («Sí, muéstralo», «Otra vez») cambiando la etiqueta y el icono. B-033.8: chip MULTIMODO — prop modo «pista»/«informe»; en informe cambia a «Ver informe de la práctica» con inform.svg (mask-image teñido de oro) y clase .chipInforme (más grande y oro desde el primer momento); el hospedador calcula modo y acción.
// context: B-012.6/B-032.7; la propuesta la escribe MentorChat en la burbuja y la posición la pone el hospedador: el chip no se sitúa a sí mismo. La píldora solo pinta etiqueta y estrella.

import styles from "./AgentHintButton.module.css";
import type { AgentHintButtonProps } from "./AgentHintButton.types";

export function AgentHintButton({
  label,
  icon,
  onAsk,
  disabled = false,
  modo = "pista",
}: AgentHintButtonProps) {
  const isInforme = modo === "informe";
  const resolvedLabel = label ?? (isInforme ? "Ver informe de la práctica" : "Pedir pista al agente");
  const resolvedIcon = icon ?? true;
  return (
    <button
      className={isInforme ? `${styles.chip} ${styles.chipInforme}` : styles.chip}
      type="button"
      onClick={onAsk}
      disabled={disabled}
      aria-busy={disabled}
    >
      {resolvedIcon &&
        (isInforme ? (
          <span className={styles.informIcon} aria-hidden="true" />
        ) : (
          <span className={styles.stars} aria-hidden="true" />
        ))}
      {resolvedLabel}
    </button>
  );
}
