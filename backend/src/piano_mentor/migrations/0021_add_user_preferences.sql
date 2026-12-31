-- description: Preferencias de usuario persistidas en JSON (U-009.5).
-- context: NULL = defaults. De momento guarda {"practice": {...}} para
-- /ajustes/practica; U-009.3 añadirá el rol admin y el resto de preferencias
-- en su propia migración (0022).

ALTER TABLE users ADD COLUMN preferences TEXT;
