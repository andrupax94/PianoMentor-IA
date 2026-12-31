// description: Hook cliente que expone el acceso al bloque admin ("checking" | "allowed" | "denied") leyendo la sesión cacheada y suscribiéndose a cambios.
// context: U-009.3; el rol llega confirmado por el backend en AuthUserInfo (registerAuthSession/login). Lo comparten el sidebar y SettingsAdminGate para no duplicar lecturas.

"use client";

import { useEffect, useState } from "react";

import { canAccessAdminSettings } from "./admin-access";
import { getSession, subscribeAuthSession } from "./auth-session";

export type AdminAccess = "checking" | "allowed" | "denied";

export function useAdminAccess(): AdminAccess {
  const [access, setAccess] = useState<AdminAccess>("checking");

  useEffect(() => {
    let active = true;
    void getSession().then(
      ({ user }) => {
        if (active) setAccess(canAccessAdminSettings(user) ? "allowed" : "denied");
      },
      () => {
        if (active) setAccess("denied");
      },
    );
    const off = subscribeAuthSession((session) => {
      if (active) setAccess(canAccessAdminSettings(session.user) ? "allowed" : "denied");
    });
    return () => {
      active = false;
      off();
    };
  }, []);

  return access;
}
