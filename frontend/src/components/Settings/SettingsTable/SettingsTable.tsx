// description: Tabla base del esqueleto de administración: cabecera de columnas y fila de vacío.
// context: U-009.2; sin datos ni paginación; las sub-issues admin la rellenan.

import type { SettingsTableProps } from "./SettingsTable.types";

export function SettingsTable({ columns, empty }: SettingsTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-outline-variant/30">
            {columns.map((column) => (
              <th
                key={column}
                scope="col"
                className="px-2 py-2.5 text-[11px] font-bold uppercase tracking-widest text-on-surface-variant/80"
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <td
              colSpan={columns.length}
              className="px-2 py-8 text-center text-xs text-on-surface-variant"
            >
              {empty}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
