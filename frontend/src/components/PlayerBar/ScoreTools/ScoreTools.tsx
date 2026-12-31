// description: Controles de partitura para tablet/móvil (≤1200 px): píldora de tempo editable (BPM real) y botón switch de «Modo espera», con el mismo aspecto que los botones «Símbolos»/ocultar de la franja.
// context: 2026-12-31; se superponen arriba a la derecha de la franja de partitura desde PlaybackArea (sin tocar ScoreStrip, de la vertical partitura). Sustituyen al tempo y al switch de PlayerBar, que se oculta en ≤1200 px; compás y firma no se pintan en móvil/tablet.

"use client";

import { useState, useSyncExternalStore } from "react";

import { MAX_TEMPO_FACTOR, MIN_TEMPO_FACTOR, tempoFactorFor } from "../../../lib/playback-schedule";
import {
  getWaitModeSnapshot,
  setWaitModeEnabled,
  subscribeWaitMode,
} from "../../../lib/wait-mode-store";
import styles from "./ScoreTools.module.css";
import type { ScoreToolsProps } from "./ScoreTools.types";

export function ScoreTools({ player }: ScoreToolsProps) {
  const { tempo_bpm, tempoFactor, setTempoFactor } = player;
  const wait = useSyncExternalStore(subscribeWaitMode, getWaitModeSnapshot, getWaitModeSnapshot);
  /** Texto mientras se teclea; null = mostrar el tempo efectivo del motor. */
  const [draft, setDraft] = useState<string | null>(null);

  const tempoBpm = tempo_bpm === null ? null : Math.round(tempo_bpm * tempoFactor);
  const editable = tempo_bpm != null && tempoBpm != null && tempo_bpm > 0;

  const onChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const raw = event.target.value;
    setDraft(raw);
    const bpm = Number(raw);
    // Un campo vacío o a medio teclear no cambia la velocidad: solo cuando el
    // número es usable se manda el tempo pedido (el motor lo recorta al rango).
    if (raw.trim() !== "" && Number.isFinite(bpm) && bpm > 0) {
      setTempoFactor(tempoFactorFor(bpm, tempo_bpm));
    }
  };

  return (
    <div className={styles.tools} role="group" aria-label="Tempo y modo espera">
      <div className={styles.tempoPill}>
        <span
          className={styles.tempoIcon}
          aria-hidden="true"
          style={{ maskImage: 'url("/assets/icons/metronome.svg")' }}
        />
        <span className={styles.tempoLabel}>Tempo</span>
        {editable ? (
          <input
            className={styles.tempoInput}
            type="number"
            inputMode="numeric"
            min={Math.round((tempo_bpm ?? 1) * MIN_TEMPO_FACTOR)}
            max={Math.round((tempo_bpm ?? 1) * MAX_TEMPO_FACTOR)}
            step={1}
            value={draft ?? String(tempoBpm)}
            aria-label="Tempo en BPM"
            onChange={onChange}
            onBlur={() => setDraft(null)}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
            }}
          />
        ) : (
          <span className={styles.tempoValue}>{tempoBpm ?? "–"}</span>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={wait.enabled}
        className={wait.enabled ? `${styles.pill} ${styles.waitOn}` : styles.pill}
        title="Congelar el transporte en cada compás de espera"
        onClick={() => setWaitModeEnabled(!wait.enabled)}
      >
        <span className={styles.waitDot} aria-hidden="true" />
        <span>Modo espera</span>
      </button>
    </div>
  );
}
