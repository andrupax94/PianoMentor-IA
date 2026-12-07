// description: Indicador honesto del estado del teclado MIDI (B-035): sin soporte, denegado, sin teclado o conectado con el nombre del primer teclado; lo consume del almacén midi-store con useSyncExternalStore.
// context: B-006.4 armazón; B-035 le da la verdad real: antes mentía con default true. La fuente la sincroniza TransportProvider (solicitud Web MIDI + hot-plug).

"use client";

import { useSyncExternalStore } from "react";

import {
  EMPTY_MIDI,
  getMidiState,
  subscribeMidi,
} from "../../../lib/midi-store";

import styles from "./MidiStatus.module.css";

const SERVER_SNAPSHOT = () => EMPTY_MIDI;

export function MidiStatus() {
  const state = useSyncExternalStore(subscribeMidi, getMidiState, SERVER_SNAPSHOT);

  let label: string;
  let connected: boolean;
  if (!state.supported) {
    label = "MIDI no soportado";
    connected = false;
  } else if (state.permission === "denied") {
    label = "Permiso MIDI denegado";
    connected = false;
  } else if (state.inputCount === 0) {
    label = "Sin teclado MIDI";
    connected = false;
  } else {
    label = state.firstName ? `MIDI: ${state.firstName}` : "Teclado MIDI conectado";
    connected = true;
  }

  return (
    <p className={styles.status} role="status" title={label} aria-label={label}>
      <span className={connected ? styles.on : styles.off} aria-hidden="true" />
      <span className={styles.label}>{label}</span>
    </p>
  );
}
