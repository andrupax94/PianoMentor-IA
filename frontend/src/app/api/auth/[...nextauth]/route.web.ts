// description: Handlers GET/POST de Auth.js: signin, callback, session y csrf del flujo de Google.
// context: U-005; la URI de redirección de Google Cloud apunta a /api/auth/callback/google.

// redirección configuradas en Google Cloud apuntan a /api/auth/callback/google.

import { handlers } from "@/lib/auth";

export const { GET, POST } = handlers;
