// description: Tests de la señal de apertura de login: dispara piano-mentor:open-login y recuerda la petición pendiente hasta que la cabecera la consume.
// context: M-001.3; cubre la caducidad local del JWT y el 401 cuando la cabecera aún no estaba montada.

import { afterEach, describe, expect, it, vi } from "vitest";

import { consumeLoginRequest, requestLogin } from "./auth-events";

afterEach(() => {
  consumeLoginRequest();
  vi.unstubAllGlobals();
});

describe("auth-events", () => {
  it("dispara piano-mentor:open-login y deja la petición pendiente hasta consumirla", () => {
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", { dispatchEvent });

    requestLogin();

    expect(dispatchEvent).toHaveBeenCalledTimes(1);
    expect((dispatchEvent.mock.calls[0][0] as Event).type).toBe("piano-mentor:open-login");
    expect(consumeLoginRequest()).toBe(true);
    expect(consumeLoginRequest()).toBe(false);
  });

  it("sin window no falla y sigue recordando la petición", () => {
    requestLogin();
    expect(consumeLoginRequest()).toBe(true);
  });
});
