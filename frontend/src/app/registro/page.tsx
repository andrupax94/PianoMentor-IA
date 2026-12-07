// description: Página /registro del formulario por pasos (Server Component): metadata y montaje de RegisterWizard.
// context: U-006; ruta propia sin popup ni modales; toda la interacción vive en el componente cliente.

// cliente (RegisterWizard); aquí solo reconocer la página, su metadata y el
// header para que el acceso al login con contraseña esté disponible desde el
// propio registro: el botón «Iniciar sesión» del header abre el panel sin
// redirigir a la portada.

import { AppHeader } from "../../components/AppHeader/AppHeader";
import RegisterWizard from "../../components/Register/RegisterWizard";

export const metadata = {
  title: "Crear cuenta · PianoMentor AI",
  description: "Crea tu cuenta de PianoMentor AI en tres pasos.",
};

export default function RegistroPage() {
  return (
    <div className="shell">
      <AppHeader />
      <RegisterWizard />
    </div>
  );
}
