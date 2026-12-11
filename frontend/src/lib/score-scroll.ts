// description: Aguja de la franja (B-037.2) e interaccion (B-037.4): scoreXAt interpola linealmente DENTRO del compas (starts_s de la rejilla contra cajas de compas medidas en pixeles del SVG; el ultimo compas usa end_s o dura lo que el anterior) y scrollTranslate devuelve ancla − x SIN saturacion (modelo Flowkey: la aguja viaja hasta el ancla y ahi se planta); needleXAt satura la aguja a [0
// context: ancla]. timeAtX es la INVERSA para la interaccion: de la x del canvas al instante de partitura por biseccion de bordes derechos 2026-12-11: con el relleno izquierdo del canvas (igual al ancla), la primera medida nace YA bajo la aguja (x = ancla => translate 0) y la aguja vive en el centro toda la pieza; las funciones no cambian (las cajas se miden contra el canvas, el padding entra solo).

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
 * decisión del usuario, 2026-12-03; evolucionado el 2026-12-11):
 *
 * - Desde el 2026-12-11 el canvas lleva un relleno izquierdo igual al ancla,
 *   así que la primera medida nace YA bajo la aguja (x = ancla ⇒ translate 0)
 *   y la aguja vive en el centro durante toda la pieza.
 * - Cuando la x pasa del ancla, lo que se mueve es la partitura hacia la
 *   izquierda (translate = ancla − x, sin saturar: al final la cola pasa por
 *   delante de la aguja con hueco a la derecha).
 * - El preroll negativo conserva el viaje de la cuenta: la x extrapolada es
 *   menor que el ancla, la aguja la sigue (needleXAt) y el contenido no se
 *   desplaza.
 *
 * La x llega en coordenadas del canvas (el padding izquierdo ya está dentro:
 * las cajas de compás se miden contra el canvas); la aguja se satura a los
 * bordes del contenedor ([0, ancla]).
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

/**
 * Inversa de scoreXAt (interacción con la partitura, B-037.4): de la x del
 * canvas al instante de partitura. Localiza por bisección la caja que contiene
 * la x y aplica la misma interpolación lineal que scoreXAt recorre en el otro
 * sentido (el último compás usa end_s, o dura lo que el anterior, con las
 * mismas convenciones de fallback). La x se satura al tramo grabado: un clic
 * en el blanco de la izquierda o pasado el fin cae en el primer/último
 * instante — ni antes del inicio ni después del final. Sin cajas o sin
 * rejilla devuelve null.
 */
export function timeAtX(
  x: number,
  starts_s: readonly number[],
  boxes: readonly MeasureBox[],
  end_s?: number,
): number | null {
  if (boxes.length === 0 || starts_s.length === 0 || !Number.isFinite(x)) return null;
  const lastIndex = Math.min(starts_s.length, boxes.length) - 1;
  const last = boxes[lastIndex];
  const clamped = Math.min(Math.max(x, boxes[0].left), last.left + last.width);
  // bisección sobre bordes derechos: primera caja cuyo borde derecho supera la x
  let lo = 0;
  let hi = lastIndex;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (clamped >= boxes[mid].left + boxes[mid].width) lo = mid + 1;
    else hi = mid;
  }
  const box = boxes[lo];
  const start = starts_s[lo];
  const next = lo + 1 < starts_s.length ? starts_s[lo + 1] : null;
  const previousStart = starts_s[starts_s.length - 2];
  const fallbackSpan =
    lo === lastIndex && previousStart !== undefined && previousStart < start
      ? start - previousStart
      : Math.max(box.width, 1e-6);
  const span =
    next !== null && next > start
      ? next - start
      : end_s !== undefined && end_s > start
        ? end_s - start
        : fallbackSpan;
  const fraction = Math.min(Math.max((clamped - box.left) / Math.max(box.width, 1e-6), 0), 1);
  return start + fraction * span;
}
