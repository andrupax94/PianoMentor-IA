// description: Tests del canal de comandos del agente y del despacho de client_action, incluidas las respuestas a la oferta del mentor (B-032.7) y point_at (destino del catálogo, modo, texto congelado y destino inexistente).
// context: Criterio de B-012.8 bloque C y B-032.7; el navegador ejecuta las órdenes y el backend no toca el reloj. Sin DOM: los efectos llegan inyectados y se comprueban como fakes.

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  executeClientAction,
  fetchPieceInfo,
  publishAgentCommand,
  subscribeAgentCommand,
  type AgentActionDeps,
  type AgentCommand,
  type AgentTransportCommand,
} from "./agent-commands";
import type { AgentClientAction } from "./api-client";

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Dependencias de despacho con fakes; `overrides` cambia solo lo que interesa. */
function makeDeps(overrides: Partial<AgentActionDeps> = {}): AgentActionDeps {
  return {
    publishPiece: vi.fn(),
    publishCommand: vi.fn(),
    createPracticeSession: vi.fn(async () => ({ id: "s1" })),
    navigate: vi.fn(),
    resolvePiece: vi.fn(async () => ({
      title: "Minueto en Sol",
      cover: "/assets/covers/bach.jpg",
      composer: "Johann Sebastian Bach",
    })),
    chooseOffer: vi.fn(),
    showMeasure: vi.fn(),
    pointAt: vi.fn(() => true),
    ...overrides,
  };
}

/** Acción de cliente tal y como la devuelve el backend. */
function action(name: string, args: Record<string, unknown> = {}): AgentClientAction {
  return { name, arguments: args };
}

describe("canal de comandos", () => {
  it("entrega la orden publicada a quien esté suscrito", () => {
    const received: AgentCommand[] = [];
    subscribeAgentCommand((command) => received.push(command));

    publishAgentCommand("pausar");

    expect(received).toHaveLength(1);
    expect(received[0].command).toBe("pausar");
  });

  it("mostrar_compas viaja con el número del compás (B-033.8)", () => {
    const received: AgentCommand[] = [];
    subscribeAgentCommand((command) => received.push(command));

    publishAgentCommand("mostrar_compas", 3);

    expect(received[0].command).toBe("mostrar_compas");
    expect(received[0].measure).toBe(3);
  });

  it("numera las órdenes para que dos iguales no se confundan", () => {
    const received: AgentCommand[] = [];
    subscribeAgentCommand((command) => received.push(command));

    publishAgentCommand("parar");
    publishAgentCommand("parar");

    // El contador es del módulo y sigue creciendo entre tests; lo que importa
    // es que cada aviso sea único, no el número concreto.
    expect(received).toHaveLength(2);
    expect(received[0].command).toBe(received[1].command);
    expect(received[0].seq).toBeLessThan(received[1].seq);
    expect(received[0]).not.toBe(received[1]);
  });

  it("avisa a todos los suscriptores, no solo al primero", () => {
    const first: AgentTransportCommand[] = [];
    const second: AgentTransportCommand[] = [];
    subscribeAgentCommand(({ command }) => first.push(command));
    subscribeAgentCommand(({ command }) => second.push(command));

    publishAgentCommand("reanudar");

    expect(first).toEqual(["reanudar"]);
    expect(second).toEqual(["reanudar"]);
  });

  it("deja de avisar al darse de baja", () => {
    const received: AgentTransportCommand[] = [];
    const unsubscribe = subscribeAgentCommand(({ command }) => received.push(command));

    unsubscribe();
    publishAgentCommand("pausar");

    expect(received).toEqual([]);
  });

  it("aguanta publicar sin nadie escuchando", () => {
    expect(() => publishAgentCommand("parar")).not.toThrow();
  });

  it("sigue avisando si un suscriptor se da de baja durante la publicación", () => {
    const received: AgentTransportCommand[] = [];
    const unsubscribe = subscribeAgentCommand(({ command }) => {
      received.push(command);
      unsubscribe();
    });
    subscribeAgentCommand(({ command }) => received.push(command));

    publishAgentCommand("pausar");

    // El primero se dio de baja a sí mismo, pero el segundo sigue en pie.
    expect(received).toEqual(["pausar", "pausar"]);
  });
});

describe("executeClientAction", () => {
  it("reproducir_pieza publica la pieza con su título y portada y va al piano", async () => {
    const deps = makeDeps();

    const done = await executeClientAction(
      action("reproducir_pieza", { piece_id: "p01" }),
      deps,
    );

    expect(done).toBe(true);
    expect(deps.resolvePiece).toHaveBeenCalledWith("p01");
    expect(deps.publishPiece).toHaveBeenCalledWith({
      kind: "catalog",
      id: "p01",
      title: "Minueto en Sol",
      cover: "/assets/covers/bach.jpg",
      composer: "Johann Sebastian Bach",
      autoPlay: true,
    });
    expect(deps.navigate).toHaveBeenCalledWith("/");
  });

  it("mostrar_compas demuestra el compás pedido por el alumno (B-033.8)", async () => {
    const deps = makeDeps();

    expect(await executeClientAction(action("mostrar_compas", { measure: 2 }), deps)).toBe(true);
    expect(deps.showMeasure).toHaveBeenCalledWith(2);
    // Ni pausa ni parada: la ejecución es toda del showMeasure del hospedador.
    expect(deps.publishCommand).not.toHaveBeenCalled();
  });

  it("mostrar_compas sin número válido se ignora sin tocar nada", async () => {
    const deps = makeDeps();

    expect(await executeClientAction(action("mostrar_compas", {}), deps)).toBe(false);
    expect(await executeClientAction(action("mostrar_compas", { measure: 0 }), deps)).toBe(false);
    expect(deps.showMeasure).not.toHaveBeenCalled();
  });

  it("point_at señala el destino del catálogo con la respuesta congelada", async () => {
    const deps = makeDeps();

    // Sin `text` en la orden: el bocadillo usa la respuesta de este turno, que
    // es el mismo mensaje que el alumno lee en el chat.
    const done = await executeClientAction(
      action("point_at", { target: "logo" }),
      deps,
      "El logo está arriba a la izquierda.",
    );

    expect(done).toBe(true);
    expect(deps.pointAt).toHaveBeenCalledWith(
      "logo",
      "signal",
      "El logo está arriba a la izquierda.",
    );
  });

  it("point_at con modo focus y texto propio los respeta", async () => {
    const deps = makeDeps();

    const done = await executeClientAction(
      action("point_at", { target: "logo", mode: "focus", text: "Aquí está." }),
      deps,
      "Respuesta que no debe usarse.",
    );

    expect(done).toBe(true);
    expect(deps.pointAt).toHaveBeenCalledWith("logo", "focus", "Aquí está.");
  });

  it("point_at despacha los destinos del catálogo (logo y partitura)", async () => {
    const deps = makeDeps();

    expect(
      await executeClientAction(action("point_at", { target: "partitura" }), deps, "Aquí está."),
    ).toBe(true);
    expect(deps.pointAt).toHaveBeenCalledWith("partitura", "signal", "Aquí está.");
    expect(
      await executeClientAction(
        action("point_at", { target: "partitura", mode: "focus" }),
        deps,
        "Aquí está.",
      ),
    ).toBe(true);
    expect(deps.pointAt).toHaveBeenLastCalledWith("partitura", "focus", "Aquí está.");
  });

  it("point_at ignora destinos fuera del catálogo (nunca selectores del LLM)", async () => {
    const deps = makeDeps();

    expect(
      await executeClientAction(action("point_at", { target: "#header-logo" }), deps, "Mira."),
    ).toBe(false);
    expect(deps.pointAt).not.toHaveBeenCalled();
  });

  it("point_at sin texto ni respuesta no abre un bocadillo vacío", async () => {
    const deps = makeDeps();

    expect(await executeClientAction(action("point_at", { target: "logo" }), deps)).toBe(false);
    expect(deps.pointAt).not.toHaveBeenCalled();
  });

  it("point_at devuelve false si el destino no está en pantalla", async () => {
    const deps = makeDeps({ pointAt: vi.fn(() => false) });

    expect(
      await executeClientAction(action("point_at", { target: "logo" }), deps, "Mira."),
    ).toBe(false);
  });

  it("las respuestas a la oferta del mentor van al bus offer-choice (B-032.7)", async () => {
    // «otra vez», «muéstralo» y «sigo yo» conversados con el chat.
    const deps = makeDeps();

    expect(await executeClientAction(action("repetir_demo"), deps)).toBe(true);
    expect(deps.chooseOffer).toHaveBeenLastCalledWith("repeat");
    expect(await executeClientAction(action("aceptar_oferta"), deps)).toBe(true);
    expect(deps.chooseOffer).toHaveBeenLastCalledWith("accept");
    expect(await executeClientAction(action("descartar_oferta"), deps)).toBe(true);
    expect(deps.chooseOffer).toHaveBeenLastCalledWith("dismiss");
    // Los argumentos son indiferentes: los parámetros los guarda el backend.
    expect(await executeClientAction(action("repetir_demo", { from_measure: 2 }), deps)).toBe(true);
    expect(deps.chooseOffer).toHaveBeenLastCalledWith("repeat");
  });

  it("respeta auto_play en false: carga la pieza sin arrancar", async () => {
    const deps = makeDeps();

    await executeClientAction(
      action("reproducir_pieza", { piece_id: "p02", auto_play: false }),
      deps,
    );

    expect(deps.publishPiece).toHaveBeenCalledWith(
      expect.objectContaining({ id: "p02", autoPlay: false }),
    );
  });

  it("reproducir_pieza sin piece_id no hace nada", async () => {
    const deps = makeDeps();

    const done = await executeClientAction(action("reproducir_pieza"), deps);

    expect(done).toBe(false);
    expect(deps.publishPiece).not.toHaveBeenCalled();
    expect(deps.navigate).not.toHaveBeenCalled();
  });

  it.each([["pausar"], ["reanudar"], ["parar"]])(
    "la orden de transporte %s viaja por el canal",
    async (name) => {
      const deps = makeDeps();

      const done = await executeClientAction(action(name), deps);

      expect(done).toBe(true);
      expect(deps.publishCommand).toHaveBeenCalledWith(name);
      expect(deps.navigate).not.toHaveBeenCalled();
    },
  );

  it("abrir_practica crea la sesión y navega a ella", async () => {
    const deps = makeDeps();

    const done = await executeClientAction(action("abrir_practica", { piece_id: "p03" }), deps);

    expect(done).toBe(true);
    expect(deps.createPracticeSession).toHaveBeenCalledWith("p03");
    expect(deps.navigate).toHaveBeenCalledWith("/s1");
  });

  it("abrir_practica avisa si la pieza no existe en el catálogo", async () => {
    const deps = makeDeps({
      createPracticeSession: vi.fn(async () => {
        throw new Error("piece_not_found: la pieza no está en el catálogo.");
      }),
    });

    await expect(
      executeClientAction(action("abrir_practica", { piece_id: "nope" }), deps),
    ).rejects.toThrow(/piece_not_found/);
    expect(deps.navigate).not.toHaveBeenCalled();
  });

  it("ignora una acción fuera de la lista blanca", async () => {
    const deps = makeDeps();

    const done = await executeClientAction(action("borrar_todo", { piece_id: "p01" }), deps);

    expect(done).toBe(false);
    expect(deps.publishPiece).not.toHaveBeenCalled();
    expect(deps.publishCommand).not.toHaveBeenCalled();
    expect(deps.createPracticeSession).not.toHaveBeenCalled();
    expect(deps.navigate).not.toHaveBeenCalled();
  });

  it("con una acción nula no toca nada", async () => {
    const deps = makeDeps();

    const done = await executeClientAction(null, deps);

    expect(done).toBe(false);
    expect(deps.navigate).not.toHaveBeenCalled();
  });
});

describe("fetchPieceInfo", () => {
  const ficha = { id: "p18", title: "Für Elise", composer: "Ludwig van Beethoven", cover: "/assets/covers/beethoven.jpg" };

  it("lee título, autor y portada de la ficha de la pieza", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(JSON.stringify(ficha), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );

    await expect(fetchPieceInfo("p18")).resolves.toEqual({
      title: "Für Elise",
      cover: "/assets/covers/beethoven.jpg",
      composer: "Ludwig van Beethoven",
    });
  });

  it("si la ficha no trae título ni autor ni portada, devuelve el id y null", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(JSON.stringify({ id: "p02", title: null, composer: null, cover: null }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );

    await expect(fetchPieceInfo("p02")).resolves.toEqual({ title: "p02", cover: null, composer: null });
  });

  it("si la petición falla, devuelve el id sin portada y no rompe la reproducción", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("Failed to fetch"))));

    await expect(fetchPieceInfo("p18")).resolves.toEqual({ title: "p18", cover: null, composer: null });
  });
});
