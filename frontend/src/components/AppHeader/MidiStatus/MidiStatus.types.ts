// description: Props del indicador: ya sin `connected` (B-035) — el estado llega del midi-store.
// context: B-006.4; B-035.

export interface MidiStatusProps {
  /** Reservado por compatibilidad; el componente lee el almacén directamente. */
  connected?: boolean;
}
