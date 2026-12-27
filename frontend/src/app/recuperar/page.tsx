// description: Página /recuperar — elige en cliente entre pedir el enlace (sin token) y restablecer la contraseña con ?token= (app) o /recuperar/{token} (web).
// context: M-001.2; una sola página estática sirve los dos flujos, con la misma estética que el wizard de registro.

import { AppHeader } from "../../components/AppHeader/AppHeader";
import { RecoverGate } from "./RecoverGate";

export const metadata = {
  title: "Recuperar contraseña · PianoMentor AI",
  description: "Pide un enlace para restablecer tu contraseña de PianoMentor AI.",
};

export default function RecuperarPage() {
  return (
    <div className="shell">
      <AppHeader />
      <RecoverGate />
    </div>
  );
}
