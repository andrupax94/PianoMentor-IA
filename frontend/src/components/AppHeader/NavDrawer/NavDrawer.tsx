// description: Menú lateral responsivo (tablet/móvil) del header: panel fijo que entra/sale por la izquierda por encima del contenido, con fondo oscurecido, grupos e iconos al estilo de las sidebars de documentación/ajustes, cierre con hamburguesa, clic fuera, Escape o al navegar.
// context: 2026-12-29; solo se ve ≤1200 px (AppHeader oculta MainNav y muestra la hamburguesa). Usa los items compartidos de MainNav/nav-items.ts y el subconjunto local de Material Symbols.

"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

import { NAV_GROUPS, visibleNavItems } from "../MainNav/nav-items";
import { useMainNavSignedIn } from "../MainNav/useMainNavSignedIn";
import styles from "./NavDrawer.module.css";
import type { NavDrawerProps } from "./NavDrawer.types";

export function NavDrawer({ open, onClose, active = "learn" }: NavDrawerProps) {
  const signedIn = useMainNavSignedIn();
  const drawerRef = useRef<HTMLElement | null>(null);
  const items = visibleNavItems(signedIn);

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
        className={`${styles.drawer} ${open ? styles.open : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label="Menú de navegación"
        aria-hidden={!open}
        inert={!open ? true : undefined}
        tabIndex={-1}
      >
        <div className={styles.context}>
          <div className={styles.contextIcon} aria-hidden="true">
            <span className="material-symbols-outlined">piano</span>
          </div>
          <div className={styles.contextText}>
            <span className={styles.eyebrow}>Menú</span>
            <span className={styles.brandName}>PianoMentor AI</span>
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
                    if (item.href === null) {
                      return (
                        <li key={item.id}>
                          <span
                            className={`${styles.item} ${styles.itemDisabled}`}
                            aria-disabled="true"
                          >
                            <span
                              className={`material-symbols-outlined ${styles.itemIcon}`}
                              aria-hidden="true"
                            >
                              {item.drawerIcon}
                            </span>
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
                          <span
                            className={`material-symbols-outlined ${styles.itemIcon}`}
                            aria-hidden="true"
                          >
                            {item.drawerIcon}
                          </span>
                          <span className={styles.itemLabel}>{item.label}</span>
                          {activeItem && <span className={styles.activeDot} aria-hidden="true" />}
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
                  <span
                    className={`material-symbols-outlined ${styles.itemIcon}`}
                    aria-hidden="true"
                  >
                    mail
                  </span>
                  <span className={styles.itemLabel}>Contacto</span>
                </button>
              </li>
            </ul>
          </div>
        </nav>

        <div className={styles.footer}>
          <span className={styles.status}>
            <span className={styles.statusDot} aria-hidden="true" />
            PianoMentor AI
          </span>
          <span className={styles.version}>v1.0</span>
        </div>
      </aside>
    </>
  );
}
