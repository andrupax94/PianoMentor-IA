// description: Tests puros de la traducción de URLs históricas de la web a las páginas query (rewrites) y de la redirección de la ruta antigua de práctica.
// context: M-001.2; sin servidor ni proxy real, se prueba la decisión que aplica proxy.web.ts y que el resto de rutas pasan sin tocar.

import { describe, expect, it } from "vitest";

import { resolveWebLegacyRoute } from "./web-rewrites";

const SESSION_ID = "23252e42-a929-4c04-bde7-df2443758119";

describe("resolveWebLegacyRoute", () => {
  it("reescribe /{uuid} a la portada con ?session=", () => {
    expect(resolveWebLegacyRoute(`/${SESSION_ID}`)).toEqual({
      kind: "rewrite",
      pathname: "/",
      param: "session",
      value: SESSION_ID,
    });
    expect(resolveWebLegacyRoute(`/${SESSION_ID}/`)).toEqual({
      kind: "rewrite",
      pathname: "/",
      param: "session",
      value: SESSION_ID,
    });
  });

  it("redirige /practice/{id} a /{id}", () => {
    expect(resolveWebLegacyRoute("/practice/s-1")).toEqual({
      kind: "redirect",
      pathname: "/s-1",
    });
  });

  it("reescribe /recuperar/{token} a /recuperar con ?token=", () => {
    expect(resolveWebLegacyRoute("/recuperar/tok-123")).toEqual({
      kind: "rewrite",
      pathname: "/recuperar",
      param: "token",
      value: "tok-123",
    });
    expect(resolveWebLegacyRoute("/recuperar/a%2Fb%2Bc")).toEqual({
      kind: "rewrite",
      pathname: "/recuperar",
      param: "token",
      value: "a/b+c",
    });
  });

  it("reescribe /ajustes/{slug} (incluidos slugs con barra) a /ajustes con ?s=", () => {
    expect(resolveWebLegacyRoute("/ajustes/perfil")).toEqual({
      kind: "rewrite",
      pathname: "/ajustes",
      param: "s",
      value: "perfil",
    });
    expect(resolveWebLegacyRoute("/ajustes/admin/piezas/")).toEqual({
      kind: "rewrite",
      pathname: "/ajustes",
      param: "s",
      value: "admin/piezas",
    });
  });

  it("deja pasar sin cambios las rutas actuales y desconocidas", () => {
    for (const pathname of [
      "/",
      "/library",
      "/registro",
      "/documentacion",
      "/legal/privacidad",
      "/recuperar",
      "/recuperar/",
      "/ajustes",
      "/ajustes/",
      "/otra-cosa",
      "/23252e42-a929-4c04-bde7-df244375811",
    ]) {
      expect(resolveWebLegacyRoute(pathname), pathname).toBeNull();
    }
  });
});
