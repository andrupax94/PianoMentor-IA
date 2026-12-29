-- description: Preferencias del perfil musical (U-009.4): mano por defecto y objetivo semanal.
-- context: level y genres ya existen en users desde 0009. Aqui se anaden las dos
-- preferencias que faltaban para /ajustes/perfil; NULL = defaults (both, 90).

ALTER TABLE users ADD COLUMN default_hand TEXT;
ALTER TABLE users ADD COLUMN weekly_goal_minutes INTEGER;
