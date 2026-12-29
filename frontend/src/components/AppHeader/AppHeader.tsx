// description: Encabezado principal con la clase global cristal: compone hamburguesa + logo + navegación + estado MIDI + avatar, y controla el menú lateral responsivo (tablet/móvil ≤1200 px). B-035: MidiStatus lee su estado del almacén midi-store.
// context: B-006.4; B-035; 2026-12-29: tres estados de header: (1) normal arriba en escritorio, (2) burbuja vertical sobre la cascada cuando la partitura está visible (html[data-immersive="1"] en >1200 px, lo activa ScoreStrip) y (3) hamburguesa con menú lateral fijo en tablet/móvil.

"use client";

import { useCallback, useEffect, useState } from "react";

import { BrandLogo } from "./BrandLogo/BrandLogo";
import { MainNav } from "./MainNav/MainNav";
import { MidiStatus } from "./MidiStatus/MidiStatus";
import { AuthUserMenu } from "./AuthUserMenu/AuthUserMenu";
import { NavDrawer } from "./NavDrawer/NavDrawer";
import styles from "./AppHeader.module.css";
import type { AppHeaderProps } from "./AppHeader.types";

export function AppHeader({ userInitial = "A", active = "learn" }: AppHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const toggleMenu = useCallback(() => setMenuOpen((open) => !open), []);

  // Al volver a escritorio el menú lateral deja de existir (la barra muestra
  // la navegación completa): se cierra para que no quede un estado colgado.
  useEffect(() => {
    const media = window.matchMedia("(min-width: 1201px)");
    const apply = () => {
      if (media.matches) setMenuOpen(false);
    };
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  // Con el menú abierto se bloquea el scroll de la página de detrás.
  useEffect(() => {
    if (!menuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [menuOpen]);

  return (
    <>
      <header className={`${styles.bar} ${menuOpen ? styles.menuOpen : ""} cristal`}>
        <button
          type="button"
          className={styles.menuToggle}
          aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"}
          aria-expanded={menuOpen}
          aria-controls="main-nav-drawer"
          onClick={toggleMenu}
        >
          <span className={styles.burger} data-open={menuOpen ? "true" : undefined} aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
        </button>
        <BrandLogo />
        <MainNav active={active} />
        <MidiStatus />
        {/* U-005: entrada/salida con Google y registro en el backend. */}
        <AuthUserMenu fallbackInitial={userInitial} />
      </header>
      <NavDrawer open={menuOpen} onClose={closeMenu} active={active} />
    </>
  );
}
