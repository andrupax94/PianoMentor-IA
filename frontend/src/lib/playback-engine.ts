// description: Motor de transporte sin framework (play/pausa/stop/seek) con reloj y voz inyectados; con audible (B-012.7) la cascada sigue midiendo la pieza entera pero el audio sale solo de una parte (la mano de la IA). En modo espera el gate congela cuando la posición LLEGA a su tiempo (no en horizonte), el audio no se programa más allá del gate y las notas de su instante suenan al reanudar (B-032.5/B-032.8). El snapshot expone desde B-033.2 también `upcomingGate` — el primer gate sin tocar a la posición en curso, incluso con los gates apagados — para que el robot de depuración pueda conducirse en flujo (sin espera, no hay currentGate). Ajuste 2026-11-07: markGatePlayed(time_s) marca como tocado el gate satisfecho por anticipación y el transporte lo cruza sonando, sin congelar. Segundo ajuste del día (petición del usuario): margen al empezar SIEMPRE — el preroll ya no depende de los gates: play() desde el 0 cuenta atrás (objetivo = valor explícito de setPreroll o un compás/2 s por defecto, menos la demora que la pieza ya trae en su silencio inicial) así el Stop→play y el relanzamiento del robot también muestran las barras cayendo; reanudar de mitad de pieza no cuenta atrás.
// context: B-006.2/B-012.7/B-032.5/B-032.8/B-033.2/B-037.4; testeable con tiempo falso. usePlayback lo viste con React+WebAudio. La reprogramación tras silence() parte de scheduledUpto, que nace antes del t=0 para que la primera nota entre en la ventana de eventos (from, upto]. B-038: el arranque es estándar en los tres casos (desde el inicio con RECORTE del silencio propio — s0 = max(0, primeraNota − START_LEAD); desde un seek parado con lead de aire; reanudar tras pausa sin cuenta atrás POR DEFECTO — play(true) la pide), con prerollStartPos_s como posición de aterrizaje de la cuenta (display de s0−preroll a s0). B-037.4 (bug del usuario, 2026-12-07): en el arranque SEEKADO —y en la reanudación de pausa con cuenta (play(true)) a posición > 0— el display NO retrocede durante la cuenta (viajar de T−lead a T mostraba caer en silencio las barras del tramo saltado): se queda congelado en el punto y la música arranca ahí sin salto; la cuenta desde el PRINCIPIO conserva su viaje. setPreroll(null) retira el override y devuelve el estándar (la política por sesión vive en usePlayback: el aire y el contador 3-2-1 son exclusivos de la práctica con sesión).

import {
  buildSchedule,
  clampPosition,
  clampTempoFactor,
  eventsInWindow,
  type ScheduledEvent,
} from "./playback-schedule";
import { assignMeasure, CHORD_TOLERANCE_S, START_LEAD_S, gatesForSchedule, type Gate, type GateHand } from "./practice-gate";
import { decayOffset_s, gateOvershoot_s, waitingGateOffset_s } from "./gate-display";
import type { PieceMeasures, PlayableNote } from "./api-client";
import { audioTrace } from "./audio-trace";

export type { ScheduledEvent };

export type PlaybackStatus = "stopped" | "playing" | "paused" | "waiting" | "preroll";

/** Reloj en segundos (p. ej. AudioContext.currentTime o un contador falso en tests). */
export interface PlaybackClock {
  now(): number;
}

/** Salida de audio: programa una nota en un instante del reloj o silencia todo. */
export interface NoteVoice {
  scheduleNote(event: ScheduledEvent, atTime_s: number): void;
  silence(options?: { keepAudition?: boolean }): void;
}

export interface PlaybackSnapshot {
  status: PlaybackStatus;
  position_s: number;
  tempoFactor: number;
  duration_s: number;
  /** Tempo real de la pieza en BPM (null si se desconoce). */
  tempo_bpm: number | null;
  /** Tempo efectivo para la UI: BPM × factor (null si se desconoce la base). */
  effective_bpm: number | null;
  /** Gate actual cuando el transporte está esperando (B-032.5). */
  currentGate: Gate | null;
  /**
   * Primer gate aún sin tocar que llega a la posición en curso, esté o no en
   * espera (B-033.2, robot en modo flujo): con el modo espera apagado el
   * transporte nunca llega a congelarse — no hay `currentGate` — y el pianista
   * robot se conduce por este gate venidero, igual que la cascada pasa las
   * notas. En espera coincide con `currentGate`.
   */
  upcomingGate: Gate | null;
  /** Tiempo restante de preroll en segundos; null fuera del preroll (B-032.5). */
  prerollRemaining_s: number | null;
  /**
   * Cuenta atrás de un arranque SEEKADO (B-037.4): el display espera congelado
   * en el punto (sin retroceder al tramo saltado). Es la que pinta la cuenta
   * 3-2-1 en la cascada; la del arranque desde el principio viaja y no la lleva.
   */
  prerollSeeked: boolean;
  /** Instante de reloj en que entró en waiting; null si no espera (B-032.5). */
  waitingSince_wall_s: number | null;
}

const DEFAULT_HORIZON_S = 0.1;

/**
 * Silencio del transporte: corta el audio programado de la pieza, pero respeta
 * la tecla que el alumno mantiene pulsada. Un `silence()` a secas la mataba con
 * fade de 0.03 s — cargar, pausar, parar, buscar o cambiar el tempo cortaban de
 * golpe la audición viva mientras el reproductor dejaba su cola (petición del
 * usuario, 2026-11-08). La tecla la suelta su propio `noteOff`, con la cola de
 * `TAIL_S`.
 */
const SILENCE_KEEP_AUDITION = { keepAudition: true } as const;

const INITIAL_SNAPSHOT: PlaybackSnapshot = {
  status: "stopped",
  position_s: 0,
  tempoFactor: 1.0,
  duration_s: 0,
  tempo_bpm: null,
  effective_bpm: null,
  currentGate: null,
  upcomingGate: null,
  prerollRemaining_s: null,
  prerollSeeked: false,
  waitingSince_wall_s: null,
};

/** Un tempo base solo vale si es un número finito y positivo. */
function cleanTempo(tempo_bpm: number | null | undefined): number | null {
  if (typeof tempo_bpm !== "number" || !Number.isFinite(tempo_bpm) || tempo_bpm <= 0) {
    return null;
  }
  return tempo_bpm;
}

/** Fin de la partitura: el mayor `start + duration` de sus notas (0 si no hay). */
function scoreEnd(notes: PlayableNote[]): number {
  return notes.reduce(
    (max, note) =>
      Number.isFinite(note.start_seconds) && Number.isFinite(note.duration_seconds)
        ? Math.max(max, note.start_seconds + note.duration_seconds)
        : max,
    0,
  );
}

/**
 * Reproductor determinista: la posición solo depende del reloj inyectado.
 * Los tiempos internos van en segundos de partitura ya escalados por el factor.
 */
export class PlaybackEngine {
  private readonly clock: PlaybackClock;
  private readonly voice: NoteVoice;
  private readonly horizon_s: number;

  private notes: PlayableNote[] = [];
  /** Notas que suenan: por defecto la partitura entera; el acompañamiento (B-012.7) suena solo una mano. */
  private audible: PlayableNote[] = [];
  /** Notas usadas para los gates del modo espera (B-032.5): siempre la partitura entera, filtrada por mano por `gateHand`. */
  private gateEvents: ScheduledEvent[] = [];
  /** Fin de la partitura cargada (no solo de lo audible): el transporte no se corta a media pieza. */
  private scoreEnd_s = 0;
  private events: ScheduledEvent[] = [];
  private status: PlaybackStatus = "stopped";
  private tempoFactor = 1.0;
  private baseTempo_bpm: number | null = null;
  private baseDuration_s = 0;
  private duration_s = 0;
  private position_s = 0;
  private anchorWall_s = 0;
  private anchorPos_s = 0;
  private scheduledUpto_s = 0;
  /** Opciones de gates (B-032.5). */
  private gateEnabled = false;
  private gateHand: GateHand = "both";
  private currentGate: Gate | null = null;
  private waitingSince_wall_s: number | null = null;
  /**
   * B-032.8: sobresalto del gate congelado (el margen fijo con el que se
   * entró; un cambio de factor de tempo mientras se espera no lo reescala).
   */
  private waitingOvershoot_s = 0;
  /** B-032.8: tecla errónea en Marcha (offset que se desvanece hasta la línea). */
  private wrongResetSince_wall_s: number | null = null;
  private wrongResetOffset_s = 0;
  /** B-032.8: exceso visual que la barra lleva cuando el hit llega antes del rebobinado. */
  private hitLead_s = 0;
  private hitLeadSince_wall_s: number = 0;
  /**
   * B-032.8: el tiempo del último gate ya tocado (hit, salto o entrada en
   * waiting). La selección de gates no repite nada hasta aquí: sin esto, un
   * gate en la posición exacta (el primero de la pieza) se repetía para
   * siempre con la nueva semántica de `gateAt`.
   */
  private gatesPlayedUntil_s = -Number.MAX_SAFE_INTEGER;
  /**
   * Duración ACTIVA del preroll: la fija play() al empezar desde cero
   * (B-032.5). El ajuste del 2026-11-07 (petición del usuario) hace que el
   * motor SIEMPRE dé margen al empezar la pieza — el Stop apagaba los
   * gates y el play arrancaba en la primera tecla sin tiempo para ver
   * caer las barras.
   */
  private preroll_s = 0;
  /** ¿Fijó el llamador (setPreroll) el objetivo? Si no, manda el estándar B-038. */
  private prerollExplicit = false;
  private prerollElapsed_s = 0;
  /**
   * B-038: posición donde AERRIZA la cuenta atrás (el arranque recortado o el
   * punto seekado). El display va de `prerollStartPos_s − preroll` a esa
   * posición; para el caso clásico (arranque en 0) es el comportamiento de
   * siempre (display de −preroll a 0).
   */
  private prerollStartPos_s = 0;
  /**
   * B-037.4 (bug del usuario, 2026-12-07): cuenta atrás de un arranque SEEKADO
   * (stop → adelantar → play). El display NO retrocede: viajar de T−lead a T
   * mostraba caer en silencio las barras del tramo saltado (notas previas al
   * punto que ya no suenan). El aire se queda en el punto y la música arranca
   * ahí. El arranque desde el PRINCIPIO conserva su cuenta viajera (la
   * petición del usuario es solo quitar el retroceso del adelanto).
   */
  private prerollSeeked = false;
  /**
   * B-032.6: inicios de compás de la pieza en segundos de partitura sin
   * escalar, para que los gates reporten el compás al backend (las reglas de
   * strikes cuentan por compás).
   */
  private measureStarts: number[] = [];

  constructor(clock: PlaybackClock, voice: NoteVoice, horizon_s = DEFAULT_HORIZON_S) {
    this.clock = clock;
    this.voice = voice;
    this.horizon_s = horizon_s;
  }

  /**
   * Cambia la parte audible sin tocar la partitura (B-032.4): el modo de
   * práctica cambia qué suena (la mano contraria, o nada en «dos manos») sin
   * recargar la partitura ni reiniciar la posición. Reconstruye el schedule
   * como hace `setTempoFactor`.
   */
  setAudible(audible: PlayableNote[]): void {
    if (this.status === "playing" || this.status === "waiting") {
      this.position_s = this.currentPosition();
    }
    this.audible = audible;
    this.events = buildSchedule(this.audible, this.tempoFactor);
    this.duration_s = this.scaledDuration();
    this.scheduledUpto_s = this.position_s;
    this.voice.silence(SILENCE_KEEP_AUDITION);
    if (this.status === "playing" || this.status === "waiting") {
      this.anchorWall_s = this.clock.now();
      this.anchorPos_s = this.position_s;
    }
  }

  /** Carga una partitura y deja el transporte parado al inicio, a factor 1.0 salvo indicación. */
  load(
    notes: PlayableNote[],
    options?: {
      tempoFactor?: number;
      duration_s?: number;
      tempo_bpm?: number;
      /**
       * Notas que suenan, si no es toda la partitura (B-012.7): la cascada y el
       * compás siguen leyendo `notes`, pero el audio sale de esta lista. Es lo
       * que permite que la IA acompañe con una mano sin borrar la otra de la vista.
       */
      audible?: PlayableNote[];
      /**
       * Rejilla de compases de la pieza (B-032.6): la usa el modo espera para
       * reportar el compás de cada gate al backend.
       */
      measures?: PieceMeasures | null;
    },
  ): void {
    this.voice.silence(SILENCE_KEEP_AUDITION);
    this.notes = notes;
    this.audible = options?.audible ?? notes;
    this.tempoFactor = clampTempoFactor(options?.tempoFactor ?? 1.0);
    this.baseTempo_bpm = cleanTempo(options?.tempo_bpm);
    this.events = buildSchedule(this.audible, this.tempoFactor);
    this.gateEvents = buildSchedule(this.notes, this.tempoFactor);
    this.measureStarts = [...(options?.measures?.starts_s ?? [])];
    this.scoreEnd_s = scoreEnd(notes);
    this.baseDuration_s = Math.max(options?.duration_s ?? 0, 0);
    this.duration_s = this.scaledDuration();
    this.status = "stopped";
    this.position_s = 0;
    // La programación arranca antes del inicio: la ventana de eventos es
    // (from, upto], y con from=0 quedaba fuera la nota que empieza en el
    // segundo 0 (el primer MI del Prelude en A nunca sonaba).
    this.scheduledUpto_s = -CHORD_TOLERANCE_S;
    this.prerollSeeked = false;
    this.currentGate = null;
    this.waitingSince_wall_s = null;
    this.waitingOvershoot_s = 0;
    this.wrongResetSince_wall_s = null;
    this.wrongResetOffset_s = 0;
    this.hitLead_s = 0;
    // B-032.8: nada tocado todavía (el primero de la pieza vuelve a contar).
    this.gatesPlayedUntil_s = -Number.MAX_SAFE_INTEGER;
    this.prerollElapsed_s = 0;
  }

  play(countdownOnResume = false): void {
    if (this.status === "playing" || this.status === "preroll" || this.status === "waiting" || this.notes.length === 0) return;
    if (this.position_s >= this.duration_s) {
      this.position_s = 0;
      // Antes del inicio: la nota del segundo 0 vuelve a ser programable.
      this.scheduledUpto_s = -CHORD_TOLERANCE_S;
    }

    // B-038: estándar de arranque (petición del usuario, 2026-12-03): SIEMPRE
    // `lead` segundos de aire antes de lo que va a sonar, en todos los ámbitos.
    // - Reanudar tras pausa: sin cuenta atrás por defecto; `countdownOnResume`
    //   (B-037.4, 2026-12-07, EN SESIÓN) la pide también al volver de pausa:
    //   la pausa se trata como un arranque en el punto pausado (congelado si
    //   es > 0, viajero si 0 — mismo trato que un seek a ese punto).
    // - Desde el inicio (carga/stop/fin de pieza): el silencio propio del MIDI
    //   se RECORTA (una primera nota a 5 s arranca la posición en 5 − lead) y
    //   la primera nota suena exactamente `lead` después del play.
    // - Desde un seek parado (demo/acompañamiento/retorno): `lead` de aire en
    //   el punto de partida.
    // La fórmula heredada (target = compás o 2 s, restando la demora propia)
    // daba márgenes distintos por pieza y modo. setPreroll sigue como override
    // explícito (el harness de tests lo usa).
    if (this.status === "paused" && !countdownOnResume) {
      this.status = "playing";
      this.anchorWall_s = this.clock.now();
      this.anchorPos_s = this.position_s;
      this.voice.silence(SILENCE_KEEP_AUDITION);
      return;
    }
    if (this.position_s >= this.duration_s) {
      this.position_s = 0;
      // Antes del inicio: la nota del segundo 0 vuelve a ser programable.
      this.scheduledUpto_s = -CHORD_TOLERANCE_S;
    }
    const lead = this.prerollExplicit ? this.preroll_s : START_LEAD_S;
    const firstNote = this.firstNoteScaled_s();
    // ¿arranque seekado? (posición > 0 al pulsar play): la cuenta atrás se
    // queda EN el punto; desde el principio la cuenta viaja como siempre
    this.prerollSeeked = this.position_s > 0;
    let startAt = this.position_s;
    let preroll = lead;
    if (this.position_s === 0) {
      if (firstNote > lead && lead > 0) {
        // Recorte del silencio propio: la primera nota a `lead` del play.
        startAt = firstNote - lead;
        this.position_s = startAt;
        this.scheduledUpto_s = startAt - CHORD_TOLERANCE_S;
      } else {
        // Sin silencio propio que recortar: cuenta atrás de lo que falta.
        preroll = Math.max(0, lead - firstNote);
      }
    }
    this.prerollStartPos_s = startAt;
    if (preroll > 0) {
      this.status = "preroll";
      this.preroll_s = preroll;
      this.prerollElapsed_s = 0;
      this.anchorWall_s = this.clock.now();
      this.anchorPos_s = startAt;
      this.voice.silence(SILENCE_KEEP_AUDITION);
      return;
    }

    this.status = "playing";
    this.anchorWall_s = this.clock.now();
    this.anchorPos_s = startAt;
  }

  pause(): void {
    if (this.status === "playing") {
      this.position_s = this.currentPosition();
    } else if (this.status === "preroll") {
      this.prerollElapsed_s = Math.min(
        this.clock.now() - this.anchorWall_s,
        this.preroll_s,
      );
    } else if (this.status === "waiting") {
      // Congelar la posición en el gate.
      this.position_s = this.currentGate?.time_s ?? this.position_s;
    } else {
      return;
    }
    this.status = "paused";
    // El audio se silencia al pausar; el re-agendado parte del punto pausado
    // sin perder las notas de un instante de gate (por ejemplo si se pausó
    // desde la espera).
    this.scheduledUpto_s = Math.min(this.scheduledUpto_s, this.position_s);
    this.voice.silence(SILENCE_KEEP_AUDITION);
  }

  stop(): void {
    this.status = "stopped";
    this.position_s = 0;
    // Antes del inicio: ver load() — el t=0 debe poder programarse al volver.
    this.scheduledUpto_s = -CHORD_TOLERANCE_S;
    this.prerollElapsed_s = 0;
    this.prerollSeeked = false;
    this.currentGate = null;
    this.waitingSince_wall_s = null;
    this.waitingOvershoot_s = 0;
    this.wrongResetSince_wall_s = null;
    this.wrongResetOffset_s = 0;
    this.hitLead_s = 0;
    this.gatesPlayedUntil_s = -Number.MAX_SAFE_INTEGER;
    this.voice.silence(SILENCE_KEEP_AUDITION);
  }

  /** Salta a una posición (recortada a la duración); si suena, sigue sonando desde ahí. */
  seek(position_s: number): void {
    this.position_s = clampPosition(position_s, this.duration_s);
    this.scheduledUpto_s = this.position_s;
    this.currentGate = null;
    this.waitingSince_wall_s = null;
    this.waitingOvershoot_s = 0;
    this.wrongResetSince_wall_s = null;
    this.wrongResetOffset_s = 0;
    this.hitLead_s = 0;
    // B-032.8: los gates por debajo del punto al que se salta quedan tocados;
    // un gate justo en la posición sigue siendo alcanzable (2× la tolerancia
    // para que el filtrado del nextGate lo deje pasar).
    this.gatesPlayedUntil_s = this.position_s - 2 * CHORD_TOLERANCE_S;
    this.voice.silence(SILENCE_KEEP_AUDITION);
    if (this.status === "playing" || this.status === "waiting") {
      this.anchorWall_s = this.clock.now();
      this.anchorPos_s = this.position_s;
    }
  }

  /** Cambia el factor (recortado al rango válido) manteniendo el punto musical. */
  setTempoFactor(factor: number): void {
    if (this.status === "playing" || this.status === "waiting") {
      this.position_s = this.currentPosition();
    }
    this.tempoFactor = clampTempoFactor(factor);
    this.events = buildSchedule(this.audible, this.tempoFactor);
    this.gateEvents = buildSchedule(this.notes, this.tempoFactor);
    this.duration_s = this.scaledDuration();
    this.scheduledUpto_s = this.position_s;
    this.voice.silence(SILENCE_KEEP_AUDITION);
    if (this.status === "playing" || this.status === "waiting") {
      this.anchorWall_s = this.clock.now();
      this.anchorPos_s = this.position_s;
    }
  }

  /** Activa o desactiva los gates y la mano que gobiernan el modo espera (B-032.5). */
  setGateOptions(options: { enabled: boolean; hand?: GateHand }): void {
    this.gateEnabled = options.enabled;
    if (options.hand) this.gateHand = options.hand;
    if (!this.gateEnabled) {
      this.currentGate = null;
      this.waitingSince_wall_s = null;
      this.waitingOvershoot_s = 0;
      this.wrongResetSince_wall_s = null;
      this.wrongResetOffset_s = 0;
      this.hitLead_s = 0;
      this.gatesPlayedUntil_s = -Number.MAX_SAFE_INTEGER;
    }
  }

  /**
   * Duración de la cuenta atrás antes del primer gate (B-032.5). Con `null`
   * se retira el override y vuelve a mandar el estándar B-038 (START_LEAD_S).
   */
  setPreroll(seconds: number | null): void {
    if (seconds === null) {
      this.prerollExplicit = false;
      return;
    }
    this.preroll_s = Math.max(0, seconds);
    this.prerollExplicit = true;
  }

  /** El gate actual se ha satisfecho: el transporte reanuda desde ahí (B-032.5). */
  resolveGate(): void {
    if (this.status !== "waiting" || !this.currentGate) return;
    audioTrace(`resolveGate: reanudado (pos ${this.position_s.toFixed(3)})`);
    // B-032.8: si el hit llega antes del rebobinado, la barra lleva un exceso
    // por encima de la línea; se desvanece al reanudar para que la cascada no
    // salte de regreso.
    const display = this.waitingDisplayPosition_s();
    this.hitLead_s = Math.max(0, display - this.position_s);
    this.hitLeadSince_wall_s = this.clock.now();
    this.wrongResetSince_wall_s = null;
    this.wrongResetOffset_s = 0;
    this.waitingOvershoot_s = 0;
    this.status = "playing";
    this.position_s = this.currentGate.time_s;
    this.gatesPlayedUntil_s = Math.max(this.gatesPlayedUntil_s, this.position_s);
    // El audio ya quedó re-agendado por enterWaiting justo antes del gate: las
    // notas de su instante se programan ahora que vuelve a sonar (B-032.8).
    this.currentGate = null;
    this.waitingSince_wall_s = null;
    this.anchorWall_s = this.clock.now();
    this.anchorPos_s = this.position_s;
  }

  /**
   * Gate ya tocado por anticipación (ajuste 2026-11-07, petición del usuario):
   * el gate-controller detectó que las teclas del gate ya están pulsadas
   * antes de que la cascada llegue — timing erróneo que apunta el agente, pero
   * las teclas cuentan como válidas. El transporte NO se congela en él: se
   * marca como tocado (como si ya hubiera sonado) y el tick sigue programando
   * el audio a través del gate, sin silencio ni salto de posición.
   */
  markGatePlayed(time_s: number): void {
    if (!this.gateEnabled) return;
    this.gatesPlayedUntil_s = Math.max(this.gatesPlayedUntil_s, time_s);
  }

  /** Salta al gate siguiente sin esperar (recuperación manual). */
  skipGate(): void {
    if (!this.gateEnabled || !this.currentGate) return;
    // B-032.8: el gate saltado cuenta como tocado; el siguiente no se repite.
    this.gatesPlayedUntil_s = Math.max(this.gatesPlayedUntil_s, this.currentGate.time_s);
    const next = this.nextGate(this.currentGate.time_s);
    this.currentGate = next;
    if (next) {
      this.position_s = next.time_s;
      this.waitingSince_wall_s = this.clock.now();
      // B-032.8: el rebote del siguiente gate lo dimensiona su propia duración.
      this.waitingOvershoot_s = gateOvershoot_s(next.duration_s);
    } else {
      this.status = "playing";
      this.waitingSince_wall_s = null;
      this.waitingOvershoot_s = 0;
    }
    this.wrongResetSince_wall_s = null;
    this.wrongResetOffset_s = 0;
    this.hitLead_s = 0;
    // Igual que en enterWaiting: las notas del instante del gate saltado van
    // pendientes y suenan al reanudar (o ya en el siguiente transporte).
    this.scheduledUpto_s = this.position_s - CHORD_TOLERANCE_S;
    this.anchorWall_s = this.clock.now();
    this.anchorPos_s = this.position_s;
  }

  /**
   * Avanza un paso: programa el audio del horizonte y actualiza la posición.
   * El llamador (un intervalo en el hook) lo invoca periódicamente.
   */
  tick(): void {
    if (this.status === "preroll") {
      const elapsed = this.clock.now() - this.anchorWall_s;
      this.prerollElapsed_s = Math.min(elapsed, this.preroll_s);
      if (this.prerollElapsed_s >= this.preroll_s) {
        this.finishPreroll();
      }
      return;
    }

    if (this.status !== "playing") return;

    const position = this.currentPosition();

    // B-032.5: el gate congela cuando la posición LLEGA a su tiempo, no cuando
    // asoma en el horizonte. Congelar en horizonte saltaba el arranque audible
    // (el primer MI de la melodía no sonaba nunca y el transporte «saltaba» al
    // gate): así la mano de la IA suena de verdad hasta el instante del gate y
    // la cascada cae de golpe en él. Un tick que aterriza unos ms pasado su
    // tiempo también congela en él (la posición vuelve a su instante): nunca
    // se salta.
    let gate: Gate | null = null;
    if (this.gateEnabled) {
      const own = this.ownGate(position);
      if (own && own.time_s <= position + CHORD_TOLERANCE_S) {
        this.enterWaiting(own);
        return;
      }
      gate = own;
    }

    const upto = position + this.horizon_s * this.tempoFactor;
    // El audio no se programa más allá del gate pendiente: al congelar en él
    // nada posterior debe sonar, y las notas de su instante quedan pendientes
    // para reanudar tras el hit.
    const limite = gate ? Math.min(upto, gate.time_s - CHORD_TOLERANCE_S) : upto;
    for (const event of eventsInWindow(this.events, this.scheduledUpto_s, limite)) {
      this.voice.scheduleNote(event, this.toWallTime(event.time_s));
    }
    this.scheduledUpto_s = Math.max(this.scheduledUpto_s, limite);
    if (position >= this.duration_s) {
      this.status = "stopped";
      this.position_s = this.duration_s;
      return;
    }
    this.position_s = position;
  }

  snapshot(): PlaybackSnapshot {
    // B-033.2: el gate venidero se toma en la posición real del instante (en
    // reproducción el `position_s` interno queda a la zancada del tick).
    const upcomingGate = this.status === "playing"
      ? this.nextGate(this.currentPosition())
      : this.nextGate(this.position_s);
    const base: Omit<PlaybackSnapshot, "status" | "position_s"> = {
      tempoFactor: this.tempoFactor,
      duration_s: this.duration_s,
      tempo_bpm: this.baseTempo_bpm,
      effective_bpm:
        this.baseTempo_bpm === null ? null : this.baseTempo_bpm * this.tempoFactor,
      currentGate: this.currentGate,
      upcomingGate,
      prerollRemaining_s: this.status === "preroll" ? this.preroll_s - this.prerollElapsed_s : null,
      prerollSeeked: this.status === "preroll" && this.prerollSeeked,
      waitingSince_wall_s: this.waitingSince_wall_s,
    };
    if (this.status === "playing") {
      return { status: this.status, position_s: this.currentPosition(), ...base };
    }
    return { status: this.status, position_s: this.position_s, ...base };
  }

  /**
   * Posición musical para la cascada: durante el preroll es negativa, para que
   * las notas del inicio se vean acercándose antes de la primera tecla (B-032.5).
   */
  displayPosition_s(): number {
    if (this.status === "preroll") {
      // Arranque seekado: el display se queda en el punto durante el aire
      // (sin retroceder al tramo saltado — bug B-037.4). Desde el principio
      // sigue viajando: posición negativa, aguja en el borde y las primeras
      // barras acercándose antes de la primera tecla (B-032.5).
      if (this.prerollSeeked) return this.prerollStartPos_s;
      return this.prerollStartPos_s - (this.preroll_s - this.prerollElapsed_s);
    }
    // B-032.8: en espera la cascada rebota — sobrepasa la línea, rebobina
    // suave y queda quieta en el punto de pulsación; una tecla errónea pega
    // la barra a la línea desvaneciendo el exceso.
    if (this.status === "waiting") {
      return this.waitingDisplayPosition_s();
    }
    if (this.hitLead_s > 0) {
      const sinceLead = Math.max(0, this.clock.now() - this.hitLeadSince_wall_s);
      const lead = decayOffset_s(this.hitLead_s, sinceLead);
      if (lead > 0) return this.position_s + lead;
    }
    return this.position_s;
  }

  /** El sobresalto/rewind/held del gate congelado; puramente presentación. */
  private waitingDisplayPosition_s(): number {
    if (!this.currentGate || this.waitingSince_wall_s === null) return this.position_s;
    const elapsed = Math.max(0, this.clock.now() - this.waitingSince_wall_s);
    let offset = waitingGateOffset_s(elapsed, this.waitingOvershoot_s);
    if (this.wrongResetSince_wall_s !== null) {
      const sinceWrong = Math.max(0, this.clock.now() - this.wrongResetSince_wall_s);
      offset = decayOffset_s(this.wrongResetOffset_s, sinceWrong);
    }
    return this.currentGate.time_s + offset;
  }

  private enterWaiting(gate: Gate): void {
    audioTrace(`enterWaiting: congelado en ${gate.id} (pos ${this.position_s.toFixed(3)})`);
    this.position_s = gate.time_s;
    this.status = "waiting";
    this.currentGate = gate;
    this.waitingSince_wall_s = this.clock.now();
    // B-032.8: el margen se fija al entrar; un cambio de factor de tempo
    // mientras se espera no lo reescala (límite de la issue).
    this.waitingOvershoot_s = gateOvershoot_s(gate.duration_s);
    this.wrongResetSince_wall_s = null;
    this.wrongResetOffset_s = 0;
    this.hitLead_s = 0;
    // Las notas que arrancan en el instante del gate (la mano audible de la IA)
    // quedan pendientes: se reagenda el audio al reanudar desde el hit.
    // B-033 ajuste (petición del usuario, 2026-11-07): la tecla que el usuario
    // mantiene (pulsada antes de la línea) NO se corta: el silencio aquí es
    // del audio programado de la pieza, no de la audición viva — antes le
    // sonaba al corte por completo la tecla que llevaba pulsada.
    this.scheduledUpto_s = gate.time_s - CHORD_TOLERANCE_S;
    this.voice.silence({ keepAudition: true });
  }

  /**
   * B-032.8: tecla errónea durante la espera. La cascada pegada a la línea:
   * el exceso que llevara (sobresalto en marcha) se desvanece en el rebobo.
   */
  wrongGate(): void {
    if (this.status !== "waiting" || !this.currentGate || this.waitingSince_wall_s === null) return;
    const elapsed = Math.max(0, this.clock.now() - this.waitingSince_wall_s);
    this.wrongResetOffset_s = waitingGateOffset_s(elapsed, this.waitingOvershoot_s);
    this.wrongResetSince_wall_s = this.clock.now();
  }

  /**
   * Primer gate al que se llegaría desde `position_s`, ya con su compás real
   * (B-032.6). Los tiempos de los gates van escalados por el factor y la
   * rejilla no: se escala el mapa de inicios antes de asignar el compás.
   *
   * B-032.8: se saltan los gates ya tocados (`gatesPlayedUntil_s`), que es lo
   * que evita repetir el gate resuelto tras un hit; `gateAt` ahora sí admite
   * gates en la posición exacta (el primero de la pieza ya no se escapa).
   */
  private nextGate(position_s: number): Gate | null {
    const gates = gatesForSchedule(this.gateEvents, this.gateHand);
    let gate: Gate | null = null;
    for (const candidate of gates) {
      if (candidate.time_s <= this.gatesPlayedUntil_s + CHORD_TOLERANCE_S) continue;
      if (candidate.time_s < position_s - CHORD_TOLERANCE_S) continue;
      gate = candidate;
      break;
    }
    if (gate === null || this.measureStarts.length === 0) return gate;
    const scaledStarts = this.measureStarts.map((start) => start / this.tempoFactor);
    return assignMeasure([gate], scaledStarts)[0] ?? null;
  }

  /**
   * Primer gate aún sin tocar desde `position_s`, cruzado o no (B-032.5/B-032.8).
   * A diferencia de `nextGate` (que prepara el gate siguiente tras resolver
   * otro) no descarta los gates recién pisados: si un tick aterriza unos ms
   * pasado su tiempo, ese gate congela de todos modos y la posición vuelve a
   * su instante. Solo se saltan los ya tocados (`gatesPlayedUntil_s`).
   */
  private ownGate(position_s: number): Gate | null {
    const gates = gatesForSchedule(this.gateEvents, this.gateHand);
    for (const candidate of gates) {
      if (candidate.time_s <= this.gatesPlayedUntil_s + CHORD_TOLERANCE_S) continue;
      if (this.measureStarts.length === 0) return candidate;
      const scaledStarts = this.measureStarts.map((start) => start / this.tempoFactor);
      return assignMeasure([candidate], scaledStarts)[0] ?? candidate;
    }
    return null;
  }

  private firstNoteScaled_s(): number {
    // La pieza entera (no la parte audible): la demora «ya trae» el primer
    // instante de la partitura, aunque el modo deje sonar solo una mano.
    const list = this.gateEvents.length > 0 ? this.gateEvents : this.events;
    return list.length > 0 ? list[0].time_s : this.duration_s;
  }

  private finishPreroll(): void {
    this.position_s = this.prerollStartPos_s;
    this.scheduledUpto_s = this.prerollStartPos_s - CHORD_TOLERANCE_S;
    this.prerollElapsed_s = this.preroll_s;
    // B-032.5: al acabar la cuenta el transporte toca; si el primer gate está
    // en el segundo 0 congela al llegar, como cualquier otro (el caso especial
    // que congelaba siempre hacía saltarse el arranque audible).
    this.status = "playing";
    this.anchorWall_s = this.clock.now();
    this.anchorPos_s = this.prerollStartPos_s;
  }

  private currentPosition(): number {
    const elapsed = this.clock.now() - this.anchorWall_s;
    return clampPosition(this.anchorPos_s + elapsed * this.tempoFactor, this.duration_s);
  }

  /** Duración total al factor actual: lo que duran las notas o la duración explícita. */
  private scaledDuration(): number {
    const lastEnd = this.events.reduce(
      (max, event) => Math.max(max, event.time_s + event.duration_s),
      0,
    );
    // `scoreEnd_s` cubre el caso del acompañamiento: la IA suena una mano, pero
    // el transporte sigue midiendo la pieza entera (B-012.7). Va en tiempo de
    // partitura, así que se escala igual que la duración explícita.
    return Math.max(
      lastEnd,
      this.scoreEnd_s / this.tempoFactor,
      this.baseDuration_s / this.tempoFactor,
    );
  }

  private toWallTime(scoreTime_s: number): number {
    return this.anchorWall_s + (scoreTime_s - this.anchorPos_s) / this.tempoFactor;
  }
}

export { INITIAL_SNAPSHOT };
