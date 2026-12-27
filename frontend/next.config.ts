// description: Configuración de Next.js con build dual: web (servidor Next, URLs con path) y Android (export estático con rutas query).
// context: M-001.2/M-001.3; APP_TARGET=android activa output:"export", trailingSlash, images.unoptimized, resuelve ./auth-provider a auth-provider.android.ts (sin next-auth en el bundle) y deja fuera los ficheros *.web.ts (route handler de NextAuth y proxy web). Sin APP_TARGET, el build es la web de siempre.

import type { NextConfig } from "next";

/** Target de compilación: "android" solo cuando el runner de build lo pide. */
const target = process.env.APP_TARGET === "android" ? "android" : "web";
const isAndroid = target === "android";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Marcador del upgrade de seguridad automatizado (next upgrade --agent=security,
  // 16.4.3 → 16.5.0, 2026-12-03). Preserva el resto de la configuración.
  experimental: {
    agentUpgrade: "security",
  },
  // El bundle cliente necesita saber contra qué formato de URL navega. En
  // Android las URLs de producción son el valor por defecto (M-001); un .env
  // o variable de entorno al compilar puede sobreescribirlas para desarrollo.
  env: {
    NEXT_PUBLIC_APP_TARGET: target,
    ...(isAndroid
      ? {
          NEXT_PUBLIC_API_URL:
            process.env.NEXT_PUBLIC_API_URL || "https://api.pianomentoria.com",
          NEXT_PUBLIC_WS_URL:
            process.env.NEXT_PUBLIC_WS_URL || "wss://api.pianomentoria.com",
          // Cliente OAuth web (serverClientId de Credential Manager). Lo inyecta
          // el build; nunca hay un valor por defecto incrustado (M-001.3).
          NEXT_PUBLIC_GOOGLE_CLIENT_ID:
            process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
            process.env.GOOGLE_CLIENT_ID ||
            "",
        }
      : {}),
  },
  ...(isAndroid
    ? {
        // Export estático para Capacitor: sin servidor Next, sin SSR ni route handlers.
        output: "export" as const,
        trailingSlash: true,
        images: { unoptimized: true },
        // El proveedor de sesión web (next-auth/react) se sustituye por el
        // nativo en el build Android resolviendo ./auth-provider al fichero
        // .android.ts por orden de extensiones (M-001.3).
        turbopack: {
          resolveExtensions: [
            ".android.ts",
            ".android.tsx",
            ".ts",
            ".tsx",
            ".js",
            ".jsx",
            ".mjs",
            ".json",
          ],
        },
      }
    : {
        // En web, *.web.ts (route handler de NextAuth y proxy.web.ts) sí son ficheros
        // de convención; en el build Android no existen para Next.
        pageExtensions: ["web.ts", "web.tsx", "ts", "tsx", "js", "jsx"],
      }),
};

export default nextConfig;
