// description: Esqueleto de Ayuda: versión, atajos de teclado, documentación, contacto y estado del servicio.
// context: U-009.10; el enlace a /documentacion ya es real.

import Link from "next/link";

import { SettingsCard } from "../SettingsCard/SettingsCard";
import { SettingsPlaceholder } from "../SettingsPlaceholder/SettingsPlaceholder";
import { SettingsRow } from "../SettingsRow/SettingsRow";
import { SettingsButton } from "../SettingsControls/SettingsControls";

export function HelpSection() {
  return (
    <>
      <SettingsCard title="Acerca de" icon="info">
        <SettingsRow
          label="Versión"
          hint="Compilación actual del cliente."
          control={<span className="font-mono text-xs text-on-surface-variant">0.1.0</span>}
        />
        <SettingsRow
          label="Atajos de teclado"
          hint="Piano virtual y reproductor."
          control={<SettingsButton>Ver atajos</SettingsButton>}
        />
        <SettingsRow
          label="Documentación"
          hint="Guías, glosario y notas del proyecto."
          control={
            <Link
              href="/documentacion"
              className="rounded-lg border border-primary bg-primary/90 px-3 py-2 text-sm font-semibold text-on-primary hover:bg-primary"
            >
              Abrir documentación
            </Link>
          }
        />
        <SettingsRow
          label="Contacto y feedback"
          hint="El pie de página abre el formulario."
          control={<SettingsButton>Abrir contacto</SettingsButton>}
        />
      </SettingsCard>

      <SettingsPlaceholder
        title="Estado del servicio"
        phase="U-009.10"
        icon="monitor_heart"
        actions={["Versión real", "Atajos existentes", "Estado de la API"]}
      />
    </>
  );
}
