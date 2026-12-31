// description: Estanque del escenario: compone NoteFallGrid (la cascada con el schedule de la pieza entera como referencia de estudio) y Keyboard (la verdad del sonido, que desde B-032.9 compone su schedule de sombras audible por modo). B-037.4: pasa a la cascada la cuenta atrás del arranque seekado (countdown_s = prerollRemaining_s solo en preroll de un adelanto; la del inicio viaja y no la lleva). 2026-12-27: reenvía restPreview (escucha libre) para que la cascada no se vacíe en reposo.
// context: El schedule se reconstruye al cambiar de pieza o de factor; la cascada y el teclado beben de fuentes distintas a propósito desde B-032.9: la primera pinta la pieza entera, el segundo el audible del modo.

"use client";
// hijos son hermanos y por eso comparten posición y schedule por props.

import { useMemo } from "react";

import { buildSchedule } from "../../lib/playback-schedule";
import { Keyboard } from "./Keyboard/Keyboard";
import { NoteFallGrid } from "./NoteFallGrid/NoteFallGrid";
import styles from "./PianoStage.module.css";
import type { PianoStageProps } from "./PianoStage.types";

export function PianoStage({
  player,
  octaves = ["C1", "C2", "C3"],
  agentHand = null,
  dimmedHand = null,
  restPreview = false,
  progress = 0,
  overlay = null,
}: PianoStageProps) {
  // El schedule solo se reconstruye al cambiar de pieza o de factor (no en cada tick).
  const schedule = useMemo(
    () => buildSchedule(player.notes, player.tempoFactor),
    [player.notes, player.tempoFactor],
  );
  const progressClamped = Math.min(Math.max(progress, 0), 100);

  return (
    <section className={styles.stage} aria-label="Piano">
      {/* 2026-12-31: barra de progreso fina (3 px) en el top:0 de la cascada al
          estilo YouTube; sustituye a ProgressBar del PlayerBar en ≤1200 px. */}
      <div
        className={styles.progressTrack}
        role="progressbar"
        aria-label="Progreso de reproducción"
        aria-valuenow={Math.round(progressClamped)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <span className={styles.progressFill} style={{ width: `${progressClamped}%` }} />
      </div>
      {overlay}
      <NoteFallGrid
        octaves={octaves}
        schedule={schedule}
        status={player.status}
        getPosition={player.getDisplayPosition}
        agentHand={agentHand}
        dimmedHand={dimmedHand}
        // B-037.4: cuenta atrás 3-2-1 SOLO del arranque seekado (la pantalla
        // espera quieta); la del inicio viaja por su región vacía y no la lleva.
        countdown_s={player.status === "preroll" && player.prerollSeeked ? player.prerollRemaining_s : null}
        restPreview={restPreview}
      />
      {/* B-032.9: el teclado compone su schedule de sombras según el modo (el
          audible que suena de verdad), no el de la pieza entera de la cascada. */}
      <Keyboard player={player} />
    </section>
  );
}
