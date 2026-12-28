// description: Cargador de Swiper para el carrusel del panel (B-023): import dinámico de ESM — CDN primero (jsDelivr, fuera del bundle de Vercel) con respaldo /vendor/swiper/swiper-bundle.esm.mjs si la CDN falla; el CSS viaja por <link> en el mismo orden. El bundle completo exporta Swiper con TODOS los módulos registrados (coverflow, autoplay).
// context: M-001.4; el build Android resuelve swiper-decor.android.ts (solo vendor local, sin CDN) por el orden de extensiones de next.config.ts. Los comentarios webpackIgnore/turbopackIgnore son obligatorios para que Next no resuelva las URLs externas en build. El cargador es idempotente (una promesa única). Único consumidor: MentorDecor, que solo se monta sin sesión con la subida apagada — en sesiones nunca se carga.

import { crearCargadorSwiper } from "./swiper-decor-core";

export type { SwiperConstructor, SwiperInstancia } from "./swiper-decor-core";

/** CDN pública de Swiper 11 autocontenida (/+esm: un solo fichero con todo). */
export const URL_SWIPER_CDN =
  "https://cdn.jsdelivr.net/npm/swiper@11.2.10/swiper-bundle.mjs/+esm";

/** Respaldo servido desde /public si la CDN no responde (el mismo /+esm guardado). */
export const URL_SWIPER_LOCAL = "/vendor/swiper/swiper-bundle.esm.mjs";

/** El CSS del carrusel viaja aparte (el JS no lo inyecta): mismo orden CDN → local. */
export const URL_SWIPER_CSS_CDN =
  "https://cdn.jsdelivr.net/npm/swiper@11.2.10/swiper-bundle.min.css";
export const URL_SWIPER_CSS_LOCAL = "/vendor/swiper/swiper-bundle.min.css";

const cargador = crearCargadorSwiper([
  { css: URL_SWIPER_CSS_CDN, js: URL_SWIPER_CDN },
  { css: URL_SWIPER_CSS_LOCAL, js: URL_SWIPER_LOCAL },
]);

/** Carga Swiper una sola vez: CDN y, si falla, el fichero local (CSS + módulo). */
export const cargarSwiper = cargador.cargarSwiper;

/** Cancela la promesa pendiente (solo tests: evita estado entre tests). */
export const resetearCargaSwiper = cargador.resetearCargaSwiper;
