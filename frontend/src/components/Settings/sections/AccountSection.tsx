// description: Sección Cuenta: perfil real de la sesión, correo de solo lectura, paleta de color del avatar con vista previa y botón reutilizable «Aplicar cambios» que solo aparece si el color difiere del guardado.
// context: U-009.4; primer control funcional de /ajustes. El nombre, la contraseña y el cierre de sesión siguen inertes hasta conectar su API; el borrado espera a U-009.10. El guardado de esta prueba es local al componente.

"use client";

import { useEffect, useState } from "react";

import { fetchAuthSession } from "../../../lib/auth-session";
import type { AuthUserInfo } from "../../../lib/auth-user";
import { hasSettingsChanges, type SettingsChangeMap } from "../settings-changes";
import { SettingsApplyBar } from "../SettingsApplyBar/SettingsApplyBar";
import { SettingsButton, SettingsInput } from "../SettingsControls/SettingsControls";
import { SettingsCard } from "../SettingsCard/SettingsCard";
import { SettingsRow } from "../SettingsRow/SettingsRow";

/** Paleta fija del avatar; son los hex que guarda el backend (`#rrggbb`). */
const AVATAR_COLORS = [
  { value: "#a4d1fd", label: "Azul" },
  { value: "#f5a623", label: "Dorado" },
  { value: "#62e6c7", label: "Turquesa" },
  { value: "#b388ff", label: "Violeta" },
  { value: "#ff8b8b", label: "Coral" },
  { value: "#83a9d2", label: "Azul grisáceo" },
  { value: "#fbcb7e", label: "Melocotón" },
  { value: "#7f8ca6", label: "Gris" },
] as const;

const FALLBACK_COLOR = "#f5a623";

export function AccountSection() {
  const [user, setUser] = useState<AuthUserInfo | null>(null);
  const [savedColor, setSavedColor] = useState<string | null>(null);
  const [pending, setPending] = useState<SettingsChangeMap>({});

  // La sesión ya viene de la cabecera; la caché por visita evita otra petición.
  useEffect(() => {
    let active = true;
    fetchAuthSession().then(({ user: info }) => {
      if (!active) return;
      setUser(info);
      setSavedColor(info?.color ?? null);
    });
    return () => {
      active = false;
    };
  }, []);

  const previewColor = pending.color ?? savedColor ?? FALLBACK_COLOR;
  const saved: SettingsChangeMap = savedColor ? { color: savedColor } : {};
  const dirty = hasSettingsChanges(pending, saved);
  const initial = (user?.name?.trim()[0] ?? user?.email?.trim()[0] ?? "A").toUpperCase();
  const provider = user === null ? null : user.id.startsWith("manual:") ? "Contraseña" : "Google";

  // Prueba de UI: fija el color elegido como guardado del componente y oculta la
  // barra. La persistencia real (PATCH /me) llega en el siguiente paso.
  const handleApply = () => {
    if (!dirty) return;
    setSavedColor(pending.color ?? savedColor);
    setPending({});
  };

  return (
    <>
      <SettingsCard title="Perfil" icon="badge">
        <div className="flex items-center gap-4 py-2">
          {user?.picture ? (
            // La foto llega de Google y aquí solo se muestra; sin edición.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={user.picture}
              alt=""
              className="h-14 w-14 rounded-full object-cover"
            />
          ) : (
            <span
              aria-hidden="true"
              className="flex h-14 w-14 items-center justify-center rounded-full text-xl font-bold text-white"
              style={{ background: previewColor }}
            >
              {initial}
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-on-surface">
              {user?.name ?? "Tu cuenta"}
            </p>
            <p className="truncate text-xs text-on-surface-variant">
              {user?.email ?? "Sin correo en la sesión"}
            </p>
          </div>
          {provider && (
            <span className="ml-auto rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary">
              {provider}
            </span>
          )}
        </div>
      </SettingsCard>

      <SettingsCard title="Identidad" icon="person">
        <SettingsRow
          label="Nombre visible"
          hint="Aparece en la cabecera y en el chat del mentor."
          control={<SettingsInput value={user?.name ?? ""} />}
        />
        <SettingsRow
          label="Correo"
          hint="El correo no se puede cambiar por ahora."
          control={<SettingsInput type="email" value={user?.email ?? ""} />}
        />
        <SettingsRow
          label="Color del avatar"
          hint="Paleta de la burbuja del usuario."
          control={
            <span className="flex flex-wrap gap-2" role="group" aria-label="Color del avatar">
              {AVATAR_COLORS.map((color) => {
                const selected = previewColor === color.value;
                return (
                  <button
                    key={color.value}
                    type="button"
                    aria-label={`Color ${color.label}`}
                    aria-pressed={selected}
                    className={`h-7 w-7 rounded-full border-2 transition-transform ${
                      selected
                        ? "scale-110 border-primary"
                        : "border-transparent hover:scale-105"
                    }`}
                    style={{ background: color.value }}
                    onClick={() =>
                      setPending((current) => ({ ...current, color: color.value }))
                    }
                  />
                );
              })}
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

      <SettingsApplyBar visible={dirty} onApply={handleApply} />
    </>
  );
}
