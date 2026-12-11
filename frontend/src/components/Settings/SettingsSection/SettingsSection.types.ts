// description: Props de la cabecera de sección: metadatos del catálogo y contenido de la sección.
// context: U-009.2.

import type { ReactNode } from "react";

import type { SettingsSectionDef } from "../settings-sections";

export interface SettingsSectionProps {
  section: SettingsSectionDef;
  children: ReactNode;
}
