// description: Catalogo cerrado de destinos senalizables (data-mentor-target): logo y partitura; isSpotlightTargetName descarta lo que no esta en la lista y resolveSpotlightTarget devuelve el elemento o null.
// context: Misma regla que el enum de acciones del agente (ADR-0004): el LLM elige un nombre, nunca un selector CSS. Espejo del POINT_AT_TARGETS del backend. La partitura apunta a lo que la representa en cada estado: el icono flotante si esta plegada, la franja desplegada si no (siempre hay exactamente un elemento con el atributo).

/** Atributo que marca un elemento como señalable. */
export const SPOTLIGHT_TARGET_ATTRIBUTE = "data-mentor-target";

/** Destinos permitidos. El orden es el que se enseñará al agente. */
export const SPOTLIGHT_TARGETS = ["logo", "partitura"] as const;

export type SpotlightTargetName = (typeof SPOTLIGHT_TARGETS)[number];

/** ¿El nombre es un destino del catálogo? (descarta texto libre del LLM) */
export function isSpotlightTargetName(value: string): value is SpotlightTargetName {
  return (SPOTLIGHT_TARGETS as readonly string[]).includes(value);
}

/**
 * Elemento marcado con ese destino, o null si no está en la página (otra ruta,
 * sección oculta, todavía no montada). Nunca lanza.
 */
export function resolveSpotlightTarget(name: string): Element | null {
  if (!isSpotlightTargetName(name)) return null;
  if (typeof document === "undefined") return null;
  return document.querySelector(`[${SPOTLIGHT_TARGET_ATTRIBUTE}="${name}"]`);
}
