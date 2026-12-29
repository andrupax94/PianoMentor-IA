// description: Smoke test de Perfil musical: nivel en solo lectura, chips de géneros como botones activables y controles de mano y objetivo habilitados.
// context: U-009.4; render estático con react-dom/server, como el resto de tests de componentes sin DOM.

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { MusicProfileSection } from "./MusicProfileSection";

describe("MusicProfileSection", () => {
  it("pinta los bloques y deja los controles listos para editar", () => {
    const html = renderToStaticMarkup(<MusicProfileSection />);

    expect(html).toContain("Nivel de piano");
    expect(html).toContain("Solo lectura");
    expect(html).toContain("Géneros");
    expect(html).toContain("Mano por defecto");
    expect(html).toContain("Objetivo semanal");
    expect(html).toMatch(/<button[^>]*aria-pressed="false"[^>]*>Clásica<\/button>/);
    expect(html).not.toMatch(/<button[^>]*\sdisabled(?=[\s>=])/);
    expect(html).not.toMatch(/<select[^>]*\sdisabled(?=[\s>=])/);
    expect(html).toContain('<option value="Dos manos" selected="">Dos manos</option>');
    expect(html).toMatch(/<input[^>]*type="number"[^>]*value="90"/);
  });
});
