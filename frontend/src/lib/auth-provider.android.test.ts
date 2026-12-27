// description: Tests de la adaptación Android de la sesión: conecta el núcleo con los plugins nativos SecureSession y GoogleAuth (Capacitor) y con api-client, usando dobles de ambos.
// context: M-001.3; verifica el contrato con los plugins propios y el serverClientId inyectado en build.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const plugins: Record<string, Record<string, ReturnType<typeof vi.fn>>> = {};
vi.mock("@capacitor/core", () => ({
  registerPlugin: (name: string) => {
    plugins[name] ??= {};
    return plugins[name];
  },
}));

const loginWithPassword = vi.fn();
const registerAuthSession = vi.fn();
vi.mock("./api-client", () => ({
  loginWithPassword: (...args: unknown[]) => loginWithPassword(...args),
  registerAuthSession: (...args: unknown[]) => registerAuthSession(...args),
}));

const USER = {
  id: "manual:a@b.c",
  email: "a@b.c",
  name: "Andrés",
  picture: null,
  bubble_color: "#f5a623",
};

beforeEach(() => {
  vi.resetModules();
  plugins.SecureSession = {
    get: vi.fn().mockResolvedValue({}),
    set: vi.fn().mockResolvedValue(undefined),
    clear: vi.fn().mockResolvedValue(undefined),
  };
  plugins.GoogleAuth = {
    signIn: vi.fn().mockResolvedValue({ idToken: "google-id" }),
  };
  loginWithPassword.mockReset();
  registerAuthSession.mockReset();
  vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "web-client-id.apps.googleusercontent.com");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("proveedor Android con plugins Capacitor", () => {
  it("login por contraseña guarda la sesión con SecureSession y la lee después", async () => {
    let stored: string | null = null;
    plugins.SecureSession.set.mockImplementation(async ({ value }: { value: string }) => {
      stored = value;
    });
    plugins.SecureSession.get.mockImplementation(async () =>
      stored ? { value: stored } : {},
    );
    loginWithPassword.mockResolvedValue({ user: USER, access_token: "jwt-token" });

    const { default: provider } = await import("./auth-provider.android");

    await expect(provider.signInWithPassword("a@b.c", "secreta")).resolves.toEqual({ ok: true });
    expect(loginWithPassword).toHaveBeenCalledWith("a@b.c", "secreta", false);
    expect(plugins.SecureSession.set).toHaveBeenCalledTimes(1);
    const saved = JSON.parse(plugins.SecureSession.set.mock.calls[0][0].value as string) as {
      accessToken: string;
    };
    expect(saved.accessToken).toBe("jwt-token");

    await expect(provider.getToken()).resolves.toBe("jwt-token");
    await provider.signOut();
    expect(plugins.SecureSession.clear).toHaveBeenCalled();
    await expect(provider.getToken()).resolves.toBeNull();
  });

  it("Google pide el id_token a GoogleAuth con el serverClientId del build y lo canja en api-client", async () => {
    registerAuthSession.mockResolvedValue(USER);
    plugins.SecureSession.get.mockResolvedValue({});

    const { default: provider } = await import("./auth-provider.android");

    await expect(provider.signInWithGoogle()).resolves.toEqual({ ok: true });
    expect(plugins.GoogleAuth.signIn).toHaveBeenCalledWith({
      serverClientId: "web-client-id.apps.googleusercontent.com",
    });
    expect(registerAuthSession).toHaveBeenCalledWith("google-id");
    expect(plugins.SecureSession.set).toHaveBeenCalledTimes(1);
  });

  it("sin NEXT_PUBLIC_GOOGLE_CLIENT_ID no llama al plugin de Google", async () => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "");

    const { default: provider } = await import("./auth-provider.android");
    const result = await provider.signInWithGoogle();

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe("auth_not_configured");
    expect(plugins.GoogleAuth.signIn).not.toHaveBeenCalled();
  });
});
