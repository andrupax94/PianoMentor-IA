// description: Esqueleto de Agente y LLM: proveedor activo, estado de claves y decisiones recientes del agente.
// context: U-009.9; los secretos nunca se muestran, solo si están configurados.

import { SettingsCard } from "../SettingsCard/SettingsCard";
import { SettingsPlaceholder } from "../SettingsPlaceholder/SettingsPlaceholder";
import { SettingsRow } from "../SettingsRow/SettingsRow";
import { SettingsTable } from "../SettingsTable/SettingsTable";
import { SettingsSelect } from "../SettingsControls/SettingsControls";

const PROVIDERS = ["mock", "groq", "gemini"];
const COLUMNS = ["Fecha", "Decisión", "Resultado"];

export function AdminAgentSection() {
  return (
    <>
      <SettingsCard title="Proveedor" icon="smart_toy">
        <SettingsRow
          label="Proveedor activo"
          hint="Se cambia en la configuración del backend."
          control={<SettingsSelect value="mock" options={PROVIDERS} />}
        />
        <SettingsRow
          label="Claves configuradas"
          hint="Solo se indica si existe; nunca se muestra el valor."
          control={<span className="text-xs font-semibold text-primary">Sin comprobar</span>}
        />
      </SettingsCard>

      <SettingsCard title="Decisiones recientes" icon="psychology">
        <SettingsTable columns={COLUMNS} empty="Sin decisiones todavía: la tabla real llega en U-009.9." />
      </SettingsCard>

      <SettingsPlaceholder
        title="Cola y fallback"
        phase="U-009.9"
        icon="smart_toy"
        actions={["Respuestas aplazadas", "Reintento manual", "Reintentos y fallback"]}
      />
    </>
  );
}
