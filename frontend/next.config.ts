// description: Configuración de Next.js.
// context: Ajustes de build y runtime web.

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Marcador del upgrade de seguridad automatizado (next upgrade --agent=security,
  // 16.4.3 → 16.5.0, 2026-12-03). Preserva el resto de la configuración.
  experimental: {
    agentUpgrade: "security",
  },
};

export default nextConfig;
