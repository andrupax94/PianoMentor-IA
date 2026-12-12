// description: Humo del árbol de /ajustes: los componentes del armazón existen y cada sección del catálogo tiene su esqueleto.
// context: U-009.2; sin DOM (entorno node de Vitest), solo comprueba imports y cobertura del mapa de secciones.

import { describe, expect, it } from "vitest";

import { SettingsShell } from "./SettingsShell/SettingsShell";
import { SettingsSidebar } from "./SettingsSidebar/SettingsSidebar";
import { SettingsSection } from "./SettingsSection/SettingsSection";
import { SettingsCard } from "./SettingsCard/SettingsCard";
import { SettingsRow } from "./SettingsRow/SettingsRow";
import { SettingsPlaceholder } from "./SettingsPlaceholder/SettingsPlaceholder";
import { SettingsTable } from "./SettingsTable/SettingsTable";
import { SettingsApplyBar } from "./SettingsApplyBar/SettingsApplyBar";
import {
  SettingsButton,
  SettingsChips,
  SettingsInput,
  SettingsSelect,
  SettingsSlider,
  SettingsSwitch,
} from "./SettingsControls/SettingsControls";
import {
  SETTINGS_SECTION_CONTENT,
  SettingsCurrentSection,
} from "./SettingsCurrentSection/SettingsCurrentSection";
import { SETTINGS_SECTIONS } from "./settings-sections";

const TREE = {
  SettingsShell,
  SettingsSidebar,
  SettingsSection,
  SettingsCard,
  SettingsRow,
  SettingsPlaceholder,
  SettingsTable,
  SettingsApplyBar,
  SettingsInput,
  SettingsSelect,
  SettingsSwitch,
  SettingsChips,
  SettingsButton,
  SettingsSlider,
  SettingsCurrentSection,
};

describe("árbol de ajustes", () => {
  it("expone los componentes del armazón", () => {
    for (const [name, component] of Object.entries(TREE)) {
      expect(typeof component, name).toBe("function");
    }
  });

  it("cada sección del catálogo tiene un esqueleto y ninguno sobra", () => {
    const catalog = SETTINGS_SECTIONS.map((section) => section.slug).sort();
    const wired = Object.keys(SETTINGS_SECTION_CONTENT).sort();
    expect(wired).toEqual(catalog);
  });
});
