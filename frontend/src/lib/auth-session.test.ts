// description: Tests de la consulta de sesión cliente: con token e identidad responde true, sin token o con error responde false, y la promesa se comparte una sola vez por visita.
// context: U-009.2; MainNav oculta «Opciones» hasta confirmar sesión. Sin DOM: fetch simulado con vi.stubGlobal.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { fetchAuthSession, fetchSignedIn, resetSignedIn } from "./auth-session";

/** Respuesta mínima con la forma que consume auth-session. */
function jsonResponse(body: unknown): Response {
  return {
    ok: true,
    json: () => Promise.resolve(body),
  } as Response;
}

describe("fetchSignedIn", () => {
  beforeEach(() => {
    resetSignedIn();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("responde true con identidad y token, como la cabecera", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        user: { id: "google-sub-123", name: "Práctica", email: "practica@gmail.com" },
        accessToken: "id_token_de_google",
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchSignedIn()).resolves.toBe(true);
    expect(fetchMock).toHaveBeenCalledWith("/api/auth/session", {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
  });

  it("responde false si la sesión no trae token (login no completado)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse({ user: { name: "Alguien", email: "alguien@gmail.com" }, accessToken: null }),
      ),
    );

    await expect(fetchSignedIn()).resolves.toBe(false);
  });

  it("responde false si la petición falla", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("sin red")));

    await expect(fetchSignedIn()).resolves.toBe(false);
  });

  it("responde false si /api/auth/session no es ok", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false } as Response));

    await expect(fetchSignedIn()).resolves.toBe(false);
  });

  it("comparte una única petición por visita", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ user: { id: "u1" }, accessToken: "token" }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await Promise.all([fetchSignedIn(), fetchSignedIn()]);
    await fetchSignedIn();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    // Tras reset (recarga) vuelve a preguntar.
    resetSignedIn();
    await fetchSignedIn();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("fetchAuthSession normaliza identidad y color con el mismo criterio", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse({
          user: {
            id: "u1",
            name: "Andrés",
            email: "andres@ejemplo.com",
            image: "https://ejemplo/foto.png",
            color: "#42be2c",
          },
          accessToken: "token",
        }),
      ),
    );

    await expect(fetchAuthSession()).resolves.toEqual({
      user: {
        id: "u1",
        name: "Andrés",
        email: "andres@ejemplo.com",
        picture: "https://ejemplo/foto.png",
        color: "#42be2c",
        hasPassword: false,
        googleLinked: false,
        role: "user",
        level: null,
      },
      accessToken: "token",
    });
  });

  it("fetchAuthSession comparte la petición y fetchSignedIn usa la misma caché", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ user: { id: "u1" }, accessToken: "token" }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await Promise.all([fetchAuthSession(), fetchSignedIn()]);
    await fetchAuthSession();

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
