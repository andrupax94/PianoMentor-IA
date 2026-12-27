// description: Menú de usuario de la cabecera (cliente): botón «Iniciar sesión» que abre el mini box, avatar con color aleatorio del usuario y Salir; usa la fachada de sesión común (web NextAuth o Android FastAPI/Keystore), valida el token contra el backend y activa el autologin (AUTOLOGIN, solo fuera de producción).
// context: U-005 (login simple añadido después); M-001.3 lo desacopla de next-auth/react y de /api/auth/session para que el mismo componente funcione en web y en Android.

"use client";

import { useEffect, useState, type ReactNode } from "react";

import { registerAuthSession } from "../../../lib/api-client";
import { consumeLoginRequest } from "../../../lib/auth-events";
import {
  authReloadsOnChange,
  getSession,
  invalidateSession,
  isInvalidAuthError,
  signInWithPassword,
  signOut,
  subscribeAuthSession,
} from "../../../lib/auth-session";
import type { AuthUserInfo } from "../../../lib/auth-user";
import { AuthSignInModal } from "./AuthSignInModal/AuthSignInModal";
import { UserAvatar } from "../UserAvatar/UserAvatar";
import styles from "./AuthUserMenu.module.css";
import type { AuthUserMenuProps, AuthUserMenuStatus } from "./AuthUserMenu.types";

/** AUTOLOGIN solo fuera de producción: el bundle cliente ya sabe su NODE_ENV. */
function autologinRequested() {
  return (
    process.env.NEXT_PUBLIC_AUTOLOGIN === "true" && process.env.NODE_ENV !== "production"
  );
}

export function AuthUserMenu({ fallbackInitial = "A" }: AuthUserMenuProps) {
  const [status, setStatus] = useState<AuthUserMenuStatus>("loading");
  const [user, setUser] = useState<AuthUserInfo | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  // Escucha evento global para abrir el modal desde componentes hermanos (p.ej. RegisterWizard).
  useEffect(() => {
    function onOpenLogin() {
      consumeLoginRequest();
      setModalOpen(true);
    }
    window.addEventListener("piano-mentor:open-login", onOpenLogin);
    return () => window.removeEventListener("piano-mentor:open-login", onOpenLogin);
  }, []);

  // En Android la sesión cambia sin recargar (login nativo, caducidad, logout);
  // la web mantiene su recarga completa y no emite eventos.
  useEffect(
    () =>
      subscribeAuthSession((session) => {
        if (session.user) {
          setUser(session.user);
          setStatus("signed");
        } else {
          setUser(null);
          setStatus("anonymous");
        }
      }),
    [],
  );

  // Una única consulta al montar. En web el sign-in y el sign-out recargan la
  // página entera; en Android la suscripción de arriba mantiene la UI al día.
  // Además se valida el token contra el backend: si caducó (id_token de
  // Google ~1 h, JWT propio 12 h) la sesión local ya no sirve y se limpia
  // para que la UI no mienta (icono de usuario sin piezas).
  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const { user: info, accessToken } = await getSession();
        if (!active) return;
        if (!info) {
          // Si la caducidad local ya pidió login antes de montar la cabecera,
          // se recupera la petición pendiente y se abre el modal.
          if (consumeLoginRequest()) setModalOpen(true);
          setStatus("anonymous");
          return;
        }
        // Comprobación real contra el backend: el token puede haber caducado.
        if (accessToken) {
          try {
            await registerAuthSession(accessToken);
          } catch (err) {
            if (isInvalidAuthError(err)) {
              if (!active) return;
              await invalidateSession();
              if (active) {
                setUser(null);
                setStatus("anonymous");
              }
              return;
            }
            // Otro error (backend caído, etc.): conservamos la sesión local.
          }
        }
        if (!active) return;
        setUser(info);
        setStatus("signed");
      } catch {
        if (active) setStatus("anonymous");
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  // Otras partes de la app (p. ej. la Library) pueden detectar un token
  // caducado al llamar al backend y avisar aquí para limpiar la sesión.
  useEffect(() => {
    function onInvalid() {
      void invalidateSession();
    }
    window.addEventListener("piano-mentor:auth-invalid", onInvalid);
    return () => window.removeEventListener("piano-mentor:auth-invalid", onInvalid);
  }, []);

  // AUTOLOGIN=true (solo fuera de producción): entra directo en la cuenta
  // admin una vez, con las credenciales vacías que lleva el proveedor
  // Credentials del backend. Un solo disparo por render anónimo; si falla
  // (sin AUTOLOGIN en el back, backend caído) vuelve al estado anónimo.
  useEffect(() => {
    if (status !== "anonymous" || !autologinRequested()) return;
    setStatus("loading");
    void signInWithPassword("", "", { autologin: true })
      .then((result) => {
        if (!result.ok) {
          setStatus("anonymous");
          return;
        }
        if (authReloadsOnChange) return; // la web recarga al iniciar sesión
        return getSession().then(({ user: info }) => {
          if (info) {
            setUser(info);
            setStatus("signed");
          } else {
            setStatus("anonymous");
          }
        });
      })
      .catch(() => setStatus("anonymous"));
  }, [status]);

  const handleSignOut = () => {
    void signOut();
  };

  let content: ReactNode;
  if (status === "loading") {
    content = (
      <span className={styles.loading} data-testid="auth-loading">
        <UserAvatar initial={fallbackInitial} />
      </span>
    );
  } else if (status === "anonymous") {
    content = (
      <>
        <button
          type="button"
          className={styles.signIn}
          title="Iniciar sesión"
          onClick={() => setModalOpen(true)}
        >
          {/* Icono solo visible en el modo inmersivo (B-037.2); en la cabecera
              normal el botón sigue siendo solo texto, como siempre. */}
          <span className="material-symbols-outlined" aria-hidden="true">
            login
          </span>
          <span className={styles.signInLabel}>Iniciar sesión</span>
        </button>
        <AuthSignInModal open={modalOpen} onClose={() => setModalOpen(false)} />
      </>
    );
  } else {
    const initial = (user?.name?.trim()?.[0] ?? fallbackInitial).toUpperCase();
    content = (
      <span className={styles.signed}>
        <UserAvatar initial={initial} color={user?.color} src={user?.picture} />
        <button type="button" className={styles.signOut} onClick={handleSignOut} title="Salir">
          {/* Icono solo visible en móvil (AppHeader.module.css); en escritorio
              el botón sigue siendo solo texto, como siempre. */}
          <span className="material-symbols-outlined" aria-hidden="true">
            logout
          </span>
          <span>Salir</span>
        </button>
      </span>
    );
  }

  return <span className={styles.menu}>{content}</span>;
}
