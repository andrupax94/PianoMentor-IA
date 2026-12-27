// description: Resuelve en cliente la sección de ajustes activa, redirige /ajustes a la sección por defecto y avisa si el slug no existe.
// context: M-001.2; la página ya es estática y el slug llega por ?s= (app) o por el path (web, rewrite del proxy).

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { SettingsCurrentSection } from "../../components/Settings/SettingsCurrentSection/SettingsCurrentSection";
import {
  DEFAULT_SETTINGS_SLUG,
  findSettingsSection,
  resolveSettingsPage,
  settingsHref,
} from "../../components/Settings/settings-sections";
import { useAppLocation } from "../../lib/use-app-routes";

const SETTINGS_TITLE = "Ajustes — PianoMentor AI";

export function AjustesClient() {
  const router = useRouter();
  const location = useAppLocation();
  const page = resolveSettingsPage(location);
  const goToDefault = page.kind === "default";
  const section =
    page.kind === "section"
      ? page.section
      : page.kind === "default"
        ? findSettingsSection(DEFAULT_SETTINGS_SLUG)
        : undefined;

  useEffect(() => {
    if (goToDefault) router.replace(settingsHref(DEFAULT_SETTINGS_SLUG));
  }, [goToDefault, router]);

  useEffect(() => {
    document.title = section ? `${section.label} — ${SETTINGS_TITLE}` : SETTINGS_TITLE;
    return () => {
      document.title = SETTINGS_TITLE;
    };
  }, [section]);

  if (!section) {
    return (
      <section className="w-full max-w-5xl px-6 py-8 md:px-12 md:py-12 lg:px-16">
        <h1 className="my-0 text-xl font-extrabold leading-tight tracking-tight text-white md:text-2xl lg:text-3xl">
          Sección no encontrada
        </h1>
        <p className="mt-3 text-sm text-on-surface-variant">
          La sección de ajustes que buscas no existe.{" "}
          <Link
            href={settingsHref(DEFAULT_SETTINGS_SLUG)}
            className="font-semibold text-primary underline-offset-2 hover:underline"
          >
            Ir a Cuenta
          </Link>
        </p>
      </section>
    );
  }

  return <SettingsCurrentSection slug={section.slug} />;
}
