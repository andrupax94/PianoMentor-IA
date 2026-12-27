// description: Página estática /ajustes: monta en cliente la sección que llega por ?s= (app) o /ajustes/{slug} (web).
// context: M-001.2; sustituye al catch-all [[...seccion]] para que el export estático no necesite rutas dinámicas.

import { AjustesClient } from "./AjustesClient";

export default function AjustesPage() {
  return <AjustesClient />;
}
