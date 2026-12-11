// description: Esqueleto de Privacidad y datos: exportación, historial de conversación, eliminación de cuenta y consentimientos.
// context: U-009.10; textos legales y flujo de borrado con periodo de gracia.

import Link from "next/link";

import { SettingsCard } from "../SettingsCard/SettingsCard";
import { SettingsPlaceholder } from "../SettingsPlaceholder/SettingsPlaceholder";
import { SettingsRow } from "../SettingsRow/SettingsRow";
import { SettingsButton } from "../SettingsControls/SettingsControls";

export function PrivacySection() {
  return (
    <>
      <SettingsCard title="Tus datos" icon="database">
        <SettingsRow
          label="Exportar mis datos"
          hint="Perfil, sesiones, piezas y conversaciones en JSON."
          control={<SettingsButton>Descargar JSON</SettingsButton>}
        />
        <SettingsRow
          label="Historial de conversación"
          hint="Hoy vive en este navegador."
          control={<SettingsButton>Borrar historial</SettingsButton>}
        />
        <SettingsRow
          label="Eliminar mi cuenta"
          hint="Con confirmación y periodo de gracia."
          control={<SettingsButton variant="danger">Eliminar cuenta</SettingsButton>}
        />
      </SettingsCard>

      <SettingsCard title="Consentimientos" icon="verified_user">
        <SettingsRow
          label="Términos, cookies y privacidad"
          hint="Versiones aceptadas y enlaces a los documentos."
          control={
            <Link
              href="/documentacion"
              className="rounded-lg border border-outline-variant/50 bg-surface-container-high px-3 py-2 text-sm font-semibold text-on-surface hover:border-primary/50 hover:text-primary"
            >
              Ver documentos
            </Link>
          }
        />
      </SettingsCard>

      <SettingsPlaceholder
        title="Borrado y consentimientos"
        phase="U-009.10"
        icon="shield"
        actions={["Exportar JSON", "Borrar historial", "Periodo de gracia"]}
      />
    </>
  );
}
