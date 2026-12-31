// description: Decisión pura del guard admin (U-009.3): solo el rol admin confirmado por el backend puede ver el bloque de administración.
// context: La usan use-admin-access (sidebar y puerta de secciones) y sus tests; sin DOM.

import type { UserRole } from "./api-client";

/** true solo para el rol exacto que expone el backend. */
export function isAdminRole(role: unknown): role is "admin" {
  return role === "admin";
}

/** true si la identidad trae rol admin; null/undefined/user quedan fuera. */
export function canAccessAdminSettings(
  user: { role?: UserRole | string | null } | null | undefined,
): boolean {
  return isAdminRole(user?.role);
}
