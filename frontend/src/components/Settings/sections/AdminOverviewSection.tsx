// description: Esqueleto del Resumen de administración: métricas rápidas, estado de servicios y accesos directos.
// context: U-009.7; los valores son marcadores hasta conectar los endpoints admin.

import { SettingsCard } from "../SettingsCard/SettingsCard";
import { SettingsPlaceholder } from "../SettingsPlaceholder/SettingsPlaceholder";
import { SettingsRow } from "../SettingsRow/SettingsRow";

const METRICS = [
  { label: "Usuarios", value: "—" },
  { label: "Sesiones", value: "—" },
  { label: "Piezas", value: "—" },
  { label: "Errores 24 h", value: "—" },
];

const SERVICES = ["API", "Base de datos", "R2", "Proveedor LLM"];

export function AdminOverviewSection() {
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {METRICS.map((metric) => (
          <div
            key={metric.label}
            className="rounded-xl border border-outline-variant/30 bg-surface-container-low p-4"
          >
            <p className="text-[11px] font-bold uppercase tracking-widest text-on-surface-variant/80">
              {metric.label}
            </p>
            <p className="mt-1 font-mono text-2xl font-semibold text-on-surface">{metric.value}</p>
          </div>
        ))}
      </div>

      <SettingsCard title="Servicios" icon="dns" description="Sin comprobar en el esqueleto.">
        {SERVICES.map((service) => (
          <SettingsRow
            key={service}
            label={service}
            control={
              <span className="flex items-center gap-2 text-xs font-semibold text-on-surface-variant">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-outline-variant" />
                Pendiente
              </span>
            }
          />
        ))}
      </SettingsCard>

      <SettingsPlaceholder
        title="Panel de administración"
        phase="U-009.7"
        icon="dashboard"
        actions={["Métricas reales", "Estado de servicios", "Accesos rápidos"]}
      />
    </>
  );
}
