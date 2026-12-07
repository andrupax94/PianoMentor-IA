// description: Mensaje de espera de la burbuja del mentor (chatPrompt, U-008.3): con un usuario activo saluda por su nombre en lugar del mensaje de bienvenida genérico (personalWelcome) y, sin usuario, cae al placeholder de la prop.
// context: Puro y sin DOM; MentorChat lo compone al pintar la burbuja. Los dos mensajes son fijos y deterministas (feed informativo, no los compone el LLM); la conversación real manda: esto solo se ve mientras `reply` es null. La bienvenida ya no se guarda en el estado de `reply`: es derivada en el render y no compite con las respuestas.

/** Bienvenida personal con el nombre del usuario activo (U-008.3). */
export function personalWelcome(userName: string): string {
  return (
    `¡Hola ${userName}! Soy tu profesor de piano de PianoMentor AI. ` +
    "Pregúntame lo que quieras sobre práctica, piezas o teoría musical."
  );
}

export interface ChatPromptOptions {
  /** Nombre del usuario autenticado, ya cargado; null sin sesión de usuario. */
  userName: string | null;
  /** Placeholder genérico que llega por prop. */
  exampleMessage: string;
}

/** Qué muestra la burbuja mientras no haya respuesta que enseñar. */
export function chatPrompt(options: ChatPromptOptions): string {
  if (options.userName != null) return personalWelcome(options.userName);
  return options.exampleMessage;
}
