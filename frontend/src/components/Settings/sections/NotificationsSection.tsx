// description: Esqueleto de Notificaciones: recordatorio, resumen semanal y avisos del mentor, sin envío todavía.
// context: U-009.10; depende de Resend y de un cron. Los textos legales se marcarán como borrador.

import { SettingsCard } from "../SettingsCard/SettingsCard";
import { SettingsPlaceholder } from "../SettingsPlaceholder/SettingsPlaceholder";
import { SettingsRow } from "../SettingsRow/SettingsRow";
import { SettingsSelect, SettingsSwitch } from "../SettingsControls/SettingsControls";

const REMINDER_OPTIONS = ["Desactivado", "Diario", "Semanal"];

export function NotificationsSection() {
  return (
    <>
      <SettingsCard title="Por correo" icon="mail">
        <SettingsRow
          label="Recordatorio de práctica"
          hint="Un aviso para volver al piano."
          control={<SettingsSelect value="Semanal" options={REMINDER_OPTIONS} />}
        />
        <SettingsRow
          label="Resumen semanal"
          hint="Progreso, rachas y piezas practicadas."
          control={<SettingsSwitch checked={false} />}
        />
        <SettingsRow
          label="Avisos del mentor"
          hint="Sugerencias dentro de la aplicación."
          control={<SettingsSwitch checked />}
        />
      </SettingsCard>

      <SettingsPlaceholder
        title="Envío y baja"
        phase="U-009.10"
        icon="notifications"
        actions={["Hora preferida", "Enlace de baja en cada email", "Cron + Resend"]}
      />
    </>
  );
}
