// description: Esqueleto de Feedback: bandeja de mensajes con estado y respuesta por correo.
// context: U-009.9; reutiliza el formulario del pie y el buzón del backend.

import { SettingsCard } from "../SettingsCard/SettingsCard";
import { SettingsPlaceholder } from "../SettingsPlaceholder/SettingsPlaceholder";
import { SettingsTable } from "../SettingsTable/SettingsTable";

const COLUMNS = ["Fecha", "Tipo", "Estado", "Correo"];

export function AdminFeedbackSection() {
  return (
    <>
      <SettingsCard title="Mensajes" icon="chat_bubble">
        <SettingsTable columns={COLUMNS} empty="Sin mensajes todavía: la bandeja real llega en U-009.9." />
      </SettingsCard>

      <SettingsPlaceholder
        title="Respuesta y exportación"
        phase="U-009.9"
        icon="chat_bubble"
        actions={["Marcar leído", "Responder por email", "Exportar"]}
      />
    </>
  );
}
