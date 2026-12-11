// description: Esqueleto de Apariencia: movimiento, lectura, interfaz e idioma, guardado local en la fase siguiente.
// context: U-009.6; los valores se aplicarán desde <html> con atributos data-* y localStorage.

import { SettingsCard } from "../SettingsCard/SettingsCard";
import { SettingsRow } from "../SettingsRow/SettingsRow";
import { SettingsSelect, SettingsSwitch } from "../SettingsControls/SettingsControls";

const TEXT_SIZE_OPTIONS = ["Normal", "Grande"];
const DENSITY_OPTIONS = ["Cómoda", "Compacta"];
const BUBBLE_OPTIONS = [
  "Esquina inferior derecha",
  "Esquina inferior izquierda",
  "Oculta",
];

export function AppearanceSection() {
  return (
    <>
      <SettingsCard title="Movimiento" icon="animation">
        <SettingsRow
          label="Reducir animaciones"
          hint="Desactiva transiciones no esenciales; respeta prefers-reduced-motion."
          control={<SettingsSwitch checked={false} />}
        />
      </SettingsCard>

      <SettingsCard title="Lectura" icon="text_fields">
        <SettingsRow
          label="Tamaño del texto"
          hint="Chat, paneles y controles."
          control={<SettingsSelect value="Normal" options={TEXT_SIZE_OPTIONS} />}
        />
        <SettingsRow
          label="Alto contraste"
          hint="Sube el contraste de textos, bordes y foco."
          control={<SettingsSwitch checked={false} />}
        />
        <SettingsRow
          label="Densidad de la cascada"
          hint="Cómoda o compacta, sin desalinear las notas."
          control={<SettingsSelect value="Cómoda" options={DENSITY_OPTIONS} />}
        />
      </SettingsCard>

      <SettingsCard title="Interfaz" icon="widgets">
        <SettingsRow
          label="Burbuja del mentor"
          hint="Posición en la que se ancla el chat flotante."
          control={<SettingsSelect value="Esquina inferior derecha" options={BUBBLE_OPTIONS} />}
        />
        <SettingsRow
          label="Sonidos de interfaz"
          hint="Clics y avisos del sistema."
          control={<SettingsSwitch checked={false} />}
        />
      </SettingsCard>

      <SettingsCard title="Idioma" icon="translate">
        <SettingsRow
          label="Idioma de la interfaz"
          hint="El inglés está preparado pero desactivado."
          control={<SettingsSelect value="Español" options={["Español"]} />}
        />
      </SettingsCard>
    </>
  );
}
