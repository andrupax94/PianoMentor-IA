// description: Formulario de restablecimiento de contraseña con token ya resuelto (RecoverGate): pinta el shell y delega en ResetPasswordForm.
// context: M-001.2; el token viene del path /recuperar/{token} en la web o de ?token= en la app, resuelto por resetTokenFromLocation.

"use client";

import Link from "next/link";
import AuthShell from "./AuthShell";
import ResetPasswordForm from "./ResetPasswordForm";

/** Formulario de nueva contraseña: el token ya viene resuelto por RecoverGate. */
export default function ResetPasswordClient({ token }: { token: string }) {
  if (!token) {
    return (
      <AuthShell
        title="Recupera tu contraseña"
        hint="Enlace no válido. Pide un nuevo enlace a continuación."
      >
        <p>El enlace de restablecimiento no es válido o ha expirado.</p>
        <Link href="/recuperar">Solicitar nuevo enlace</Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Restablece tu contraseña"
      hint="Elige una nueva contraseña a continuación."
    >
      <ResetPasswordForm token={token} />
    </AuthShell>
  );
}
