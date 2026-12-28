// description: Núcleo común del cargador de Swiper para el carrusel del panel (B-023): importa un ESM en runtime y su CSS en el orden de fuentes recibido, con una única promesa idempotente y reset para tests.
// context: M-001.4; separa la mecánica de carga de la lista de fuentes. swiper-decor.ts (web) intenta CDN y cae al vendor local; swiper-decor.android.ts solo usa el vendor local para que el APK no haga peticiones a ninguna CDN.

/** Instancia mínima de Swiper que usa MentorDecor. */
export interface SwiperInstancia {
  destroy(deleteStyles?: boolean): void;
}

/** Constructor de Swiper (el bundle completo registra coverflow/autoplay). */
export interface SwiperConstructor {
  new (element: HTMLElement, params: Record<string, unknown>): SwiperInstancia;
}

/** Par CSS + módulo ESM de una fuente de Swiper. */
export interface SwiperFuente {
  css: string;
  js: string;
}

function cargarEstilos(url: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const enlace = document.createElement("link");
    enlace.rel = "stylesheet";
    enlace.href = url;
    enlace.onload = () => resolve();
    enlace.onerror = () => {
      enlace.remove();
      reject(new Error(`No se pudo cargar el CSS de Swiper (${url})`));
    };
    document.head.appendChild(enlace);
  });
}

/** Importa el módulo y saca el constructor (default o Swiper, según el build). */
async function importarSwiper(url: string): Promise<SwiperConstructor> {
  // webpackIgnore/turbopackIgnore: la URL es runtime, no del bundle.
  const modulo = (await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ url)) as {
    Swiper?: SwiperConstructor;
    default?: SwiperConstructor;
  };
  const constructor = modulo.Swiper ?? modulo.default;
  if (!constructor) {
    throw new Error(`Swiper cargó ${url} pero no exportó el constructor`);
  }
  return constructor;
}

/**
 * Crea un cargador que prueba las fuentes en orden: por cada una carga el CSS
 * y luego el módulo; si algo falla pasa a la siguiente. La carga se memoriza
 * (una sola promesa) hasta `resetearCargaSwiper`.
 */
export function crearCargadorSwiper(fuentes: readonly SwiperFuente[]): {
  cargarSwiper(): Promise<SwiperConstructor>;
  resetearCargaSwiper(): void;
} {
  let carga: Promise<SwiperConstructor> | null = null;

  function cargarSwiper(): Promise<SwiperConstructor> {
    carga ??= (async () => {
      if (typeof window === "undefined") {
        throw new Error("cargarSwiper solo corre en el navegador");
      }
      let fallo: unknown = null;
      for (const { css, js } of fuentes) {
        try {
          await cargarEstilos(css);
          return await importarSwiper(js);
        } catch (exc) {
          fallo = exc;
        }
      }
      throw fallo instanceof Error ? fallo : new Error("Swiper no pudo cargarse");
    })();
    return carga;
  }

  function resetearCargaSwiper(): void {
    carga = null;
  }

  return { cargarSwiper, resetearCargaSwiper };
}
