// description: Esqueleto del catálogo de piezas: buscador, acción de alta y tabla vacía con sus columnas.
// context: U-009.7; sin CRUD de pistas (descartado). Los endpoints admin llegan con el rol de U-009.3.

import { SettingsCard } from "../SettingsCard/SettingsCard";
import { SettingsPlaceholder } from "../SettingsPlaceholder/SettingsPlaceholder";
import { SettingsTable } from "../SettingsTable/SettingsTable";
import { SettingsButton, SettingsInput } from "../SettingsControls/SettingsControls";

const COLUMNS = ["Título", "Compositor", "Dificultad", "Visibilidad", "Estado"];

export function AdminPiecesSection() {
  return (
    <>
      <SettingsCard title="Catálogo" icon="library_music">
        <div className="flex flex-col gap-3 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <SettingsInput value="" placeholder="Buscar por título o compositor" />
          <SettingsButton variant="primary">Nueva pieza</SettingsButton>
        </div>
        <SettingsTable columns={COLUMNS} empty="Sin piezas todavía: el catálogo real se conecta en U-009.7." />
      </SettingsCard>

      <SettingsPlaceholder
        title="Gestión del catálogo"
        phase="U-009.7"
        icon="library_music"
        actions={["Metadatos", "Visibilidad", "Reindexar", "Invalidar caché"]}
      />
    </>
  );
}
