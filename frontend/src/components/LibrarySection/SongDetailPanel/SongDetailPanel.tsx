// description: Hero compacto de detalle de la pieza seleccionada (portada con vinilo asomando, sombra interior, título, compositor, estadísticas en cristal, acciones con botón dorado de icono inline y botón para desplegar los filtros), con acceso al piano, la práctica y carga de MIDI (B-027.3). B-023: con la subida deshabilitada para la prueba pública (flag de build), el botón y el uploader no se montan — la funcionalidad no se toca.
// context: "Continuar en Learn" navega a ?piece=<id>&play=1 y la portada restaura la pieza por la ruta (B-037.5); "Practicar" abre una sesión real (B-012.1), publica la pieza en el almacén para que el piano la cargue al entrar (B-032.1) y lleva a su vista. El botón de la esquina inferior derecha controla el panel de filtros de LibraryPage.

"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { HOME_ROUTE, sessionRoute } from "../../../lib/app-routes";
import { ApiError, createSession } from "../../../lib/api-client";
import { MIDI_UPLOAD_ENABLED } from "../../../lib/feature-flags";
import { practiceOpeningText, playingText, inform } from "../../../lib/chat-feed";
import { publishPracticePiece } from "../../../lib/session-piece";
import { MidiUploader } from "../../MidiUploader";

import type { SongDetailPanelProps } from "./SongDetailPanel.types";
import styles from "./SongDetailPanel.module.css";

const pct = (value: number | null) => (value === null ? "--" : `${value}%`);

export function SongDetailPanel({
  song,
  filtersOpen,
  onToggleFilters,
  filtersPanelId,
}: SongDetailPanelProps) {
  const router = useRouter();
  const [showUploader, setShowUploader] = useState(false);
  const [openingSession, setOpeningSession] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtersToggle = (
    <button
      type="button"
      className={`${styles.filtersToggle} cristal ${filtersOpen ? styles.filtersToggleOpen : ""}`}
      aria-label={filtersOpen ? "Ocultar filtros" : "Mostrar filtros"}
      title={filtersOpen ? "Ocultar filtros" : "Mostrar filtros"}
      aria-expanded={filtersOpen}
      aria-controls={filtersPanelId}
      onClick={onToggleFilters}
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <line x1="21" x2="14" y1="4" y2="4" />
        <line x1="10" x2="3" y1="4" y2="4" />
        <line x1="21" x2="12" y1="12" y2="12" />
        <line x1="8" x2="3" y1="12" y2="12" />
        <line x1="21" x2="16" y1="20" y2="20" />
        <line x1="12" x2="3" y1="20" y2="20" />
        <line x1="14" x2="14" y1="2" y2="6" />
        <line x1="8" x2="8" y1="10" y2="14" />
        <line x1="16" x2="16" y1="18" y2="22" />
      </svg>
    </button>
  );

  if (!song) {
    return (
      <aside className={`${styles.panel} cristal`}>
        <p className={styles.empty}>Selecciona una canción.</p>
        {filtersToggle}
      </aside>
    );
  }

  /** Manda la pieza al piano POR LA RUTA (B-037.5): la portada restaura la
   *  pieza desde ?piece=<id>&play=1 (ficha incluida) y la arranca sonando. */
  function continueInLearn() {
    if (!song) return;
    // B-032.10: también el «Continuar en Learn» se cuenta, y con la semántica
    // de limpiar la burbuja (sin capacidad): solo ese mensaje, sin historial.
    inform(playingText(song.title));
    router.push(`${HOME_ROUTE}?piece=${encodeURIComponent(song.id)}&play=1`);
  }

  /** Abre una sesión de práctica sobre la pieza y navega a la portada con ella activa. */
  async function practice() {
    if (!song || openingSession) return;
    setOpeningSession(true);
    setError(null);
    try {
      const session = await createSession(song.id);
      // B-032.1: el piano es la vista de la sesión. La pieza se publica antes
      // de navegar, cargada y parada, para que al entrar no se vea la demo
      // `p01` mientras se practica y se evalúa otra pieza.
      publishPracticePiece(song);
      // B-032.10: el chat cuenta la apertura como lo haría el profesor; con
      // capacidad 3 la apertura sigue visible mientras llegan reproduciendo/pausa.
      inform(practiceOpeningText(song.title), 3);
      router.push(sessionRoute(session.id));
    } catch (failure: unknown) {
      setError(failure instanceof ApiError ? failure.message : "No se pudo abrir la sesión.");
      setOpeningSession(false);
    }
  }

  return (
    <aside className={`${styles.panel} cristal`}>
      <div className={styles.media}>
        <div className={styles.vinyl} aria-hidden="true" />
        <div className={styles.cover}>
          {song.cover ? (
            <img className={styles.coverImg} src={song.cover} alt="" />
          ) : (
            song.initials
          )}
        </div>
      </div>

      <div className={styles.body}>
        <div className={styles.heading}>
          <p className={styles.eyebrow}>Pieza seleccionada</p>
          <h2 className={styles.title}>{song.title}</h2>
          <p className={styles.sub}>
            {song.composer}
            {song.subtitle ? ` · ${song.subtitle}` : ""}
          </p>
        </div>

        <dl className={styles.stats}>
          <div className="cristal">
            <dt>Tempo</dt>
            <dd>{song.bpm === null ? "--" : `${song.bpm} BPM`}</dd>
          </div>
          <div className="cristal">
            <dt>Duración</dt>
            <dd>{song.duration}</dd>
          </div>
          <div className="cristal">
            <dt>Timing</dt>
            <dd>{pct(song.timing)}</dd>
          </div>
          <div className="cristal">
            <dt>Notas</dt>
            <dd>{pct(song.notes)}</dd>
          </div>
        </dl>

        <div className={styles.actions}>
          <button type="button" className={`${styles.primary} ${styles.withIcon}`} onClick={continueInLearn}>
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinejoin="round"
              aria-hidden="true"
              className={styles.buttonIcon}
            >
              <path d="M7 5l12 7-12 7z" />
            </svg>
            Reproducir en Piano
          </button>

          <button
            type="button"
            className={`${styles.practice} cristal ${styles.withIcon}`}
            onClick={practice}
            disabled={openingSession}
          >
            <img src="/assets/icons/piano.svg" alt="" aria-hidden="true" className={styles.buttonIcon} />
            {openingSession ? "Abriendo sesión…" : "Comenzar sesión de práctica"}
          </button>
        </div>

        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}

        {/* B-023: en el despliegue público la subida de MIDI está fuera de la
            prueba — la entrada se oculta (la funcionalidad no se toca y en dev
            sigue montándose como estaba). */}
        {MIDI_UPLOAD_ENABLED && (
          <>
            <button
              type="button"
              className={`${styles.secondary} ${styles.withIcon} ${styles.unavailable}`}
              aria-expanded={showUploader}
              disabled
              onClick={() => setShowUploader((open) => !open)}
            >
              <img src="/assets/icons/midi.svg" alt="" aria-hidden="true" className={styles.buttonIcon} />
              Subir archivo MIDI
            </button>

            {showUploader && <MidiUploader />}
          </>
        )}
      </div>

      {filtersToggle}
    </aside>
  );
}
