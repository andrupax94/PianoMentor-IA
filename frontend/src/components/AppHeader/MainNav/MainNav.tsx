// description: Navegación principal: Learn y Library son enlaces reales (next/link) a / y /library; Progress y Settings siguen deshabilitadas.
// context: B-006.4/B-027.3; resalta la sección activa que llega por props. En código 'Progress' (el diseño pone 'Progess').

// U-009.2: "Opciones" ya navega a /ajustes; redirect de "Progreso" sigue pendiente.

"use client";

import Link from "next/link";

import styles from "./MainNav.module.css";
import type { MainNavProps } from "./MainNav.types";

/* `href: null` marca las secciones que aún no tienen pantalla. */
const ITEMS = [
  { id: "learn", label: "Aprender", icon: "Learn", href: "/" },
  { id: "library", label: "Biblioteca", icon: "Library", href: "/library" },
  { id: "docs", label: "Docs", icon: "info", href: "/documentacion" },
  { id: "progress", label: "Progreso", icon: "Lock", href: null },
  { id: "settings", label: "Opciones", icon: "Settings", href: "/ajustes" },
] as const;

export function MainNav({ active = "learn" }: MainNavProps) {
  return (
    <nav className={styles.nav} aria-label="Principal">
      {ITEMS.map(({ id, label, icon, href }) => {
        const className = id === active ? styles.active : undefined;
        const pending = href === null;
        const content = (
          <>

            {/* B-006.4 + ajuste del usuario: los iconos van con mask-image para
                teñirlos todos al mismo tono (#ddd, el blanco grisáceo de los
                demás) — info.svg traía relleno dorado propio y desentonaba. */}
            <span
              style={{
                maskImage: `url(/assets/icons/${icon}.svg)`,
                WebkitMaskImage: `url(/assets/icons/${icon}.svg)`,
                maskRepeat: "no-repeat",
                WebkitMaskRepeat: "no-repeat",
                maskPosition: "center",
                WebkitMaskPosition: "center",
                maskSize: "contain",
                WebkitMaskSize: "contain",
                backgroundColor: pending ? `gray` : `#ddd`

              }}
            ></span>
            <p style={{ color: pending ? `gray` : `white` }}>{label}</p>
          </>

        );

        if (href === null) {
          return (
            <span key={id} className={className} aria-disabled="true">
              {content}
            </span>
          );
        }

        return (
          <Link
            key={id}
            href={href}
            className={className}
            aria-current={id === active ? "page" : undefined}
          >
            {content}
          </Link>
        );
      })}
      <span className={styles.navItem}>
        <button
          type="button"
          className={styles.contact}
          data-contact-trigger="true"
          onClick={() => window.dispatchEvent(new CustomEvent("piano-mentor:open-contact"))}
        >
          <p>Contacto</p>
        </button>
      </span>
    </nav>
  );
}
