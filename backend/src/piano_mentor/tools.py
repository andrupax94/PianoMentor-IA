# description: Registro de funciones del chat con lista blanca cerrada (B-012.8): define ToolDef (name, description en español, parameters como JSON Schema y side server/client) y REGISTRY con 13 funciones — listar_piezas, buscar_pieza, info_pieza y estado_sesion de servidor; reproducir_pieza, pausar, reanudar, parar y abrir_practica de navegador; y, desde B-032.7, aceptar_oferta, descartar_oferta y repetir_demo de navegador (la respuesta del alumno a la oferta del mentor, sin parámetros: los de la demo los guarda el backend). point_at es de navegador y señala un elemento con el bocadillo del mentor; su destino es un enum cerrado (POINT_AT_TARGETS, espejo de spotlight-targets.ts), nunca un selector libre. Expone list_tools(), tool_names(), execute_tool() y ToolError. buscar_pieza compara por palabras sueltas (sin acentos, con prefijo cuando el lado corto llega a 4 letras) y ordena los candidatos por número de coincidencias, conservando el orden del catálogo en los empates.
# context: La lista blanca es el criterio de honestidad del agente: lo que no está aquí se rechaza antes de ejecutarse. El reparto side fija la frontera arquitectónica: el backend ejecuta las de servidor (tienen la BD) y solo devuelve la intención de las de navegador, porque el transporte y el audio viven en el navegador (B-012.8 decisión 3). La búsqueda por palabras en vez de la frase entera es lo que permite encadenar buscar -> reproducir en un turno: el proveedor reduce la orden a palabras clave y el servidor devuelve candidatos ordenados y deterministas (así «minueto bach» encuentra el Minueto antes que una Invention que solo encaja con «bach»). point_at sigue la misma regla de ADR-0004: el modelo propone un nombre del catálogo y añadir un destino son dos líneas (aquí y en spotlight-targets.ts) más el atributo data-mentor-target en el componente.

# declara nombre, descripción (en español, es lo que lee el modelo), parámetros
# (JSON Schema) y si su ejecución es del servidor (lectura de catálogo/estado) o
# del navegador (reproducción, pausa, abrir práctica, responder la oferta del
# mentor B-032.7, mostrar un compás B-033.8). Solo el servidor ejecuta; las de
# navegador viajan como client_action.

from __future__ import annotations

import re
import unicodedata
from collections.abc import Callable
from typing import Any

from .database import find_pieces, get_piece, get_session


def _sin_acentos(texto: str) -> str:
    """Minúsculas y sin tildes para comparar «Für» con «fur» y «práctica» con «practica»."""
    base = unicodedata.normalize("NFD", texto.lower())
    return "".join(c for c in base if unicodedata.category(c) != "Mn")


def _tokeniza(texto: str) -> list[str]:
    """Trocea una frase de búsqueda en palabras («minueto de bach» → 3 tokens)."""
    return [token for token in re.split(r"[^a-z0-9]+", texto) if token]


def _coincide(token: str, palabras: set[str]) -> bool:
    """¿Casa `token` con alguna palabra del título o del compositor?

    Igualdad exacta a cualquier longitud y, además, prefijo cuando el lado corto
    llega a 4 letras: así «minueto» encuentra *Minuet in G major* (mismo pie de
    palabra, otro idioma) sin caer en falsos positivos como «be» por *Beethoven*.
    """
    for palabra in palabras:
        if token == palabra:
            return True
        if min(len(token), len(palabra)) >= 4 and (
            token.startswith(palabra) or palabra.startswith(token)
        ):
            return True
    return False


class ToolError(Exception):
    """Una función registrada no pudo ejecutarse; se informa al modelo y el turno sigue."""


# Destinos que puede señalar el bocadillo del mentor (`point_at`). Catálogo
# cerrado y espejo de `frontend/src/lib/spotlight-targets.ts`: el modelo elige
# un nombre de esta lista, nunca un selector CSS ni una ruta del DOM (ADR-0004).
# Añadir un destino son dos líneas — aquí y allí — más el atributo en el
# componente que se quiera señalar.
POINT_AT_TARGETS: tuple[str, ...] = ("logo", "partitura")


class FunctionTool:
    """Una función del registro: descripción legible para el modelo y handler."""

    def __init__(
        self,
        name: str,
        description: str,
        parameters: dict[str, object],
        *,
        side: str = "server",
        handler: Callable[[dict[str, object]], dict[str, object]] | None = None,
    ) -> None:
        self.name = name
        self.description = description
        self.parameters = parameters
        self.side = side
        self.handler = handler

    def to_schema(self) -> dict[str, object]:
        """Esquema que viaja al proveedor LLM (formato compatible con OpenAI)."""
        return {
            "type": "function",
            "function": {
                "name": self.name,
                "description": self.description,
                "parameters": self.parameters,
            },
        }

    def execute(self, arguments: dict[str, object]) -> dict[str, object]:
        if self.handler is None:
            raise ToolError(f"La función '{self.name}' no tiene handler implementado")
        try:
            return self.handler(arguments)
        except ToolError:
            raise
        except Exception as exc:  # pylint: disable=broad-except
            raise ToolError(f"Error ejecutando '{self.name}': {exc}") from exc


class ToolRegistry:
    """Lista blanca cerrada: solo aquí entran las funciones que el modelo puede invocar."""

    def __init__(self) -> None:
        self._tools: dict[str, FunctionTool] = {}
        self._register_defaults()

    def _register_defaults(self) -> None:
        # --- Funciones del servidor (el backend las ejecuta) ----------------
        self.register(
            FunctionTool(
                name="listar_piezas",
                description="Devuelve el catálogo de piezas disponibles (id, título, compositor).",
                parameters={
                    "type": "object",
                    "properties": {},
                    "additionalProperties": False,
                },
                side="server",
                handler=self._listar_piezas,
            )
        )
        self.register(
            FunctionTool(
                name="buscar_pieza",
                description=(
                    "Busca una pieza por palabras sueltas del título o del compositor "
                    "(mejor sin artículos ni verbos) y devuelve los candidatos con más "
                    "coincidencias primero."
                ),
                parameters={
                    "type": "object",
                    "properties": {
                        "texto": {
                            "type": "string",
                            "description": "Palabras clave a buscar, por ejemplo «minueto bach»",
                        }
                    },
                    "required": ["texto"],
                    "additionalProperties": False,
                },
                side="server",
                handler=self._buscar_pieza,
            )
        )
        self.register(
            FunctionTool(
                name="info_pieza",
                description="Devuelve compases, notas, duración, tempo y dificultad de una pieza.",
                parameters={
                    "type": "object",
                    "properties": {
                        "piece_id": {
                            "type": "string",
                            "description": "Id de la pieza del catálogo",
                        }
                    },
                    "required": ["piece_id"],
                    "additionalProperties": False,
                },
                side="server",
                handler=self._info_pieza,
            )
        )
        self.register(
            FunctionTool(
                name="estado_sesion",
                description="Devuelve el estado vivo de una sesión de práctica.",
                parameters={
                    "type": "object",
                    "properties": {
                        "session_id": {
                            "type": "string",
                            "description": "Id de la sesión de práctica",
                        }
                    },
                    "required": ["session_id"],
                    "additionalProperties": False,
                },
                side="server",
                handler=self._estado_sesion,
            )
        )
        # --- Funciones del navegador (el backend solo devuelve la intención) ---
        self.register(
            FunctionTool(
                name="reproducir_pieza",
                description="Manda una pieza al piano y la reproduce en el navegador.",
                parameters={
                    "type": "object",
                    "properties": {
                        "piece_id": {
                            "type": "string",
                            "description": "Id de la pieza a reproducir",
                        },
                        "auto_play": {
                            "type": "boolean",
                            "description": "Si la reproducción arranca sola",
                        },
                    },
                    "required": ["piece_id"],
                    "additionalProperties": False,
                },
                side="client",
            )
        )
        self.register(
            FunctionTool(
                name="pausar",
                description="Pausa la reproducción actual del transporte.",
                parameters={
                    "type": "object",
                    "properties": {},
                    "additionalProperties": False,
                },
                side="client",
            )
        )
        self.register(
            FunctionTool(
                name="reanudar",
                description="Reanuda la reproducción desde donde se pausó.",
                parameters={
                    "type": "object",
                    "properties": {},
                    "additionalProperties": False,
                },
                side="client",
            )
        )
        self.register(
            FunctionTool(
                name="parar",
                description="Detiene la reproducción y vuelve al inicio.",
                parameters={
                    "type": "object",
                    "properties": {},
                    "additionalProperties": False,
                },
                side="client",
            )
        )
        self.register(
            FunctionTool(
                name="abrir_practica",
                description="Crea una sesión de práctica para una pieza y abre su vista.",
                parameters={
                    "type": "object",
                    "properties": {
                        "piece_id": {
                            "type": "string",
                            "description": "Id de la pieza para la sesión de práctica",
                        }
                    },
                    "required": ["piece_id"],
                    "additionalProperties": False,
                },
                side="client",
            )
        )
        self.register(
            FunctionTool(
                name="mostrar_compas",
                description=(
                    "Muestra (demuestra) UN compás concreto de la pieza en el piano, "
                    "cuando el alumno lo pide: «muéstrame el segundo compás», "
                    "«muéstrame el compás 5». El número cuenta desde el primero "
                    "(el segundo compás es 2). Funciona dentro y fuera de una sesión."
                ),
                parameters={
                    "type": "object",
                    "properties": {
                        "measure": {
                            "type": "integer",
                            "description": "Número del compás contando desde el primero (el segundo compás es 2)",
                            "minimum": 1,
                        }
                    },
                    "required": ["measure"],
                    "additionalProperties": False,
                },
                side="client",
            )
        )
        # --- Señalización: el bocadillo del mentor junto a un elemento --------
        # El texto que se lee en el bocadillo es opcional: si el modelo no lo
        # manda, el navegador usa su propia respuesta de este turno (el mismo
        # mensaje del chat, congelado). El destino es del catálogo cerrado.
        self.register(
            FunctionTool(
                name="point_at",
                description=(
                    "Señala un elemento de la interfaz con un bocadillo flotante "
                    "junto a él, mientras respondes. Úsalo cuando ayudes a "
                    "localizar algo en pantalla («¿dónde está el logo?», «no "
                    "encuentro el tempo»), no en cada respuesta. Destinos "
                    "disponibles: logo (el logo de la cabecera, que desde "
                    "cualquier página vuelve al inicio) y partitura (la franja "
                    "de partitura grabada que hay bajo el piano; si está "
                    "plegada, lo que se señala es su icono de abrir, en la "
                    "esquina inferior derecha)."
                ),
                parameters={
                    "type": "object",
                    "properties": {
                        "target": {
                            "type": "string",
                            "enum": list(POINT_AT_TARGETS),
                            "description": "Elemento del catálogo que se señala",
                        },
                        "mode": {
                            "type": "string",
                            "enum": ["signal", "focus"],
                            "description": (
                                "«signal» deja la página usable (por defecto); "
                                "«focus» oscurece el resto para que solo se vea "
                                "el elemento señalado"
                            ),
                        },
                        "text": {
                            "type": "string",
                            "description": (
                                "Texto del bocadillo; si no lo pones se usa tu "
                                "respuesta de este turno"
                            ),
                        },
                    },
                    "required": ["target"],
                    "additionalProperties": False,
                },
                side="client",
            )
        )
        # --- B-032.7: la oferta del mentor también se contesta con el chat -----
        # La ejecución es del navegador: publica la decisión en offer-choice y
        # el puente de la sesión la manda por el WS. Sin parámetros: los de la
        # demo los guarda el backend al ofrecer.
        self.register(
            FunctionTool(
                name="aceptar_oferta",
                description=(
                    "Acepta la oferta pendiente del mentor y muestra la demostración "
                    "del compás en la sesión de práctica («Sí, muéstralo»)."
                ),
                parameters={
                    "type": "object",
                    "properties": {},
                    "additionalProperties": False,
                },
                side="client",
            )
        )
        self.register(
            FunctionTool(
                name="descartar_oferta",
                description=(
                    "Rechaza la oferta pendiente del mentor y continúa la práctica "
                    "del alumno sin demostración («Sigo yo»)."
                ),
                parameters={
                    "type": "object",
                    "properties": {},
                    "additionalProperties": False,
                },
                side="client",
            )
        )
        self.register(
            FunctionTool(
                name="repetir_demo",
                description=(
                    "Repite la última demostración que el mentor ya tocó en la "
                    "sesión de práctica («otra vez»). Solo tiene sentido después "
                    "de que se haya demostrado algo."
                ),
                parameters={
                    "type": "object",
                    "properties": {},
                    "additionalProperties": False,
                },
                side="client",
            )
        )

    def register(self, tool: FunctionTool) -> None:
        self._tools[tool.name] = tool

    def has(self, name: str) -> bool:
        return name in self._tools

    def get(self, name: str) -> FunctionTool:
        if name not in self._tools:
            raise ToolError(f"Función '{name}' no está en la lista blanca")
        return self._tools[name]

    def list_schemas(self) -> list[dict[str, object]]:
        """Esquemas listos para enviar al proveedor LLM."""
        return [tool.to_schema() for tool in self._tools.values()]

    def list_names(self) -> list[str]:
        return sorted(self._tools)

    # -- Handlers del servidor ------------------------------------------------
    def _listar_piezas(self, _arguments: dict[str, object]) -> dict[str, object]:
        rows = find_pieces()
        return {
            "piezas": [
                {
                    "id": row["id"],
                    "title": row["title"],
                    "composer": row["composer"],
                }
                for row in rows
            ]
        }

    def _buscar_pieza(self, arguments: dict[str, object]) -> dict[str, object]:
        """Busca por palabras sueltas, no por la frase entera, y ordena por coincidencias.

        Una orden como «pon el minueto de Bach» viaja ya reducida a «minueto
        bach» (el proveedor quita verbos y relleno); aquí cada palabra se compara
        con título y compositor y las piezas que encajan con más palabras
        quedan primero. El orden de partida es el del catálogo, así que dos
        piezas empatadas salen siempre en la misma posición: determinismo.
        """
        texto = str(arguments.get("texto", "")).strip()
        if not texto:
            raise ToolError("buscar_pieza requiere un texto no vacío")
        tokens = [t for t in _tokeniza(_sin_acentos(texto)) if len(t) >= 3]
        if not tokens:
            return {"piezas": []}

        def puntuacion(row: Any) -> int:
            campo = set(_tokeniza(_sin_acentos(f"{row['title']} {row['composer']}")))
            return sum(1 for token in tokens if _coincide(token, campo))

        rows = find_pieces()
        # `list.sort` es estable: con la misma puntuación se conserva el orden
        # del corpus (compositor, opus, id), que es el orden natural del selector.
        coincidencias = sorted(
            (row for row in rows if puntuacion(row) > 0),
            key=puntuacion,
            reverse=True,
        )
        return {
            "piezas": [
                {
                    "id": row["id"],
                    "title": row["title"],
                    "composer": row["composer"],
                }
                for row in coincidencias
            ]
        }

    def _info_pieza(self, arguments: dict[str, object]) -> dict[str, object]:
        row = get_piece(str(arguments["piece_id"]))
        if row is None:
            raise ToolError(f"La pieza '{arguments['piece_id']}' no existe")
        return {
            "id": row["id"],
            "title": row["title"],
            "composer": row["composer"],
            "tempo": row["tempo"],
            "duration_seconds": row["duration_s"],
            "notes_count": row["notes_count"],
            "difficulty": row["difficulty"],
        }

    def _estado_sesion(self, arguments: dict[str, object]) -> dict[str, object]:
        row = get_session(str(arguments["session_id"]))
        if row is None:
            raise ToolError(f"La sesión '{arguments['session_id']}' no existe")
        return {
            "session_id": row["id"],
            "piece_id": row["piece_id"],
            "status": row["status"],
            "control": row["control"],
            "current_measure": row["current_measure"],
            "position_s": row["position_s"],
            # B-032.4: el agente necesita el modo de práctica para decidir con
            # el mismo dato que el alumno ve.
            "mode": row["mode"],
            "hand": row["hand"],
        }


REGISTRY = ToolRegistry()


def list_tools() -> list[dict[str, object]]:
    return REGISTRY.list_schemas()


def tool_names() -> list[str]:
    return REGISTRY.list_names()


def execute_tool(name: str, arguments: dict[str, object]) -> dict[str, object]:
    return REGISTRY.get(name).execute(arguments)
