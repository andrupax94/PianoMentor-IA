// description: Tests de la fachada común de sesión con un proveedor simulado: caché por visita, getToken, suscripción, login/logout e invalidación deduplicada con apertura del modal de login.
// context: M-001.3; cubre la lógica de auth-client.ts sin DOM ni NextAuth/Capacitor.

import { afterEach, describe, expect, it, vi } from "vitest";

import { createAuthSessionClient } from "./auth-client";
import {
  ANONYMOUS_SESSION,
  type AuthProvider,
  type AuthSessionInfo,
  type SignInOptions,
  type SignInResult,
} from "./auth-provider.types";

const USER = {
  id: "u1",
  name: "Andrés",
  email: "andres@ejemplo.com",
  picture: null,
  color: "#42be2c",
  hasPassword: true,
  googleLinked: false,
  role: "user" as const,
  level: null,
};

function makeProvider(overrides: Partial<AuthProvider> = {}): AuthProvider {
  return {
    readSession: vi.fn().mockResolvedValue({ user: USER, accessToken: "token-1" }),
    getToken: vi.fn().mockResolvedValue("token-local"),
    signInWithPassword: vi.fn().mockResolvedValue({ ok: true }),
    signInWithGoogle: vi.fn().mockResolvedValue({ ok: true }),
    signOut: vi.fn().mockResolvedValue(undefined),
    invalidate: vi.fn().mockResolvedValue(undefined),
    reset: vi.fn(),
    subscribe: vi.fn().mockReturnValue(() => undefined),
    reloadsOnChange: true,
    usesLocalExpiry: false,
    ...overrides,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("createAuthSessionClient", () => {
  it("comparte una sola lectura por visita entre getSession, fetchAuthSession y fetchSignedIn", async () => {
    const provider = makeProvider();
    const client = createAuthSessionClient(provider);

    const [session, same, signed] = await Promise.all([
      client.getSession(),
      client.fetchAuthSession(),
      client.fetchSignedIn(),
    ]);

    expect(session).toEqual({ user: USER, accessToken: "token-1" });
    expect(same).toEqual(session);
    expect(signed).toBe(true);
    expect(provider.readSession).toHaveBeenCalledTimes(1);
  });

  it("devuelve anónima si el proveedor falla leyendo la sesión", async () => {
    const provider = makeProvider({
      readSession: vi.fn().mockRejectedValue(new Error("sin red")),
    });
    const client = createAuthSessionClient(provider);

    await expect(client.getSession()).resolves.toEqual(ANONYMOUS_SESSION);
    await expect(client.fetchSignedIn()).resolves.toBe(false);
  });

  it("getToken reutiliza la caché si el proveedor no tiene caducidad local", async () => {
    const provider = makeProvider({ usesLocalExpiry: false });
    const client = createAuthSessionClient(provider);

    await expect(client.getToken()).resolves.toBe("token-1");
    await expect(client.getToken()).resolves.toBe("token-1");
    expect(provider.readSession).toHaveBeenCalledTimes(1);
    expect(provider.getToken).not.toHaveBeenCalled();
  });

  it("getToken consulta al proveedor en cada llamada si tiene caducidad local (Android)", async () => {
    const provider = makeProvider({ usesLocalExpiry: true });
    const client = createAuthSessionClient(provider);

    await expect(client.getToken()).resolves.toBe("token-local");
    await expect(client.getToken()).resolves.toBe("token-local");
    expect(provider.getToken).toHaveBeenCalledTimes(2);
    expect(provider.readSession).not.toHaveBeenCalled();
  });

  it("resetSignedIn vuelca la caché y avisa al proveedor", async () => {
    const provider = makeProvider();
    const client = createAuthSessionClient(provider);

    await client.getSession();
    client.resetSignedIn();
    await client.getSession();

    expect(provider.reset).toHaveBeenCalledTimes(1);
    expect(provider.readSession).toHaveBeenCalledTimes(2);
  });

  it("signInWithPassword correcto invalida la caché y notifica por getSession", async () => {
    const provider = makeProvider();
    const client = createAuthSessionClient(provider);

    await client.getSession();
    const result = await client.signInWithPassword("a@b.c", "secreta");
    expect(result).toEqual({ ok: true });
    expect(provider.signInWithPassword).toHaveBeenCalledWith("a@b.c", "secreta", undefined);

    await client.getSession();
    expect(provider.readSession).toHaveBeenCalledTimes(2);
  });

  it("signInWithPassword fallido conserva la caché y devuelve el error", async () => {
    const failure: SignInResult = {
      ok: false,
      code: "auth_invalid_credentials",
      message: "mal",
    };
    const provider = makeProvider({
      signInWithPassword: vi.fn().mockResolvedValue(failure),
    });
    const client = createAuthSessionClient(provider);

    await client.getSession();
    await expect(client.signInWithPassword("a@b.c", "mala")).resolves.toEqual(failure);
    await client.getSession();
    expect(provider.readSession).toHaveBeenCalledTimes(1);
  });

  it("signInWithPassword reenvía las opciones de autologin", async () => {
    const provider = makeProvider();
    const client = createAuthSessionClient(provider);
    const options: SignInOptions = { autologin: true };

    await client.signInWithPassword("", "", options);

    expect(provider.signInWithPassword).toHaveBeenCalledWith("", "", options);
  });

  it("subscribeAuthSession actualiza la caché y escucha los cambios del proveedor", async () => {
    const emitter: { emit: ((session: AuthSessionInfo) => void) | null } = { emit: null };
    const unsubscribe = vi.fn();
    const provider = makeProvider({
      subscribe: vi.fn((listener) => {
        emitter.emit = listener;
        return unsubscribe;
      }),
    });
    const client = createAuthSessionClient(provider);
    const listener = vi.fn();

    const off = client.subscribeAuthSession(listener);
    const next = { user: USER, accessToken: "token-2" };
    emitter.emit?.(next);

    expect(listener).toHaveBeenCalledWith(next);
    await expect(client.getSession()).resolves.toEqual(next);
    expect(provider.readSession).not.toHaveBeenCalled();

    off();
    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  it("signOut deja la sesión en anónima", async () => {
    const provider = makeProvider();
    const client = createAuthSessionClient(provider);
    await client.signOut();

    expect(provider.signOut).toHaveBeenCalledTimes(1);
    await expect(client.getSession()).resolves.toEqual(ANONYMOUS_SESSION);
  });

  it("invalidateSession deduplica avisos concurrentes y pide login si no recarga (Android)", async () => {
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", { dispatchEvent });
    const gate: { resolve: (() => void) | null } = { resolve: null };
    const provider = makeProvider({
      reloadsOnChange: false,
      invalidate: vi.fn(
        () =>
          new Promise<void>((resolve) => {
            gate.resolve = resolve;
          }),
      ),
    });
    const client = createAuthSessionClient(provider);

    const first = client.invalidateSession();
    const second = client.invalidateSession();
    expect(provider.invalidate).toHaveBeenCalledTimes(1);

    gate.resolve?.();
    await Promise.all([first, second]);

    await expect(client.getSession()).resolves.toEqual(ANONYMOUS_SESSION);
    expect(dispatchEvent).toHaveBeenCalledTimes(1);
    expect((dispatchEvent.mock.calls[0][0] as Event).type).toBe("piano-mentor:open-login");
  });

  it("en web (recarga al cambiar) la invalidación no abre el modal por evento", async () => {
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", { dispatchEvent });
    const provider = makeProvider({ reloadsOnChange: true });
    const client = createAuthSessionClient(provider);

    await client.invalidateSession();

    expect(provider.invalidate).toHaveBeenCalledTimes(1);
    expect(dispatchEvent).not.toHaveBeenCalled();
  });
});
