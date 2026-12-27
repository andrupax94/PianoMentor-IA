// description: Captura PNG de la partitura COMPLETA para el pack .zip de depuracion: mide el SVG de Verovio ya renderizado (width/height o viewBox), lo rasteriza en un canvas con fondo blanco y lo exporta como PNG; si la tirada supera MAX_CAPTURE_WIDTH la reduce proporcionalmente para no rebasar los limites del canvas.
// context: Dev-only; la parte pura (scoreSvgSize) se testea en node y la rasterizacion exige DOM/canvas (navegador). El SVG que se pasa es el mismo que pinta ScoreStrip (verovio-loader guarda el ultimo render).

/** Ancho maximo del PNG: por encima se reduce proporcionalmente (limites de canvas). */
export const MAX_CAPTURE_WIDTH = 16000;

export interface ScoreSvgSize {
  width: number;
  height: number;
}

function attr(tag: string, name: string): string | null {
  const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']+)["']`, "i"));
  return match?.[1] ?? null;
}

/** Dimensiones del SVG (px) a partir de su etiqueta raiz; cae a viewBox si faltan. */
export function scoreSvgSize(svg: string): ScoreSvgSize {
  const open = svg.match(/<svg\b[^>]*>/i)?.[0] ?? "";
  const width = Number.parseFloat(attr(open, "width") ?? "");
  const height = Number.parseFloat(attr(open, "height") ?? "");
  if (Number.isFinite(width) && width > 0 && Number.isFinite(height) && height > 0) {
    return { width, height };
  }
  const viewBox = (attr(open, "viewBox") ?? "").trim().split(/\s+/).map(Number);
  if (viewBox.length === 4 && viewBox[2] > 0 && viewBox[3] > 0) {
    return { width: viewBox[2], height: viewBox[3] };
  }
  throw new Error("El SVG de la partitura no declara un tamano valido");
}

/**
 * Rasteriza el SVG completo de la partitura a PNG (fondo blanco).
 * Solo navegador: usa Image + canvas. Lanza si el SVG no tiene tamano o no carga.
 */
export async function svgToPng(svg: string, maxWidth: number = MAX_CAPTURE_WIDTH): Promise<Uint8Array> {
  const size = scoreSvgSize(svg);
  const scale = Math.min(1, maxWidth / size.width);
  const width = Math.max(1, Math.round(size.width * scale));
  const height = Math.max(1, Math.round(size.height * scale));

  const svgBlob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(svgBlob);
  try {
    const image = new Image();
    image.decoding = "async";
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("No se pudo rasterizar el SVG de la partitura"));
      image.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (context === null) throw new Error("Canvas 2D no disponible para capturar la partitura");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);
    const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (png === null) throw new Error("El canvas no pudo exportar el PNG de la partitura");
    return new Uint8Array(await png.arrayBuffer());
  } finally {
    URL.revokeObjectURL(url);
  }
}
