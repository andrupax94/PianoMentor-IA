// description: Tests puros del catálogo de ajustes: slugs únicos, grupos completos, helpers de ruta y sección activa.
// context: U-009.2; sin DOM (entorno node de Vitest).

import { describe, expect, it } from "vitest";

import {
  DEFAULT_SETTINGS_SLUG,
  SETTINGS_GROUPS,
  SETTINGS_SECTIONS,
  findSettingsSection,
  resolveActiveSlug,
  resolveActiveSlugFromLocation,
  resolveSettingsPage,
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

  it("construye la ruta de cada sección según el target", () => {
    expect(settingsHref("perfil", "web")).toBe("/ajustes/perfil");
    expect(settingsHref("perfil", "android")).toBe("/ajustes?s=perfil");
    expect(settingsHref("admin/piezas", "android")).toBe("/ajustes?s=admin%2Fpiezas");
  });

  it("resuelve la sección activa desde path (web) o query (app)", () => {
    expect(resolveActiveSlugFromLocation({ pathname: "/ajustes/perfil", search: "" }, "web")).toBe("perfil");
    expect(resolveActiveSlugFromLocation({ pathname: "/ajustes", search: "" }, "web")).toBe(
      DEFAULT_SETTINGS_SLUG,
    );
    expect(resolveActiveSlugFromLocation({ pathname: "/ajustes", search: "?s=perfil" }, "android")).toBe(
      "perfil",
    );
    expect(
      resolveActiveSlugFromLocation({ pathname: "/ajustes", search: "?s=admin%2Fpiezas" }, "android"),
    ).toBe("admin/piezas");
    expect(resolveActiveSlugFromLocation({ pathname: "/ajustes", search: "" }, "android")).toBe(
      DEFAULT_SETTINGS_SLUG,
    );
    expect(resolveActiveSlugFromLocation({ pathname: "/library", search: "" }, "web")).toBeUndefined();
    expect(
      resolveActiveSlugFromLocation({ pathname: "/ajustes", search: "?s=inexistente" }, "android"),
    ).toBeUndefined();
  });

  it("resuelve la página de ajustes: default sin slug, sección válida o missing", () => {
    expect(resolveSettingsPage({ pathname: "/ajustes", search: "" }, "web")).toEqual({
      kind: "default",
    });
    expect(resolveSettingsPage({ pathname: "/ajustes/perfil", search: "" }, "web")).toMatchObject({
      kind: "section",
      section: { slug: "perfil" },
    });
    expect(
      resolveSettingsPage({ pathname: "/ajustes", search: "?s=admin%2Fpiezas" }, "android"),
    ).toMatchObject({ kind: "section", section: { slug: "admin/piezas" } });
    expect(
      resolveSettingsPage({ pathname: "/ajustes", search: "?s=inexistente" }, "android"),
    ).toEqual({ kind: "missing" });
    expect(resolveSettingsPage({ pathname: "/library", search: "" }, "web")).toEqual({
      kind: "missing",
    });
  });
});
