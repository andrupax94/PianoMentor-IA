// description: Tests del proveedor de sesión web: mantiene exactamente el comportamiento de NextAuth (GET /api/auth/session, signIn credentials/Google, signOut y recarga de página).
// context: M-001.3; next-auth/react se sustituye por mocks para comprobar llamadas sin red.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const signInMock = vi.fn();
const signOutMock = vi.fn();
vi.mock("next-auth/react", () => ({
  signIn: (...args: unknown[]) => signInMock(...args),
  signOut: (...args: unknown[]) => signOutMock(...args),
}));

import webAuthProvider from "./auth-provider";

function jsonResponse(body: unknown, ok = true): Response {
  return { ok, json: () => Promise.resolve(body) } as Response;
}

const reload = vi.fn();

beforeEach(() => {
  vi.stubGlobal("window", { location: { reload } });
  vi.stubGlobal("fetch", vi.fn());
  signInMock.mockReset();
  signOutMock.mockReset();
  reload.mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("proveedor web (NextAuth)", () => {
  it("lee /api/auth/session con cache no-store y cabecera Accept", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        user: { id: "u1", name: "Andrés", email: "a@b.c", image: "foto", color: "#111111" },
        accessToken: "id-token",
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(webAuthProvider.readSession()).resolves.toEqual({
      user: {
        id: "u1",
        name: "Andrés",
        email: "a@b.c",
        picture: "foto",
        color: "#111111",
        hasPassword: false,
        googleLinked: false,
        role: "user",
        level: null,
      },
      accessToken: "id-token",
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/auth/session", {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
  });

  it("sesión sin token, no ok o con error de red se normaliza a anónima", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse({ user: { id: "u1", name: "Alguien" }, accessToken: null }),
      ),
    );
    await expect(webAuthProvider.readSession()).resolves.toEqual({
      user: null,
      accessToken: null,
    });

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(null, false)));
    await expect(webAuthProvider.readSession()).resolves.toEqual({
      user: null,
      accessToken: null,
    });

    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("sin red")));
    await expect(webAuthProvider.readSession()).resolves.toEqual({
      user: null,
      accessToken: null,
    });
  });

  it("getToken devuelve el accessToken de la sesión", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse({ user: { id: "u1" }, accessToken: "tk" })),
    );
    await expect(webAuthProvider.getToken()).resolves.toBe("tk");
  });

  it("signInWithPassword usa Credentials con redirect:false y recarga al acertar", async () => {
    signInMock.mockResolvedValue({ ok: true, error: undefined });

    await expect(
      webAuthProvider.signInWithPassword("a@b.c", "secreta"),
    ).resolves.toEqual({ ok: true });

    expect(signInMock).toHaveBeenCalledWith("credentials", {
      email: "a@b.c",
      password: "secreta",
      redirect: false,
    });
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("signInWithPassword devuelve fallo sin recargar si NextAuth responde error", async () => {
    signInMock.mockResolvedValue({ ok: false, error: "CredentialsSignin" });

    await expect(webAuthProvider.signInWithPassword("a@b.c", "mala")).resolves.toEqual({
      ok: false,
    });
    expect(reload).not.toHaveBeenCalled();
  });

  it("signInWithPassword con autologin usa signIn credentials con autologin:1", async () => {
    signInMock.mockResolvedValue({ ok: true });

    await expect(
      webAuthProvider.signInWithPassword("", "", { autologin: true }),
    ).resolves.toEqual({ ok: true });
    expect(signInMock).toHaveBeenCalledWith("credentials", { autologin: "1" });
  });

  it("signInWithGoogle lanza signIn('google') y no falla si NextAuth redirige", async () => {
    signInMock.mockResolvedValue(undefined);
    await expect(webAuthProvider.signInWithGoogle()).resolves.toEqual({ ok: true });
    expect(signInMock).toHaveBeenCalledWith("google");
  });

  it("signOut e invalidate cierran NextAuth y recargan la página", async () => {
    signOutMock.mockResolvedValue(undefined);

    await webAuthProvider.signOut();
    expect(signOutMock).toHaveBeenCalledWith();
    expect(reload).toHaveBeenCalledTimes(1);

    await webAuthProvider.invalidate();
    expect(signOutMock).toHaveBeenCalledWith({ redirect: false });
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it("no emite cambios ni usa caducidad local (la web recarga)", () => {
    expect(webAuthProvider.reloadsOnChange).toBe(true);
    expect(webAuthProvider.usesLocalExpiry).toBe(false);
    const off = webAuthProvider.subscribe(() => undefined);
    expect(typeof off).toBe("function");
    off();
    expect(() => webAuthProvider.reset()).not.toThrow();
  });
});
