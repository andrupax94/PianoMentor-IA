// description: Esqueleto de Perfil musical: nivel de solo lectura, géneros editables, mano por defecto y objetivo semanal.
// context: U-009.4; reutiliza los catálogos LEVELS y GENRES del registro para no duplicar etiquetas.

import { GENRES, LEVELS } from "../../Register/RegisterWizard.steps";
import { SettingsCard } from "../SettingsCard/SettingsCard";
import { SettingsRow } from "../SettingsRow/SettingsRow";
import {
  SettingsChips,
  SettingsInput,
  SettingsSelect,
} from "../SettingsControls/SettingsControls";

const HAND_OPTIONS = ["Izquierda", "Derecha", "Dos manos"];

export function MusicProfileSection() {
  return (
    <>
      <SettingsCard title="Nivel de piano" icon="school">
        <SettingsRow
          label={LEVELS[0].label}
          hint="Se elige en el registro y solo cambiará con reglas deterministas futuras."
          control={<span className="text-xs font-semibold text-primary">Solo lectura</span>}
        />
      </SettingsCard>

      <SettingsCard title="Géneros" icon="music_note" description="Lo que te gustaría tocar.">
        <div className="pt-2">
          <SettingsChips options={GENRES} selected={["Clásica"]} />
        </div>
      </SettingsCard>

      <SettingsCard title="Preferencias" icon="tune">
        <SettingsRow
          label="Mano por defecto"
          hint="Con la que se abre una pieza nueva."
          control={<SettingsSelect value="Dos manos" options={HAND_OPTIONS} />}
        />
        <SettingsRow
          label="Objetivo semanal"
          hint="Minutos de práctica a la semana."
          control={<SettingsInput type="number" value="90" width="sm" />}
        />
      </SettingsCard>
    </>
  );
}
