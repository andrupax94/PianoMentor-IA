// description: Cabecera y contenedor de cada sección de /ajustes: migas, etiqueta, título, filete dorado y estado del esqueleto.
// context: U-009.2; mismo patrón visual que la cabecera de documento de /documentacion.

import { settingsHref } from "../settings-sections";
import type { SettingsSectionProps } from "./SettingsSection.types";

export function SettingsSection({ section, children }: SettingsSectionProps) {
  return (
    <section className="w-full max-w-5xl px-6 py-8 md:px-12 md:py-12 lg:px-16">
      <div className="mb-6 flex flex-wrap items-center gap-2 text-xs font-medium text-on-surface-variant">
        <span>Ajustes</span>
        <span className="text-on-surface-variant/40">/</span>
        <span>{section.group === "admin" ? "Administración" : "Tu cuenta"}</span>
        <span className="text-on-surface-variant/40">/</span>
        <span className="font-semibold text-primary">{section.label}</span>
      </div>

      <header className="mb-8">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
          <span aria-hidden="true" className="material-symbols-outlined text-[14px]">
            {section.icon}
          </span>
          <span>{section.summary}</span>
        </div>
        <h1 className="my-0 max-w-none text-xl font-extrabold leading-tight tracking-tight text-white md:text-2xl lg:text-3xl">
          {section.label}
        </h1>
        <div className="mt-4 h-1 w-24 rounded-full bg-gradient-to-r from-primary via-secondary to-transparent" />
        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-outline-variant/30 pb-5 text-xs text-on-surface-variant">
          <span className="flex items-center gap-1.5">
            <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-primary">
              construction
            </span>
            Esqueleto sin conexión todavía
          </span>
          <span className="flex items-center gap-1.5 font-mono">
            <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-primary">
              link
            </span>
            {settingsHref(section.slug)}
          </span>
          <span className="flex items-center gap-1.5 font-mono">
            <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-primary">
              flag
            </span>
            {section.phase}
          </span>
        </div>
      </header>

      <div className="space-y-6">{children}</div>
    </section>
  );
}
