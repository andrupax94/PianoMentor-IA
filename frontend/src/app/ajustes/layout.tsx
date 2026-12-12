// description: Layout de /ajustes: exige sesión activa (sin usuario redirige a "/"), y monta header y footer de la app siempre visibles con el armazón sidebar + contenido.
// context: U-009.2; mismo envoltorio que /documentacion (fondo surface que tapa el motivo del body) y header marcado como "settings". El gate usa auth() en servidor: la URL no se sirve sin identidad.

import type { ReactNode } from "react";
import { redirect } from "next/navigation";

import AppFooter from "../../components/AppFooter/AppFooter";
import { AppHeader } from "../../components/AppHeader/AppHeader";
import { SettingsShell } from "../../components/Settings/SettingsShell/SettingsShell";
import { auth } from "../../lib/auth";
import { toAuthUserInfo } from "../../lib/auth-user";

export const metadata = {
  title: "Ajustes — PianoMentor AI",
};

export default async function AjustesLayout({ children }: { children: ReactNode }) {
  // «Ajustes es para usuarios»: sin identidad (mismo criterio que la cabecera)
  // la ruta no existe para el visitante y vuelve a la portada.
  const session = await auth();
  if (!toAuthUserInfo(session).user) redirect("/");

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface antialiased">
      <AppHeader active="settings" />
      <SettingsShell>{children}</SettingsShell>
      <AppFooter />
    </div>
  );
}
