// description: Sección Cuenta: perfil real de la sesión, nombre y color persistentes, contraseña (crear o cambiar), acceso con Google, cierre de sesión y borrado desactivado.
// context: U-009.4; nombre/color vía PATCH /me/profile y contraseña vía POST /me/password; el borrado espera a U-009.10.

"use client";

import { useEffect, useState, type FormEvent } from "react";

import { fetchAuthSession, resetSignedIn, signOut } from "../../../lib/auth-session";
import type { AuthUserInfo } from "../../../lib/auth-user";
import { changePassword, updateProfile } from "../../../lib/api-client";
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
  const [savedName, setSavedName] = useState<string>("");
  const [nameDraft, setNameDraft] = useState<string>("");
  const [savedColor, setSavedColor] = useState<string | null>(null);
  const [pending, setPending] = useState<SettingsChangeMap>({});
  const [applying, setApplying] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  // La sesión ya viene de la cabecera; la caché por visita evita otra petición.
  useEffect(() => {
    let active = true;
    fetchAuthSession().then(({ user: info }) => {
      if (!active) return;
      setUser(info);
      const name = info?.name ?? "";
      setSavedName(name);
      setNameDraft(name);
      setSavedColor(info?.color ?? null);
    });
    return () => {
      active = false;
    };
  }, []);

  const previewColor = pending.color ?? savedColor ?? FALLBACK_COLOR;
  const saved: SettingsChangeMap = savedColor ? { color: savedColor } : {};
  const nameDirty = nameDraft.trim() !== savedName.trim();
  const dirty = nameDirty || hasSettingsChanges(pending, saved);
  const initial = (user?.name?.trim()[0] ?? user?.email?.trim()[0] ?? "A").toUpperCase();
  const hasPassword = user?.hasPassword ?? false;
  const googleLinked = user?.googleLinked ?? (user ? !user.id.startsWith("manual:") : false);
  const provider = user === null ? null : googleLinked ? "Google" : "Contraseña";

  const resetPasswordForm = () => {
    setPasswordOpen(false);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setPasswordError(null);
  };

  const handlePasswordSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (passwordBusy) return;

    setPasswordError(null);
    setPasswordSuccess(null);
    if (newPassword.length < 8) {
      setPasswordError("Usa al menos 8 caracteres en la contraseña.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Las contraseñas no coinciden.");
      return;
    }
    if (hasPassword && !currentPassword) {
      setPasswordError("Escribe tu contraseña actual.");
      return;
    }

    setPasswordBusy(true);
    try {
      const response = await changePassword({
        ...(hasPassword ? { current_password: currentPassword } : {}),
        new_password: newPassword,
      });
      const updatedPassword = response.user.has_password ?? true;
      setUser((current) => current ? { ...current, hasPassword: updatedPassword } : current);
      resetPasswordForm();
      setPasswordSuccess(hasPassword ? "Contraseña actualizada." : "Contraseña creada.");
      resetSignedIn();
    } catch (error) {
      setPasswordError(error instanceof Error ? error.message : "No se pudo guardar la contraseña.");
    } finally {
      setPasswordBusy(false);
    }
  };

  const handleApply = async () => {
    if (!dirty || applying) return;

    const name = nameDraft.trim();
    if (nameDirty && (name.length < 1 || name.length > 80)) {
      setSaveError("El nombre visible debe tener entre 1 y 80 caracteres.");
      return;
    }

    setApplying(true);
    setSaveError(null);
    try {
      const changes: { name?: string; bubble_color?: string } = {};
      if (nameDirty) changes.name = name;
      if (pending.color) changes.bubble_color = pending.color;

      const response = await updateProfile(changes);
      const savedUserName = response.user.name?.trim() ?? nameDraft.trim();
      const savedUserColor = response.user.bubble_color ?? pending.color ?? savedColor;

      setSavedName(savedUserName);
      setNameDraft(savedUserName);
      setSavedColor(savedUserColor);
      setUser((current) => current ? {
        ...current,
        name: savedUserName,
        color: savedUserColor,
      } : current);
      setPending({});
      setSaveSuccess("Cambios guardados.");
      resetSignedIn();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "No se pudo guardar el perfil.");
    } finally {
      setApplying(false);
    }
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
          control={(
            <SettingsInput
              value={nameDraft}
              maxLength={80}
              onChange={(value) => {
                setNameDraft(value);
                setSaveError(null);
                setSaveSuccess(null);
              }}
            />
          )}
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
                    onClick={() => {
                      setSaveSuccess(null);
                      setPending((current) => ({ ...current, color: color.value }));
                    }}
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
          hint={
            hasPassword
              ? "Cambia la contraseña de tu cuenta."
              : "Crea una contraseña para entrar sin Google."
          }
          control={
            <SettingsButton
              onClick={() => {
                resetPasswordForm();
                setPasswordSuccess(null);
                setPasswordOpen(true);
              }}
            >
              {hasPassword ? "Cambiar contraseña" : "Crear contraseña"}
            </SettingsButton>
          }
        />
        {passwordOpen && (
          <form
            onSubmit={handlePasswordSubmit}
            className="mt-2 space-y-3 rounded-lg border border-outline-variant/30 bg-surface-container-lowest/60 p-4"
          >
            {hasPassword && (
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-on-surface-variant">
                  Contraseña actual
                </span>
                <SettingsInput
                  type="password"
                  value={currentPassword}
                  onChange={(value) => {
                    setCurrentPassword(value);
                    setPasswordError(null);
                  }}
                />
              </label>
            )}
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-on-surface-variant">
                Nueva contraseña
              </span>
              <SettingsInput
                type="password"
                value={newPassword}
                onChange={(value) => {
                  setNewPassword(value);
                  setPasswordError(null);
                }}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-on-surface-variant">
                Repite la nueva contraseña
              </span>
              <SettingsInput
                type="password"
                value={confirmPassword}
                onChange={(value) => {
                  setConfirmPassword(value);
                  setPasswordError(null);
                }}
              />
            </label>
            {passwordError && (
              <p className="text-xs font-semibold text-error" role="alert">
                {passwordError}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <SettingsButton type="submit" variant="primary" disabled={passwordBusy}>
                {passwordBusy ? "Guardando…" : "Guardar contraseña"}
              </SettingsButton>
              <SettingsButton onClick={resetPasswordForm} disabled={passwordBusy}>
                Cancelar
              </SettingsButton>
            </div>
          </form>
        )}
        {passwordSuccess && (
          <p className="mt-2 text-xs font-semibold text-primary" role="status">
            {passwordSuccess}
          </p>
        )}
        <SettingsRow
          label="Acceso con Google"
          hint={
            googleLinked
              ? "Tu cuenta está vinculada con Google."
              : "Tu cuenta no está vinculada con Google."
          }
          control={
            <span
              className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                googleLinked
                  ? "border-primary/30 bg-primary/10 text-primary"
                  : "border-outline-variant/40 bg-surface-container-lowest text-on-surface-variant"
              }`}
            >
              {googleLinked ? "Vinculado" : "No vinculado"}
            </span>
          }
        />
        <SettingsRow
          label="Sesión"
          hint="Cierra la sesión en este navegador."
          control={
            <SettingsButton onClick={() => { void signOut(); }}>
              Cerrar sesión
            </SettingsButton>
          }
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

      {saveError && (
        <p className="fixed bottom-20 right-4 z-[70] rounded-lg border border-error/40 bg-surface-container-high px-3 py-2 text-sm text-error" role="alert">
          {saveError}
        </p>
      )}
      {saveSuccess && (
        <p className="fixed bottom-20 right-4 z-[70] rounded-lg border border-primary/40 bg-surface-container-high px-3 py-2 text-sm font-semibold text-primary" role="status">
          {saveSuccess}
        </p>
      )}
      <SettingsApplyBar visible={dirty} onApply={handleApply} applying={applying} />
    </>
  );
}
