// description: Aguja de la franja de partitura (B-037.2): de la posición del transporte a la x del compás y al desplazamiento del scroll.
// context: B-008.3/B-032.2; puro y sin DOM, como measures.ts. La posición llega en segundos de partitura (position_s escalado por el factor de tempo, la misma conversión que musicalPosition ya aplicó aguas arriba) y se compara contra los inicios originales de la rejilla. Las cajas de compás llegan en píxeles del SVG tal como se pinta (bounding rects relativos al propio SVG), así que la x resultante es directamente la del transform del scroll.

/** Caja de un compás dentro del SVG, en píxeles del SVG tal como se pinta. */
export interface MeasureBox {
  left: number;
  width: number;
}

/** Proporción del viewport donde vive la aguja (0.5 = centro, como Flowkey). */
export const NEEDLE_ANCHOR_RATIO = 0.5;

/** Índice 0-based del compás que contiene un instante (misma bisect que measures.ts). */
function measureIndexAt(starts_s: readonly number[], target: number): number {
  let lo = 0;
  let hi = starts_s.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (starts_s[mid] <= target) lo = mid + 1;
    else hi = mid;
  }
  return Math.min(Math.max(lo - 1, 0), starts_s.length - 1);
}

/**
 * X (en píxeles del SVG) donde apunta la aguja para un instante de partitura.
 *
 * Interpola linealmente DENTRO del compás: `starts_s[i]` cae en el borde
 * izquierdo de la caja i y `starts_s[i+1]` en el de la siguiente. El último
 * compás usa `end_s` (fin de la pieza) como su borde derecho; sin él, la
 * aguja recorre su caja entera. Sin cajas o sin rejilla devuelve null. Un
 * instante fuera de rango se satura en el borde correspondiente.
 */
export function scoreXAt(
  position_s: number,
  starts_s: readonly number[],
  boxes: readonly MeasureBox[],
  end_s?: number,
): number | null {
  if (boxes.length === 0 || starts_s.length === 0 || !Number.isFinite(position_s)) return null;

  // B-038: cuenta atrás del preroll (posición negativa) — la aguja EXTRAPOLA
  // hacia la izquierda con la velocidad del primer compás: retrocede por el
  // área rellena y llega al compás 1 justo cuando suena la primera nota.
  if (position_s < 0) {
    const box0 = boxes[0];
    const duration1 =
      starts_s.length > 1
        ? starts_s[1] - starts_s[0]
        : end_s !== undefined && end_s > starts_s[0]
          ? end_s - starts_s[0]
          : 0;
    if (duration1 <= 0) return box0.left;
    return box0.left + (position_s / duration1) * box0.width;
  }

  if (position_s <= 0) return boxes[0].left;
  const lastIndex = Math.min(starts_s.length - 1, boxes.length - 1);
  const lastStart = starts_s[starts_s.length - 1];
  if (position_s >= lastStart) {
    const last = boxes[lastIndex];
    // Sin fin declarado, el último compás dura lo que el anterior (la única
    // referencia fiable en segundos que tiene la rejilla).
    const previousStart = starts_s[starts_s.length - 2];
    const fallbackSpan =
      previousStart !== undefined && previousStart < lastStart
        ? lastStart - previousStart
        : Math.max(last.width, 1e-6);
    const span = end_s !== undefined && end_s > lastStart ? end_s - lastStart : fallbackSpan;
    const fraction = Math.min(Math.max((position_s - lastStart) / span, 0), 1);
    return last.left + last.width * fraction;
  }

  const index = Math.min(measureIndexAt(starts_s, position_s), boxes.length - 1);
  const box = boxes[index];
  const start = starts_s[index];
  const next = index + 1 < starts_s.length ? starts_s[index + 1] : null;
  // Sin inicio siguiente (rejilla cortada) la caja entera pertenece al compás:
  // el avance dentro de la caja es lineal con el borde derecho como tope.
  const span = next !== null && next > start ? next - start : Math.max(box.width, 1e-6);
  const fraction = Math.min(Math.max((position_s - start) / span, 0), 1);
  return box.left + box.width * fraction;
}

/**
 * translateX del canvas y posición de la aguja (B-037.2, modelo Flowkey —
 * decisión del usuario, 2026-12-03):
 *
 * - Al PRINCIPIO la partitura está pegada a la izquierda y la aguja se MUEVE
 *   con la x real hasta la mitad del contenedor (el ancla).
 * - Cuando la x alcanza el ancla, la aguja se PLANTA ahí y lo que se mueve es
 *   la partitura hacia la izquierda (translate = ancla − x, sin saturar: al
 *   final la cola pasa por delante de la aguja con hueco a la derecha).
 *
 * La x llega en coordenadas del canvas (con el preroll negativo incluido,
 * que la extrapolación de scoreXAt ya trae); la aguja se satura a los bordes
 * del contenedor ([0, ancla]).
 */
export function scrollTranslate(
  x: number,
  viewportWidth: number,
  anchorRatio: number = NEEDLE_ANCHOR_RATIO,
): number {
  const anchor = Math.min(Math.max(anchorRatio, 0), 1) * viewportWidth;
  if (x <= anchor) return 0; // la aguja viaja: contenido pegado a la izquierda
  return anchor - x; // la aguja está plantada: corre la partitura
}

/** Posición en pantalla de la aguja para una x del canvas (saturada a [0, ancla]). */
export function needleXAt(
  x: number,
  viewportWidth: number,
  anchorRatio: number = NEEDLE_ANCHOR_RATIO,
): number {
  const anchor = Math.min(Math.max(anchorRatio, 0), 1) * viewportWidth;
  return Math.min(Math.max(x, 0), anchor);
}
