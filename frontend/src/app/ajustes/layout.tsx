// description: Layout de /ajustes: monta header y footer siempre visibles con el armazón sidebar + contenido y protege la ruta con un guard de sesión en cliente.
// context: M-001.2; sin auth() de servidor para que el export estático Android no dependa de NextAuth. Un visitante sin sesión vuelve a la portada.

import type { ReactNode } from "react";

import AppFooter from "../../components/AppFooter/AppFooter";
import { AppHeader } from "../../components/AppHeader/AppHeader";
import { SettingsGuard } from "../../components/Settings/SettingsGuard/SettingsGuard";
import { SettingsShell } from "../../components/Settings/SettingsShell/SettingsShell";

export const metadata = {
  title: "Ajustes — PianoMentor AI",
};

export default function AjustesLayout({ children }: { children: ReactNode }) {
  return (
    <SettingsGuard>
      <div className="app-safe-area min-h-screen flex flex-col bg-surface text-on-surface antialiased">
        <AppHeader active="settings" />
        <SettingsShell>{children}</SettingsShell>
        <AppFooter />
      </div>
    </SettingsGuard>
  );
}
