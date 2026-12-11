// description: Esqueleto de Legal: versiones de términos, fechas de publicación y aceptaciones por versión.
// context: U-009.9; los textos definitivos los redacta P-001 y se marcan como borrador.

import { SettingsCard } from "../SettingsCard/SettingsCard";
import { SettingsPlaceholder } from "../SettingsPlaceholder/SettingsPlaceholder";
import { SettingsTable } from "../SettingsTable/SettingsTable";

const COLUMNS = ["Versión", "Publicada", "Aceptaciones"];

export function AdminLegalSection() {
  return (
    <>
      <SettingsCard title="Versiones" icon="gavel">
        <SettingsTable columns={COLUMNS} empty="Sin versiones todavía: las aceptaciones reales llegan en U-009.9." />
      </SettingsCard>

      <SettingsPlaceholder
        title="Aceptaciones y registro"
        phase="U-009.9"
        icon="gavel"
        actions={["Aceptaciones por versión", "Pasos del registro", "Documentos publicados"]}
      />
    </>
  );
}
