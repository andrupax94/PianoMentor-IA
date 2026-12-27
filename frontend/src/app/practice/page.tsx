// description: Compatibilidad estática de la ruta antigua de práctica: /practice?session=<id> redirige en cliente a la portada con la sesión.
// context: M-001.2; en la web /practice/{id} lo redirige antes el proxy a /{id}. Sin sesión, vuelve a la portada.

import PracticeRedirect from "./PracticeRedirect";

export default function PracticePage() {
  return <PracticeRedirect />;
}
