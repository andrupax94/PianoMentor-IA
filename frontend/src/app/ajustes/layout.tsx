// description: Layout de /ajustes: header y footer de la app siempre visibles y armazón de sidebar + contenido.
// context: U-009.2; mismo envoltorio que /documentacion (fondo surface que tapa el motivo del body) y header marcado como "settings".

import type { ReactNode } from "react";

import AppFooter from "../../components/AppFooter/AppFooter";
import { AppHeader } from "../../components/AppHeader/AppHeader";
import { SettingsShell } from "../../components/Settings/SettingsShell/SettingsShell";

export const metadata = {
  title: "Ajustes — PianoMentor AI",
};

export default function AjustesLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface antialiased">
      <AppHeader active="settings" />
      <SettingsShell>{children}</SettingsShell>
      <AppFooter />
    </div>
  );
}
