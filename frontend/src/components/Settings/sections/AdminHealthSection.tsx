// description: Esqueleto de Salud: estado de la base de datos, almacenamiento, errores recientes y migraciones aplicadas.
// context: U-009.9; los datos serán reales y actualizados, no marcadores.

import { SettingsCard } from "../SettingsCard/SettingsCard";
import { SettingsPlaceholder } from "../SettingsPlaceholder/SettingsPlaceholder";
import { SettingsRow } from "../SettingsRow/SettingsRow";
import { SettingsTable } from "../SettingsTable/SettingsTable";

const COLUMNS = ["Migración", "Aplicada"];
const CHECKS = ["Base de datos", "Almacenamiento R2", "Caché de partituras", "Errores recientes"];

export function AdminHealthSection() {
  return (
    <>
      <SettingsCard title="Comprobaciones" icon="monitor_heart">
        {CHECKS.map((check) => (
          <SettingsRow
            key={check}
            label={check}
            control={
              <span className="flex items-center gap-2 text-xs font-semibold text-on-surface-variant">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-outline-variant" />
                Sin comprobar
              </span>
            }
          />
        ))}
      </SettingsCard>

      <SettingsCard title="Migraciones" icon="storage">
        <SettingsTable columns={COLUMNS} empty="Sin datos todavía: el estado real llega en U-009.9." />
      </SettingsCard>

      <SettingsPlaceholder
        title="Auditoría y salud"
        phase="U-009.9"
        icon="monitor_heart"
        actions={["Acciones admin", "Uso del LLM", "Espacio disponible"]}
      />
    </>
  );
}
