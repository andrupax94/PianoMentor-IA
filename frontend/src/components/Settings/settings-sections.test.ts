// description: Tests puros del catálogo de ajustes: slugs únicos, grupos completos, helpers de ruta y sección activa.
// context: U-009.2; sin DOM (entorno node de Vitest).

import { describe, expect, it } from "vitest";

import {
  DEFAULT_SETTINGS_SLUG,
  SETTINGS_GROUPS,
  SETTINGS_SECTIONS,
  findSettingsSection,
  resolveActiveSlug,
  sectionsOf,
  settingsHref,
} from "./settings-sections";

describe("catálogo de ajustes", () => {
  it("no repite slugs ni etiquetas", () => {
    const slugs = SETTINGS_SECTIONS.map((section) => section.slug);
    const labels = SETTINGS_SECTIONS.map((section) => section.label);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(new Set(labels).size).toBe(labels.length);
  });

  it("tiene la sección por defecto y los dos grupos cubiertos", () => {
    expect(findSettingsSection(DEFAULT_SETTINGS_SLUG)).toBeDefined();
    const grouped = SETTINGS_GROUPS.flatMap((group) => sectionsOf(group.id));
    expect(grouped).toHaveLength(SETTINGS_SECTIONS.length);
  });

  it("las secciones admin viven bajo admin/ y el resto fuera", () => {
    for (const section of SETTINGS_SECTIONS) {
      const underAdmin = section.slug.startsWith("admin");
      expect(underAdmin, section.slug).toBe(section.group === "admin");
    }
  });

  it("construye la ruta de cada sección", () => {
    expect(settingsHref("cuenta")).toBe("/ajustes/cuenta");
    expect(settingsHref("admin/piezas")).toBe("/ajustes/admin/piezas");
  });

  it("resuelve la sección activa desde el pathname", () => {
    expect(resolveActiveSlug("/ajustes")).toBe(DEFAULT_SETTINGS_SLUG);
    expect(resolveActiveSlug("/ajustes/")).toBe(DEFAULT_SETTINGS_SLUG);
    expect(resolveActiveSlug("/ajustes/perfil")).toBe("perfil");
    expect(resolveActiveSlug("/ajustes/admin/piezas/")).toBe("admin/piezas");
    expect(resolveActiveSlug("/library")).toBeUndefined();
    expect(resolveActiveSlug("/ajustes/inexistente")).toBeUndefined();
  });
});
