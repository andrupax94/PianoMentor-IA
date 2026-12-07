// description: Reglas puras de cierre del bocadillo: shouldDismissOnPointer (doble clic fuera, clic simple sobre el foco, clic fuera) y shouldDismissOnTargetEvent para eventos del propio foco (p. ej. una nota).
// context: Extensible por evento sin tocar el componente; el botón «Cerrar» y Escape viven en el componente.

import type { SpotlightDismissRule } from "./spotlight-store";

export interface SpotlightPoint {
  x: number;
  y: number;
}

export interface SpotlightPointerInfo {
  point: SpotlightPoint;
  /** true solo en el evento dblclick (el segundo clic ya cuenta como doble). */
  doubleClick: boolean;
}

/** ¿El punto cae dentro del rectángulo del foco, con un margen opcional? */
export function isInsideSpotlightRect(
  rect: { top: number; left: number; width: number; height: number },
  point: SpotlightPoint,
  inflate = 0,
): boolean {
  return (
    point.x >= rect.left - inflate &&
    point.x <= rect.left + rect.width + inflate &&
    point.y >= rect.top - inflate &&
    point.y <= rect.top + rect.height + inflate
  );
}

/**
 * ¿Este puntero debe cerrar el bocadillo?
 *
 * - Dentro del foco: solo si la regla `click-target` está activa.
 * - Fuera: `click-outside` con cualquier clic; `double-click-outside` solo en el
 *   doble clic.
 *
 * El bocadillo en sí queda fuera de este cálculo: el componente no le pasa a
 * esta función los clics que ocurren sobre su propia caja (un clic en el
 * mensaje no hace nada, por decisión de producto).
 */
export function shouldDismissOnPointer(
  rules: readonly SpotlightDismissRule[],
  info: SpotlightPointerInfo,
  targetRect: { top: number; left: number; width: number; height: number },
): boolean {
  if (isInsideSpotlightRect(targetRect, info.point)) {
    return rules.includes("click-target");
  }
  if (info.doubleClick && rules.includes("double-click-outside")) return true;
  return rules.includes("click-outside");
}

/** ¿El evento del foco está en las reglas? (p. ej. «note-on» al pulsar una tecla). */
export function shouldDismissOnTargetEvent(
  rules: readonly SpotlightDismissRule[],
  eventName: string,
): boolean {
  return rules.some((rule) => typeof rule === "object" && rule.targetEvent === eventName);
}
