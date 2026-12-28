import { AppHeader } from "../../components/AppHeader/AppHeader";
import AppFooter from "../../components/AppFooter/AppFooter";
import { Documentation } from "../../components/StitchDocs/Documentation";

export const metadata = {
  title: "Documentación — PianoMentor AI",
};

export default function DocumentacionPage() {
  return (
    <div className="app-safe-area min-h-screen flex flex-col bg-surface text-on-surface antialiased">
      <AppHeader active="docs" />
      <Documentation />
      <AppFooter />
    </div>
  );
}
