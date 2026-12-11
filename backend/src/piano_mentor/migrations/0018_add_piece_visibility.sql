-- description: Visibilidad restringida de piezas del corpus (uso personal, p65).
-- context: `visibility = 'admin'` marca una pieza que solo pueden ver las cuentas
-- autorizadas (ADMIN_EMAIL y la cuenta personal): el listado, la ficha, las notas
-- y la partitura responden 404 para el resto. NULL —el valor de todas las piezas
-- existentes— significa visibilidad normal, así que no hace falta actualizar filas.

ALTER TABLE pieces ADD COLUMN visibility TEXT;
