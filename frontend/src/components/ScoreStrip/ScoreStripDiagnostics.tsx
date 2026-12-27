// description: Panel DEV-ONLY del diagnostico de sincronia: conteos (rejilla/pintados/notas/onsets), tabla de deriva de reloj por compas coloreada (verde<30ms, ambra<120, rojo), peores notas por error de x y lectura en vivo del delta de reloj a 4 Hz. Vive en DOS sitios (2026-12-11): overlay fijo de la franja (floating, toggle D) y pestaña «Partitura» del menú Depurar (inline) — se alimenta del almacén score-diag-store y del transporte por useTransport, sin props de datos. El botón «Limpiar y volver a medir» vacía el snapshot y pide re-medición. B-037.5: «Pack .zip» baja el paquete de sincronía (momento capturado + cruce escrito↔MIDI por mano + mapa de anclas + timemap + notas + MusicXML + captura PNG de la partitura completa) para depurarlo con agentes externos.
// context: El toggle que lo abre solo existe en development (plan A: instrumento de medicion, no correccion). El informe es puro (score-diagnostics); los datos crudos los mide ScoreStrip. Sin grabado no se monta.

"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";

import { getPieceNotes } from "../../lib/api-client";
import { useTransport } from "../../lib/transport-context";
import {
  analyzeScoreSync,
  liveClockDelta,
  type ClockDriftSample,
} from "../../lib/score-diagnostics";
import {
  clearScoreDiag,
  getScoreDiagSnapshot,
  requestScoreDiagRemeasure,
  subscribeScoreDiag,
} from "../../lib/score-diag-store";
import { getPianoPiece } from "../../lib/piece-store";
import { getScoreXml } from "../../lib/score-xml";
import { downloadSyncPack, type SyncCaptureInput } from "../../lib/sync-pack";
import { getRenderedSvg, getTimemap } from "../../lib/verovio-loader";
import { svgToPng } from "../../lib/score-capture";
import styles from "./ScoreStripDiagnostics.module.css";
import type { ScoreStripDiagnosticsProps } from "./ScoreStripDiagnostics.types";

/** Umbral (ms) para colorear la deriva: ruido < 30, notable < 120, perdido ≥. */
function clase(ms: number): string {
  if (Math.abs(ms) < 30) return styles.ok;
  if (Math.abs(ms) < 120) return styles.warn;
  return styles.bad;
}

const n = (value: number, digits = 1): string => value.toFixed(digits);

export function ScoreStripDiagnostics({ variant = "floating", onClose }: ScoreStripDiagnosticsProps) {
  const transport = useTransport();
  const data = useSyncExternalStore(subscribeScoreDiag, getScoreDiagSnapshot, getScoreDiagSnapshot);

  const input = useMemo(() => {
    if (data === null) return null;
    return {
      starts_s: transport.measures?.starts_s ?? [],
      boxes: data.boxes,
      timemap: getTimemap(),
      noteX: data.noteX,
      noteMeasure: data.noteMeasure,
      end_s: transport.measures?.end_s,
    };
  }, [data, transport.measures]);

  const report = useMemo(
    () => (input === null ? null : analyzeScoreSync(input)),
    [input],
  );

  // En vivo: delta de reloj (motor vs timemap) en la posición actual, a 4 Hz.
  const [live, setLive] = useState<{ s: number; deltaMs: number | null }>({ s: 0, deltaMs: null });
  useEffect(() => {
    if (input === null) return;
    const tick = () => {
      const s = transport.getDisplayPosition() / (transport.tempoFactor || 1);
      setLive({ s, deltaMs: liveClockDelta(input.timemap, s) });
    };
    tick();
    const handle = window.setInterval(tick, 250);
    return () => window.clearInterval(handle);
  }, [input, transport]);

  // B-037.5: el pack de sincronía congela el instante ACTUAL — posición, oro,
  // cascada, cruce por mano, mapa y las fuentes crudas — y lo baja como .zip.
  const [pack, setPack] = useState<"idle" | "busy" | "ok" | "error">("idle");
  const downloadPack = () => {
    const snap = data;
    if (input === null || snap === null) return;
    setPack("busy");
    const piece = getPianoPiece();
    const pieceId = piece?.kind === "catalog" ? piece.id : null;
    const renderedSvg = getRenderedSvg();
    void Promise.all([
      pieceId !== null
        ? getScoreXml(pieceId)
        : Promise.resolve(null),
      pieceId !== null
        ? getPieceNotes(pieceId, undefined, { withHands: true })
        : Promise.resolve(null),
      renderedSvg !== null ? svgToPng(renderedSvg) : Promise.resolve(null),
    ])
      .then(([xml, notes, partituraPng]) =>
        downloadSyncPack({
          contexto: { pieceId, pieceTitle: piece?.kind === "catalog" ? piece.title : piece?.filename ?? null },
          scoreXml: xml?.musicxml ?? null,
          notas: notes ?? null,
          partituraPng,
          timemap: getTimemap(),
          noteX: snap.noteX,
          noteMeasure: snap.noteMeasure,
          noteStaff: snap.noteStaff,
          boxes: snap.boxes,
          starts_s: transport.measures?.starts_s ?? [],
          end_s: transport.measures?.end_s,
          estado: transport.status,
          position_s: transport.getPosition(),
          displayPosition_s: transport.getDisplayPosition(),
          tempoFactor: transport.tempoFactor ?? 1,
        }),
      )
      .then(() => setPack("ok"))
      .catch(() => setPack("error"));
  };

  if (report === null) {
    return (
      <aside
        className={variant === "floating" ? `${styles.backdrop} ${styles.empty}` : `${styles.inline} ${styles.empty}`}
        aria-label="Diagnóstico de sincronía (dev)"
      >
        <p>Sin datos medidos: despliega la partitura y vuelve a medir.</p>
        <button type="button" className={styles.remeasure} onClick={() => requestScoreDiagRemeasure()}>
          Volver a medir
        </button>
      </aside>
    );
  }
  const drift = report.clockDrift;
  const xErr = report.xError;

  return (
    <aside
      className={variant === "floating" ? styles.backdrop : styles.inline}
      aria-label="Diagnóstico de sincronía (dev)"
    >
      <div className={styles.header}>
        <span className={styles.title}>Diagnóstico partitura ↔ sonido</span>
        <span className={styles.headerActions}>
          <button
            type="button"
            className={styles.remeasure}
            onClick={downloadPack}
            disabled={pack === "busy"}
            title="Baja un .zip con el instante capturado (aguja, oro, cascada), el cruce escrito↔MIDI por mano compás a compás, el mapa de anclas y las fuentes crudas — para depurar la sincronía con ChatGPT u otro agente"
          >
            {pack === "busy" ? "Empacando…" : "Pack .zip"}
          </button>
          <button
            type="button"
            className={styles.remeasure}
            onClick={() => {
              clearScoreDiag();
              requestScoreDiagRemeasure();
            }}
            title="Descarta las medidas y pide a la franja que vuelva a medir el SVG"
          >
            Limpiar y volver a medir
          </button>
          {variant === "floating" && onClose !== undefined && (
            <button type="button" className={styles.close} onClick={onClose} aria-label="Cerrar diagnóstico">
              ✕
            </button>
          )}
        </span>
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
          {pack === "ok" && <div className={styles.muted}>pack bajado ✓</div>}
          {pack === "error" && <div className={styles.bad}>el pack no salió — mira la consola</div>}
        </div>
      </div>
    </aside>
  );
}
