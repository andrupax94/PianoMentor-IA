// description: Tests del cargador de Swiper (B-023): las dos fuentes (CDN jsDelivr /+esm y respaldo local) y el CSS en el mismo orden, y el reset de la promesa única.
// context: El cargador solo corre en el navegador (no se ejecuta en la suite): se fijan las constantes y el reset de la promesa única.

import { describe, expect, it } from "vitest";

import {
  URL_SWIPER_CDN,
  URL_SWIPER_CSS_CDN,
  URL_SWIPER_CSS_LOCAL,
  URL_SWIPER_LOCAL,
  resetearCargaSwiper,
} from "./swiper-decor";

describe("fuentes de Swiper", () => {
  it("la CDN es jsDelivr autocontenida y el respaldo vive en /vendor del propio deploy", () => {
    expect(URL_SWIPER_CDN).toMatch(/^https:\/\/cdn\.jsdelivr\.net\/npm\/swiper@.*\/\+esm$/);
    expect(URL_SWIPER_LOCAL).toBe("/vendor/swiper/swiper-bundle.esm.mjs");
  });

  it("el CSS viaja en el mismo orden: CDN primero, local de respaldo", () => {
    expect(URL_SWIPER_CSS_CDN).toMatch(/^https:\/\/cdn\.jsdelivr\.net\/npm\/swiper@.*\.css$/);
    expect(URL_SWIPER_CSS_LOCAL).toBe("/vendor/swiper/swiper-bundle.min.css");
  });
});

describe("resetearCargaSwiper", () => {
  it("es seguro llamarlo en cualquier momento", () => {
    expect(() => resetearCargaSwiper()).not.toThrow();
  });
});
