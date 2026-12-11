// description: Aviso de sección pendiente: base creada, acciones previstas y sub-issue que la completará.
// context: U-009.2; deja claro qué está cableado y qué falta, sin simular funcionalidad.

import type { SettingsPlaceholderProps } from "./SettingsPlaceholder.types";

export function SettingsPlaceholder({
  title,
  phase,
  icon = "construction",
  actions = [],
}: SettingsPlaceholderProps) {
  return (
    <div className="rounded-xl border border-dashed border-outline-variant/40 bg-surface-container-low/40 p-5 md:p-6">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="material-symbols-outlined text-[22px] text-primary/80">
          {icon}
        </span>
        <div className="min-w-0">
          <h2 className="text-base font-bold text-on-surface">{title}</h2>
          <p className="mt-1 text-sm text-on-surface-variant">
            Base creada. La funcionalidad llega en{" "}
            <span className="font-mono text-xs text-primary">{phase}</span>.
          </p>
          {actions.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {actions.map((action) => (
                <li
                  key={action}
                  className="rounded-full border border-outline-variant/40 bg-surface-container-lowest px-2.5 py-1 text-[11px] font-medium text-on-surface-variant"
                >
                  {action}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
