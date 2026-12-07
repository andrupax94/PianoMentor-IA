// description: Props de las utilidades LLM del menú Depurar (B-036.1 caos + B-033.6 opinión sobre un paquete importado). Sin props: el modo de caos vive en el proceso del backend y se lee/fija por la API dev; la importación del paquete es local (el fichero lo elige la propia sección).
// context: Sin props: el modo de caos se lee/fija por la API dev (getLlmChaos/setLlmChaos) y el fichero a importar lo elige la sección.

/**
 * Props de las utilidades LLM del menú Depurar (B-036.1 caos + B-033.6 opinión
 * sobre un paquete importado). Sin props: el modo de caos vive en el proceso
 * del backend y se lee/fija por la API dev; la importación del paquete es
 * local (el fichero lo elige la propia sección).
 */
export interface LlmDebugProps {}
