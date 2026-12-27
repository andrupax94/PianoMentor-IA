// description: Tests puros de los helpers de rutas web/Android: construcción de URLs y lectura de parámetros (sesión, recuperación y ajustes).
// context: M-001.2; sin DOM ni hooks de Next, se prueba la capa pura que usan las rutas estáticas de la app y las páginas web.

import { describe, expect, it } from "vitest";

import {
  homeRoute,
  isSessionLocation,
  resetPasswordRoute,
  resetTokenFromLocation,
  sessionIdFromLocation,
  sessionRoute,
  settingsRoute,
  settingsSlugFromLocation,
} from "./app-routes";

const SESSION_ID = "23252e42-a929-4c04-bde7-df2443758119";

describe("sessionRoute / sessionIdFromLocation", () => {
  it("construye la ruta con path en web y con query en Android", () => {
    expect(sessionRoute(SESSION_ID, "web")).toBe(`/${SESSION_ID}`);
    expect(sessionRoute(SESSION_ID, "android")).toBe(`/?session=${SESSION_ID}`);
  });

  it("lee la sesión del path en la web (con o sin barra final)", () => {
    expect(
      sessionIdFromLocation({ pathname: `/${SESSION_ID}`, search: "" }, "web"),
    ).toBe(SESSION_ID);
    expect(
      sessionIdFromLocation({ pathname: `/${SESSION_ID}/`, search: "" }, "web"),
    ).toBe(SESSION_ID);
  });

  it("acepta el query de la app también en la web", () => {
    expect(
      sessionIdFromLocation(
        { pathname: "/", search: `?session=${SESSION_ID}` },
        "web",
      ),
    ).toBe(SESSION_ID);
  });

  it("en Android solo mira el query, aunque el pathname parezca un UUID", () => {
    expect(
      sessionIdFromLocation(
        { pathname: "/", search: `?session=${SESSION_ID}` },
        "android",
      ),
    ).toBe(SESSION_ID);
    expect(
      sessionIdFromLocation({ pathname: `/${SESSION_ID}`, search: "" }, "android"),
    ).toBeNull();
  });

  it("no confunde rutas normales con sesiones", () => {
    for (const pathname of ["/", "/library", "/ajustes", "/practice/s-1", "/documentacion"]) {
      expect(sessionIdFromLocation({ pathname, search: "" }, "web"), pathname).toBeNull();
      expect(sessionIdFromLocation({ pathname, search: "" }, "android"), pathname).toBeNull();
    }
  });

  it("isSessionLocation refleja las dos formas", () => {
    expect(isSessionLocation({ pathname: `/${SESSION_ID}`, search: "" }, "web")).toBe(true);
    expect(isSessionLocation({ pathname: "/", search: `?session=${SESSION_ID}` }, "android")).toBe(true);
    expect(isSessionLocation({ pathname: "/", search: "" }, "android")).toBe(false);
  });
});

describe("resetPasswordRoute / resetTokenFromLocation", () => {
  it("construye la ruta con path en web y con query en Android", () => {
    expect(resetPasswordRoute("tok-123", "web")).toBe("/recuperar/tok-123");
    expect(resetPasswordRoute("tok-123", "android")).toBe("/recuperar?token=tok-123");
  });

  it("escapa caracteres especiales del token", () => {
    expect(resetPasswordRoute("a/b+c", "web")).toBe("/recuperar/a%2Fb%2Bc");
    expect(resetPasswordRoute("a/b+c", "android")).toBe("/recuperar?token=a%2Fb%2Bc");
    expect(
      resetTokenFromLocation(
        { pathname: "/recuperar/a%2Fb%2Bc", search: "" },
        "web",
      ),
    ).toBe("a/b+c");
    expect(
      resetTokenFromLocation(
        { pathname: "/recuperar", search: "?token=a%2Fb%2Bc" },
        "android",
      ),
    ).toBe("a/b+c");
  });

  it("lee el token del path en la web y del query en Android", () => {
    expect(resetTokenFromLocation({ pathname: "/recuperar/tok-123", search: "" }, "web")).toBe("tok-123");
    expect(resetTokenFromLocation({ pathname: "/recuperar", search: "?token=tok-123" }, "android")).toBe("tok-123");
  });

  it("sin token no inventa nada", () => {
    expect(resetTokenFromLocation({ pathname: "/recuperar", search: "" }, "web")).toBeNull();
    expect(resetTokenFromLocation({ pathname: "/recuperar", search: "" }, "android")).toBeNull();
    expect(resetTokenFromLocation({ pathname: "/recuperar/x", search: "" }, "android")).toBeNull();
  });

  it("la web acepta también el query de la app", () => {
    expect(
      resetTokenFromLocation({ pathname: "/recuperar", search: "?token=tok-9" }, "web"),
    ).toBe("tok-9");
  });
});

describe("settingsRoute / settingsSlugFromLocation", () => {
  it("construye la ruta con path en web y con query en Android", () => {
    expect(settingsRoute("cuenta", "web")).toBe("/ajustes/cuenta");
    expect(settingsRoute("admin/piezas", "web")).toBe("/ajustes/admin/piezas");
    expect(settingsRoute("cuenta", "android")).toBe("/ajustes?s=cuenta");
    expect(settingsRoute("admin/piezas", "android")).toBe("/ajustes?s=admin%2Fpiezas");
  });

  it("lee el slug del path en la web (también con barra interna y barra final)", () => {
    expect(settingsSlugFromLocation({ pathname: "/ajustes/perfil", search: "" }, "web")).toBe("perfil");
    expect(settingsSlugFromLocation({ pathname: "/ajustes/admin/piezas/", search: "" }, "web")).toBe("admin/piezas");
    expect(settingsSlugFromLocation({ pathname: "/ajustes", search: "" }, "web")).toBeNull();
    expect(settingsSlugFromLocation({ pathname: "/ajustes/", search: "" }, "web")).toBeNull();
  });

  it("lee el slug del query en Android y decodifica la barra", () => {
    expect(
      settingsSlugFromLocation({ pathname: "/ajustes", search: "?s=perfil" }, "android"),
    ).toBe("perfil");
    expect(
      settingsSlugFromLocation({ pathname: "/ajustes", search: "?s=admin%2Fpiezas" }, "android"),
    ).toBe("admin/piezas");
    expect(settingsSlugFromLocation({ pathname: "/ajustes", search: "" }, "android")).toBeNull();
  });

  it("en Android ignora el path y en la web acepta el query como compatibilidad", () => {
    expect(
      settingsSlugFromLocation({ pathname: "/ajustes/perfil", search: "" }, "android"),
    ).toBeNull();
    expect(
      settingsSlugFromLocation({ pathname: "/ajustes", search: "?s=perfil" }, "web"),
    ).toBe("perfil");
  });

  it("homeRoute es la portada en ambos targets", () => {
    expect(homeRoute()).toBe("/");
  });
});
