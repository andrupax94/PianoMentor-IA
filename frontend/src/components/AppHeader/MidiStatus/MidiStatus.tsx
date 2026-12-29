// description: Indicador honesto del estado del teclado MIDI (B-035): sin soporte, denegado, sin teclado o conectado con el nombre del primer teclado; lo consume del almacén midi-store con useSyncExternalStore y la descripción pura describeMidiState.
// context: B-006.4 armazón; B-035 le da la verdad real: antes mentía con default true. La fuente la sincroniza TransportProvider (solicitud Web MIDI + hot-plug). 2026-12-29: describeMidiState se comparte con el badge del menú lateral.

"use client";

import { useSyncExternalStore } from "react";

import {
  EMPTY_MIDI,
  describeMidiState,
  getMidiState,
  subscribeMidi,
} from "../../../lib/midi-store";

import styles from "./MidiStatus.module.css";

const SERVER_SNAPSHOT = () => EMPTY_MIDI;

export function MidiStatus() {
  const state = useSyncExternalStore(subscribeMidi, getMidiState, SERVER_SNAPSHOT);
  const { label, connected } = describeMidiState(state);

  return (
    <p className={styles.status} role="status" title={label} aria-label={label}>
      <span className={connected ? styles.on : styles.off} aria-hidden="true" />
      <span className={styles.label}>{label}</span>
    </p>
  );
}
