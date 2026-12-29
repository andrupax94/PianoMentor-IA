// description: Layout de la portada, con y sin sesión de práctica activa.
// context: La práctica es la propia portada: al compartir layout entre / y /{id}, la navegación no remonta el piano ni el panel del mentor y el chat se queda donde estaba. La sesión la monta la página [sessionId] con PracticeBridge. El transporte vive en TransportProvider (B-032.2), por encima del piano y de las páginas, para que la sesión y el piano compartan un solo reloj.

import type { ReactNode } from "react";

import AppFooter from "../../components/AppFooter/AppFooter";
import { AppHeader } from "../../components/AppHeader/AppHeader";
import { MentorColumn } from "../../components/MentorColumn/MentorColumn";
import { PlaybackArea } from "../../components/PlaybackArea/PlaybackArea";
import { AudioLoadingBridge } from "../../components/AudioLoadingBridge";
import { LoadingOverlay } from "../../components/LoadingOverlay/LoadingOverlay";
import { TransportProvider } from "../../components/TransportProvider/TransportProvider";
import styles from "./layout.module.css";

export default function HomeLayout({ children }: { children: ReactNode }) {
  return (
    <div className="shell">
      {/* AppHeader dentro del provider para que el mini reproductor del menú
          lateral (2026-12-29) pueda leer y gobernar el mismo transporte. */}
      <TransportProvider>
        <AppHeader />
        <div className={styles.layout}>
          <PlaybackArea />
          {/* MentorColumn: panel del mentor en escritorio, burbuja (AgentDock)
              en vista tablet (≤1200 px), donde el panel derecho se oculta. */}
          <MentorColumn />
        </div>
        {children}
        <AudioLoadingBridge />
        <LoadingOverlay />
      </TransportProvider>
      <AppFooter />
    </div>
  );
}
