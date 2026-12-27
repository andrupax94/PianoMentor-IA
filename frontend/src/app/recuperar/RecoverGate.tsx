// description: Decide en cliente qué formulario de recuperación mostrar según haya token o no en la ubicación.
// context: M-001.2; en la app el token llega en ?token= y en la web (rewrite del proxy) en el path /recuperar/{token}.

"use client";

import { resetTokenFromLocation } from "../../lib/app-routes";
import { useAppLocation } from "../../lib/use-app-routes";
import AuthShell from "./AuthShell";
import ForgotPasswordForm from "./ForgotPasswordForm";
import ResetPasswordClient from "./ResetPasswordClient";

export function RecoverGate() {
  const location = useAppLocation();
  const token = resetTokenFromLocation(location);

  if (token) return <ResetPasswordClient token={token} />;

  return (
    <AuthShell
      title="Recupera tu contraseña"
      hint="Te enviaremos un enlace para elegir una contraseña nueva."
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
