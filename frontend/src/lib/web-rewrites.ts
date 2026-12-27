// description: Traducción pura de las URLs históricas de la web (path) a las rutas query que sirve el árbol estático: /{uuid}, /practice/{id}, /recuperar/{token} y /ajustes/{slug}.
// context: M-001.2; la consume proxy.web.ts del build web para conservar la URL visible con rewrite (y redirigir /practice/{id}). El build Android no incluye el proxy ni necesita estas reglas.

/** Acción que el proxy web aplica a una URL histórica. */
export type WebLegacyAction =
  | { kind: "rewrite"; pathname: string; param: string; value: string }
  | { kind: "redirect"; pathname: string };

const SESSION_PATH =
  /^\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/?$/i;
const PRACTICE_PATH = /^\/practice\/([^/]+)\/?$/;
const RESET_PATH = /^\/recuperar\/([^/]+)\/?$/;
const SETTINGS_PATH = /^\/ajustes\/(.+?)\/?$/;

function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/**
 * Devuelve la acción para una URL histórica de la web, o null si la ruta no
 * necesita traducción (la lista blanca natural: /library, /registro,
 * /documentacion, /legal/*, /recuperar, /ajustes y la portada pasan tal cual).
 */
export function resolveWebLegacyRoute(pathname: string): WebLegacyAction | null {
  const session = SESSION_PATH.exec(pathname);
  if (session) {
    return { kind: "rewrite", pathname: "/", param: "session", value: session[1] };
  }

  const practice = PRACTICE_PATH.exec(pathname);
  if (practice) {
    const id = safeDecode(practice[1]);
    return { kind: "redirect", pathname: `/${encodeURIComponent(id)}` };
  }

  const reset = RESET_PATH.exec(pathname);
  if (reset) {
    return {
      kind: "rewrite",
      pathname: "/recuperar",
      param: "token",
      value: safeDecode(reset[1]),
    };
  }

  const settings = SETTINGS_PATH.exec(pathname);
  if (settings) {
    const slug = settings[1].split("/").map(safeDecode).join("/");
    return { kind: "rewrite", pathname: "/ajustes", param: "s", value: slug };
  }

  return null;
}
