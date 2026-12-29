// description: Tests de los datos compartidos del nav: items únicos, iconos Material del subconjunto local y filtrado de «Opciones» por sesión.
// context: 2026-12-29; asegura que la barra y el menú lateral no divergan.

import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { MAIN_NAV_ITEMS, NAV_GROUPS, visibleNavItems } from "./nav-items";

describe("nav-items", () => {
  it("define los cinco items de la barra con id único y destino", () => {
    expect(MAIN_NAV_ITEMS).toHaveLength(5);
    expect(new Set(MAIN_NAV_ITEMS.map((item) => item.id)).size).toBe(5);
    expect(MAIN_NAV_ITEMS.find((item) => item.id === "progress")?.href).toBeNull();
    expect(MAIN_NAV_ITEMS.find((item) => item.id === "settings")?.requiresSession).toBe(true);
  });

  it("cada grupo del menú lateral tiene al menos un item", () => {
    for (const group of NAV_GROUPS) {
      expect(MAIN_NAV_ITEMS.some((item) => item.group === group.id)).toBe(true);
    }
  });

  it("un anónimo no ve Opciones y con sesión sí", () => {
    const anonymous = visibleNavItems(false).map((item) => item.id);
    const signed = visibleNavItems(true).map((item) => item.id);
    expect(anonymous).toEqual(["learn", "library", "docs", "progress"]);
    expect(signed).toEqual(["learn", "library", "docs", "progress", "settings"]);
  });

  it("todos los iconos del menú lateral están en el subconjunto local de Material Symbols", () => {
    // Si se añade un icono nuevo hay que incluirlo en scripts/subset-material-symbols.py
    // y regenerar el woff2; si no, se vería el texto literal.
    const subsetScript = readFileSync(
      new URL("../../../../scripts/subset-material-symbols.py", import.meta.url),
      "utf8",
    );
    const block = subsetScript.match(/ICONS\s*=\s*\[([\s\S]*?)\]/)?.[1] ?? "";
    const subset = new Set([...block.matchAll(/"([a-z0-9_]+)"/g)].map((match) => match[1]));
    for (const item of MAIN_NAV_ITEMS) {
      expect(subset.has(item.drawerIcon), item.drawerIcon).toBe(true);
    }
    for (const icon of ["mail", "piano"]) {
      expect(subset.has(icon), icon).toBe(true);
    }
  });
});
