// description: Ruta /ajustes y sus secciones: redirige la raíz a Cuenta, valida el slug y monta la sección.
// context: U-009.2; catch-all opcional para tener una URL por sección sin duplicar páginas.

import { notFound, redirect } from "next/navigation";

import { SettingsCurrentSection } from "../../../components/Settings/SettingsCurrentSection/SettingsCurrentSection";
import {
  DEFAULT_SETTINGS_SLUG,
  findSettingsSection,
} from "../../../components/Settings/settings-sections";

interface AjustesPageProps {
  params: Promise<{ seccion?: string[] }>;
}

export async function generateMetadata({ params }: AjustesPageProps) {
  const { seccion } = await params;
  const section = findSettingsSection(seccion?.join("/"));
  return {
    title: section
      ? `${section.label} — Ajustes — PianoMentor AI`
      : "Ajustes — PianoMentor AI",
  };
}

export default async function AjustesPage({ params }: AjustesPageProps) {
  const { seccion } = await params;

  if (!seccion || seccion.length === 0) {
    redirect(`/ajustes/${DEFAULT_SETTINGS_SLUG}`);
  }

  const section = findSettingsSection(seccion.join("/"));
  if (!section) notFound();

  return <SettingsCurrentSection slug={section.slug} />;
}
