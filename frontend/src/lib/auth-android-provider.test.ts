// description: Tests del proveedor de sesión Android con almacén seguro, Google, backend y reloj simulados: login por contraseña, canje de id_token, caducidad del JWT (12 h), logout, invalidación y persistencia.
// context: M-001.3; no toca ni Android ni la red reales. El JWT de prueba se fabrica con base64url.

import { describe, expect, it, vi } from "vitest";

import {
  createAndroidAuthProvider,
  jwtExpiryMs,
  type AndroidAuthDeps,
  type SecureSessionStorage,
  type StoredSession,
} from "./auth-android-provider";
import type { AuthUser } from "./api-client";

const USER: AuthUser = {
  id: "manual:andres@ejemplo.com",
  email: "andres@ejemplo.com",
  name: "Andrés",
  picture: null,
  bubble_color: "#f5a623",
  has_password: true,
  google_linked: false,
};

/** JWT de mentira con claim exp (segundos); no se valida la firma. */
function fakeJwt(expSeconds: number): string {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({ sub: USER.id, exp: expSeconds })).toString("base64url");
  return `${header}.${payload}.firma`;
}

function fakeStorage(initial: string | null = null) {
  let value = initial;
  const storage: SecureSessionStorage = {
    get: vi.fn(async () => value),
    set: vi.fn(async (next: string) => {
      value = next;
    }),
    clear: vi.fn(async () => {
      value = null;
    }),
  };
  return {
    storage,
    current: () => value,
  };
}

function makeDeps(overrides: Partial<AndroidAuthDeps> = {}) {
  const fake = fakeStorage();
  const deps: AndroidAuthDeps = {
    storage: fake.storage,
    google: { signIn: vi.fn().mockResolvedValue({ idToken: "google-id-token" }) },
    googleClientId: "web-client-id.apps.googleusercontent.com",
    loginWithPassword: vi
      .fn()
      .mockResolvedValue({ user: USER, access_token: fakeJwt(1_000_000) }),
    exchangeGoogleIdToken: vi.fn().mockResolvedValue(USER),
    now: () => 1_000,
    ...overrides,
  };
  return { deps, fake };
}

describe("jwtExpiryMs", () => {
  it("lee el claim exp en milisegundos", () => {
    expect(jwtExpiryMs(fakeJwt(1_700_000_000))).toBe(1_700_000_000_000);
  });

  it("devuelve null si el token no es un JWT legible", () => {
    expect(jwtExpiryMs("no-es-un-jwt")).toBeNull();
    expect(jwtExpiryMs("a.b.c")).toBeNull();
    expect(jwtExpiryMs("")).toBeNull();
  });
});

describe("proveedor Android", () => {
  it("arranca anónimo y sin sesión en el almacén", async () => {
    const { deps, fake } = makeDeps();
    const provider = createAndroidAuthProvider(deps);

    await expect(provider.readSession()).resolves.toEqual({ user: null, accessToken: null });
    await expect(provider.getToken()).resolves.toBeNull();
    expect(fake.storage.get).toHaveBeenCalledTimes(1); // caché por visita
    expect(fake.storage.set).not.toHaveBeenCalled();
  });

  it("login por contraseña: llama al backend, cifra la sesión con exp y emite cambio", async () => {
    const { deps, fake } = makeDeps();
    const provider = createAndroidAuthProvider(deps);
    const listener = vi.fn();
    provider.subscribe(listener);

    const result = await provider.signInWithPassword("andres@ejemplo.com", "secreta");

    expect(result).toEqual({ ok: true });
    expect(deps.loginWithPassword).toHaveBeenCalledWith(
      "andres@ejemplo.com",
      "secreta",
      false,
    );
    const stored = JSON.parse(fake.current() ?? "{}") as StoredSession;
    expect(stored.accessToken).toBe(fakeJwt(1_000_000));
    expect(stored.expiresAt).toBe(1_000_000_000);
    expect(stored.user).toEqual({
      id: USER.id,
      name: USER.name,
      email: USER.email,
      picture: null,
      color: USER.bubble_color,
      hasPassword: true,
      googleLinked: false,
      role: "user",
      level: null,
    });

    const session = await provider.readSession();
    expect(session).toEqual({
      user: {
        id: USER.id,
        name: USER.name,
        email: USER.email,
        picture: null,
        color: USER.bubble_color,
        hasPassword: true,
        googleLinked: false,
        role: "user",
        level: null,
      },
      accessToken: fakeJwt(1_000_000),
    });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener.mock.calls[0][0]).toEqual(session);
    expect(provider.reloadsOnChange).toBe(false);
    expect(provider.usesLocalExpiry).toBe(true);
  });

  it("login fallido devuelve código y mensaje del backend sin guardar sesión", async () => {
    const { deps, fake } = makeDeps({
      loginWithPassword: vi.fn().mockRejectedValue({
        code: "auth_invalid_credentials",
        message: "No existe esta combinación de usuario y contraseña.",
      }),
    });
    const provider = createAndroidAuthProvider(deps);

    await expect(provider.signInWithPassword("a@b.c", "mala")).resolves.toEqual({
      ok: false,
      code: "auth_invalid_credentials",
      message: "No existe esta combinación de usuario y contraseña.",
    });
    expect(fake.storage.set).not.toHaveBeenCalled();
    await expect(provider.readSession()).resolves.toEqual({ user: null, accessToken: null });
  });

  it("login con error sin mensaje usa el mensaje genérico", async () => {
    const { deps } = makeDeps({
      loginWithPassword: vi.fn().mockRejectedValue(new Error("boom")),
    });
    const provider = createAndroidAuthProvider(deps);

    await expect(provider.signInWithPassword("a@b.c", "x")).resolves.toMatchObject({
      ok: false,
      message: "No se pudo iniciar sesión. Inténtalo de nuevo.",
    });
  });

  it("si el almacén seguro falla al guardar devuelve storage_error y no deja sesión", async () => {
    const { deps, fake } = makeDeps();
    (fake.storage.set as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error("keystore"));
    const provider = createAndroidAuthProvider(deps);

    const result = await provider.signInWithPassword("a@b.c", "secreta");

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe("storage_error");
    await expect(provider.getToken()).resolves.toBeNull();
  });

  it("Google: pide id_token con el serverClientId, lo canja y guarda el id_token como Bearer", async () => {
    const idToken = fakeJwt(2_000_000);
    const { deps, fake } = makeDeps({
      google: { signIn: vi.fn().mockResolvedValue({ idToken }) },
    });
    const provider = createAndroidAuthProvider(deps);

    const result = await provider.signInWithGoogle();

    expect(result).toEqual({ ok: true });
    expect(deps.google.signIn).toHaveBeenCalledWith(
      "web-client-id.apps.googleusercontent.com",
    );
    expect(deps.exchangeGoogleIdToken).toHaveBeenCalledWith(idToken);
    const stored = JSON.parse(fake.current() ?? "{}") as StoredSession;
    expect(stored.accessToken).toBe(idToken);
    expect(stored.expiresAt).toBe(2_000_000_000);
    await expect(provider.getToken()).resolves.toBe(idToken);
  });

  it("Google sin cliente configurado no abre el selector y devuelve auth_not_configured", async () => {
    const { deps } = makeDeps({ googleClientId: "   " });
    const provider = createAndroidAuthProvider(deps);

    const result = await provider.signInWithGoogle();

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("auth_not_configured");
      expect(result.message).toContain("no está configurado");
    }
    expect(deps.google.signIn).not.toHaveBeenCalled();
  });

  it("Google cancelado se traduce a code cancelled", async () => {
    const { deps } = makeDeps({
      google: {
        signIn: vi.fn().mockRejectedValue({ code: "cancelled", message: "cancelado" }),
      },
    });
    const provider = createAndroidAuthProvider(deps);

    await expect(provider.signInWithGoogle()).resolves.toEqual({
      ok: false,
      code: "cancelled",
    });
  });

  it("Google sin cuentas en el dispositivo muestra mensaje específico", async () => {
    const { deps } = makeDeps({
      google: {
        signIn: vi
          .fn()
          .mockRejectedValue({ code: "no_credentials", message: "sin cuentas" }),
      },
    });
    const provider = createAndroidAuthProvider(deps);

    const result = await provider.signInWithGoogle();
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("no_credentials");
      expect(result.message).toContain("No hay cuentas de Google");
    }
  });

  it("canje del id_token rechazado por el backend devuelve el error sin guardar", async () => {
    const { deps, fake } = makeDeps({
      exchangeGoogleIdToken: vi.fn().mockRejectedValue({
        code: "auth_invalid_token",
        message: "Token de Google no válido",
      }),
    });
    const provider = createAndroidAuthProvider(deps);

    await expect(provider.signInWithGoogle()).resolves.toMatchObject({
      ok: false,
      code: "auth_invalid_token",
    });
    expect(fake.storage.set).not.toHaveBeenCalled();
  });

  it("limpia una sesión guardada corrupta y arranca anónimo", async () => {
    const { deps, fake } = makeDeps();
    (fake.storage.get as ReturnType<typeof vi.fn>).mockResolvedValueOnce("{no-json");
    const provider = createAndroidAuthProvider(deps);

    await expect(provider.readSession()).resolves.toEqual({ user: null, accessToken: null });
    expect(fake.storage.clear).toHaveBeenCalledTimes(1);
  });

  it("descarta y limpia una sesión guardada con exp pasada, y avisa de la caducidad", async () => {
    const expired: StoredSession = {
      user: { id: USER.id, name: USER.name, email: USER.email, picture: null, color: null },
      accessToken: fakeJwt(1),
      expiresAt: 5_000,
    };
    const { deps, fake } = makeDeps({ now: () => 10_000 });
    (fake.storage.get as ReturnType<typeof vi.fn>).mockResolvedValueOnce(JSON.stringify(expired));
    const onExpired = vi.fn();
    const provider = createAndroidAuthProvider({ ...deps, onExpired });

    await expect(provider.readSession()).resolves.toEqual({ user: null, accessToken: null });
    expect(fake.storage.clear).toHaveBeenCalledTimes(1);
    expect(onExpired).toHaveBeenCalledTimes(1);
  });

  it("al pasar las 12 h (exp del JWT) getToken limpia la sesión y pide login", async () => {
    let clock = 1_000;
    const { deps, fake } = makeDeps({
      now: () => clock,
      loginWithPassword: vi.fn().mockResolvedValue({
        user: USER,
        access_token: fakeJwt(10), // exp = 10 000 ms
      }),
    });
    const onExpired = vi.fn();
    const provider = createAndroidAuthProvider({ ...deps, onExpired });

    await provider.signInWithPassword("a@b.c", "secreta");
    clock = 9_999;
    await expect(provider.getToken()).resolves.toBeTruthy();
    expect(onExpired).not.toHaveBeenCalled();

    clock = 10_001;
    await expect(provider.getToken()).resolves.toBeNull();
    expect(onExpired).toHaveBeenCalledTimes(1);
    expect(fake.storage.clear).toHaveBeenCalled();
  });

  it("emite sesión anónima una sola vez al invalidar y limpia el almacén", async () => {
    const { deps, fake } = makeDeps();
    const provider = createAndroidAuthProvider(deps);
    const listener = vi.fn();
    provider.subscribe(listener);
    await provider.signInWithPassword("a@b.c", "secreta");
    listener.mockClear();

    await provider.invalidate();

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener.mock.calls[0][0]).toEqual({ user: null, accessToken: null });
    expect(fake.current()).toBeNull();
  });

  it("signOut limpia el almacén y emite sesión anónima", async () => {
    const { deps, fake } = makeDeps();
    const provider = createAndroidAuthProvider(deps);
    const listener = vi.fn();
    provider.subscribe(listener);
    await provider.signInWithPassword("a@b.c", "secreta");
    listener.mockClear();

    await provider.signOut();

    expect(fake.current()).toBeNull();
    expect(listener).toHaveBeenCalledWith({ user: null, accessToken: null });
    await expect(provider.getToken()).resolves.toBeNull();
  });

  it("reset vuelve a leer el almacén y unsubscribe deja de escuchar", async () => {
    const { deps, fake } = makeDeps();
    const provider = createAndroidAuthProvider(deps);
    const listener = vi.fn();
    const off = provider.subscribe(listener);

    await provider.readSession();
    (fake.storage.get as ReturnType<typeof vi.fn>).mockClear();
    provider.reset();
    await provider.readSession();
    expect(fake.storage.get).toHaveBeenCalledTimes(1);

    off();
    await provider.signOut();
    expect(listener).not.toHaveBeenCalled();
  });

  it("un suscriptor que lanza no impide avisar al resto", async () => {
    const { deps } = makeDeps();
    const provider = createAndroidAuthProvider(deps);
    const healthy = vi.fn();
    provider.subscribe(() => {
      throw new Error("roto");
    });
    provider.subscribe(healthy);

    await provider.signOut();

    expect(healthy).toHaveBeenCalledTimes(1);
  });
});
