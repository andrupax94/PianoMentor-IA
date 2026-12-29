// description: Menú lateral responsivo (tablet/móvil) del header: panel rectangular fijo pegado a la izquierda bajo el header, con fondo oscurecido; tarjeta de usuario arriba, navegación agrupada al estilo de las sidebars de documentación/ajustes (filas en píldora con icono circular y activo dorado), mini reproductor «Ahora suena» con play/pausa conectado al motor, y estado MIDI como badge.
// context: 2026-12-29 (segunda iteración, basada en Stitch B + reproductor de C): solo se ve ≤1200 px (AppHeader oculta MainNav y muestra la hamburguesa). El mini reproductor usa useOptionalTransport: en la portada (AppHeader dentro de TransportProvider) lee y gobierna el mismo motor; en docs/ajustes/library no hay motor y solo queda el badge MIDI.

"use client";

import Link from "next/link";
import { useEffect, useRef, useSyncExternalStore } from "react";

import { inform, pausedText, playingText } from "../../../lib/chat-feed";
import {
  EMPTY_MIDI,
  describeMidiState,
  getMidiState,
  subscribeMidi,
} from "../../../lib/midi-store";
import { nowPlayingInfo } from "../../../lib/now-playing";
import { getPianoPiece, subscribePianoPiece } from "../../../lib/piece-store";
import { getSessionSnapshot, subscribeSession } from "../../../lib/session-store";
import { useOptionalTransport } from "../../../lib/transport-context";
import { NAV_GROUPS, visibleNavItems } from "../MainNav/nav-items";
import { useMainNavSession } from "../MainNav/useMainNavSignedIn";
import { UserAvatar } from "../UserAvatar/UserAvatar";
import styles from "./NavDrawer.module.css";
import type { NavDrawerProps } from "./NavDrawer.types";

const emptyMidiSnapshot = () => EMPTY_MIDI;

export function NavDrawer({ open, onClose, active = "learn" }: NavDrawerProps) {
  const { signedIn, user } = useMainNavSession();
  const drawerRef = useRef<HTMLElement | null>(null);
  const items = visibleNavItems(signedIn);

  // Mini reproductor: mismo motor y misma pieza que la barra de la portada.
  const transport = useOptionalTransport();
  const piece = useSyncExternalStore(subscribePianoPiece, getPianoPiece, getPianoPiece);
  const session = useSyncExternalStore(subscribeSession, getSessionSnapshot, getSessionSnapshot);
  const midi = useSyncExternalStore(subscribeMidi, getMidiState, emptyMidiSnapshot);
  const nowPlaying = nowPlayingInfo(piece, session.sessionId !== null);
  const midiStatus = describeMidiState(midi);

  const isPlaying =
    transport !== null && (transport.status === "playing" || transport.status === "preroll");
  const canPlay = transport !== null && transport.duration_s > 0;

  const togglePlayback = () => {
    if (!transport || !canPlay) return;
    if (isPlaying) {
      transport.pause();
      inform(pausedText(), 3);
      return;
    }
    void transport.play().catch(() => undefined);
    inform(playingText(nowPlaying.title), 3);
  };

  const displayName = user?.name?.trim() || user?.email?.trim() || "";
  const userTitle = signedIn ? displayName || "Pianista" : "Invitado";
  const userSubtitle = signedIn ? "Sesión activa" : "Sesión de práctica";
  const initial = (displayName[0] ?? "A").toUpperCase();

  // Al abrir: enfoca el panel (sin anillo en el primer enlace), atrapa el Tab
  // dentro y devuelve el foco al botón hamburguesa al cerrar. Escape cierra.
  useEffect(() => {
    if (!open) return;
    const drawer = drawerRef.current;
    const previous =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const focusables = () =>
      drawer
        ? Array.from(
            drawer.querySelectorAll<HTMLElement>("a[href], button:not([disabled])"),
          ).filter((element) => element.getClientRects().length > 0)
        : [];

    const timer = window.setTimeout(() => {
      drawer?.focus();
    }, 80);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;
      const list = focusables();
      if (list.length === 0 || !drawer) return;
      const first = list[0];
      const last = list[list.length - 1];
      const current = document.activeElement;
      if (event.shiftKey) {
        if (current === first || current === drawer) {
          event.preventDefault();
          last.focus();
        }
      } else if (current === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("keydown", onKeyDown);
      if (previous && previous.isConnected) previous.focus();
    };
  }, [open, onClose]);

  const handleContact = () => {
    onClose();
    window.dispatchEvent(new CustomEvent("piano-mentor:open-contact"));
  };

  return (
    <>
      <div
        className={`${styles.backdrop} ${open ? styles.open : ""}`}
        onClick={onClose}
        aria-hidden="true"
        data-testid="nav-backdrop"
      />
      <aside
        id="main-nav-drawer"
        ref={drawerRef}
        className={`bg-surface-container-lowest ${styles.drawer} ${open ? styles.open : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label="Menú de navegación"
        aria-hidden={!open}
        inert={!open ? true : undefined}
        tabIndex={-1}
      >
        <div className={styles.userCard}>
          <div className={styles.userAvatar}>
            {signedIn ? (
              <UserAvatar
                initial={initial}
                color={user?.color ?? undefined}
                src={user?.picture ?? undefined}
              />
            ) : (
              <span className={styles.guestAvatar} aria-hidden="true">
                <span className="material-symbols-outlined">person</span>
              </span>
            )}
          </div>
          <div className={styles.userText}>
            <span className={styles.userName}>{userTitle}</span>
            <span className={styles.userSubtitle}>{userSubtitle}</span>
          </div>
        </div>

        <nav className={styles.nav} aria-label="Principal">
          {NAV_GROUPS.map((group) => {
            const entries = items.filter((item) => item.group === group.id);
            if (entries.length === 0) return null;
            return (
              <div key={group.id} className={styles.group}>
                <div className={styles.groupHeader}>
                  <h3 className={styles.groupTitle}>{group.label}</h3>
                  <span className={styles.groupCount}>{entries.length}</span>
                </div>
                <ul className={styles.list}>
                  {entries.map((item) => {
                    const activeItem = item.id === active;
                    const icon = (
                      <span className={styles.itemIconWrap} aria-hidden="true">
                        <span className={`material-symbols-outlined ${styles.itemIcon}`}>
                          {item.drawerIcon}
                        </span>
                      </span>
                    );
                    if (item.href === null) {
                      return (
                        <li key={item.id}>
                          <span
                            className={`${styles.item} ${styles.itemDisabled}`}
                            aria-disabled="true"
                          >
                            {icon}
                            <span className={styles.itemLabel}>{item.label}</span>
                            <span className={styles.soon}>Pronto</span>
                          </span>
                        </li>
                      );
                    }
                    return (
                      <li key={item.id}>
                        <Link
                          href={item.href}
                          className={`${styles.item} ${activeItem ? styles.itemActive : ""}`}
                          aria-current={activeItem ? "page" : undefined}
                          onClick={onClose}
                        >
                          {icon}
                          <span className={styles.itemLabel}>{item.label}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}

          <div className={styles.group}>
            <div className={styles.groupHeader}>
              <h3 className={styles.groupTitle}>Ayuda</h3>
              <span className={styles.groupCount}>1</span>
            </div>
            <ul className={styles.list}>
              <li>
                <button
                  type="button"
                  className={styles.item}
                  data-contact-trigger="true"
                  onClick={handleContact}
                >
                  <span className={styles.itemIconWrap} aria-hidden="true">
                    <span className={`material-symbols-outlined ${styles.itemIcon}`}>mail</span>
                  </span>
                  <span className={styles.itemLabel}>Contacto</span>
                </button>
              </li>
            </ul>
          </div>
        </nav>

        <div className={styles.footer}>
          {transport !== null && (
            <div className={styles.nowPlaying}>
              <span className={styles.cover} aria-hidden="true">
                {nowPlaying.cover ? (
                  <img className={styles.coverImg} src={nowPlaying.cover} alt="" />
                ) : (
                  <span className="material-symbols-outlined">music_note</span>
                )}
              </span>
              <span className={styles.nowPlayingText}>
                <span className={styles.nowPlayingEyebrow}>Ahora suena</span>
                <strong className={styles.nowPlayingTitle} title={nowPlaying.title}>
                  {nowPlaying.title}
                </strong>
              </span>
              <button
                type="button"
                className={styles.playButton}
                data-playing={isPlaying ? "true" : undefined}
                onClick={togglePlayback}
                disabled={!canPlay}
                aria-label={isPlaying ? "Pausar" : "Reproducir"}
                title={isPlaying ? "Pausar" : "Reproducir"}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  {isPlaying ? "pause_circle" : "play_circle"}
                </span>
              </button>
            </div>
          )}

          <div className={styles.statusBar}>
            <span className={styles.midiBadge} role="status" title={midiStatus.label}>
              <span
                className={midiStatus.connected ? styles.midiDotOn : styles.midiDotOff}
                aria-hidden="true"
              />
              <span className={styles.midiLabel}>{midiStatus.label}</span>
            </span>
            <span className={styles.version}>v1.0</span>
          </div>
        </div>
      </aside>
    </>
  );
}
