"use client";
// description: Panel de diagnóstico de sincronía partitura↔sonido (plan A, 2026-12-11): conteos, deriva de reloj Verovio(ms)↔rejilla(s) por primera nota de cada compás, error de x pintada (interpolación lineal por compás contra la nota pintada) y lectura en vivo del delta de reloj mientras suena.
// context: DEV-ONLY (el toggle que lo abre solo existe en development). Es el instrumento de medición del plan acordado: nada aquí corrige, todo mide — el informe es puro (score-diagnostics) y los datos crudos los mide ScoreStrip del SVG. Sin datos (sin grabado) no se monta.

import { useEffect, useMemo, useState } from "react";

import {
  analyzeScoreSync,
  liveClockDelta,
  type ClockDriftSample,
} from "../../lib/score-diagnostics";
import styles from "./ScoreStripDiagnostics.module.css";
import type { ScoreStripDiagnosticsProps } from "./ScoreStripDiagnostics.types";

/** Umbral (ms) para colorear la deriva: ruido < 30, notable < 120, perdido ≥. */
function clase(ms: number): string {
  if (Math.abs(ms) < 30) return styles.ok;
  if (Math.abs(ms) < 120) return styles.warn;
  return styles.bad;
}

const n = (value: number, digits = 1): string => value.toFixed(digits);

export function ScoreStripDiagnostics({ player, input, onClose }: ScoreStripDiagnosticsProps) {
  const report = useMemo(
    () => (input === null ? null : analyzeScoreSync(input)),
    [input],
  );

  // En vivo: delta de reloj (motor vs timemap) en la posición actual, a 4 Hz.
  const [live, setLive] = useState<{ s: number; deltaMs: number | null }>({ s: 0, deltaMs: null });
  useEffect(() => {
    if (input === null) return;
    const tick = () => {
      const s = player.getDisplayPosition() / (player.tempoFactor || 1);
      setLive({ s, deltaMs: liveClockDelta(input.timemap, s) });
    };
    tick();
    const handle = window.setInterval(tick, 250);
    return () => window.clearInterval(handle);
  }, [input, player]);

  if (report === null) return null;
  const drift = report.clockDrift;
  const xErr = report.xError;

  return (
    <aside className={styles.backdrop} aria-label="Diagnóstico de sincronía (dev)">
      <div className={styles.header}>
        <span className={styles.title}>Diagnóstico partitura ↔ sonido</span>
        <button type="button" className={styles.close} onClick={onClose} aria-label="Cerrar diagnóstico">
          ✕
        </button>
      </div>
      <div className={styles.body}>
        <div className={styles.block}>
          <div className={styles.blockTitle}>Conteos</div>
          <div>
            rejilla {report.gridMeasures} · pintados {report.paintedMeasures} · notas{" "}
            {report.paintedNotes} · onsets {report.onsets}
            {report.countsMisaligned && (
              <span className={styles.bad}> — ¡compases desalineados!</span>
            )}
          </div>
        </div>

        <div className={styles.block}>
          <div className={styles.blockTitle}>
            Reloj Verovio ↔ rejilla ({drift.compared} compases con ancla)
          </div>
          <div>
            media {n(drift.avgMs)} ms · máx {n(drift.maxMs)} ms
            {drift.maxMs >= 120 && <span className={styles.bad}> — relojes distintos</span>}
          </div>
          <div className={styles.row} style={{ marginTop: 4 }}>
            <span className={styles.muted}>compás</span>
            <span className={styles.muted}>verovio s</span>
            <span className={styles.muted}>rejilla s</span>
            <span className={styles.muted}>deriva ms</span>
          </div>
          {drift.samples.slice(0, 16).map((sample: ClockDriftSample) => (
            <div className={styles.row} key={sample.measure}>
              <span>{sample.measure}</span>
              <span>{n(sample.verovio_s, 2)}</span>
              <span>{n(sample.grid_s, 2)}</span>
              <span className={clase(sample.drift_ms)}>{n(sample.drift_ms)}</span>
            </div>
          ))}
          {drift.samples.length > 16 && (
            <div className={styles.muted}>… y {drift.samples.length - 16} más</div>
          )}
        </div>

        <div className={styles.block}>
          <div className={styles.blockTitle}>Error de x pintada (interpolación por compás)</div>
          <div>
            media {n(xErr.avgPx)} px · máx {n(xErr.maxPx)} px ({xErr.compared} notas)
          </div>
          {xErr.worst.map((sample) => (
            <div className={styles.row} key={sample.id}>
              <span>{sample.id}</span>
              <span className={styles.muted}>pint {n(sample.xPainted)}</span>
              <span className={styles.muted}>aguj {n(sample.xExpected)}</span>
              <span className={clase(sample.errPx * 12)}>{n(sample.errPx)} px</span>
            </div>
          ))}
        </div>

        <div className={styles.live}>
          <div className={styles.blockTitle}>En vivo (motor)</div>
          motor {n(live.s, 2)} s · delta reloj{" "}
          <span className={live.deltaMs === null ? styles.muted : clase(live.deltaMs)}>
            {live.deltaMs === null ? "—" : `${n(live.deltaMs)} ms`}
          </span>
        </div>
      </div>
    </aside>
  );
}
