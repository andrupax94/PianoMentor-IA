// description: Layout global de la aplicación web.
// context: Envoltorio común de páginas: carga Tailwind (globals.css con @import tailwindcss + @config al tema de Stitch), los estilos globales y la fuente Manrope local (fonts.ts, next/font/local); Material Symbols y JetBrains Mono se cargan con @font-face desde /fonts en globals.css (M-001.4, sin Google Fonts); monta AgentDock. Bootstrap retirado el 2026-11-12.

import type { Metadata } from "next";
import { AgentDock } from "../components/AgentDock/AgentDock";
import { ChatSpotlight } from "../components/ChatSpotlight/ChatSpotlight";
import { manrope } from "./fonts";
// Bootstrap y su extensión de fracciones de columna se han retirado (2026-11-12):
// Tailwind (grid/flex/gap) cubre el mismo layout sin otro framework CSS.
import "./globals.css";

export const metadata: Metadata = {
  title: "PianoMentor AI",
  description: "Práctica de piano adaptativa con IA",
  icons: {
    icon: "/assets/icons/Logo.svg",
    apple: "/assets/icons/Logo.svg",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className={manrope.variable}>
      <body>
        {children}
        {/* El chat del mentor en la página principal; flotante en el resto. */}
        <AgentDock />
        {/* Bocadillo del mentor anclado a un elemento (señalizar / enfocar). */}
        <ChatSpotlight />
      </body>
    </html>
  );
}
