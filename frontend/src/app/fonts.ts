// description: Punto único de carga de la fuente Manrope (next/font) para el layout global.
// context: M-001.2; aísla la llamada a next/font/google para que M-001.4 la sustituya por fuentes locales (next/font/local con woff2) sin tocar el layout.

import { Manrope } from "next/font/google";

export const manrope = Manrope({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-manrope",
});
