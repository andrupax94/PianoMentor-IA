// description: Portada estática: sin sesión no pinta nada (todo vive en el layout del grupo); con sesión (path en web, ?session= en Android) monta HomePractice.
// context: M-001.2; sustituye a /{sessionId} dinámico para que el export estático no necesite generateStaticParams.

import { HomePractice } from "./HomePractice";

export default function HomePage() {
  return <HomePractice />;
}
