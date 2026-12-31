// description: Sidebar de /ajustes: indicador, grupos de secciones, estado activo y selector colapsable en móvil.
// context: U-009.2; usa la distribución e iconos de la carátula de Stitch (U-009.1) y los estilos Tailwind de /documentacion.

"use client";

import Link from "next/link";

import { useAdminAccess } from "../../../lib/use-admin-access";
import { useAppLocation } from "../../../lib/use-app-routes";
import {
  SETTINGS_GROUPS,
  findSettingsSection,
  resolveActiveSlugFromLocation,
  sectionsOf,
  settingsHref,
} from "../settings-sections";
import type { SettingsSectionDef } from "../settings-sections";
import type { SettingsSidebarProps } from "./SettingsSidebar.types";

const ITEM_BASE = "flex items-center gap-3 border-l-[3px] px-3.5 py-2.5 text-sm transition-all";
const ITEM_ACTIVE =
  "rounded-r-lg border-primary bg-primary/10 font-semibold text-primary shadow-sm shadow-primary/5";
const ITEM_IDLE =
  "rounded-lg border-transparent font-medium text-on-surface-variant hover:bg-surface-container hover:text-on-surface";

function NavItem({ section, active }: { section: SettingsSectionDef; active: boolean }) {
  return (
    <li>
      <Link
        href={settingsHref(section.slug)}
        aria-current={active ? "page" : undefined}
        className={`${ITEM_BASE} ${active ? ITEM_ACTIVE : ITEM_IDLE}`}
      >
        <span
          aria-hidden="true"
          className={`material-symbols-outlined flex-shrink-0 text-[18px] ${
            active ? "text-primary" : "text-on-surface-variant"
          }`}
        >
          {section.icon}
        </span>
        <span>{section.label}</span>
        {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-primary" />}
      </Link>
    </li>
  );
}

function NavItems({
  activeSlug,
  showAdmin,
}: {
  activeSlug?: string;
  showAdmin: boolean;
}) {
  return (
    <>
      {SETTINGS_GROUPS.map((group) => {
        if (group.id === "admin" && !showAdmin) return null;
        const entries = sectionsOf(group.id);
        return (
          <div key={group.id}>
            <div className="mb-3 flex items-center justify-between px-3">
              <h3 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-on-surface-variant/80">
                {group.locked && (
                  <span aria-hidden="true" className="material-symbols-outlined text-[14px]">
                    lock
                  </span>
                )}
                {group.label}
              </h3>
              <span className="rounded bg-surface-container-high px-1.5 py-0.5 font-mono text-[10px] font-medium text-on-surface-variant">
                {entries.length}
              </span>
            </div>
            <ul className="space-y-1">
              {entries.map((section) => (
                <NavItem key={section.slug} section={section} active={section.slug === activeSlug} />
              ))}
            </ul>
          </div>
        );
      })}
    </>
  );
}

export function SettingsSidebar({ activeSlug }: SettingsSidebarProps) {
  const location = useAppLocation();
  const active = activeSlug ?? resolveActiveSlugFromLocation(location);
  const current = findSettingsSection(active);
  const showAdmin = useAdminAccess() === "allowed";

  return (
    <aside className="w-full shrink-0 border-b border-outline-variant/30 bg-surface-container-lowest p-4 md:sticky md:top-[76px] md:h-[calc(100vh-76px)] md:w-72 md:overflow-y-auto md:border-b-0 md:border-r md:p-6 lg:w-80">
      <div className="mb-6 border-b border-outline-variant/30 pb-5 md:mb-7">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-md border border-primary/30 bg-primary/10 text-primary">
            <span aria-hidden="true" className="material-symbols-outlined text-[18px]">
              settings
            </span>
          </div>
          <div>
            <span className="block text-xs font-semibold uppercase tracking-wider text-primary/90">
              Ajustes
            </span>
            <span className="text-sm font-bold text-on-surface">PianoMentor AI</span>
          </div>
        </div>
      </div>

      <details className="group md:hidden">
        <summary className="flex cursor-pointer list-none items-center gap-3 rounded-lg border border-outline-variant/40 bg-surface-container-low px-3 py-2.5 [&::-webkit-details-marker]:hidden">
          <span aria-hidden="true" className="material-symbols-outlined text-[20px] text-primary">
            {current?.icon ?? "settings"}
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="font-mono text-[10px] uppercase tracking-widest text-on-surface-variant">
              Sección
            </span>
            <span className="truncate text-sm font-semibold text-on-surface">
              {current?.label ?? "Elige una sección"}
            </span>
          </span>
          <span
            aria-hidden="true"
            className="material-symbols-outlined ml-auto text-[20px] text-on-surface-variant transition-transform group-open:rotate-180"
          >
            expand_more
          </span>
        </summary>
        <nav className="mt-5 space-y-7" aria-label="Secciones de ajustes">
          <NavItems activeSlug={active} showAdmin={showAdmin} />
        </nav>
      </details>

      <nav className="hidden space-y-7 md:block" aria-label="Secciones de ajustes">
        <NavItems activeSlug={active} showAdmin={showAdmin} />
      </nav>

      <div className="mt-8 hidden items-center justify-between border-t border-outline-variant/30 pt-4 text-xs text-on-surface-variant md:flex">
        <span className="flex items-center gap-1.5 font-mono text-[11px]">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          Esqueleto
        </span>
        <span className="font-mono text-[11px] text-primary/80">U-009</span>
      </div>
    </aside>
  );
}
