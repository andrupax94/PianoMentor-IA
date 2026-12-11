// description: Esqueleto de Usuarios: buscador, tabla de cuentas y acciones previstas sobre roles y verificación.
// context: U-009.8; requiere el rol admin real de U-009.3.

import { SettingsCard } from "../SettingsCard/SettingsCard";
import { SettingsPlaceholder } from "../SettingsPlaceholder/SettingsPlaceholder";
import { SettingsTable } from "../SettingsTable/SettingsTable";
import { SettingsInput } from "../SettingsControls/SettingsControls";

const COLUMNS = ["Usuario", "Rol", "Alta", "Estado"];

export function AdminUsersSection() {
  return (
    <>
      <SettingsCard title="Cuentas" icon="group">
        <div className="pb-4">
          <SettingsInput value="" placeholder="Buscar por correo o nombre" />
        </div>
        <SettingsTable columns={COLUMNS} empty="Sin usuarios todavía: los endpoints admin llegan en U-009.8." />
      </SettingsCard>

      <SettingsPlaceholder
        title="Roles y verificación"
        phase="U-009.8"
        icon="group"
        actions={["Cambiar rol", "Verificar correo", "Suspender", "Restablecer contraseña", "Exportar CSV"]}
      />
    </>
  );
}
