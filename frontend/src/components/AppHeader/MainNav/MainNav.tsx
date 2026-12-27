// description: Navegación principal: Learn, Library y Docs son enlaces reales (next/link); Settings («Opciones») solo aparece con sesión activa y Progress sigue deshabilitada.
// context: B-006.4/B-027.3; resalta la sección activa que llega por props. En código 'Progress' (el diseño pone 'Progess').

// U-009.2: "Opciones" navega a /ajustes, pero solo para usuarios con sesión; el
// layout servidor de /ajustes vuelve a comprobarlo y redirige a "/" sin usuario.

"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { fetchSignedIn, subscribeAuthSession } from "../../../lib/auth-session";
import styles from "./MainNav.module.css";
import type { MainNavProps } from "./MainNav.types";

/* `href: null` marca las secciones que aún no tienen pantalla. */
const ITEMS = [
  { id: "learn", label: "Aprender", icon: "Learn", href: "/", requiresSession: false },
  { id: "library", label: "Biblioteca", icon: "Library", href: "/library", requiresSession: false },
  { id: "docs", label: "Docs", icon: "info", href: "/documentacion", requiresSession: false },
  { id: "progress", label: "Progreso", icon: "Lock", href: null, requiresSession: false },
  { id: "settings", label: "Opciones", icon: "Settings", href: "/ajustes", requiresSession: true },
] as const;

export function MainNav({ active = "learn" }: MainNavProps) {
  // Arranca en false: para un anónimo «Opciones» nunca llega a pintarse y no
  // hay parpadeo; para un usuario con sesión aparece cuando responde el fetch.
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    let mounted = true;
    void fetchSignedIn().then((value) => {
      if (mounted) setSignedIn(value);
    });
    // En Android el login/logout no recargan la página: «Opciones» aparece o
    // desaparece al cambiar la sesión (en web no emite eventos).
    const off = subscribeAuthSession((session) => setSignedIn(session.user !== null));
    return () => {
      mounted = false;
      off();
    };
  }, []);

  const items = signedIn ? ITEMS : ITEMS.filter((item) => !item.requiresSession);

  return (
    <nav className={styles.nav} aria-label="Principal">
      {items.map(({ id, label, icon, href }) => {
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
