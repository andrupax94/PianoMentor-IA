// description: Esqueleto de Práctica: modo al abrir, modo espera, audio y ayudas visuales, con valores de ejemplo.
// context: U-009.5; los stores reales (modo espera, tempo, audio) se conectan en esa sub-issue.

import { SettingsCard } from "../SettingsCard/SettingsCard";
import { SettingsRow } from "../SettingsRow/SettingsRow";
import {
  SettingsSelect,
  SettingsSlider,
  SettingsSwitch,
} from "../SettingsControls/SettingsControls";

const MODE_OPTIONS = ["Observar", "Mano izquierda", "Mano derecha", "Dos manos"];

export function PracticeSection() {
  return (
    <>
      <SettingsCard title="Al abrir una pieza" icon="piano">
        <SettingsRow
          label="Modo por defecto"
          hint="Se aplica al crear una sesión nueva."
          control={<SettingsSelect value="Dos manos" options={MODE_OPTIONS} />}
        />
        <SettingsRow
          label="Velocidad inicial"
          hint="Porcentaje del tempo original."
          control={<SettingsSlider value={80} min={50} max={100} />}
        />
      </SettingsCard>

      <SettingsCard title="Modo espera" icon="pause_circle">
        <SettingsRow
          label="Esperar a que toques"
          hint="La partitura se detiene en cada paso hasta que suena la nota."
          control={<SettingsSwitch checked />}
        />
      </SettingsCard>

      <SettingsCard title="Audio" icon="volume_up">
        <SettingsRow
          label="Metrónomo"
          hint="Con acento en el primer pulso del compás."
          control={<SettingsSwitch checked />}
        />
        <SettingsRow
          label="Volumen del piano"
          hint="Afecta al sampler y a la voz de reserva."
          control={<SettingsSlider value={70} />}
        />
      </SettingsCard>

      <SettingsCard title="Ayudas visuales" icon="visibility">
        <SettingsRow
          label="Colores por mano"
          hint="Azul para la izquierda y ámbar para la derecha."
          control={<SettingsSwitch checked />}
        />
        <SettingsRow
          label="Nombres de notas"
          hint="Muestra la nota sobre cada tecla."
          control={<SettingsSwitch checked={false} />}
        />
      </SettingsCard>
    </>
  );
}
