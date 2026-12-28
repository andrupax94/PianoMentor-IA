// description: Cargador de Swiper del build Android (M-001.4): SOLO el bundle y el CSS empaquetados en /vendor/swiper, sin CDN ni peticiones externas.
// context: next.config.ts resuelve ./swiper-decor a este fichero en APP_TARGET=android (antes que .ts). Comparte la mecánica con swiper-decor-core.ts; el único consumidor es MentorDecor, que solo se monta sin sesión.

import { crearCargadorSwiper } from "./swiper-decor-core";

export type { SwiperConstructor, SwiperInstancia } from "./swiper-decor-core";

/** Bundle completo de Swiper servido desde /public (sin CDN en el APK). */
export const URL_SWIPER_LOCAL = "/vendor/swiper/swiper-bundle.esm.mjs";

/** CSS del carrusel empaquetado en /public. */
export const URL_SWIPER_CSS_LOCAL = "/vendor/swiper/swiper-bundle.min.css";

const cargador = crearCargadorSwiper([
  { css: URL_SWIPER_CSS_LOCAL, js: URL_SWIPER_LOCAL },
]);

/** Carga Swiper una sola vez desde el vendor local. */
export const cargarSwiper = cargador.cargarSwiper;

/** Cancela la promesa pendiente (solo tests: evita estado entre tests). */
export const resetearCargaSwiper = cargador.resetearCargaSwiper;
