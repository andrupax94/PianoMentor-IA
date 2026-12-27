// description: Guard cliente de /ajustes: comprueba la sesión (fetchSignedIn) y solo entonces pinta el contenido; si es anónima redirige a la portada.
// context: M-001.2; sustituye al auth() de servidor para que el mismo layout sirva en la web y en el export estático Android.

"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { homeRoute } from "../../../lib/app-routes";
import { fetchSignedIn, subscribeAuthSession } from "../../../lib/auth-session";
import { settingsAccessFromSignedIn } from "../../../lib/settings-access";
import type { SettingsGuardProps } from "./SettingsGuard.types";

export function SettingsGuard({ children }: SettingsGuardProps) {
  const router = useRouter();
  const [signedIn, setSignedIn] = useState<boolean | null>(null);

  useEffect(() => {
    let alive = true;
    void fetchSignedIn().then(
      (ok) => {
        if (alive) setSignedIn(ok);
      },
      () => {
        if (alive) setSignedIn(false);
      },
    );
    // En Android el logout o la caducidad no recargan: el guard reacciona
    // cerrando el acceso y redirigiendo a la portada.
    const off = subscribeAuthSession((session) => {
      if (alive) setSignedIn(session.user !== null);
    });
    return () => {
      alive = false;
      off();
    };
  }, []);

  const access = settingsAccessFromSignedIn(signedIn);

  useEffect(() => {
    if (access === "redirect") router.replace(homeRoute());
  }, [access, router]);

  // Mientras comprueba o redirige no se pinta nada del contenido protegido.
  if (access !== "allowed") return null;
  return <>{children}</>;
}
