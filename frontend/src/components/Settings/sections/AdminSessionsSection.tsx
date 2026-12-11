// description: Esqueleto de Sesiones: tabla de actividad y acciones previstas de revisión y exportación.
// context: U-009.8; el detalle y los informes reutilizan lo que ya guarda la práctica.

import { SettingsCard } from "../SettingsCard/SettingsCard";
import { SettingsPlaceholder } from "../SettingsPlaceholder/SettingsPlaceholder";
import { SettingsTable } from "../SettingsTable/SettingsTable";

const COLUMNS = ["Usuario", "Pieza", "Estado", "Duración", "Fecha"];

export function AdminSessionsSection() {
  return (
    <>
      <SettingsCard title="Actividad" icon="history">
        <SettingsTable columns={COLUMNS} empty="Sin sesiones todavía: la tabla real llega en U-009.8." />
      </SettingsCard>

      <SettingsPlaceholder
        title="Progreso y exportación"
        phase="U-009.8"
        icon="history"
        actions={["Detalle de sesión", "Filtros por fecha", "Borrar pruebas", "Exportar métricas"]}
      />
    </>
  );
}
