// description: Tests del registro de token de api-client: respaldo web /api/auth/session con caché, proveedor registrado, aviso de 401 solo en endpoints autenticados (no en reset-password) y cabecera Bearer en llamadas con sesión.
// context: M-001.3; valida la conexión api-client ↔ auth-session sin importar la fachada real.

import { afterEach, describe, expect, it, vi } from "vitest";

import { getPieceNotes, resetPassword, resetSessionAccessToken } from "./api-client";
import {
  getAccessToken,
  notifyAuthInvalid,
  registerAuthTokenSource,
  resetAuthTokenCache,
} from "./auth-token";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  registerAuthTokenSource(null);
  resetSessionAccessToken();
  vi.unstubAllGlobals();
});

describe("auth-token", () => {
  it("sin proveedor lee /api/auth/session una vez y cachea el token", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ accessToken: "web-token" }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getAccessToken()).resolves.toBe("web-token");
    await expect(getAccessToken()).resolves.toBe("web-token");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith("/api/auth/session", {
      headers: { Accept: "application/json" },
    });

    resetAuthTokenCache();
    await getAccessToken();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("sin proveedor y sin token devuelve null aunque la sesión no sea ok", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false } as Response));
    await expect(getAccessToken()).resolves.toBeNull();
  });

  it("con proveedor registrado usa su token y su invalidación", async () => {
    const source = {
      getToken: vi.fn().mockResolvedValue("nativo"),
      invalidate: vi.fn(),
    };
    registerAuthTokenSource(source);

    await expect(getAccessToken()).resolves.toBe("nativo");
    notifyAuthInvalid();

    expect(source.getToken).toHaveBeenCalledTimes(1);
    expect(source.invalidate).toHaveBeenCalledTimes(1);
  });

  it("getPieceNotes envía el Bearer del proveedor y un 401 auth_invalid_token invalida la sesión", async () => {
    const source = {
      getToken: vi.fn().mockResolvedValue("token-caducado"),
      invalidate: vi.fn(),
    };
    registerAuthTokenSource(source);
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        jsonResponse(
          { detail: { code: "auth_invalid_token", message: "Token caducado" } },
          401,
        ),
      );
    vi.stubGlobal("fetch", fetchMock);

    await expect(getPieceNotes("pieza-1")).rejects.toMatchObject({
      code: "auth_invalid_token",
      status: 401,
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/api/v1/pieces/pieza-1/notes");
    expect((init.headers as Record<string, string>).Authorization).toBe(
      "Bearer token-caducado",
    );
    expect(source.invalidate).toHaveBeenCalledTimes(1);
  });

  it("un auth_invalid_token en reset-password no invalida la sesión actual", async () => {
    const source = {
      getToken: vi.fn().mockResolvedValue("token"),
      invalidate: vi.fn(),
    };
    registerAuthTokenSource(source);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(
          { detail: { code: "auth_invalid_token", message: "Enlace caducado" } },
          400,
        ),
      ),
    );

    await expect(resetPassword({ token: "malo", password: "12345678" })).rejects.toMatchObject({
      code: "auth_invalid_token",
    });
    expect(source.invalidate).not.toHaveBeenCalled();
  });

  it("un auth_invalid_credentials en login no invalida la sesión", async () => {
    const source = {
      getToken: vi.fn().mockResolvedValue("token"),
      invalidate: vi.fn(),
    };
    registerAuthTokenSource(source);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(
          { detail: { code: "auth_invalid_credentials", message: "mal" } },
          401,
        ),
      ),
    );

    const { loginWithPassword } = await import("./api-client");
    await expect(loginWithPassword("a@b.c", "x")).rejects.toMatchObject({
      code: "auth_invalid_credentials",
    });
    expect(source.invalidate).not.toHaveBeenCalled();
  });
});
