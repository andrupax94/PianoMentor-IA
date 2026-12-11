// description: Detección de la vista tablet (≤1200 px) con matchMedia
// context: con el umbral único que comparten el modo inmersivo (ScoreStrip) y el cambio de la columna del mentor a burbuja (MentorColumn).

"use client";

import { useEffect, useState } from "react";

/** Ancho máximo de la vista tablet (px). Única fuente de verdad del umbral. */
export const TABLET_MAX_WIDTH_PX = 1200;

/** true si una anchura de viewport cae en el rango de tablet. */
export function isTabletWidth(width: number): boolean {
  return width <= TABLET_MAX_WIDTH_PX;
}

/**
 * true en vista tablet (≤1200 px). El valor de servidor es false y la
 * suscripción a `change` llega en el efecto: sin eso la hidratación vería
 * distinto lo que pintó el servidor (React lo rechazaría).
 */
export function useIsTablet(): boolean {
  const [tablet, setTablet] = useState(false);

  useEffect(() => {
    const media = window.matchMedia(`(max-width: ${TABLET_MAX_WIDTH_PX}px)`);
    const apply = () => setTablet(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  return tablet;
}
