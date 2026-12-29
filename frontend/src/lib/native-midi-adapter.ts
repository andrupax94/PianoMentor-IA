// description: Adaptador puro del plugin nativo MIDI Android (M-001.6): envuelve NativeMidi en un MidiAccessLike para reutilizar connectWebMidi, parseMidiMessage y syncMidiFromAccess; convierte la marca monotónica nativa a la base de performance.now() y suelta notas colgadas al desconectar o desenchufar un teclado.
// context: Android WebView no expone navigator.requestMIDIAccess. NativeMidiPlugin.java entrega bytes crudos y cambios de dispositivos; las reglas de note_on/note_off siguen en parseMidiMessage (web-midi.ts). Sin DOM ni Capacitor para poder probarlo con un plugin falso.

import type { MidiPermission } from "./midi-store";
import {
  parseMidiMessage,
  type MidiAccessLike,
  type MidiInputLike,
  type MidiMessageLike,
} from "./web-midi";

/** Dispositivo MIDI tal y como lo describe el plugin nativo. */
export interface NativeMidiDevice {
  id: string;
  name?: string | null;
  type?: string | null;
}

/** Mensaje crudo recibido del plugin nativo. */
export interface NativeMidiMessageEvent {
  deviceId?: string;
  data: ArrayLike<number>;
  /** Marca monotónica en milisegundos (System.nanoTime / 1e6). */
  timeStamp?: number;
}

/** Cambio en la lista de dispositivos o del permiso. */
export interface NativeMidiDevicesEvent {
  devices?: NativeMidiDevice[];
  permission?: MidiPermission;
  nowMs?: number;
}

/** Respuesta de `start()` del plugin. */
export interface NativeMidiStartResult extends NativeMidiDevicesEvent {
  supported?: boolean;
}

/** Handle que devuelve Capacitor al registrar un listener. */
export interface NativeMidiListenerHandle {
  remove(): Promise<void> | void;
}

/** Subconjunto del plugin Capacitor NativeMidi que usa el adaptador. */
export interface NativeMidiPluginLike {
  start(): Promise<NativeMidiStartResult>;
  stop(): Promise<void>;
  addListener(
    eventName: string,
    listener: (payload: unknown) => void,
  ): Promise<NativeMidiListenerHandle>;
}

/** MidiAccessLike que además expone permiso y limpieza de listeners nativos. */
export interface NativeMidiAccess extends MidiAccessLike {
  permission: MidiPermission;
  dispose(): void;
}

interface NativeMidiInput extends MidiInputLike {
  id: string;
  name: string;
  onmidimessage: ((event: MidiMessageLike) => void) | null;
}

export interface NativeMidiAdapterOptions {
  /** Reloj JS con la misma base que `timeStamp` de Web MIDI; inyectable en tests. */
  now?: () => number;
}

function defaultNow(): number {
  if (typeof performance !== "undefined" && typeof performance.now === "function") {
    return performance.now();
  }
  return Date.now();
}

function deviceName(device: NativeMidiDevice): string {
  const name = typeof device.name === "string" ? device.name.trim() : "";
  if (name) return name;
  if (device.type === "bluetooth") return "Teclado MIDI Bluetooth";
  return "Teclado MIDI";
}

/**
 * Crea un `MidiAccessLike` sobre el plugin nativo. Devuelve null si el
 * dispositivo no expone el servicio MIDI o si el plugin falla.
 */
export async function createNativeMidiAccess(
  plugin: NativeMidiPluginLike,
  options: NativeMidiAdapterOptions = {},
): Promise<NativeMidiAccess | null> {
  const now = options.now ?? defaultNow;
  const inputsById = new Map<string, NativeMidiInput>();
  const heldByDevice = new Map<string, Set<number>>();
  let order: string[] = [];
  let permission: MidiPermission = "granted";
  let clockOffsetMs: number | null = null;
  let disposed = false;
  let ready = false;
  let startCalled = false;
  let messageHandle: NativeMidiListenerHandle | null = null;
  let devicesHandle: NativeMidiListenerHandle | null = null;
  const queued: NativeMidiMessageEvent[] = [];

  const access: NativeMidiAccess = {
    inputs: {
      forEach(callback: (input: MidiInputLike) => void) {
        for (const id of order) {
          const input = inputsById.get(id);
          if (input) callback(input);
        }
      },
    },
    onstatechange: null,
    permission: "granted",
    dispose: () => dispose(),
  };

  const syncClock = (nativeNowMs: unknown) => {
    if (clockOffsetMs !== null) return;
    if (typeof nativeNowMs !== "number" || !Number.isFinite(nativeNowMs)) return;
    clockOffsetMs = now() - nativeNowMs;
  };

  const noteTimeStamp = (event: NativeMidiMessageEvent): number => {
    const jsNow = now();
    if (typeof event.timeStamp === "number" && Number.isFinite(event.timeStamp)) {
      return clockOffsetMs === null ? jsNow : event.timeStamp + clockOffsetMs;
    }
    return jsNow;
  };

  const releaseDevice = (deviceId: string, timeStamp: number) => {
    const pitches = heldByDevice.get(deviceId);
    if (!pitches || pitches.size === 0) return;
    const input = inputsById.get(deviceId);
    if (input) {
      for (const pitch of pitches) {
        input.onmidimessage?.({ data: [0x80, pitch, 0], timeStamp });
      }
    }
    heldByDevice.delete(deviceId);
  };

  const applyDevices = (devices: NativeMidiDevice[]) => {
    const next = new Map<string, NativeMidiDevice>();
    for (const device of devices) {
      if (!device || device.id === undefined || device.id === null) continue;
      next.set(String(device.id), device);
    }
    const stamp = now();
    for (const id of Array.from(inputsById.keys())) {
      if (!next.has(id)) {
        releaseDevice(id, stamp);
        inputsById.delete(id);
      }
    }
    for (const [id, device] of next) {
      const existing = inputsById.get(id);
      if (existing) {
        existing.name = deviceName(device);
      } else {
        inputsById.set(id, {
          id,
          name: deviceName(device),
          onmidimessage: null,
        });
      }
    }
    order = Array.from(next.keys());
  };

  const handleMessage = (event: NativeMidiMessageEvent) => {
    if (disposed || !event) return;
    if (!ready) {
      queued.push(event);
      return;
    }
    const data: number[] = Array.isArray(event.data)
      ? (event.data as number[])
      : Array.from(event.data ?? []);
    if (data.length < 3) return;
    const deviceId =
      event.deviceId !== undefined && event.deviceId !== null
        ? String(event.deviceId)
        : (order[0] ?? "");
    const input = inputsById.get(deviceId);
    if (!input) return;

    const parsed = parseMidiMessage(data);
    if (parsed) {
      if (parsed.type === "note_on") {
        let held = heldByDevice.get(deviceId);
        if (!held) {
          held = new Set<number>();
          heldByDevice.set(deviceId, held);
        }
        held.add(parsed.pitch);
      } else {
        heldByDevice.get(deviceId)?.delete(parsed.pitch);
      }
    }

    input.onmidimessage?.({ data, timeStamp: noteTimeStamp(event) });
  };

  const handleDevicesChanged = (event: NativeMidiDevicesEvent) => {
    if (disposed) return;
    if (event?.permission) permission = event.permission;
    syncClock(event?.nowMs);
    applyDevices(Array.isArray(event?.devices) ? event.devices : []);
    access.permission = permission;
    access.onstatechange?.();
  };

  const removeHandle = (handle: NativeMidiListenerHandle | null) => {
    if (!handle) return;
    try {
      void Promise.resolve(handle.remove()).catch(() => undefined);
    } catch {
      // Un handle ya retirado no debe romper la limpieza.
    }
  };

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    const stamp = now();
    for (const id of Array.from(inputsById.keys())) {
      releaseDevice(id, stamp);
    }
    inputsById.clear();
    order = [];
    queued.length = 0;
    access.onstatechange = null;
    removeHandle(messageHandle);
    messageHandle = null;
    removeHandle(devicesHandle);
    devicesHandle = null;
    if (startCalled) {
      void plugin.stop().catch(() => undefined);
    }
  }

  try {
    messageHandle = await plugin.addListener("midiMessage", (payload) =>
      handleMessage(payload as NativeMidiMessageEvent),
    );
    if (disposed) {
      removeHandle(messageHandle);
      return null;
    }
    devicesHandle = await plugin.addListener("devicesChanged", (payload) =>
      handleDevicesChanged(payload as NativeMidiDevicesEvent),
    );
    if (disposed) {
      removeHandle(messageHandle);
      removeHandle(devicesHandle);
      return null;
    }

    startCalled = true;
    const state = await plugin.start();
    if (disposed) {
      removeHandle(messageHandle);
      removeHandle(devicesHandle);
      void plugin.stop().catch(() => undefined);
      return null;
    }
    if (state && state.supported === false) {
      disposed = true;
      removeHandle(messageHandle);
      removeHandle(devicesHandle);
      void plugin.stop().catch(() => undefined);
      return null;
    }

    permission = state?.permission ?? "granted";
    syncClock(state?.nowMs);
    applyDevices(Array.isArray(state?.devices) ? state.devices : []);
    access.permission = permission;
    ready = true;
    const backlog = queued.splice(0);
    for (const event of backlog) handleMessage(event);
    return access;
  } catch {
    dispose();
    return null;
  }
}
