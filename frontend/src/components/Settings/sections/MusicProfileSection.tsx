// description: Sección Perfil musical: nivel de solo lectura, géneros editables, mano por defecto y objetivo semanal persistentes en backend.
// context: U-009.4; usa GET/PATCH /api/v1/me/music-profile y reutiliza los catálogos LEVELS y GENRES del registro. El resto de la aplicación aún no consume estas preferencias.

"use client";

import { useCallback, useEffect, useState } from "react";

import {
  getMusicProfile,
  updateMusicProfile,
  type MusicDefaultHand,
  type MusicProfile,
} from "../../../lib/api-client";
import { GENRES, LEVELS } from "../../Register/RegisterWizard.steps";
import { SettingsApplyBar } from "../SettingsApplyBar/SettingsApplyBar";
import { SettingsCard } from "../SettingsCard/SettingsCard";
import { SettingsRow } from "../SettingsRow/SettingsRow";
import {
  SettingsChips,
  SettingsInput,
  SettingsSelect,
} from "../SettingsControls/SettingsControls";

const HAND_OPTIONS: readonly { value: MusicDefaultHand; label: string }[] = [
  { value: "left", label: "Izquierda" },
  { value: "right", label: "Derecha" },
  { value: "both", label: "Dos manos" },
];

const DEFAULT_GOAL = 90;
const MIN_GOAL = 15;
const MAX_GOAL = 10080;

/** Normaliza la selección al orden del catálogo para guardar y comparar. */
function normalizeGenres(genres: readonly string[]): string[] {
  return GENRES.filter((genre) => genres.includes(genre));
}

function sameGenres(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((genre, index) => genre === b[index]);
}

export function MusicProfileSection() {
  const [level, setLevel] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [savedGenres, setSavedGenres] = useState<string[]>([]);
  const [genresDraft, setGenresDraft] = useState<string[]>([]);
  const [savedHand, setSavedHand] = useState<MusicDefaultHand>("both");
  const [handDraft, setHandDraft] = useState<MusicDefaultHand>("both");
  const [savedGoal, setSavedGoal] = useState(DEFAULT_GOAL);
  const [goalDraft, setGoalDraft] = useState(String(DEFAULT_GOAL));

  const [applying, setApplying] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  const applyProfile = useCallback((profile: MusicProfile) => {
    const genres = normalizeGenres(profile.genres);
    setLevel(profile.level);
    setSavedGenres(genres);
    setGenresDraft(genres);
    setSavedHand(profile.default_hand);
    setHandDraft(profile.default_hand);
    setSavedGoal(profile.weekly_goal_minutes);
    setGoalDraft(String(profile.weekly_goal_minutes));
  }, []);

  useEffect(() => {
    let active = true;
    getMusicProfile()
      .then((profile) => {
        if (!active) return;
        applyProfile(profile);
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setLoadError(
          error instanceof Error
            ? error.message
            : "No se pudo cargar el perfil musical.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applyProfile]);

  const levelLabel = level
    ? (LEVELS.find((option) => option.value === level)?.label ?? level)
    : "Sin nivel definido";

  const handLabel =
    HAND_OPTIONS.find((option) => option.value === handDraft)?.label ?? "Dos manos";

  const genresDirty = !sameGenres(genresDraft, savedGenres);
  const handDirty = handDraft !== savedHand;
  const goalDirty = goalDraft.trim() !== String(savedGoal);
  const dirty = !loading && (genresDirty || handDirty || goalDirty);

  const toggleGenre = (genre: string) => {
    setSaveError(null);
    setSaveSuccess(null);
    setGenresDraft((current) =>
      current.includes(genre)
        ? current.filter((item) => item !== genre)
        : normalizeGenres([...current, genre]),
    );
  };

  const handleHandChange = (label: string) => {
    const option = HAND_OPTIONS.find((item) => item.label === label);
    if (!option) return;
    setSaveError(null);
    setSaveSuccess(null);
    setHandDraft(option.value);
  };

  const handleApply = async () => {
    if (!dirty || applying) return;

    const goal = Number(goalDraft);
    if (
      !Number.isInteger(goal) ||
      goal < MIN_GOAL ||
      goal > MAX_GOAL
    ) {
      setSaveError(
        `El objetivo semanal debe ser un entero entre ${MIN_GOAL} y ${MAX_GOAL} minutos.`,
      );
      return;
    }

    const changes: {
      genres?: string[];
      default_hand?: MusicDefaultHand;
      weekly_goal_minutes?: number;
    } = {};
    if (genresDirty) changes.genres = normalizeGenres(genresDraft);
    if (handDirty) changes.default_hand = handDraft;
    if (goalDirty) changes.weekly_goal_minutes = goal;

    setApplying(true);
    setSaveError(null);
    setSaveSuccess(null);
    try {
      const profile = await updateMusicProfile(changes);
      applyProfile(profile);
      setSaveSuccess("Preferencias guardadas.");
    } catch (error) {
      setSaveError(
        error instanceof Error
          ? error.message
          : "No se pudo guardar el perfil musical.",
      );
    } finally {
      setApplying(false);
    }
  };

  return (
    <>
      <SettingsCard title="Nivel de piano" icon="school">
        <SettingsRow
          label={loading ? "Cargando…" : levelLabel}
          hint="Se elige en el registro y solo cambiará con reglas deterministas futuras."
          control={<span className="text-xs font-semibold text-primary">Solo lectura</span>}
        />
      </SettingsCard>

      <SettingsCard title="Géneros" icon="music_note" description="Lo que te gustaría tocar.">
        <div className="pt-2">
          <SettingsChips
            options={GENRES}
            selected={genresDraft}
            onToggle={toggleGenre}
          />
        </div>
        {loadError && (
          <p className="mt-3 text-xs font-semibold text-error" role="alert">
            {loadError}
          </p>
        )}
      </SettingsCard>

      <SettingsCard title="Preferencias" icon="tune">
        <SettingsRow
          label="Mano por defecto"
          hint="Con la que se abre una pieza nueva."
          control={
            <SettingsSelect
              value={handLabel}
              options={HAND_OPTIONS.map((option) => option.label)}
              onChange={handleHandChange}
            />
          }
        />
        <SettingsRow
          label="Objetivo semanal"
          hint={`Minutos de práctica a la semana (${MIN_GOAL}–${MAX_GOAL}).`}
          control={
            <SettingsInput
              type="number"
              value={goalDraft}
              width="sm"
              onChange={(value) => {
                setGoalDraft(value);
                setSaveError(null);
                setSaveSuccess(null);
              }}
            />
          }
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
