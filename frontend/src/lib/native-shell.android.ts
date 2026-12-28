// description: Shell nativo Android (M-001.5): botón atrás con @capacitor/app (historial, doble pulsación con práctica activa y salida), appStateChange para pausar al segundo plano y plugin KeepAwake (FLAG_KEEP_SCREEN_ON).
// context: next.config.ts resuelve ./native-shell a este fichero en APP_TARGET=android. KeepAwakePlugin.java vive en el proyecto Android y se registra en MainActivity. La lógica de decisión del botón atrás está en native-back.ts (probada).

import { App } from "@capacitor/app";
import { registerPlugin, type PluginListenerHandle } from "@capacitor/core";

import { APP_TARGET, sessionIdFromLocation } from "./app-routes";
import { decideBackAction } from "./native-back";
import { getSessionSnapshot } from "./session-store";

interface KeepAwakePlugin {
  set(options: { enabled: boolean }): Promise<void>;
}

const KeepAwake = registerPlugin<KeepAwakePlugin>("KeepAwake");

let shellCleanup: (() => void) | null = null;

/** Aviso efímero en la WebView (visible aunque el chat flotante esté cerrado). */
function showNotice(text: string): void {
  const id = "pm-native-notice";
  document.getElementById(id)?.remove();
  const notice = document.createElement("div");
  notice.id = id;
  notice.setAttribute("role", "status");
  notice.textContent = text;
  Object.assign(notice.style, {
    position: "fixed",
    left: "50%",
    bottom: "calc(24px + var(--safe-bottom, 0px))",
    transform: "translateX(-50%)",
    zIndex: "2000",
    maxWidth: "calc(100vw - 32px)",
    padding: "10px 18px",
    borderRadius: "999px",
    border: "1px solid var(--line-strong, #243659)",
    background: "rgba(10, 20, 36, 0.96)",
    color: "var(--text, #e8eefb)",
    font: "600 13px Manrope, sans-serif",
    textAlign: "center",
    boxShadow: "0 8px 24px rgba(0, 0, 0, 0.45)",
    pointerEvents: "none",
  });
  document.body.appendChild(notice);
  window.setTimeout(() => notice.remove(), 2200);
}

/** Mantiene la pantalla encendida mientras dure la práctica o el transporte. */
export function setKeepAwake(enabled: boolean): void {
  void KeepAwake.set({ enabled }).catch(() => undefined);
}

/** Suscripción a los cambios de estado de la app (activo/segundo plano). */
export function subscribeNativeAppState(listener: (isActive: boolean) => void): () => void {
  let disposed = false;
  let handle: PluginListenerHandle | null = null;
  void App.addListener("appStateChange", ({ isActive }) => {
    if (!disposed) listener(isActive);
  })
    .then((registered) => {
      if (disposed) {
        void registered.remove();
      } else {
        handle = registered;
      }
    })
    .catch(() => undefined);
  return () => {
    disposed = true;
    if (handle) {
      void handle.remove();
      handle = null;
    }
  };
}

/**
 * Registra el botón atrás nativo una vez (se monta en el layout raíz).
 * - Con historial: navega atrás.
 * - En raíz sin práctica: sale.
 * - En raíz con práctica activa: la primera pulsación avisa y la segunda
 *   dentro de 2 s sale (no se cierra por un gesto accidental a mitad de sesión).
 */
export function initNativeShell(): () => void {
  if (shellCleanup) return shellCleanup;

  let disposed = false;
  let listener: PluginListenerHandle | null = null;
  let lastExitPressAt: number | null = null;

  void App.addListener("backButton", ({ canGoBack }) => {
    const location = {
      pathname: window.location.pathname || "/",
      search: window.location.search || "",
    };
    const hasActiveSession =
      getSessionSnapshot().sessionId !== null ||
      sessionIdFromLocation(location, APP_TARGET) !== null;
    // El canGoBack nativo de WebView no cuenta las entradas pushState de
    // Next (SPA); la Navigation API sí. Si no existe, cae al valor nativo.
    const navigation = (
      window as unknown as {
        navigation?: { canGoBack?: boolean; back?: () => void };
      }
    ).navigation;
    const canGoBackHistory =
      typeof navigation?.canGoBack === "boolean"
        ? navigation.canGoBack
        : Boolean(canGoBack);
    const decision = decideBackAction({
      canGoBack: canGoBackHistory,
      hasActiveSession,
      lastExitPressAt,
      now: Date.now(),
    });
    lastExitPressAt = decision.lastExitPressAt;

    if (decision.action === "history") {
      if (typeof navigation?.back === "function") navigation.back();
      else window.history.back();
    } else if (decision.action === "confirm") {
      showNotice("Pulsa atrás otra vez para salir de la práctica.");
    } else {
      void App.exitApp();
    }
  })
    .then((registered) => {
      if (disposed) {
        void registered.remove();
      } else {
        listener = registered;
      }
    })
    .catch(() => undefined);

  const cleanup = () => {
    disposed = true;
    if (listener) {
      void listener.remove();
      listener = null;
    }
    if (shellCleanup === cleanup) shellCleanup = null;
  };
  shellCleanup = cleanup;
  return cleanup;
}
