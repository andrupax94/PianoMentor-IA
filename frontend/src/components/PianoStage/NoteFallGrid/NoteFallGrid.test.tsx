// description: Tests de la densidad de la cascada (U-009.6): el ancho del bloque cambia sin mover su centro y el HTML expone data-density.
// context: node puro; el componente se pinta con react-dom/server y su atributo raíz usa el snapshot servidor (cómoda).

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { cascadeNoteWidthScale, NoteFallGrid } from "./NoteFallGrid";

describe("densidad de la cascada", () => {
  it("compacta estrecha el bloque respecto a cómoda", () => {
    expect(cascadeNoteWidthScale("comfortable")).toBe(1);
    expect(cascadeNoteWidthScale("compact")).toBeLessThan(1);
    expect(cascadeNoteWidthScale("compact")).toBeGreaterThan(0);
  });

  it("el HTML inicial expone la densidad cómoda", () => {
    const html = renderToStaticMarkup(<NoteFallGrid />);
    expect(html).toContain('data-density="comfortable"');
  });
});
