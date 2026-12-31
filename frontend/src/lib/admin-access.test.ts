// description: Tests del guard admin (U-009.3): solo el rol admin confirmado por el backend entra al bloque de administración.
// context: Puro y sin DOM; lo consumen use-admin-access, SettingsSidebar y SettingsAdminGate.

import { describe, expect, it } from "vitest";

import { canAccessAdminSettings, isAdminRole } from "./admin-access";

describe("admin-access", () => {
  it("reconoce solo el rol admin exacto", () => {
    expect(isAdminRole("admin")).toBe(true);
    expect(isAdminRole("user")).toBe(false);
    expect(isAdminRole("Admin")).toBe(false);
    expect(isAdminRole(null)).toBe(false);
    expect(isAdminRole(undefined)).toBe(false);
  });

  it("deniega anónimos, cuentas normales y roles raros", () => {
    expect(canAccessAdminSettings(null)).toBe(false);
    expect(canAccessAdminSettings(undefined)).toBe(false);
    expect(canAccessAdminSettings({ role: "user" })).toBe(false);
    expect(canAccessAdminSettings({ role: "root" })).toBe(false);
    expect(canAccessAdminSettings({})).toBe(false);
  });

  it("permite la cuenta admin confirmada", () => {
    expect(canAccessAdminSettings({ role: "admin" })).toBe(true);
  });
});
