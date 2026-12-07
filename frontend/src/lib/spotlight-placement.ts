// description: Geometría pura del bocadillo: preferencia top→bottom→right→left, clamp al viewport (padding), offset del triángulo acotado, lado center sin flecha y null si el elemento no es medible o está fuera de vista.
// context: Sin DOM ni React; la consume use-spotlight-anchor. El clamp es la garantía de que el box nunca sale de la pantalla.

/** Rectángulo en coordenadas de viewport, como devuelve getBoundingClientRect. */
export interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

/** Tamaño del área visible (window.innerWidth/innerHeight o visualViewport). */
export interface SpotlightViewport {
  width: number;
  height: number;
}

/** Lado desde el que la burbuja mira al elemento; «center» es el respaldo sin flecha. */
export type SpotlightSide = "top" | "bottom" | "left" | "right" | "center";

/** Lados utilizables por el orden de preferencia (center no se pide, se cae a él). */
export type SpotlightPreferredSide = Exclude<SpotlightSide, "center">;

export interface SpotlightInset {
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;
}

export interface SpotlightPlacementOptions {
  /** Separación entre el elemento y la burbuja (alto del triángulo incluido). */
  gap?: number;
  /** Margen único con los bordes del viewport; `insets` lo pisa por lado. */
  pad?: number;
  /** Aire reservado por lado (cabecera/footer sticky, notch, barra del navegador). */
  insets?: SpotlightInset;
  /** Distancia mínima del triángulo al borde de la burbuja (esquina redondeada). */
  arrowInset?: number;
  /** Orden de prueba de lados. @default ["top", "bottom", "right", "left"] */
  prefer?: readonly SpotlightPreferredSide[];
}

export interface SpotlightPlacement {
  /** Coordenadas de viewport para position: fixed. */
  top: number;
  left: number;
  side: SpotlightSide;
  /**
   * Centro del triángulo en px desde el borde izquierdo (top/bottom) o superior
   * (left/right) de la burbuja; null cuando no hay flecha que dibujar.
   */
  arrowOffset: number | null;
  /** false si ningún lado cabía entero y la burbuja tuvo que ceñirse al área. */
  fits: boolean;
}

export const SPOTLIGHT_DEFAULT_GAP = 14;
export const SPOTLIGHT_DEFAULT_PAD = 12;
/** 20px = 9px del cuadrado rotado + margen para que no asome por la esquina. */
export const SPOTLIGHT_DEFAULT_ARROW_INSET = 20;
export const SPOTLIGHT_DEFAULT_PREFER: readonly SpotlightPreferredSide[] = [
  "top",
  "bottom",
  "right",
  "left",
];
/** Por debajo de este hueco no se intenta un lado: la burbuja taparía el propio foco. */
const MIN_SIDE_SPACE = 40;

interface InsetRect {
  top: number;
  left: number;
  right: number;
  bottom: number;
}

function clamp(value: number, lo: number, hi: number): number {
  const top = Math.max(lo, hi);
  return Math.min(Math.max(value, lo), top);
}

function finite(value: number): boolean {
  return typeof value === "number" && Number.isFinite(value);
}

function usableRect(rect: SpotlightRect): boolean {
  return (
    finite(rect.left) &&
    finite(rect.top) &&
    finite(rect.width) &&
    finite(rect.height) &&
    rect.width > 0 &&
    rect.height > 0
  );
}

/** Intersección con el área segura; null si no queda nada visible. */
function visiblePart(rect: SpotlightRect, safe: InsetRect): SpotlightRect | null {
  const left = Math.max(rect.left, safe.left);
  const top = Math.max(rect.top, safe.top);
  const right = Math.min(rect.left + rect.width, safe.right);
  const bottom = Math.min(rect.top + rect.height, safe.bottom);
  if (right <= left || bottom <= top) return null;
  return { left, top, width: right - left, height: bottom - top };
}

interface SideCandidate {
  side: SpotlightPreferredSide;
  top: number;
  left: number;
  /** Hueco libre entre el elemento y el borde seguro de ese lado. */
  space: number;
  fits: boolean;
}

/**
 * Coloca la burbuja junto al elemento señalado.
 *
 * - Prueba los lados en `prefer` y se queda con el primero en el que la burbuja
 *   cabe entera dentro del área segura.
 * - Si ninguno cabe, elige el de más hueco y la ciñe al área (devuelve
 *   `fits: false` para que el CSS pueda apretar padding si le apetece).
 * - Si el elemento ocupa casi toda la pantalla (ningún lado deja al menos
 *   MIN_SIDE_SPACE), devuelve `side: "center"` y sin flecha: una flecha que
 *   apunta a «todo» no comunica nada.
 * - Devuelve null si el elemento no es medible o no queda ni un píxel visible:
 *   el llamador debe cerrar en vez de señalar el vacío.
 */
export function placeSpotlight(
  target: SpotlightRect,
  bubble: { width: number; height: number },
  viewport: SpotlightViewport,
  options: SpotlightPlacementOptions = {},
): SpotlightPlacement | null {
  if (!usableRect(target)) return null;
  if (!finite(bubble.width) || !finite(bubble.height)) return null;
  if (bubble.width <= 0 || bubble.height <= 0) return null;
  if (!finite(viewport.width) || !finite(viewport.height)) return null;
  if (viewport.width <= 0 || viewport.height <= 0) return null;

  const gap = Math.max(0, options.gap ?? SPOTLIGHT_DEFAULT_GAP);
  const pad = Math.max(0, options.pad ?? SPOTLIGHT_DEFAULT_PAD);
  const arrowInset = Math.max(2, options.arrowInset ?? SPOTLIGHT_DEFAULT_ARROW_INSET);
  const prefer = options.prefer ?? SPOTLIGHT_DEFAULT_PREFER;

  const safe: InsetRect = {
    top: pad + Math.max(0, options.insets?.top ?? 0),
    right: viewport.width - pad - Math.max(0, options.insets?.right ?? 0),
    bottom: viewport.height - pad - Math.max(0, options.insets?.bottom ?? 0),
    left: pad + Math.max(0, options.insets?.left ?? 0),
  };
  if (safe.right <= safe.left || safe.bottom <= safe.top) return null;

  const visible = visiblePart(target, safe);
  if (visible === null) return null;

  // La burbuja nunca se pide mayor que el área segura: el CSS ya limita el ancho,
  // y así el clamp de abajo siempre tiene un rango válido.
  const bubbleWidth = Math.min(bubble.width, safe.right - safe.left);
  const bubbleHeight = Math.min(bubble.height, safe.bottom - safe.top);
  if (bubbleWidth <= 0 || bubbleHeight <= 0) return null;

  const maxLeft = safe.right - bubbleWidth;
  const maxTop = safe.bottom - bubbleHeight;
  const centerX = visible.left + visible.width / 2;
  const centerY = visible.top + visible.height / 2;

  const space: Record<SpotlightPreferredSide, number> = {
    top: visible.top - safe.top,
    bottom: safe.bottom - (visible.top + visible.height),
    left: visible.left - safe.left,
    right: safe.right - (visible.left + visible.width),
  };

  const candidate = (side: SpotlightPreferredSide): SideCandidate => {
    if (side === "top" || side === "bottom") {
      const top =
        side === "top" ? visible.top - gap - bubbleHeight : visible.top + visible.height + gap;
      return {
        side,
        top: clamp(top, safe.top, maxTop),
        left: clamp(centerX - bubbleWidth / 2, safe.left, maxLeft),
        space: space[side],
        fits: space[side] >= bubbleHeight + gap,
      };
    }
    const left =
      side === "left" ? visible.left - gap - bubbleWidth : visible.left + visible.width + gap;
    return {
      side,
      top: clamp(centerY - bubbleHeight / 2, safe.top, maxTop),
      left: clamp(left, safe.left, maxLeft),
      space: space[side],
      fits: space[side] >= bubbleWidth + gap,
    };
  };

  const candidates = prefer.map(candidate);
  const maxSpace = Math.max(space.top, space.bottom, space.left, space.right);

  if (maxSpace < MIN_SIDE_SPACE) {
    // Sin hueco en ningún lado: centrada sobre el elemento y sin flecha.
    return {
      top: clamp(target.top + target.height / 2 - bubbleHeight / 2, safe.top, maxTop),
      left: clamp(target.left + target.width / 2 - bubbleWidth / 2, safe.left, maxLeft),
      side: "center",
      arrowOffset: null,
      fits: false,
    };
  }

  const chosen = candidates.find((item) => item.fits) ??
    candidates.reduce((best, item) => (item.space > best.space ? item : best), candidates[0]);

  const horizontal = chosen.side === "top" || chosen.side === "bottom";
  const arrowOffset = clamp(
    horizontal ? centerX - chosen.left : centerY - chosen.top,
    arrowInset,
    (horizontal ? bubbleWidth : bubbleHeight) - arrowInset,
  );

  return {
    top: chosen.top,
    left: chosen.left,
    side: chosen.side,
    arrowOffset,
    fits: chosen.fits,
  };
}
