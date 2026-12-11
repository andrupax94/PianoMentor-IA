// description: Tarjeta base de ajustes: título con icono y cuerpo, con variante de zona peligrosa.
// context: U-009.2; las secciones la rellenan con SettingsRow y controles inertes.

import type { SettingsCardProps } from "./SettingsCard.types";

export function SettingsCard({
  title,
  icon,
  description,
  danger = false,
  children,
}: SettingsCardProps) {
  return (
    <section
      className={`rounded-xl border p-5 md:p-6 ${
        danger
          ? "border-error/40 bg-error/5"
          : "border-outline-variant/30 bg-surface-container-low"
      }`}
    >
      <header className="mb-2 flex items-start gap-3">
        {icon && (
          <span
            aria-hidden="true"
            className={`material-symbols-outlined text-[20px] ${
              danger ? "text-error" : "text-primary"
            }`}
          >
            {icon}
          </span>
        )}
        <div>
          <h2 className={`text-base font-bold ${danger ? "text-error" : "text-on-surface"}`}>
            {title}
          </h2>
          {description && (
            <p className="mt-1 text-xs text-on-surface-variant">{description}</p>
          )}
        </div>
      </header>
      <div>{children}</div>
    </section>
  );
}
