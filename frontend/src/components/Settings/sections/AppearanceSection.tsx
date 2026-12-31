// description: Sección Apariencia y accesibilidad: movimiento, lectura, interfaz e idioma con guardado en localStorage y atributos data-* en <html>.
// context: U-009.6; slice mínimo con store local y atributos aplicados antes de la primera pintura. Densidad, burbuja, sonidos e idioma quedan pendientes de consumo global.

"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

import {
  DEFAULT_APPEARANCE,
  getAppearanceServerSnapshot,
  getAppearanceSnapshot,
  hydrateAppearance,
  resetMentorBubblePosition,
  saveAppearance,
  subscribeAppearance,
  type AppearanceBubblePosition,
  type AppearanceCascadeDensity,
  type AppearancePreferences,
  type AppearanceTextSize,
} from "../../../lib/appearance-store";
import { playUiNotice } from "../../../lib/ui-sounds";
import { SettingsApplyBar } from "../SettingsApplyBar/SettingsApplyBar";
import { SettingsCard } from "../SettingsCard/SettingsCard";
import { SettingsRow } from "../SettingsRow/SettingsRow";
import {
  SettingsButton,
  SettingsSelect,
  SettingsSwitch,
} from "../SettingsControls/SettingsControls";

const TEXT_SIZE_OPTIONS: readonly { value: AppearanceTextSize; label: string }[] = [
  { value: "normal", label: "Normal" },
  { value: "large", label: "Grande" },
];

const DENSITY_OPTIONS: readonly { value: AppearanceCascadeDensity; label: string }[] = [
  { value: "comfortable", label: "Cómoda" },
  { value: "compact", label: "Compacta" },
];

const BUBBLE_OPTIONS: readonly { value: AppearanceBubblePosition; label: string }[] = [
  { value: "bottom-right", label: "Esquina inferior derecha" },
  { value: "bottom-left", label: "Esquina inferior izquierda" },
  { value: "hidden", label: "Oculta" },
];

const APPEARANCE_KEYS = Object.keys(DEFAULT_APPEARANCE) as (keyof AppearancePreferences)[];

export function AppearanceSection() {
  const saved = useSyncExternalStore(
    subscribeAppearance,
    getAppearanceSnapshot,
    getAppearanceServerSnapshot,
  );
  const [draft, setDraft] = useState<AppearancePreferences>(() =>
    getAppearanceSnapshot(),
  );
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(hydrateAppearance());
  }, []);

  const updateDraft = (changes: Partial<AppearancePreferences>) => {
    setDraft((current) => ({ ...current, ...changes }));
    setSaveSuccess(null);
    setSaveError(null);
  };

  const handleApply = () => {
    try {
      const next = saveAppearance(draft);
      setDraft(next);
      setSaveError(null);
      setSaveSuccess("Apariencia guardada.");
      playUiNotice();
    } catch (error) {
      setSaveSuccess(null);
      setSaveError(
        error instanceof Error
          ? error.message
          : "No se pudo guardar la apariencia.",
      );
    }
  };

  /** Restablece la burbuja a su esquina inicial y persiste el cambio al momento. */
  const handleResetBubble = () => {
    resetMentorBubblePosition();
    const next = saveAppearance({ bubble_position: "bottom-right" });
    setDraft((current) => ({ ...current, bubble_position: next.bubble_position }));
    setSaveError(null);
    setSaveSuccess("Burbuja restablecida.");
    playUiNotice();
  };

  const dirtyFields = APPEARANCE_KEYS.filter((key) => draft[key] !== saved[key]);
  const dirty = dirtyFields.length > 0;

  return (
    <>
      <SettingsCard title="Movimiento" icon="animation">
        <SettingsRow
          label="Reducir animaciones"
          hint="Desactiva transiciones no esenciales; respeta prefers-reduced-motion."
          control={
            <SettingsSwitch
              checked={draft.reduce_motion}
              onChange={(checked) => updateDraft({ reduce_motion: checked })}
            />
          }
        />
      </SettingsCard>

      <SettingsCard title="Lectura" icon="text_fields">
        <SettingsRow
          label="Tamaño del texto"
          hint="Chat, paneles y controles."
          control={
            <SettingsSelect
              value={
                TEXT_SIZE_OPTIONS.find((option) => option.value === draft.text_size)?.label ??
                "Normal"
              }
              options={TEXT_SIZE_OPTIONS.map((option) => option.label)}
              onChange={(label) => {
                const option = TEXT_SIZE_OPTIONS.find((item) => item.label === label);
                if (option) updateDraft({ text_size: option.value });
              }}
            />
          }
        />
        <SettingsRow
          label="Alto contraste"
          hint="Sube el contraste de textos, bordes y foco."
          control={
            <SettingsSwitch
              checked={draft.high_contrast}
              onChange={(checked) => updateDraft({ high_contrast: checked })}
            />
          }
        />
        <SettingsRow
          label="Densidad de la cascada"
          hint="Cómoda o compacta, sin desalinear las notas."
          control={
            <SettingsSelect
              value={
                DENSITY_OPTIONS.find((option) => option.value === draft.cascade_density)
                  ?.label ?? "Cómoda"
              }
              options={DENSITY_OPTIONS.map((option) => option.label)}
              onChange={(label) => {
                const option = DENSITY_OPTIONS.find((item) => item.label === label);
                if (option) updateDraft({ cascade_density: option.value });
              }}
            />
          }
        />
      </SettingsCard>

      <SettingsCard title="Interfaz" icon="widgets">
        <SettingsRow
          label="Burbuja del mentor"
          hint="Posición en la que se ancla el chat flotante."
          control={
            <div className="flex flex-wrap items-center gap-2">
              <SettingsSelect
                value={
                  BUBBLE_OPTIONS.find((option) => option.value === draft.bubble_position)
                    ?.label ?? "Esquina inferior derecha"
                }
                options={BUBBLE_OPTIONS.map((option) => option.label)}
                onChange={(label) => {
                  const option = BUBBLE_OPTIONS.find((item) => item.label === label);
                  if (option) updateDraft({ bubble_position: option.value });
                }}
              />
              <SettingsButton variant="secondary" onClick={handleResetBubble}>
                Restablecer
              </SettingsButton>
            </div>
          }
        />
        <SettingsRow
          label="Sonidos de interfaz"
          hint="Clics y avisos del sistema."
          control={
            <SettingsSwitch
              checked={draft.ui_sounds}
              onChange={(checked) => updateDraft({ ui_sounds: checked })}
            />
          }
        />
      </SettingsCard>

      <SettingsCard title="Idioma" icon="translate">
        <SettingsRow
          label="Idioma de la interfaz"
          hint="El inglés está preparado pero desactivado."
          control={<SettingsSelect value="Español" options={["Español"]} />}
        />
      </SettingsCard>

      {saveError && (
        <p
          className="fixed bottom-20 right-4 z-[70] rounded-lg border border-error/40 bg-surface-container-high px-3 py-2 text-sm text-error"
          role="alert"
        >
          {saveError}
        </p>
      )}
      {saveSuccess && (
        <p
          className="fixed bottom-20 right-4 z-[70] rounded-lg border border-primary/40 bg-surface-container-high px-3 py-2 text-sm font-semibold text-primary"
          role="status"
        >
          {saveSuccess}
        </p>
      )}
      <SettingsApplyBar visible={dirty} onApply={handleApply} />
    </>
  );
}
