// description: Sección Práctica: modo al abrir, modo espera, audio y ayudas visuales persistentes en backend.
// context: U-009.5; usa GET/PATCH /api/v1/me/practice-preferences con la barra «Aplicar cambios». El motor y los stores todavía no consumen estas preferencias.

"use client";

import { useCallback, useEffect, useState } from "react";

import {
  getPracticePreferences,
  updatePracticePreferences,
  type PracticeDefaultMode,
  type PracticePreferences,
} from "../../../lib/api-client";
import { SettingsApplyBar } from "../SettingsApplyBar/SettingsApplyBar";
import { SettingsCard } from "../SettingsCard/SettingsCard";
import { SettingsRow } from "../SettingsRow/SettingsRow";
import {
  SettingsSelect,
  SettingsSlider,
  SettingsSwitch,
} from "../SettingsControls/SettingsControls";

const MODE_OPTIONS: readonly { value: PracticeDefaultMode; label: string }[] = [
  { value: "observe", label: "Observar" },
  { value: "left", label: "Mano izquierda" },
  { value: "right", label: "Mano derecha" },
  { value: "both_hands", label: "Dos manos" },
];

const DEFAULTS: PracticePreferences = {
  default_mode: "both_hands",
  wait_mode: true,
  initial_speed: 80,
  metronome_enabled: true,
  metronome_volume: 70,
  metronome_accent: true,
  piano_volume: 70,
  hand_colors: true,
  note_names: false,
};

const PREFERENCE_KEYS = Object.keys(DEFAULTS) as (keyof PracticePreferences)[];

export function PracticeSection() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saved, setSaved] = useState<PracticePreferences>(DEFAULTS);
  const [draft, setDraft] = useState<PracticePreferences>(DEFAULTS);

  const [applying, setApplying] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  const applyPreferences = useCallback((preferences: PracticePreferences) => {
    setSaved(preferences);
    setDraft(preferences);
  }, []);

  useEffect(() => {
    let active = true;
    getPracticePreferences()
      .then((preferences) => {
        if (!active) return;
        applyPreferences(preferences);
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setLoadError(
          error instanceof Error
            ? error.message
            : "No se pudieron cargar las preferencias de práctica.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applyPreferences]);

  const updateDraft = (changes: Partial<PracticePreferences>) => {
    setDraft((current) => ({ ...current, ...changes }));
    setSaveError(null);
    setSaveSuccess(null);
  };

  const modeLabel =
    MODE_OPTIONS.find((option) => option.value === draft.default_mode)?.label ?? "Dos manos";

  const handleModeChange = (label: string) => {
    const option = MODE_OPTIONS.find((item) => item.label === label);
    if (option) updateDraft({ default_mode: option.value });
  };

  const dirtyFields = PREFERENCE_KEYS.filter((key) => draft[key] !== saved[key]);
  const dirty = !loading && dirtyFields.length > 0;

  const handleApply = async () => {
    if (!dirty || applying) return;

    const changes = Object.fromEntries(
      dirtyFields.map((key) => [key, draft[key]]),
    ) as Partial<PracticePreferences>;

    setApplying(true);
    setSaveError(null);
    setSaveSuccess(null);
    try {
      const preferences = await updatePracticePreferences(changes);
      applyPreferences(preferences);
      setSaveSuccess("Preferencias guardadas.");
    } catch (error) {
      setSaveError(
        error instanceof Error
          ? error.message
          : "No se pudieron guardar las preferencias de práctica.",
      );
    } finally {
      setApplying(false);
    }
  };

  return (
    <>
      <SettingsCard title="Al abrir una pieza" icon="piano">
        <SettingsRow
          label="Modo por defecto"
          hint="Se aplica al crear una sesión nueva."
          control={
            <SettingsSelect
              value={modeLabel}
              options={MODE_OPTIONS.map((option) => option.label)}
              onChange={handleModeChange}
            />
          }
        />
        <SettingsRow
          label="Velocidad inicial"
          hint="Porcentaje del tempo original (50–100)."
          control={
            <SettingsSlider
              value={draft.initial_speed}
              min={50}
              max={100}
              onChange={(value) => updateDraft({ initial_speed: value })}
            />
          }
        />
      </SettingsCard>

      <SettingsCard title="Modo espera" icon="pause_circle">
        <SettingsRow
          label="Esperar a que toques"
          hint="La partitura se detiene en cada paso hasta que suena la nota."
          control={
            <SettingsSwitch
              checked={draft.wait_mode}
              onChange={(checked) => updateDraft({ wait_mode: checked })}
            />
          }
        />
      </SettingsCard>

      <SettingsCard title="Audio" icon="volume_up">
        <SettingsRow
          label="Metrónomo"
          hint="Con acento en el primer pulso del compás."
          control={
            <SettingsSwitch
              checked={draft.metronome_enabled}
              onChange={(checked) => updateDraft({ metronome_enabled: checked })}
            />
          }
        />
        <SettingsRow
          label="Volumen del metrónomo"
          hint="Nivel del clic (0–100)."
          control={
            <SettingsSlider
              value={draft.metronome_volume}
              onChange={(value) => updateDraft({ metronome_volume: value })}
            />
          }
        />
        <SettingsRow
          label="Acento en el primer pulso"
          hint="Marca el inicio de cada compás."
          control={
            <SettingsSwitch
              checked={draft.metronome_accent}
              onChange={(checked) => updateDraft({ metronome_accent: checked })}
            />
          }
        />
        <SettingsRow
          label="Volumen del piano"
          hint="Afecta al sampler y a la voz de reserva."
          control={
            <SettingsSlider
              value={draft.piano_volume}
              onChange={(value) => updateDraft({ piano_volume: value })}
            />
          }
        />
      </SettingsCard>

      <SettingsCard title="Ayudas visuales" icon="visibility">
        <SettingsRow
          label="Colores por mano"
          hint="Azul para la izquierda y ámbar para la derecha."
          control={
            <SettingsSwitch
              checked={draft.hand_colors}
              onChange={(checked) => updateDraft({ hand_colors: checked })}
            />
          }
        />
        <SettingsRow
          label="Nombres de notas"
          hint="Muestra la nota sobre cada tecla."
          control={
            <SettingsSwitch
              checked={draft.note_names}
              onChange={(checked) => updateDraft({ note_names: checked })}
            />
          }
        />
      </SettingsCard>

      {loadError && (
        <p className="mt-3 text-xs font-semibold text-error" role="alert">
          {loadError}
        </p>
      )}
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
