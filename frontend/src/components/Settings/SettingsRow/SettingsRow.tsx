// description: Fila de ajuste: etiqueta y ayuda a la izquierda, control inerte a la derecha.
// context: U-009.2; se apila en móvil y separa filas con una línea fina.

import type { SettingsRowProps } from "./SettingsRow.types";

export function SettingsRow({ label, hint, control }: SettingsRowProps) {
  return (
    <div className="flex flex-col gap-2 border-t border-outline-variant/20 py-3 first:border-t-0 first:pt-2 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-on-surface">{label}</p>
        {hint && <p className="mt-0.5 text-xs text-on-surface-variant">{hint}</p>}
      </div>
      <div className="flex-shrink-0">{control}</div>
    </div>
  );
}
