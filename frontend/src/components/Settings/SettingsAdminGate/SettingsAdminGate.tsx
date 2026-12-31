// description: Puerta cliente de las secciones de administración de /ajustes (U-009.3): solo pinta el contenido si la sesión trae rol admin; si no, muestra el aviso de acceso restringido.
// context: El rol lo confirma el backend en AuthUser (login/registerAuthSession); no sustituye al 403 del servidor, solo evita mostrar el esqueleto admin a cuentas normales.

"use client";

import { useAdminAccess } from "../../../lib/use-admin-access";
import { SettingsPlaceholder } from "../SettingsPlaceholder/SettingsPlaceholder";
import type { SettingsAdminGateProps } from "./SettingsAdminGate.types";

export function SettingsAdminGate({ children }: SettingsAdminGateProps) {
  const access = useAdminAccess();
  if (access === "checking") return null;
  if (access === "denied") {
    return (
      <SettingsPlaceholder
        title="Solo administradores"
        phase="U-009.3"
        icon="lock"
        actions={["Entra con una cuenta con rol admin"]}
      />
    );
  }
  return <>{children}</>;
}
