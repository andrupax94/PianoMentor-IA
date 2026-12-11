// description: Armazón de /ajustes: sidebar fijo en escritorio y contenido a la derecha, entre el header y el footer de la app.
// context: U-009.2; el header y el footer los monta el layout de la ruta, no este componente.

import { SettingsSidebar } from "../SettingsSidebar/SettingsSidebar";
import type { SettingsShellProps } from "./SettingsShell.types";

export function SettingsShell({ children }: SettingsShellProps) {
  return (
    <main className="flex w-full flex-1 flex-col md:flex-row">
      <SettingsSidebar />
      <div className="min-w-0 flex-1">{children}</div>
    </main>
  );
}
