// description: Punto único de carga de la fuente Manrope (next/font/local) para el layout global.
// context: M-001.4; Manrope viaja como woff2 en el repo (src/app/fonts/) para que el build web y Android no dependa de Google Fonts ni de la red. La licencia OFL está en public/fonts/OFL-Manrope.txt.

import localFont from "next/font/local";

export const manrope = localFont({
  src: "./fonts/manrope-latin-var.woff2",
  weight: "200 800",
  style: "normal",
  display: "swap",
  variable: "--font-manrope",
  fallback: ["Manrope", "Reem Kufi", "sans-serif"],
  preload: true,
});
