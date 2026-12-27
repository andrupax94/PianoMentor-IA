// description: Mini box de acceso sobre el fondo atenuado: usuario o correo, contraseña, Entrar (login por contraseña) y Continuar con Google (nativo en Android, NextAuth en web); mensaje de error en los fallos.
// context: U-005 (login simple); M-001.3 usa la fachada de sesión común en vez de next-auth/react. Se abre desde «Iniciar sesión» de AuthUserMenu; Escap y clic fuera lo cierran.

"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";

import {
  authReloadsOnChange,
  signInWithGoogle,
  signInWithPassword,
} from "../../../../lib/auth-session";
import styles from "./AuthSignInModal.module.css";
import type { AuthSignInModalProps } from "./AuthSignInModal.types";

/** El mensaje típico, sin revelar si falló el usuario o la contraseña. */
export const INVALID_CREDENTIALS_MESSAGE = "No existe esta combinación de usuario y contraseña.";

const GOOGLE_FALLBACK_MESSAGE = "No se pudo iniciar sesión con Google. Inténtalo de nuevo.";

export function AuthSignInModal({ open, onClose }: AuthSignInModalProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const emailRef = useRef<HTMLInputElement | null>(null);

  // Al abrir: caja limpia y foco en la cuenta; el foco vuelve si falla el
  // intento de entrar (recarga de la página solo con credenciales buenas).
  useEffect(() => {
    if (open) {
      setEmail("");
      setPassword("");
      setBusy(false);
      setError(null);
      emailRef.current?.focus();
    }
  }, [open]);

  // Escap cierra el box; el clic fuera también (manejada por el overlay).
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleEnter = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await signInWithPassword(email, password);
    if (!result.ok) {
      setError(
        result.code === "auth_invalid_credentials"
          ? INVALID_CREDENTIALS_MESSAGE
          : result.message || INVALID_CREDENTIALS_MESSAGE,
      );
      setBusy(false);
      return;
    }
    if (authReloadsOnChange) {
      // La web recarga para que la cabecera lea la nueva sesión de Auth.js.
      window.location.reload();
      return;
    }
    onClose();
  };

  /** Si ya estamos en /registro, "Regístrate" solo cierra el modal; si no, navega y lo cierra. */
  const handleRegisterClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (
      typeof window !== "undefined" &&
      /^\/registro\/?$/.test(window.location.pathname)
    ) {
      event.preventDefault();
    }
    onClose();
  };

  return createPortal(
    <div className={styles.overlay} onMouseDown={handleOverlayDown} role="presentation">
      <div className={styles.box} role="dialog"
        aria-modal="true"
        aria-label="Iniciar sesión">
        <button type="button" className={styles.close} onClick={onClose} aria-label="Cerrar">
          ×
        </button>
        <span className={styles.logo} aria-hidden="true" />
        <h2 className={styles.title}>Iniciar sesión</h2>
        <form className={styles.form} onSubmit={handleEnter}>
          <input
            ref={emailRef}
            type="text"
            name="email"
            className={styles.input}
            placeholder="Usuario o correo"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={busy}
          />
          <input
            type="password"
            name="password"
            className={styles.input}
            placeholder="Contraseña"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={busy}
          />
          {error && (
            <p className={styles.error} role="alert" data-testid="auth-error">
              {error}
            </p>
          )}
          <button type="submit" className={styles.enter} disabled={busy}>
            {busy ? "Entrando…" : "Entrar"}
          </button>

        </form>
        <p className={styles.alt}>
          ¿No tienes cuenta?{" "}
          <Link href="/registro" onClick={handleRegisterClick}>Regístrate</Link>
        </p>
        <p className={styles.alt}>
          Olvidaste tu contraseña?{" "}
          <Link href="/recuperar" onClick={onClose}>Recuperala</Link>
        </p>
        <div className={styles.divider}>
          <span className={styles.dividerText}>o</span>
        </div>
        <button type="button" className={styles.google} onClick={handleGoogle} disabled={busy}>
          <span></span>
          Continuar con Google
        </button>
      </div>
    </div>,
    document.body
  );

  function handleOverlayDown(event: React.MouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget) onClose();
  }

  async function handleGoogle() {
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await signInWithGoogle();
    if (result.ok) {
      if (authReloadsOnChange) return; // la web redirige al consentimiento de Google
      onClose();
      return;
    }
    setBusy(false);
    // Cancelar el selector de cuentas no es un error que haya que gritar.
    if (result.code === "cancelled") return;
    setError(result.message || GOOGLE_FALLBACK_MESSAGE);
  }
}
