-- description: Rol de usuario (U-009.3): user/admin; la cuenta admin histórica se promueve a admin.
-- context: 0021 añadió users.preferences JSON. DEFAULT 'user' para cuentas existentes;
-- el backend comprueba role en require_admin (403 auth_forbidden) y expone role/level en AuthUser.

ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user';
UPDATE users SET role = 'admin' WHERE lower(email) = 'palenciadj94@gmail.com';
