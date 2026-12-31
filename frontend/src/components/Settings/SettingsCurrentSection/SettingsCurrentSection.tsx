// description: Enlaza cada slug de /ajustes con su sección, dentro de la cabecera común.
// context: U-009.2; es el único punto que conoce todos los esqueletos de sección.

import type { ReactElement } from "react";

import { findSettingsSection } from "../settings-sections";
import { SettingsAdminGate } from "../SettingsAdminGate/SettingsAdminGate";
import { SettingsSection } from "../SettingsSection/SettingsSection";
import { AccountSection } from "../sections/AccountSection";
import { AdminAgentSection } from "../sections/AdminAgentSection";
import { AdminFeedbackSection } from "../sections/AdminFeedbackSection";
import { AdminHealthSection } from "../sections/AdminHealthSection";
import { AdminLegalSection } from "../sections/AdminLegalSection";
import { AdminOverviewSection } from "../sections/AdminOverviewSection";
import { AdminPiecesSection } from "../sections/AdminPiecesSection";
import { AdminSessionsSection } from "../sections/AdminSessionsSection";
import { AdminUsersSection } from "../sections/AdminUsersSection";
import { AppearanceSection } from "../sections/AppearanceSection";
import { HelpSection } from "../sections/HelpSection";
import { MusicProfileSection } from "../sections/MusicProfileSection";
import { NotificationsSection } from "../sections/NotificationsSection";
import { PracticeSection } from "../sections/PracticeSection";
import { PrivacySection } from "../sections/PrivacySection";
import type { SettingsCurrentSectionProps } from "./SettingsCurrentSection.types";

export const SETTINGS_SECTION_CONTENT: Record<string, () => ReactElement> = {
  cuenta: AccountSection,
  perfil: MusicProfileSection,
  practica: PracticeSection,
  apariencia: AppearanceSection,
  notificaciones: NotificationsSection,
  privacidad: PrivacySection,
  ayuda: HelpSection,
  admin: AdminOverviewSection,
  "admin/piezas": AdminPiecesSection,
  "admin/usuarios": AdminUsersSection,
  "admin/sesiones": AdminSessionsSection,
  "admin/agente": AdminAgentSection,
  "admin/legal": AdminLegalSection,
  "admin/feedback": AdminFeedbackSection,
  "admin/salud": AdminHealthSection,
};

export function SettingsCurrentSection({ slug }: SettingsCurrentSectionProps) {
  const section = findSettingsSection(slug);
  if (!section) return null;
  const Content = SETTINGS_SECTION_CONTENT[section.slug];
  const content = Content ? <Content /> : null;
  return (
    <SettingsSection section={section}>
      {section.group === "admin" ? (
        <SettingsAdminGate>{content}</SettingsAdminGate>
      ) : (
        content
      )}
    </SettingsSection>
  );
}
