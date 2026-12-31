// description: Smoke test de Apariencia y accesibilidad: bloques visibles, switches y selects interactivos salvo el idioma deshabilitado.
// context: U-009.6; render estático con react-dom/server, como el resto de tests de componentes sin DOM.

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AppearanceSection } from "./AppearanceSection";

describe("AppearanceSection", () => {
  it("pinta los bloques y deja los controles listos para editar", () => {
    const html = renderToStaticMarkup(<AppearanceSection />);

    expect(html).toContain("Movimiento");
    expect(html).toContain("Lectura");
    expect(html).toContain("Interfaz");
    expect(html).toContain("Idioma");

    expect(html).toContain('<option value="Normal" selected="">Normal</option>');
    expect(html).toContain('<option value="Cómoda" selected="">Cómoda</option>');
    expect(html).toContain(
      '<option value="Esquina inferior derecha" selected="">Esquina inferior derecha</option>',
    );
    expect(html).toContain('<option value="Español" selected="">Español</option>');

    expect(html).toContain("Restablecer");
    expect(html.match(/<button[^>]*role="switch"[^>]*aria-checked="false"/g)?.length).toBe(3);
    expect(html).not.toMatch(/<button[^>]*role="switch"[^>]*\sdisabled(?=[\s>=])/);
    // Solo el select de idioma queda inerte; texto, densidad y burbuja son editables.
    expect(html.match(/<select[^>]*\sdisabled(?=[\s>=])/g)?.length).toBe(1);
  });
});
