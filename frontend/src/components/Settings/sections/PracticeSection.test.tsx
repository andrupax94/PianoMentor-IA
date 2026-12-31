// description: Smoke test de Práctica: bloques visibles y controles interactivos (select, sliders y switches) con sus valores por defecto.
// context: U-009.5; render estático con react-dom/server, como el resto de tests de componentes sin DOM.

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { PracticeSection } from "./PracticeSection";

describe("PracticeSection", () => {
  it("pinta los bloques y deja los controles listos para editar", () => {
    const html = renderToStaticMarkup(<PracticeSection />);

    expect(html).toContain("Al abrir una pieza");
    expect(html).toContain("Modo espera");
    expect(html).toContain("Audio");
    expect(html).toContain("Ayudas visuales");

    expect(html).toContain('<option value="Dos manos" selected="">Dos manos</option>');
    expect(html).not.toMatch(/<select[^>]*\sdisabled(?=[\s>=])/);
    expect(html).not.toMatch(/<input[^>]*type="range"[^>]*\sdisabled(?=[\s>=])/);
    expect(html).toMatch(/<input[^>]*type="range"[^>]*min="50"[^>]*max="100"[^>]*value="80"/);
    expect(html).toMatch(/<button[^>]*role="switch"[^>]*aria-checked="true"/);
    expect(html).not.toMatch(/<button[^>]*role="switch"[^>]*\sdisabled(?=[\s>=])/);
    expect(html).toContain("Volumen del metrónomo");
    expect(html).toContain("Acento en el primer pulso");
    expect(html).toContain("Colores por mano");
    expect(html).toContain("Nombres de notas");
  });
});
