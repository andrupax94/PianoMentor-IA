// description: Decisión pura del guard de sesión de /ajustes a partir del resultado de la consulta de sesión cliente.
// context: M-001.2; sin DOM para poder probar los tres estados (comprobando, permitido, redirigir a la portada).

/** Estado de acceso a /ajustes que produce la comprobación de sesión. */
export type SettingsAccess = "checking" | "allowed" | "redirect";

/**
 * `null` es "aún comprobando"; `true` permite ver ajustes; `false` (anónimo o
 * error de red) redirige a la portada, igual que hacía el auth() de servidor.
 */
export function settingsAccessFromSignedIn(signedIn: boolean | null): SettingsAccess {
  if (signedIn === null) return "checking";
  return signedIn ? "allowed" : "redirect";
}
