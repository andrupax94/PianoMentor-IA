// description: Tests del cargador de Swiper del build Android (M-001.4): solo vendor local, sin CDN, y reset seguro.
// context: El build Android resuelve ./swiper-decor a .android.ts; este test fija que no expone fuentes externas ni URLs de CDN.

import { describe, expect, it } from "vitest";

import {
  URL_SWIPER_CSS_LOCAL,
  URL_SWIPER_LOCAL,
  resetearCargaSwiper,
} from "./swiper-decor.android";

describe("Swiper en Android (M-001.4)", () => {
  it("usa el bundle y el CSS empaquetados en /vendor", () => {
    expect(URL_SWIPER_LOCAL).toBe("/vendor/swiper/swiper-bundle.esm.mjs");
    expect(URL_SWIPER_CSS_LOCAL).toBe("/vendor/swiper/swiper-bundle.min.css");
  });

  it("no expone constantes de CDN en el módulo Android", async () => {
    const modulo = await import("./swiper-decor.android");
    expect(modulo).not.toHaveProperty("URL_SWIPER_CDN");
    expect(modulo).not.toHaveProperty("URL_SWIPER_CSS_CDN");
  });

  it("resetear la carga es seguro en cualquier momento", () => {
    expect(() => resetearCargaSwiper()).not.toThrow();
  });
});
