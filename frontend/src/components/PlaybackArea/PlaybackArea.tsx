// description: Columna principal: consume el transporte único de la portada (useTransport) y decide qué suena, por este orden: la pieza publicada en el almacén (subida a mano, o pieza del catálogo elegida en la Library, que pide sus notas al backend), o la demo p01 (el Minuet in G major, BWV Anh. 114, del catálogo). Además gestiona las intervenciones del agente: la demostración (B-012.5) recorta con demoSubScore la ventana de compases de la pieza de la sesión y la carga al tempo pedido; el acompañamiento (B-012.7) suena solo la mano que mandó el backend desde el inicio de la sección, con la pieza entera aún en la cascada, y al acabar la sección vuelve la pieza normal. Reparte player a PlayerBar y PianoStage, se suscribe al canal de comandos del agente para pausar, reanudar y parar, y decide la portada de la barra con coverForPiece (exportada y con test).
// context: B-007.3/B-027.3/B-012.5/B-012.7/B-032.2; client component para no arrastrar AppHeader ni MentorPanel al bundle de cliente (page.tsx sigue siendo servidor). Si la pieza llega con autoPlay, arranca sola al cargarla. El transporte ya no nace aquí sino en TransportProvider (layout), así que la sesión y el piano comparten reloj; este componente sigue siendo el único punto que decide qué se carga y quién puede tocar el reloj, y el agente le manda órdenes por agent-commands y sus intervenciones llegan por agent-playback, sin que el WS toque el motor. En una ruta de sesión no carga la demo mientras la pieza de la sesión viaja al almacén (B-032.2). Mientras una intervención está activa la carga normal no la pisa (agentActiveRef) y al terminar se fuerza con reloadKey; desde B-032.6 los gates se desactivan mientras interviene la IA y, al volver el control, la práctica reanuda al inicio del compás demostrado (resumeReturn, con el tempo vigente) para que el gate se rearme. B-033.2: el switch «Modo espera» del PlayerBar multiplica esta decisión al configurar los gates (apagado, el transporte no se congela ni al volver el control tras la demo). El título y la portada de la barra también nacen aquí (la demo, el nombre del archivo subido o la ficha elegida), así que siempre nombran la pieza que suena (DEMO_PIECE_ID y DEMO_SONG_TITLE van juntos: p01 desde 2026-11-02). B-038: sin setPreroll propio (el estándar del motor manda en todos los modos) y los temporizadores de la demo de compás y del acompañamiento suman START_LEAD_S (la sección suena 2 s más tarde de lo que miden). B-037.5: la URL manda al entrar a la portada — con ?piece=<id> restaura la pieza (getPieceDetail → publishPianoPiece) y con &play=1 la arranca sonando (el «Reproducir» de la Library navega por la ruta); pieza distinta se carga, la misma sin play no se toca y un id inexistente limpia el parámetro y cae a la demo. 2026-12-27: pasa restPreview={!inSession} a PianoStage (en escucha libre la cascada muestra las notas en reposo; en sesión se mantiene el vacío con el preroll).

"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { demoSubScore } from "../../lib/agent-demo";
import { subscribeAgentPlayback } from "../../lib/agent-playback";
import { getPieceDetail, getPieceNotes } from "../../lib/api-client";
import type { PieceNotesResponse, PlayableNote } from "../../lib/api-client";
import {
  DEMO_PIECE_ID,
  clearPieceUrl,
  getPianoPiece,
  pieceRequestFromUrl,
  publishPianoPiece,
  subscribePianoPiece,
} from "../../lib/piece-store";
import { subscribeAgentCommand } from "../../lib/agent-commands";
import type { AgentHand } from "../../lib/hand-color";
import type { PianoPiece } from "../../lib/piece-store";
import { START_LEAD_S } from "../../lib/practice-gate";
import { audibleNotes, dimmedHand, evaluatedHand } from "../../lib/practice-mode";
import { getWaitModeSnapshot, subscribeWaitMode } from "../../lib/wait-mode-store";
import { getSessionSnapshot, subscribeSession } from "../../lib/session-store";
import { useTransport } from "../../lib/transport-context";
import { usePracticeModeChange } from "../PracticeModeBridge";
import { PlayerBar } from "../PlayerBar/PlayerBar";
import { PianoStage } from "../PianoStage/PianoStage";
import { ScoreStrip } from "../ScoreStrip/ScoreStrip";
import styles from "./PlaybackArea.module.css";
import type { PlaybackAreaProps } from "./PlaybackArea.types";

/** Título de la barra mientras no hay pieza elegida: el de la demo, para que
 *  lo que se anuncia y lo que suena no puedan desentonar. */
const DEMO_SONG_TITLE = "Bach – Minuet in G major";

/** Autor de la demo (p01, Minuet de Bach): el subtítulo de la barra. */
const DEMO_SONG_COMPOSER = "Johann Sebastian Bach";

/** Portada de la demo: la misma de su ficha en el catálogo (p01). */
const DEMO_COVER = "/assets/covers/bach.jpg";

/**
 * Portada que acompaña al título en la barra: la de la pieza elegida en la
 * Library, la de la demo mientras no haya ninguna, o null cuando la pieza no
 * tiene (subidas): entonces SongInfo pinta su glifo de reserva.
 * Pura, sin DOM, para poder testearla como shouldShowDock.
 */
export function coverForPiece(piece: PianoPiece | null): string | null {
  if (piece === null) return DEMO_COVER;
  if (piece.kind === "upload") return null;
  return piece.cover;
}

/** Ruta de una sesión de práctica: el id es un UUID4 (POST /sessions). */
const SESSION_PATH =
  /^\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Índice de compás acotado al final real de la rejilla (B-032.6). */
function clampMeasure(index: number, max: number): number {
  if (!Number.isFinite(index)) return 0;
  return Math.min(Math.max(Math.trunc(index), 0), Math.max(max, 0));
}

export function PlaybackArea({ octaves = ["C1", "C2", "C3"] }: PlaybackAreaProps) {
  const player = useTransport();
  const pathname = usePathname();
  // B-032.2: en una ruta de sesión no se carga la demo mientras la pieza de la
  // sesión viaja al almacén; antes se veía `p01` un instante en cada F5.
  const inSession = SESSION_PATH.test(pathname ?? "");
  const { load, play, pause, seek, stop, setAudible, setGateOptions, setTempoFactor } =
    player;
  // La pieza llega por el almacén: quien la elige puede estar en la Library y,
  // tras navegar, el transporte la encuentra ya puesta.
  const piece = useSyncExternalStore(subscribePianoPiece, getPianoPiece, getPianoPiece);
  // B-032.4: el modo de práctica de la sesión (si hay sesión) gobierna la
  // cascada (qué mano se atenúa) y el audio del transporte (qué mano suena).
  const session = useSyncExternalStore(
    subscribeSession,
    getSessionSnapshot,
    getSessionSnapshot,
  );
  const practiceMode = session.sessionId === null ? null : session.practiceMode;
  const studentHand = session.studentHand;
  const dimmed = practiceMode === null ? null : dimmedHand(practiceMode, studentHand);
  // B-033.2: el switch «Modo espera» del PlayerBar puede congelar-apagar la
  // espera del transporte en los gates de práctica (default: activado).
  const waitMode = useSyncExternalStore(subscribeWaitMode, getWaitModeSnapshot, getWaitModeSnapshot);
  // B-032.4: el selector publica el cambio; el puente lo manda al backend.
  const changePracticeMode = usePracticeModeChange();
  /** true si la partitura ya está cargada (para poder cambiar solo el audio). */
  const loadedRef = useRef(false);
  /** Última partitura del catálogo cargada (con su rejilla); la recorta la demo (B-012.5). */
  const scoreRef = useRef<PieceNotesResponse | null>(null);
  /** true mientras manda una intervención del agente: la carga normal no debe pisarla. */
  const agentActiveRef = useRef(false);
  /** Temporizador del final de la sección acompañada (B-012.7). */
  const accompanyTimerRef = useRef<number | null>(null);
  /** Temporizador del final de la demo local de un compás pedido por chat (B-033.8). */
  const localDemoTimerRef = useRef<number | null>(null);
  /**
   * B-033.8: pieza cuyo autoPlay está suprimido. Tras la demo de un compás
   * pedido por chat la pieza se recarga parada: el `autoPlay` con que se
   * publicó no vuelve a arrancar la canción por su cuenta. El autoPlay de una
   * publicación NUEVA (otra referencia de pieza) sigue mandando.
   */
  const suppressAutoPlayRef = useRef<PianoPiece | null>(null);
  /**
   * B-037.5: id de pieza pedido por la URL (`?piece=<id>`), leído UNA vez en el
   * primer render. Mientras la restauración está pendiente la demo no se carga
   * (evita el parpadeo p01); al publicarse la pieza el efecto de carga la trae.
   */
  const urlPieceRef = useRef<string | null | undefined>(undefined);
  if (urlPieceRef.current === undefined) urlPieceRef.current = pieceRequestFromUrl()?.id ?? null;
  /** Mano que toca la IA en el acompañamiento; tiñe la cascada (B-012.7). */
  const [agentHand, setAgentHand] = useState<AgentHand | null>(null);
  /** Contador para recargar la pieza normal cuando la intervención termina. */
  const [reloadKey, setReloadKey] = useState(0);
  /**
   * B-032.6: destino de la práctica tras la demostración. Al devolver el
   * control, la pieza se recarga y el transporte reanuda al inicio del compás
   * demostrado (con el tempo vigente) para que el gate se rearme.
   */
  const resumeRef = useRef<{
    fromMeasure: number;
    tempoFactor: number | null;
  } | null>(null);
  /**
   * B-032.6: si había un destino pendiente, lo aplica tras la recarga y
   * devuelve true (así el autoPlay de la pieza no dispara dos veces).
   */
  const resumeReturn = useCallback(
    (measures: { starts_s: number[] } | null): boolean => {
      const resume = resumeRef.current;
      resumeRef.current = null;
      if (resume === null || !measures || measures.starts_s.length === 0) return false;
      const target =
        measures.starts_s[clampMeasure(resume.fromMeasure, measures.starts_s.length - 1)];
      if (!Number.isFinite(target)) return false;
      const factor = resume.tempoFactor ?? 1;
      setTempoFactor(factor);
      // Los segundos de la rejilla son de partitura; el motor los pide escalados.
      seek(target / factor);
      void play().catch(() => undefined);
      return true;
    },
    [play, seek, setTempoFactor],
  );

  // El chat manda pausar/reanudar/parar por su propio canal: solo el transporte
  // puede tocar el reloj, así que el agente no llega al motor de otra forma.
  // B-033.8: `mostrar_compas` demuestra UN compás pedido por el alumno SIN
  // sustituir la partitura: seek al inicio del compás sobre la pieza completa —
  // la rejilla de arriba (compás "x de 36") no cambia nunca y al terminar no
  // hay nada que restaurar por recarga. Al acabar queda pausado EN el compás
  // pedido, listo para que el alumno siga la canción desde ahí.
  useEffect(() => {
    const clearLocalDemo = () => {
      if (localDemoTimerRef.current !== null) {
        window.clearTimeout(localDemoTimerRef.current);
        localDemoTimerRef.current = null;
      }
    };

    /** El modo del alumno vuelve (gates y qué suena), como al terminar una
     *  intervención del agente. `notes` es la partitura que estaba cargada. */
    const restoreStudentMode = (notes: PlayableNote[] | null) => {
      setGateOptions({
        enabled:
          waitMode.enabled && (practiceMode === "one_hand" || practiceMode === "both_hands"),
        hand: evaluatedHand(practiceMode ?? "observe", studentHand) ?? "both",
      });
      if (notes !== null) {
        setAudible(audibleNotes(notes, practiceMode ?? "observe", studentHand));
      }
    };

    // Fin de la demo SIN rejilla (no se puede acotar el compás): recarga la
    // pieza parada, con el autoPlay de la publicación suprimido (B-033.8).
    const restoreFromLocalDemo = (notes: PlayableNote[] | null) => {
      clearLocalDemo();
      agentActiveRef.current = false;
      if (piece !== null) suppressAutoPlayRef.current = piece;
      stop();
      restoreStudentMode(notes);
      setReloadKey((key) => key + 1);
    };

    /** Demuestra el compás `measure` (1-based, como lo cuenta el alumno). */
    const showMeasureLocal = (measure: number) => {
      clearLocalDemo();
      stop();
      // La demo no es del alumno: sin espera congelada mientras suena el tramo.
      setGateOptions({ enabled: false });
      const loaded = scoreRef.current;
      const pieceId = piece?.kind === "catalog" ? piece.id : DEMO_PIECE_ID;
      const pending = loaded
        ? Promise.resolve(loaded)
        : getPieceNotes(pieceId, undefined, { withHands: true });
      pending
        .then((score) => {
          scoreRef.current = score;
          const grid = score.measures;
          if (grid === null || grid.starts_s.length === 0) {
            // Sin rejilla no hay compases que acotar: demo de la pieza entera
            // (demoSubScore) con la restauración por recarga de siempre.
            agentActiveRef.current = true;
            const sub = demoSubScore(score, {
              fromMeasure: measure - 1,
              toMeasure: measure - 1,
              tempoFactor: null,
            });
            if (sub.notes.length === 0) {
              restoreFromLocalDemo(score.notes);
              return;
            }
            load(sub.notes, {
              tempo_bpm: score.tempo ?? undefined,
              duration_s: sub.duration_s,
              measures: sub.measures,
            });
            loadedRef.current = true;
            void play().catch(() => undefined);
            localDemoTimerRef.current = window.setTimeout(
              () => restoreFromLocalDemo(score.notes),
              // B-038: la cuenta atrás estándar retrasa el arranque del sub-score
            // (posición 0 tras la carga), así que el temporizador lo incluye.
            sub.duration_s * 1000 + START_LEAD_S * 1000 + 250,
            );
            return;
          }

          // Con rejilla: la pieza COMPLETA sigue cargada — la demo es un seek,
          // no una carga recortada. El mentor muestra la pieza entera (la parte
          // audible del alumno vuelve al acabar; en «dos manos» el transporte
          // calla, así que sin esto la demo sería muda).
          const factor = player.tempoFactor ?? 1;
          const index = clampMeasure(measure - 1, grid.starts_s.length - 1);
          const start = grid.starts_s[index];
          const end =
            index === grid.starts_s.length - 1 ? grid.end_s : grid.starts_s[index + 1];
          setAudible(score.notes);
          // Los segundos de la rejilla son de partitura; el motor los pide
          // escalados por el factor de tempo vigente (igual que resumeReturn).
          seek(start / factor);
          void play().catch(() => undefined);
          // Al acabar el compás: pausa y queda EN el compás pedido — el alumno
          // le da a play y la canción sigue desde ahí, sin reiniciarse.
          localDemoTimerRef.current = window.setTimeout(() => {
            clearLocalDemo();
            pause();
            seek(start / factor);
            restoreStudentMode(score.notes);
          // B-038: el seek parado arranca con la cuenta atrás estándar.
          }, ((end - start) / factor) * 1000 + START_LEAD_S * 1000 + 250);
        })
        .catch(() => {
          // Sin partitura no hay compás que demostrar; el modo vuelve igual.
          restoreStudentMode(null);
        });
    };

    return subscribeAgentCommand(({ command, measure }) => {
      if (command === "pausar") pause();
      else if (command === "reanudar") play();
      else if (command === "parar") stop();
      else if (command === "mostrar_compas" && typeof measure === "number") {
        showMeasureLocal(measure);
      }
    });
  }, [
    piece,
    player.tempoFactor,
    load,
    play,
    pause,
    seek,
    stop,
    setAudible,
    setGateOptions,
    setReloadKey,
    practiceMode,
    studentHand,
    waitMode.enabled,
  ]);

  useEffect(() => {
    // Con una intervención del agente en marcha el transporte toca lo que
    // manda el agente: la carga normal espera (y se re-ejecuta al terminar,
    // vía reloadKey).
    if (agentActiveRef.current) return;

    // B-032.2: en /{id} sin pieza publicada todavía (F5, URL directa) se espera
    // a la reconciliación de PracticeBridge; cargar la demo hacía parpadear p01.
    if (inSession && piece === null) return;

    // B-037.5: con una restauración de URL pendiente (el ref la anota en el
    // primer render) NO se carga nada por su cuenta — ni la demo ni una pieza
    // vieja del almacén: la URL manda al entrar a la portada, y el efecto de
    // abajo publica la pieza pedida (aquí solo provocaría el parpadeo p01).
    if (urlPieceRef.current !== null) return;

    // Partitura ya en memoria (subida a mano): se carga tal cual, sin backend.
    if (piece?.kind === "upload") {
      scoreRef.current = null;
      load(piece.notes, {
        // B-032.4: el modo decide qué parte suena; la cascada sigue con todo.
        audible: audibleNotes(piece.notes, practiceMode ?? "observe", studentHand),
        tempo_bpm: piece.tempo ?? undefined,
        duration_s: piece.duration_seconds ?? undefined,
        measures: piece.measures,
      });
      loadedRef.current = true;
      if (resumeReturn(piece.measures)) return;
      // B-033.8: el autoPlay suprimido (demo de compás ya restaurada) no
      // reinicia la canción; una publicación nueva (otra referencia) sí.
      if (piece.autoPlay && suppressAutoPlayRef.current !== piece) {
        void play().catch(() => undefined);
      }
      return;
    }

    // Del catálogo (o la demo): la partitura la sirve el backend.
    let cancelled = false;
    const pieceId = piece?.kind === "catalog" ? piece.id : DEMO_PIECE_ID;
    const autoPlay = piece?.kind === "catalog" && piece.autoPlay === true;
    // Con la mano de cada nota para teñir la cascada por lado (D-002.1).
    getPieceNotes(pieceId, undefined, { withHands: true })
      .then((score) => {
        if (cancelled) return;
        scoreRef.current = score;
        load(score.notes, {
          // B-032.4: en «una mano» suena la contraria y en «dos manos» calla el
          // transporte; la cascada sigue mostrando la pieza entera.
          audible: audibleNotes(score.notes, practiceMode ?? "observe", studentHand),
          tempo_bpm: score.tempo ?? undefined,
          duration_s: score.duration_seconds ?? undefined,
          measures: score.measures,
        });
        loadedRef.current = true;
        if (resumeReturn(score.measures)) return;
        // B-033.8: el autoPlay suprimido (demo de compás ya restaurada) no
        // reinicia la canción; una publicación nueva (otra referencia) sí.
        if (autoPlay && suppressAutoPlayRef.current !== piece) {
          void play().catch(() => undefined);
        }
      })
      .catch(() => {
        // Sin partitura no hay resaltado ni cascada; la página sigue funcionando.
      });
    return () => {
      cancelled = true;
    };
    // `practiceMode` y `studentHand` no entran: cambiar de modo no recarga la
    // partitura (eso lo hace el efecto de `setAudible` de más abajo), así que
    // la posición del transporte no se reinicia (B-032.4). `engineEpoch` entra
    // para que, si el motor se recrea, la partitura se vuelva a cargar en él.
  }, [inSession, load, play, piece, reloadKey, resumeReturn, player.engineEpoch]);

  // B-037.5: la URL manda al entrar a la portada. `?piece=<id>` restaura la
  // pieza (ficha vía getPieceDetail, cargada y parada) y `&play=1` —el
  // «Reproducir en Piano» de la Library— la restaura arrancando, igual que
  // lo hacía el publish directo: pieza distinta se carga; la MISMA con
  // play=1 se reinicia (nueva publicación, nueva carga, autoPlay); la misma
  // sin play no se toca (está ya cargada, quizá sonando). El ref anota la
  // petición pendiente para que el efecto de carga no monte nada por su
  // cuenta; se limpia al resolver (o al fallar: id inexistente limpia el
  // parámetro y cae a la demo vía reloadKey). El id se lee de la URL EN el
  // efecto (no del ref): StrictMode remonta los efectos en dev y un consumo
  // en la primera pasada lo dejaría sin restaurar. En una ruta de sesión la
  // pieza la trae el puente de práctica: aquí no se pisa.
  useEffect(() => {
    if (inSession) {
      urlPieceRef.current = null;
      return;
    }
    const request = pieceRequestFromUrl();
    urlPieceRef.current = request?.id ?? null;
    if (request === null) return;
    let cancelled = false;
    getPieceDetail(request.id)
      .then((detail) => {
        if (cancelled) return;
        const current = getPianoPiece();
        const samePiece = current?.kind === "catalog" && current.id === request.id;
        if (samePiece && !request.play) {
          urlPieceRef.current = null;
          return;
        }
        urlPieceRef.current = null;
        publishPianoPiece({
          kind: "catalog",
          id: request.id,
          title: detail.title ?? request.id,
          cover: detail.cover ?? null,
          composer: detail.composer ?? null,
          autoPlay: request.play || undefined,
        });
      })
      .catch(() => {
        if (cancelled) return;
        urlPieceRef.current = null;
        clearPieceUrl();
        setReloadKey((key) => key + 1);
      });
    return () => {
      cancelled = true;
    };
  }, [inSession, setReloadKey]);

  /**
   * B-032.4: cambiar de modo o de mano cambia solo lo que suena. La partitura
   * no se recarga y el transporte no se reinicia: el motor recibe la nueva
   * parte audible (`setAudible`) y conserva la posición.
   *
   * `reloadKey` entra porque al terminar una intervención del agente el
   * audio vuelve al modo del alumno (no a «la pieza normal»).
   */
  useEffect(() => {
    if (practiceMode === null) return;
    if (agentActiveRef.current) return;
    const notes = piece?.kind === "upload" ? piece.notes : scoreRef.current?.notes;
    if (!notes) return;
    setAudible(audibleNotes(notes, practiceMode, studentHand));
  }, [practiceMode, studentHand, piece, setAudible, reloadKey]);

  /**
   * B-032.5: activa los gates en modos de práctica. En «observar» se desactivan.
   * B-038: el margen de arranque ya no se fija aquí — lo manda el motor
   * (START_LEAD_S, igual en todos los modos).
   */
  useEffect(() => {
    // B-038: el margen de arranque lo manda el motor (START_LEAD_S para todos
    // los modos); aquí solo se configuran los gates por modo.
    if (practiceMode === null || practiceMode === "observe") {
      setGateOptions({ enabled: false, hand: "both" });
      return;
    }
    const hand = evaluatedHand(practiceMode, studentHand) ?? "both";
    // B-033.2: el switch «Modo espera» multiplica aquí — apagarlo quita la
    // espera (el transporte no se congela en los gates) sin tocar el modo.
    setGateOptions({ enabled: waitMode.enabled, hand });
  }, [practiceMode, studentHand, setGateOptions, player.engineEpoch, waitMode.enabled]);

  // Las intervenciones del agente (B-012.5/B-012.7): la demostración recorta la
  // ventana de compases; el acompañamiento deja sonando solo la mano de la IA
  // desde el inicio de la sección, con la pieza entera aún en pantalla. Al
  // terminar, se detiene y vuelve la pieza normal. Igual que los comandos del
  // chat, solo el transporte puede tocar el reloj, así que el WS no llega al motor.
  useEffect(() => {
    const clearAccompanyTimer = () => {
      if (accompanyTimerRef.current !== null) {
        window.clearTimeout(accompanyTimerRef.current);
        accompanyTimerRef.current = null;
      }
    };

    const restorePiece = (
      resumeFromMeasure?: number | null,
      tempoFactor?: number | null,
    ) => {
      clearAccompanyTimer();
      agentActiveRef.current = false;
      // La cascada vuelve a los colores de la partitura.
      setAgentHand(null);
      stop();
      // B-032.6: los gates vuelven al modo de práctica, que es lo que el
      // estudiante estaba haciendo. B-033.2: con el switch «espera» apagado,
      // tampoco aquí se reactiva la espera.
      setGateOptions({
        enabled:
          waitMode.enabled && (practiceMode === "one_hand" || practiceMode === "both_hands"),
        hand: evaluatedHand(practiceMode ?? "observe", studentHand) ?? "both",
      });
      // B-032.6: reanudar al inicio del compás que se estaba demostrando; sin
      // destino, la recarga del B-032.4 repone el modo del alumno como antes.
      if (typeof resumeFromMeasure === "number" && Number.isFinite(resumeFromMeasure)) {
        resumeRef.current = {
          fromMeasure: resumeFromMeasure,
          tempoFactor: typeof tempoFactor === "number" ? tempoFactor : null,
        };
      }
      // B-032.4: recarga la pieza con el modo del alumno (el efecto de
      // arriba): no con «la pieza normal», sino con lo que el alumno estaba
      // practicando (audio y atenuación).
      setReloadKey((key) => key + 1);
    };

    const unsubscribe = subscribeAgentPlayback(({ event }) => {
      if (event.kind === "stop") {
        restorePiece(event.resumeFromMeasure ?? null, event.tempoFactor ?? null);
        return;
      }

      clearAccompanyTimer();
      agentActiveRef.current = true;
      stop();
      // B-032.6: los gates se desactivan mientras interviene la IA: quien
      // toca la demo no es el estudiante y una espera congelaría la demo.
      setGateOptions({ enabled: false });
      // La demostración no tiñe la cascada; el acompañamiento sí.
      setAgentHand(event.kind === "accompany" ? event.plan.hand : null);
      const loaded = scoreRef.current;
      const pending =
        loaded && loaded.piece_id === event.pieceId
          ? Promise.resolve(loaded)
          : getPieceNotes(event.pieceId, undefined, { withHands: true });
      pending
        .then((score) => {
          if (!agentActiveRef.current) return;
          scoreRef.current = score;

          if (event.kind === "demo") {
            const sub = demoSubScore(score, event.window);
            if (sub.notes.length === 0) return;
            load(sub.notes, {
              tempoFactor: event.window.tempoFactor ?? undefined,
              tempo_bpm: score.tempo ?? undefined,
              duration_s: sub.duration_s,
              measures: sub.measures,
            });
            loadedRef.current = true;
            void play().catch(() => undefined);
            return;
          }

          // Acompañamiento: la cascada sigue con la pieza entera (las dos manos)
          // y el audio sale solo de las notas que mandó el backend.
          load(score.notes, {
            audible: event.plan.notes,
            tempoFactor: event.plan.tempoFactor ?? undefined,
            tempo_bpm: score.tempo ?? undefined,
            duration_s: score.duration_seconds ?? undefined,
            measures: score.measures,
          });
          loadedRef.current = true;
          seek(event.plan.from_s);
          void play().catch(() => undefined);

          // La sección acaba y la IA deja de sonar: vuelve la pieza normal.
          const factor = event.plan.tempoFactor ?? 1;
          // B-038: el seek parado del acompañamiento arranca con la cuenta
          // atrás estándar, y el corta al acabar la sección la incluye.
          accompanyTimerRef.current = window.setTimeout(
            restorePiece,
            (event.plan.duration_s / factor) * 1000 + START_LEAD_S * 1000 + 250,
          );
        })
        .catch(() => {
          // Sin partitura no hay intervención sonora; el indicador y el
          // bloqueo del teclado siguen siendo del backend.
        });
    });

    return () => {
      unsubscribe();
      clearAccompanyTimer();
    };
  }, [load, play, seek, stop, setGateOptions, practiceMode, studentHand, waitMode.enabled]);

  // La barra anuncia la demo, el nombre del archivo subido o el título elegido
  // en la Library: el título siempre es la pieza que suena, nunca un marcador.
  const songTitle =
    piece === null
      ? inSession
        ? "Cargando pieza…"
        : DEMO_SONG_TITLE
      : piece.kind === "upload"
        ? piece.filename
        : piece.title;
  // Y la portada sigue la misma historia (null → SongInfo dibuja su glifo).
  const songCover = coverForPiece(piece);
  // El subtítulo de la barra es el AUTOR de la pieza: el de la ficha elegida
  // (Library, chat o sesión), nada en las subidas y el de la demo en la
  // portada sin pieza. Nada de "Piano Arrangement" inventado.
  const songComposer =
    piece === null
      ? DEMO_SONG_COMPOSER
      : piece.kind === "catalog"
        ? piece.composer ?? null
        : null;

  return (
    <div className={styles.area}>
      <PlayerBar
        player={player}
        songTitle={songTitle}
        songCover={songCover}
        arrangement={songComposer}
        practiceMode={practiceMode}
        studentHand={studentHand}
        practiceSuspended={agentHand !== null}
        onPracticeModeChange={changePracticeMode}
      />
      {process.env.NODE_ENV === "production" && player.soundProgress < 1 && (
        <div
          style={{
            height: 4,
            background: "rgba(255,255,255,0.15)",
            borderRadius: 2,
            overflow: "hidden",
            margin: "4px 0",
          }}
          aria-label="Cargando sonidos del piano"
          role="progressbar"
          aria-valuenow={Math.round(player.soundProgress * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            style={{
              width: `${Math.round(player.soundProgress * 100)}%`,
              height: "100%",
              background: "#d4af37",
              transition: "width 0.2s ease",
            }}
          />
        </div>
      )}
      <PianoStage
        player={player}
        octaves={octaves}
        agentHand={agentHand}
        dimmedHand={dimmed}
        restPreview={!inSession}
      />
      {/* B-037.2: la franja de partitura grabada, desplegada por defecto
          (2026-12-27). Es
          una vista de estudio del mismo reloj: no toca la cascada ni la práctica. */}
      <ScoreStrip player={player} />
    </div>
  );
}
