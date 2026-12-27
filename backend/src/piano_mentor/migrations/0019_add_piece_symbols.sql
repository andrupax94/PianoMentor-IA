-- description: Configuracion de simbolos de la partitura por pieza (JSON de claves ocultas).
-- context: `symbols` guarda un objeto JSON {"hidden": [...]} con las claves de
-- SYMBOL_KEYS (rests, accid, tie, dots, clef, meter, key) ocultas por defecto para esa
-- pieza. NULL = sin configurar: el backend calcula un default por pieza al pedir la
-- partitura y lo persiste en la fila. Solo el administrador puede cambiarlo
-- (PUT /pieces/{id}/symbols); el menu de administracion se implementara despues.

ALTER TABLE pieces ADD COLUMN symbols TEXT;
