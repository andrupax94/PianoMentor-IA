// description: Feed informativo del chat (B-032.10): inform con la semántica de burbuja que pide el usuario — inform(texto) limpia y muestra solo ese mensaje; inform(texto, capacidad) apila hasta esa cantidad FIFO (tope MAX_FEED_LINES=3) — con anti-duplicados consecutivos, getChatFeedSnapshot/subscribeChatFeed para useSyncExternalStore, clearChatFeed y los textos fijos del aula (practiceOpeningText, playingText, pausedText, stoppedText, sessionClosedText, modeText).
// context: Puro y sin DOM; es la otra voz del chat (feed, no conversación): no entra en el historial del LLM, no borra respuestas y no activa el tecleo. Emisores solo de la acción del usuario: SongDetailPanel (práctica abierta), PlayerBar (reproducir/pausar/parar, dentro o fuera de sesión), ModeSelector vía usePracticeModeChange (cambio de modo) y PracticeBridge (cierre de sesión, que limpia la pila); el backend nunca envía texto para el feed. Misma señal → misma frase.

/** Tope por convención de la pila de la burbuja: tres mensajes cortos, el viejo cae primero. */
export const MAX_FEED_LINES = 3;

/** Una línea del feed, con id monotónico para las keys del render. */
export interface ChatFeedLine {
  id: number;
  text: string;
}

const lines: ChatFeedLine[] = [];
let nextId = 1;
let snapshot: readonly ChatFeedLine[] = lines;
const listeners = new Set<() => void>();

/** Fotografía vigente; ref estable hasta que `inform` añade de verdad. */
export function getChatFeedSnapshot(): readonly ChatFeedLine[] {
  return snapshot;
}

/** Suscribirse a los cambios del feed; devuelve la baja. */
export function subscribeChatFeed(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Publica una línea del feed. Semántica de burbuja (petición del usuario):
 * con `capacity` se apilan hasta ese número de mensajes cortos, el primero
 * que entró es el primero que cae (FIFO); sin `capacity` limpia la pila y
 * muestra solo el mensaje en cuestión. Anti-ruido: la misma frase dos veces
 * seguidas no repite línea. La conversación nunca toca este canal.
 */
export function inform(text: string, capacity?: number): void {
  const top = typeof capacity === "number" && Number.isFinite(capacity)
    ? Math.max(1, Math.min(Math.trunc(capacity), MAX_FEED_LINES))
    : 1;

  if (lines.length === 0 || lines[lines.length - 1].text !== text) {
    // Nota nueva: sin capacidad la burbuja se limpia (solo ese mensaje);
    // con capacidad se apila y el primero que entró es el primero que cae.
    if (top === 1) {
      lines.length = 0;
    }
    lines.push({ id: nextId, text });
    nextId += 1;
    if (lines.length > top) lines.splice(0, lines.length - top);
    snapshot = [...lines];
    for (const listener of [...listeners]) listener();
    return;
  }

  // Duplicado consecutivo: no repite la frase. Solo recorta si el tope
  // pedido es menor que la pila que ya había (y en ese caso avisa).
  if (lines.length > top) {
    lines.splice(0, lines.length - top);
    snapshot = [...lines];
    for (const listener of [...listeners]) listener();
  }
}

/** Vacia el feed; cada corrida de pruebas arranca sin herencia. */
export function clearChatFeed(): void {
  if (lines.length === 0) return;
  lines.length = 0;
  snapshot = lines;
  for (const listener of [...listeners]) listener();
}

/* -------------------------------------------------------------------------- */
/*  Textos deterministas del aula: primera persona del mentor, segunda del     */
/*  alumno, sin siglas técnicas ni estado del sistema (en el panel).           */
/* -------------------------------------------------------------------------- */

/** Apertura de una práctica desde la Library. */
export function practiceOpeningText(title: string): string {
  return `Te llevo al piano para practicar ${title}`;
}

/** El transporte arranca por el gesto del alumno. */
export function playingText(title: string): string {
  return `Reproduciendo ${title}`;
}

/** El transporte se detiene a mitad de la pieza. */
export function pausedText(): string {
  return "Pausado";
}

/** El transporte vuelve al inicio por el botón de parar. */
export function stoppedText(): string {
  return "Parado: te espero donde quieras";
}

/** La práctica se cierra (PracticeBridge al desmontar). */
export function sessionClosedText(): string {
  return "Cerramos esta práctica: aquí te espero para la siguiente";
}

/** Cambio de modo del selector: qué suena y qué practica el alumno. */
export function modeText(mode: "observe" | "one_hand" | "both_hands", hand: "left" | "right"): string {
  if (mode === "observe") return "Observa cómo suena: el piano toca solo";
  if (mode === "one_hand") {
    return hand === "left"
      ? "Suena la mano derecha, tú practicas la izquierda: te espero en la primera nota"
      : "Suena la mano izquierda, tú practicas la derecha: te espero en la primera nota";
  }
  return "El piano calla: las dos manos son tuyas";
}
