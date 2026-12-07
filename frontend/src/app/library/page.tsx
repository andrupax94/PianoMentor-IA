// description: Ruta /library (Server Component): AppHeader con active='library' + LibraryPage + AppFooter.
// context: B-027.3; el catálogo y el transporte de preview viven en LibraryPage (cliente).

// El item "Library" del nav apunta aquí.

import { AppHeader } from "../../components/AppHeader/AppHeader";
import AppFooter from "../../components/AppFooter/AppFooter";
import { LibraryPage } from "../../components/LibrarySection/LibraryPage/LibraryPage";

export default function LibraryRoute() {
  return (
    <div className="shell">
      <AppHeader active="library" />
      <LibraryPage />
      <AppFooter />
    </div>
  );
}
