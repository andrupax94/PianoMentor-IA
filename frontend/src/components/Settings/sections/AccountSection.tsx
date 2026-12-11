// description: Esqueleto de Cuenta: perfil, nombre, correo de solo lectura, color del avatar, contraseña, sesión y zona peligrosa.
// context: U-009.4; los controles son inertes. El correo no se cambia y la foto llega de Google.

import { SettingsCard } from "../SettingsCard/SettingsCard";
import { SettingsRow } from "../SettingsRow/SettingsRow";
import { SettingsButton, SettingsInput } from "../SettingsControls/SettingsControls";

const AVATAR_COLORS = [
  "var(--hand-left)",
  "var(--gold)",
  "var(--hand-unknown)",
  "var(--hand-agent)",
  "var(--error)",
  "var(--accent)",
  "var(--hand-right)",
  "var(--text-mute)",
];

export function AccountSection() {
  return (
    <>
      <SettingsCard title="Perfil" icon="badge">
        <div className="flex items-center gap-4 py-2">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-primary-container text-xl font-bold text-on-primary">
            A
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-on-surface">Tu cuenta</p>
            <p className="truncate text-xs text-on-surface-variant">
              andres@ejemplo.com · correo verificado
            </p>
          </div>
          <span className="ml-auto rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary">
            Google
          </span>
        </div>
      </SettingsCard>

      <SettingsCard title="Identidad" icon="person">
        <SettingsRow
          label="Nombre visible"
          hint="Aparece en la cabecera y en el chat del mentor."
          control={<SettingsInput value="Andrés" />}
        />
        <SettingsRow
          label="Correo"
          hint="El correo no se puede cambiar por ahora."
          control={<SettingsInput type="email" value="andres@ejemplo.com" />}
        />
        <SettingsRow
          label="Color del avatar"
          hint="Paleta de la burbuja del usuario."
          control={
            <span className="flex flex-wrap gap-2">
              {AVATAR_COLORS.map((color, index) => (
                <span
                  key={color}
                  aria-hidden="true"
                  className={`h-7 w-7 rounded-full border-2 ${
                    index === 1 ? "border-primary" : "border-transparent"
                  }`}
                  style={{ background: color }}
                />
              ))}
            </span>
          }
        />
      </SettingsCard>

      <SettingsCard title="Seguridad" icon="lock">
        <SettingsRow
          label="Contraseña"
          hint="La cuenta entra con Google y contraseña."
          control={<SettingsButton>Cambiar contraseña</SettingsButton>}
        />
        <SettingsRow
          label="Sesión"
          hint="Cierra la sesión en este navegador."
          control={<SettingsButton>Cerrar sesión</SettingsButton>}
        />
      </SettingsCard>

      <SettingsCard
        danger
        title="Zona peligrosa"
        icon="warning"
        description="Las acciones de esta tarjeta pedirán confirmación."
      >
        <SettingsRow
          label="Eliminar cuenta"
          hint="Disponible más adelante, con periodo de gracia."
          control={<SettingsButton variant="danger">Eliminar cuenta</SettingsButton>}
        />
      </SettingsCard>
    </>
  );
}
