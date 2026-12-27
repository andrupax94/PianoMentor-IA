// description: Hook cliente que expone pathname y query visibles para resolver las rutas de la app y de la web con los helpers puros de app-routes.
// context: M-001.2. No usa useSearchParams (que obligaría a Suspense y renderizaría en cliente todo el árbol en el export): lee window.location y se suscribe a los cambios de historial (pushState/replaceState/popstate) que hace el router de Next. En el HTML estático (y en la hidratación) devuelve la ruta estática sin query — /recuperar/{token} y /ajustes/{slug} se normalizan a su página, {uuid} a la portada — y el query/ubicación real se aplica justo después de hidratar, para que cliente y servidor pinten lo mismo.

"use client";

import { usePathname } from "next/navigation";
import { useCallback, useSyncExternalStore } from "react";

import type { RouteLocation } from "./app-routes";
import { resolveWebLegacyRoute } from "./web-rewrites";

/**
 * Ruta de la página estática que sirve una URL visible: en web las rutas
 * históricas se reescriben a su página query; el resto (y todas en Android) ya
 * es la página estática. Así la instantánea de servidor/hidratación coincide
 * con el HTML prerenderizado.
 */
function staticRoutePathname(pathname: string): string {
  const action = resolveWebLegacyRoute(pathname);
  return action?.kind === "rewrite" ? action.pathname : pathname;
}

const listeners = new Set<() => void>();
let historyPatched = false;
let cachedKey = "";
let cachedLocation: RouteLocation = { pathname: "/", search: "" };

function readLocation(): RouteLocation {
  if (typeof window === "undefined") return cachedLocation;
  const pathname = window.location.pathname || "/";
  const search = window.location.search || "";
  const key = pathname + search;
  if (key !== cachedKey) {
    cachedKey = key;
    cachedLocation = { pathname, search };
  }
  return cachedLocation;
}

function notify(): void {
  for (const listener of [...listeners]) listener();
}

function patchHistory(): void {
  if (historyPatched || typeof window === "undefined") return;
  historyPatched = true;

  const history = window.history;
  const pushState = history.pushState;
  const replaceState = history.replaceState;

  history.pushState = function patchedPushState(
    this: History,
    ...args: Parameters<History["pushState"]>
  ) {
    const result = pushState.apply(this, args);
    notify();
    return result;
  };
  history.replaceState = function patchedReplaceState(
    this: History,
    ...args: Parameters<History["replaceState"]>
  ) {
    const result = replaceState.apply(this, args);
    notify();
    return result;
  };

  window.addEventListener("popstate", notify);
}

function subscribe(listener: () => void): () => void {
  patchHistory();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Ubicación visible actual (pathname + query) como valores puros. */
export function useAppLocation(): RouteLocation {
  const pathname = usePathname() ?? "/";
  // Snapshot de servidor (y de la hidratación): la página estática sin query.
  // Después de hidratar se lee window.location, que en la app trae el query y
  // en la web la ruta visible (/{uuid}, /recuperar/{token}, /ajustes/{slug}).
  const getServerSnapshot = useCallback<() => RouteLocation>(
    () => ({ pathname: staticRoutePathname(pathname), search: "" }),
    [pathname],
  );
  return useSyncExternalStore(subscribe, readLocation, getServerSnapshot);
}
