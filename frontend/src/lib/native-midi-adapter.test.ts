// description: Tests del adaptador MIDI nativo Android (M-001.6) con un plugin NativeMidi falso: snapshot de dispositivos, notas por el puerto compartido, timestamp monotónico alineado con performance.now(), hot-plug con nota_on colgada, permiso denegado, dispose y plugin no soportado.
// context: Criterio de M-001.6; sin DOM ni Capacitor, con createNativeMidiAccess y connectWebMidi reales.

import { describe, expect, it, vi } from "vitest";

import {
  createNativeMidiAccess,
  type NativeMidiAccess,
  type NativeMidiDevicesEvent,
  type NativeMidiMessageEvent,
  type NativeMidiPluginLike,
  type NativeMidiStartResult,
} from "./native-midi-adapter";
import { connectWebMidi, type WebMidiNote } from "./web-midi";

type Listener = (payload: unknown) => void;

class FakeNativeMidiPlugin implements NativeMidiPluginLike {
  state: NativeMidiStartResult = {
    supported: true,
    permission: "granted",
    devices: [],
    nowMs: 1000,
  };
  readonly listeners = new Map<string, Set<Listener>>();
  readonly removed: string[] = [];
  starts = 0;
  stops = 0;

  async start(): Promise<NativeMidiStartResult> {
    this.starts += 1;
    return this.state;
  }

  async stop(): Promise<void> {
    this.stops += 1;
  }

  async addListener(eventName: string, listener: Listener) {
    let set = this.listeners.get(eventName);
    if (!set) {
      set = new Set();
      this.listeners.set(eventName, set);
    }
    set.add(listener);
    return {
      remove: async () => {
        set?.delete(listener);
        this.removed.push(eventName);
      },
    };
  }

  emitMessage(event: NativeMidiMessageEvent) {
    for (const listener of this.listeners.get("midiMessage") ?? []) listener(event);
  }

  emitDevices(event: NativeMidiDevicesEvent) {
    for (const listener of this.listeners.get("devicesChanged") ?? []) listener(event);
  }

  listenerCount(eventName: string) {
    return this.listeners.get(eventName)?.size ?? 0;
  }
}

function inputsOf(access: NativeMidiAccess) {
  const inputs: { id?: string; name?: string | null }[] = [];
  access.inputs.forEach((input) => inputs.push(input));
  return inputs;
}

describe("createNativeMidiAccess", () => {
  it("devuelve null si el plugin no está soportado y retira los listeners", async () => {
    const plugin = new FakeNativeMidiPlugin();
    plugin.state = { supported: false, permission: "unknown", devices: [] };

    const access = await createNativeMidiAccess(plugin);

    expect(access).toBeNull();
    expect(plugin.stops).toBe(1);
    expect(plugin.listenerCount("midiMessage")).toBe(0);
    expect(plugin.listenerCount("devicesChanged")).toBe(0);
  });

  it("publica los teclados del snapshot con nombre y entrega notas al puerto compartido", async () => {
    const plugin = new FakeNativeMidiPlugin();
    plugin.state = {
      supported: true,
      permission: "granted",
      nowMs: 1000,
      devices: [{ id: "7", name: "Yamaha P-45", type: "usb" }],
    };
    const now = vi.fn(() => 1040);

    const access = await createNativeMidiAccess(plugin, { now });
    expect(access).not.toBeNull();
    expect(inputsOf(access!)).toEqual([{ id: "7", name: "Yamaha P-45", onmidimessage: null }]);

    const notes: WebMidiNote[] = [];
    const disconnect = connectWebMidi(access!, (note) => notes.push(note));

    plugin.emitMessage({ deviceId: "7", data: [0x90, 60, 80], timeStamp: 1002 });
    plugin.emitMessage({ deviceId: "7", data: [0xb0, 64, 127], timeStamp: 1003 });
    plugin.emitMessage({ deviceId: "7", data: [0x80, 60, 0], timeStamp: 1004 });

    // El reloj nativo (1002) se alinea con performance.now() en el arranque
    // (1040 - 1000 = +40): t_ms = 1042 y 1044.
    expect(notes).toEqual([
      { type: "note_on", pitch: 60, velocity: 80, t_ms: 1042 },
      { type: "note_off", pitch: 60, velocity: 0, t_ms: 1044 },
    ]);

    disconnect();
    access!.dispose();
  });

  it("sin reloj nativo usa performance.now() al recibir el mensaje", async () => {
    const plugin = new FakeNativeMidiPlugin();
    plugin.state = {
      supported: true,
      devices: [{ id: "1", name: "Teclado", type: "usb" }],
    };
    const access = await createNativeMidiAccess(plugin, { now: () => 777 });
    const notes: WebMidiNote[] = [];
    const disconnect = connectWebMidi(access!, (note) => notes.push(note));

    plugin.emitMessage({ deviceId: "1", data: [0x90, 64, 90], timeStamp: 500 });

    expect(notes).toEqual([{ type: "note_on", pitch: 64, velocity: 90, t_ms: 777 }]);
    disconnect();
    access!.dispose();
  });

  it("hot-plug: añade el teclado nuevo y suelta las notas del que se desenchufa", async () => {
    const plugin = new FakeNativeMidiPlugin();
    plugin.state = {
      supported: true,
      devices: [
        { id: "1", name: "USB A", type: "usb" },
        { id: "2", name: null, type: "usb" },
      ],
    };
    const access = await createNativeMidiAccess(plugin, { now: () => 1000 });
    const notes: WebMidiNote[] = [];
    const disconnect = connectWebMidi(access!, (note) => notes.push(note));

    expect(inputsOf(access!).map((input) => input.name)).toEqual(["USB A", "Teclado MIDI"]);
    plugin.emitMessage({ deviceId: "1", data: [0x90, 60, 80], timeStamp: 1000 });
    expect(notes).toHaveLength(1);

    // Se desenchufa el 1 y entra el 3 en caliente.
    plugin.emitDevices({
      permission: "granted",
      nowMs: 2000,
      devices: [
        { id: "2", name: "USB B", type: "usb" },
        { id: "3", name: "BLE Piano", type: "bluetooth" },
      ],
    });

    expect(notes).toEqual([
      { type: "note_on", pitch: 60, velocity: 80, t_ms: 1000 },
      { type: "note_off", pitch: 60, velocity: 0, t_ms: 1000 },
    ]);
    expect(inputsOf(access!).map((input) => input.name)).toEqual(["USB B", "BLE Piano"]);

    // El teclado nuevo ya está enganchado por connectWebMidi tras el aviso.
    plugin.emitMessage({ deviceId: "3", data: [0x90, 67, 70], timeStamp: 2010 });
    expect(notes[2]).toEqual({ type: "note_on", pitch: 67, velocity: 70, t_ms: 1010 });
    expect(notes).toHaveLength(3);

    disconnect();
    access!.dispose();
  });

  it("propaga el permiso denegado del plugin a access.permission", async () => {
    const plugin = new FakeNativeMidiPlugin();
    plugin.state = { supported: true, permission: "denied", devices: [], nowMs: 1000 };
    const access = await createNativeMidiAccess(plugin, { now: () => 1000 });

    expect(access!.permission).toBe("denied");

    let changes = 0;
    access!.onstatechange = () => {
      changes += 1;
    };
    plugin.emitDevices({
      permission: "granted",
      devices: [{ id: "9", name: "Piano", type: "usb" }],
      nowMs: 1100,
    });

    expect(access!.permission).toBe("granted");
    expect(changes).toBe(1);
    expect(inputsOf(access!)).toHaveLength(1);
    access!.dispose();
  });

  it("dispose suelta notas pendientes, quita listeners y para el plugin una sola vez", async () => {
    const plugin = new FakeNativeMidiPlugin();
    plugin.state = {
      supported: true,
      devices: [{ id: "1", name: "USB A", type: "usb" }],
      nowMs: 1000,
    };
    const access = await createNativeMidiAccess(plugin, { now: () => 1000 });
    const notes: WebMidiNote[] = [];
    const disconnect = connectWebMidi(access!, (note) => notes.push(note));

    plugin.emitMessage({ deviceId: "1", data: [0x90, 60, 80], timeStamp: 1000 });
    plugin.emitMessage({ deviceId: "1", data: [0x90, 64, 80], timeStamp: 1001 });
    plugin.emitMessage({ deviceId: "1", data: [0x80, 60, 0], timeStamp: 1002 });

    access!.dispose();
    access!.dispose();

    expect(notes).toEqual([
      { type: "note_on", pitch: 60, velocity: 80, t_ms: 1000 },
      { type: "note_on", pitch: 64, velocity: 80, t_ms: 1001 },
      { type: "note_off", pitch: 60, velocity: 0, t_ms: 1002 },
      { type: "note_off", pitch: 64, velocity: 0, t_ms: 1000 },
    ]);
    expect(plugin.stops).toBe(1);
    expect(plugin.listenerCount("midiMessage")).toBe(0);
    expect(plugin.listenerCount("devicesChanged")).toBe(0);
    expect(access!.onstatechange).toBeNull();
    expect(inputsOf(access!)).toEqual([]);

    disconnect();
  });
});
