// description: Estado de la sesión de práctica: modo (esperando/tocando/en pausa), control efectivo (estudiante/agente con la demostración del agente en cuenta — B-012.5), indicador IA demostrando o acompañando con su ventana de compases y tempo (B-012.5/B-012.7), las intervenciones de strikes (slow_down y give_hint con strikeLabel, B-032.6), compás, estado de la conexión, la latencia medida del canal (diagnóstico), la procedencia de la última pista del agente (solo fuera de producción) y el último error; con las props opcionales muestra 'Sin sesión activa.' donde todavía no hay práctica (B-012.1).
// context: Sustituye el marcador estático que usaba el armazón del piano (B-006.4) y lo pinta SessionStatusLive con el estado que llega por WebSocket. El control y las intervenciones salen de la lógica pura de agent-demo y agent-accompany: el backend cambia el control sin re-empujar state, así que el sobre agent_action manda. La latencia y la procedencia son diagnóstico: se ocultan en producción.

import { accompanyLabel, accompanyPlan, isAccompanying } from "../lib/agent-accompany";
import { demoLabel, demoWindow, effectiveControl, isDemonstrating, strikeLabel } from "../lib/agent-demo";
import { providerLabel } from "../lib/agent-hint";
import { PRACTICE_MODE_LABELS, STUDENT_HAND_LABELS } from "../lib/practice-mode";
import type { AgentStepResponse, SessionState } from "../lib/api-client";
import type { AgentActionMessage, ConnectionStatus } from "../lib/websocket-client";
import styles from "./SessionStatus.module.css";

/** La procedencia es diagnóstico: en producción no se enseña (B-012.6). */
const SHOW_PROVENANCE = process.env.NODE_ENV !== "production";

const STATUS_LABELS: Record<SessionState["status"], string> = {
  idle: "ESPERANDO",
  playing: "TOCANDO",
  paused: "EN PAUSA",
  finished: "TERMINADA",
};

const CONTROL_LABELS: Record<SessionState["control"], string> = {
  student: "ESTUDIANTE",
  agent: "AGENTE",
};

const CONNECTION_LABELS: Record<ConnectionStatus, string> = {
  connecting: "conectando…",
  open: "conectada",
  closed: "desconectada",
};

export interface SessionStatusProps {
  /** Estado vivo recibido por WebSocket; null mientras no ha llegado ninguno. */
  state?: SessionState | null;
  connection?: ConnectionStatus;
  /** Último aviso del servidor o del transporte; null si no hay ninguno. */
  error?: string | null;
  /** Última acción del agente escuchada por WebSocket (B-012.5); null si no hay. */
  action?: AgentActionMessage | null;
  /** Quién propuso la última pista del agente; solo se pinta fuera de producción. */
  step?: Pick<AgentStepResponse, "provider" | "used_fallback"> | null;
  /** Latencia del WebSocket en ms (B-012.7); solo se pinta fuera de producción. */
  latencyMs?: number | null;
  /** Estado del transporte (B-032.5): espera o cuenta atrás, para mostrarlo aquí. */
  transportStatus?: "stopped" | "playing" | "paused" | "waiting" | "preroll";
}

export function SessionStatus({
  state = null,
  connection = "closed",
  error = null,
  action = null,
  step = null,
  latencyMs = null,
  transportStatus,
}: SessionStatusProps) {
  return (
    <section className={styles.panel}>
      <h2>Estado de sesión</h2>

      {state === null ? (
        // Sin conexión ni estado no hay sesión: es el caso del panel del piano,
        // que todavía no practica. Con la conexión en marcha, solo es el primer
        // pintado y el estado está a punto de llegar.
        <p>{connection === "closed" ? "Sin sesión activa." : "Cargando la sesión…"}</p>
      ) : (
        <>
          <p>
            Modo: <strong>{STATUS_LABELS[state.status]}</strong>
          </p>
          {/* B-032.4: el modo de práctica y la mano que se practica. */}
          <p>
            Práctica: <strong>{PRACTICE_MODE_LABELS[state.mode]}</strong>
            {state.mode === "one_hand" && (
              <> ({STUDENT_HAND_LABELS[state.hand === "left" ? "left" : "right"]})</>
            )}
          </p>
          <p>
            Control: <strong>{CONTROL_LABELS[effectiveControl(state, action)]}</strong>
          </p>
          <p>
            {/* El backend guarda el índice 0-based; el panel cuenta como la gente: 1-based. */}
            Compás: <strong>{state.current_measure == null ? "—" : state.current_measure + 1}</strong>
          </p>
          {/* B-032.5: el modo espera se anuncia aquí, junto al estado de la sesión. */}
          {transportStatus === "waiting" && (
            <p>
              Espera: <strong>Toca para continuar</strong>
            </p>
          )}
          {transportStatus === "preroll" && (
            <p>
              <strong>Cuenta atrás…</strong>
            </p>
          )}
        </>
      )}

      {/* La intervención en marcha (B-012.5/B-012.7): visible mientras el agente toca. */}
      {isDemonstrating(action) && (
        <p className={styles.demo} role="status">
          <strong>{demoLabel(demoWindow(action))}</strong>
        </p>
      )}

      {isAccompanying(action) && (
        <p className={styles.demo} role="status">
          <strong>{accompanyLabel(accompanyPlan(action))}</strong>
        </p>
      )}

      {/* B-032.6: las reglas de strikes también son visibles al practicante. */}
      {strikeLabel(action) !== null && (
        <p className={styles.demo} role="status">
          <strong>{strikeLabel(action)}</strong>
        </p>
      )}

      <p>
        Conexión: <strong>{CONNECTION_LABELS[connection]}</strong>
      </p>

      {/* Diagnóstico para depurar en local: en producción no se pinta. */}
      {SHOW_PROVENANCE && latencyMs !== null && (
        <p>
          Latencia: <strong>{Math.round(latencyMs)} ms</strong>
        </p>
      )}

      {/* Diagnóstico para depurar en local: en producción no se pinta. */}
      {SHOW_PROVENANCE && step !== null && (
        <p>
          Procedencia: <strong>{providerLabel(step)}</strong>
        </p>
      )}

      {error && (
        <p role="alert" style={{ color: "#ff8b8b" }}>
          {error}
        </p>
      )}
    </section>
  );
}
