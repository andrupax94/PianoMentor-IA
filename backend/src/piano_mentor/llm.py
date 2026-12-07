# description: Proveedores de LLM para el chat del agente (B-012.8). Desde B-036.1 la petición al proveedor lleva política de reintentos: transitorios (429/5xx/timeout) con espera corta respetando Retry-After y techo configurable; contexto desbordado se recorta del historial a la mitad por turnos completos; los permanentes (4xx sin marcas) se propagan y FallbackProvider salta de proveedor dejando el motivo en el log. Desde B-036.3, FallbackProvider anota `saturado`/`motivo_saturacion` (todos los reales cayeron con fallo transitorio) para que ChatService aplace el turno en la cola. El MockProvider reconoce ademas «donde esta el logo?» y «donde esta la partitura?» y responde con point_at (signal o focus).
# context: Interfaz intercambiable (OpenAI-compatible) y MockProvider determinista.

# Los proveedores reales (Groq, Gemini) se configuran por base_url y clave; nunca
# controlan MIDI ni el reloj de reproducción: solo proponen funciones del registro.
# El Mock no es un espejo de juguete: encadena buscar -> decidir con el resultado
# (misma forma de dos pasos que un modelo real) para que la demo funcione sin red.

from __future__ import annotations

import json
import logging
import re
import time
from abc import ABC, abstractmethod
from typing import Any

from .config import settings

logger = logging.getLogger("piano_mentor.llm")


class LLMResponse:
    """Resultado de un turno: texto final y, opcionalmente, funciones a invocar.

    Los modelos reales (Groq/Gemini) pueden proponer VARIAS funciones en paralelo
    en una misma respuesta, así que se transporta la lista completa en
    `tool_calls`. `tool_call` se mantiene como alias del primero para no romper
    el contrato de una-función-por-turno de las pruebas y del MockProvider.
    """

    def __init__(
        self,
        text: str | None = None,
        tool_call: dict[str, object] | None = None,
        provider: str = "mock",
        used_fallback: bool = False,
        tool_calls: list[dict[str, object]] | None = None,
    ) -> None:
        self.text = text
        # Si llega una lista, `tool_call` apunta a la primera para compatibilidad.
        if tool_calls:
            self.tool_calls = list(tool_calls)
            self.tool_call = self.tool_calls[0]
        else:
            self.tool_calls = [tool_call] if tool_call else []
            self.tool_call = tool_call
        self.provider = provider
        self.used_fallback = used_fallback


# Tokens de salida para `propose_action`: un modelo que razona antes de
# responder necesita presupuesto para llegar a cerrar el JSON (B-012.6).
PROPOSE_MAX_TOKENS = 1000


def _esquema_de_acciones() -> str:
    """Esquema de params por acción, derivado de los límites reales (B-012.6).

    Se genera desde las constantes de validación (`PARAM_RANGES`,
    `ENUM_PARAMS`, `MAX_MEASURES`, `DEFAULT_PARAMS`) para que el prompt nunca
    se desincronice de lo que después acepta `AgentService.validate_action()`.
    """
    from .agent import (  # import local para evitar ciclo
        ALLOWED_ACTIONS,
        DEFAULT_PARAMS,
        ENUM_PARAMS,
        MAX_MEASURES,
        PARAM_RANGES,
    )

    lineas: list[str] = []
    for action in sorted(ALLOWED_ACTIONS):
        detalles: list[str] = []
        for param, (lo, hi) in PARAM_RANGES.get(action, {}).items():
            detalles.append(f'"{param}": número entre {lo:g} y {hi:g}')
        for param, opciones in ENUM_PARAMS.get(action, {}).items():
            detalles.append(f'"{param}": {" | ".join(sorted(opciones))}')
        if action in MAX_MEASURES:
            detalles.append(
                f'"from_measure"/"to_measure": enteros, to > from, máx {MAX_MEASURES[action]} compases'
            )
        if action == "return_control":
            detalles.append("solo cuando `control` = agent; si no, propón `wait`")
        for param, valor in DEFAULT_PARAMS.get(action, {}).items():
            if not any(param in detalle for detalle in detalles):
                detalles.append(f'"{param}": {valor!r} (opcional)')
        lineas.append(f"- {action}: " + (", ".join(detalles) if detalles else "sin parámetros"))
    return "\n".join(lineas)


class ActionProposal:
    """Propuesta de acción pedagógica del LLM (B-012.6).

    El LLM propone; el sistema valida contra la whitelist y los límites
    antes de ejecutar. Si la propuesta no pasa la validación, se usa
    el fallback determinista (`AgentService.decide`).
    """

    def __init__(
        self,
        action: str,
        params: dict[str, Any] | None = None,
        reason: str = "",
        provider: str = "mock",
        used_fallback: bool = False,
    ) -> None:
        self.action = action
        self.params = params or {}
        self.reason = reason
        self.provider = provider
        self.used_fallback = used_fallback


class LLMProvider(ABC):
    """Contrato de proveedor: dada una conversación y las herramientas, propone."""

    @abstractmethod
    def chat(
        self,
        messages: list[dict[str, str]],
        tools: list[dict[str, Any]],
        max_tokens: int | None = None,
    ) -> LLMResponse:
        """Devuelve texto y, opcionalmente, una llamada a función del registro.

        `max_tokens` (B-033.4 revisión): presupuesto de respuesta que pide el
        turno; `None` deja el default del proveedor (400 en los compatibles).
        """

    def propose_action(self, state: dict[str, Any]) -> ActionProposal | None:
        """Propone una acción pedagógica dado el estado de la sesión (B-012.6).

        Devuelve `None` si el proveedor no implementa esto o si la propuesta
        no es válida; el caller usa las reglas deterministas como fallback.
        """
        return None


# --- Política de reintentos ante LLM saturado (B-036.1) -----------------------

#: Marcas (en minúsculas) con las que los proveedores cuentan que la petición
#: no cabe en su ventana de contexto: es un error permanente que solo mejora
#: recortando la petición, no esperando.
_MARCAS_DE_CONTEXTO = (
    "context length",
    "maximum context",
    "too large",
    "too many tokens",
    "reduce the length",
    "input length",
    "input token count",
    "exceeds the maximum",
)


def _es_error_de_contexto(cuerpo: str) -> bool:
    """True si el cuerpo del error dice que la petición no cabe en el contexto."""
    texto = (cuerpo or "").lower()
    return any(marca in texto for marca in _MARCAS_DE_CONTEXTO)


def _es_transitorio(status: int) -> bool:
    """429 (saturación) y 5xx ( servidor) merecen reintento; 4xx no."""
    return status == 429 or status >= 500


def _espera_del_retry_after(exc: Any) -> float | None:
    """Segundos del header `Retry-After`, o None si no viene o no es número."""
    try:
        valor = exc.response.headers.get("retry-after")
    except AttributeError:
        return None
    if not valor:
        return None
    try:
        return max(0.0, float(valor))
    except ValueError:
        return None


def _recortar_historial(messages: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """La mitad del historial, por turnos completos (B-036.1).

    Un turno empieza en un `user` y arrastra sus `assistant`/`tool` hasta el
    siguiente `user`: nunca queda un `tool` huérfano, que el dialecto OpenAI
    rechazaría con otro 400. El system y el último turno (el mensaje del
    alumno) se quedan siempre; del resto se sueltan turnos desde el principio
    hasta dejar como mucho la mitad de los mensajes no-system (como los turnos
    van enteros, el objetivo se redondea a favor de conservar contexto).
    """
    prefix = [messages[0]] if messages and messages[0].get("role") == "system" else []
    resto = messages[len(prefix):]
    if len(resto) <= 1:
        return list(messages)
    objetivo = max(1, (len(resto) + 1) // 2)
    turnos: list[list[dict[str, Any]]] = []
    for mensaje in resto:
        if mensaje.get("role") == "user" or not turnos:
            turnos.append([mensaje])
        else:
            turnos[-1].append(mensaje)
    while len(turnos) > 1 and sum(len(turno) for turno in turnos) > objetivo:
        turnos.pop(0)
    return prefix + [mensaje for turno in turnos for mensaje in turno]


def _dormir(segundos: float) -> None:
    """Punto único de espera para que los tests no duerman de verdad."""
    time.sleep(segundos)


def _fallo_transitorio(exc: BaseException | None) -> bool:
    """True si la excepción del proveedor merece aplazarse (B-036.3).

    429/5xx y timeout/red son transitorios (más tarde los servidores irán
    mejor); 401/403/400 son permanentes y el aplazamiento no los arreglaría.
    """
    if exc is None:
        return False
    try:
        import httpx

        if isinstance(exc, httpx.HTTPStatusError):
            return _es_transitorio(int(exc.response.status_code))
        if isinstance(exc, (httpx.TimeoutException, httpx.TransportError)):
            return True
    except ImportError:
        pass
    return False


# --- Caos de verificación (B-036.1, dev-only) ---------------------------------

#: Modos del caos: "" (apagado), «una» (un 429 simulado en el primer intento de
#: cada llamada al proveedor) y «siempre» (todos los intentos fallan simulados:
#: se ve el agotamiento de reintentos y el salto a la cadena). Vive en la
#: memoria del proceso y lo gobierna el menú Depurar vía /dev/llm/chaos
#: (404 en producción); aquí no hay env var de por medio.
_MODOS_DE_CAOS = ("", "una", "siempre")
_chaos_modo: str = ""


def llm_chaos_modo() -> str:
    """Modo de caos activo en este proceso ("" = apagado)."""
    return _chaos_modo


def fijar_llm_chaos(modo: str) -> str:
    """Fija el modo de caos; un modo desconocido apaga. Devuelve el modo."""
    global _chaos_modo
    _chaos_modo = modo if modo in _MODOS_DE_CAOS else ""
    return _chaos_modo


def _error_simulado(httpx_module: Any, cuerpo: str) -> Any:
    """Un HTTPStatusError 429 de mentira con Retry-After de 2 s (B-036.1).

    Lo usa el knob de caos (`llm_fallos_simulados`) para verificar a mano el
    reintento sin saturar el proveedor real: la respuesta es httpx de verdad,
    así que el except de la política la trata igual que una del proveedor.
    """
    respuesta = httpx_module.Response(
        429,
        text=cuerpo,
        headers={"Retry-After": "2"},
        request=httpx_module.Request("POST", "https://simulado.local/chat/completions"),
    )
    respuesta.raise_for_status()
    raise AssertionError("httpx.Response.raise_for_status no levantó 429")


def _parse_arguments(raw: Any) -> dict[str, Any]:
    """Normaliza los argumentos de un tool_call a dict, tolerando JSON roto.

    El proveedor los envía como string JSON; una cadena vacía o malformada no
    debe romper el turno, así que se degrada a argumentos vacíos y la
    validación de la función se encarga del resto.
    """
    if isinstance(raw, dict):
        return raw
    if not raw:
        return {}
    try:
        parsed = json.loads(raw)
    except (json.JSONDecodeError, TypeError):
        return {}
    return parsed if isinstance(parsed, dict) else {}


class MockProvider(LLMProvider):
    """Proveedor determinista para tests/CI y red de seguridad si fallan todos los reales.

    Actúa como un modelo real de dos pasos: propone una función, recibe su
    resultado y cierra la orden —«buscar» seguido de «reproducir» o «abrir
    práctica»— o explica honestamente que no ha encontrado nada. Reconoce
    patrones en español: «pausa», «reproduce/pon X», «abre práctica», «lista las
    piezas», «qué puedes hacer» y «¿dónde está el logo?» / «¿dónde está la
    partitura?» (point_at). Siempre
    responde sin red ni clave.

    Antes de buscar quita verbos y palabras de relleno, así «pon el minueto de
    Bach» viaja como «minueto bach»: el mismo formato del contrato del endpoint
    y el que espera `buscar_pieza`.
    """

    # Verbos de orden: dicen qué quiere el usuario, no qué buscar.
    VERBOS = frozenset({
        "pon", "pone", "ponme", "ponle", "reproduce", "toca",
        "tocar", "suena", "sonar", "escucha", "dime", "busca", "buscar",
        "quiero", "dame", "hazme", "abre", "abrir",
    })

    # Palabras sin contenido que solo ensucian una búsqueda.
    RELLENO = frozenset({
        "el", "la", "los", "las", "un", "una", "unos", "unas", "de", "del",
        "al", "a", "en", "y", "o", "u", "por", "para", "con", "sin", "sobre",
        "que", "se", "mi", "tu", "su", "sus", "es", "lo", "le", "les", "nos",
        "favor", "porfa", "pieza", "piezas", "vez", "ahora", "después", "luego",
    })

    # En «abre práctica del minueto» la práctica es parte de la orden, no del título.
    RELLENO_PRACTICA = frozenset({"practica", "práctica", "sesion", "sesión"})

    def __init__(self) -> None:
        self.provider = "mock"

    # -- Utilidades de lectura -------------------------------------------------

    @staticmethod
    def _palabra(texto: str, palabra: str) -> bool:
        """¿Aparece `palabra` como palabra suelta? Evita que «tocar» suene a «toca»."""
        return re.search(rf"\b{re.escape(palabra)}\b", texto) is not None

    @classmethod
    def _claves_de(cls, texto: str, extra: frozenset[str] = frozenset()) -> str:
        """Palabras con las que buscar: sin verbos, sin relleno y de 3 letras o más."""
        palabras = re.findall(r"\w+", texto.lower())
        return " ".join(
            p
            for p in palabras
            if len(p) >= 3
            and p not in cls.VERBOS
            and p not in cls.RELLENO
            and p not in extra
        )

    @classmethod
    def _intencion(cls, texto: str) -> str:
        """«practica», «reproducir» o «» según lo que pidió el usuario."""
        if (cls._palabra(texto, "abre") or cls._palabra(texto, "abrir")) and (
            "practica" in texto or "práctica" in texto
        ):
            return "practica"
        if any(
            cls._palabra(texto, palabra)
            for palabra in (
                "pon", "pone", "ponme", "reproduce", "reproduce",
                "toca", "suena", "escucha",
            )
        ):
            return "reproducir"
        return ""

    # Glosario mínimo de teoría musical para el modo sin red (MockProvider).
    TEORIA: dict[str, str] = {
        "compas": (
            "Un compás es la unidad de tiempo de una pieza: agrupa las notas en "
            "bloques iguales (por ejemplo, 4 negras en 4/4). La barra vertical en "
            "la partitura separa un compás del siguiente."
        ),
        "acorde": (
            "Un acorde es un conjunto de notas que suenan a la vez y forman un "
            "color armónico (por ejemplo, do-mi-sol es el acorde de Do mayor)."
        ),
        "tempo": (
            "El tempo es la velocidad de la pieza: cuántas pulsaciones (beats) "
            "hay por minuto (BPM). Un tempo alto es más rápido."
        ),
        "nota": (
            "Una nota es un sonido con una altura (qué tan grave o agudo) y una "
            "duración (cuánto dura). En piano, cada tecla es una nota."
        ),
        "ritmo": (
            "El ritmo es el patrón de duraciones y silencios de una pieza: cómo "
            "se distribuyen las notas en el tiempo."
        ),
        "escala": (
            "Una escala es una sucesión ordenada de notas (por ejemplo, Do mayor: "
            "do, re, mi, fa, sol, la, si). Sirve de base para melodías y acordes."
        ),
        "pentagrama": (
            "El pentagrama son las 5 líneas y 4 espacios donde se escriben las "
            "notas de la partitura."
        ),
        "melodia": (
            "La melodía es la línea principal de notas que se canta o se toca: "
            "la «canción» que recuerdas."
        ),
    }

    @classmethod
    def _respuesta_teoria(cls, texto: str) -> str | None:
        """Responde una pregunta teórica simple si el texto la contiene."""
        if "que es" not in texto and "qué es" not in texto and "que son" not in texto and "qué son" not in texto:
            # También aceptar «explica X» o «define X».
            if "explica" not in texto and "define" not in texto:
                return None
        for clave, definicion in cls.TEORIA.items():
            if clave in texto:
                return definicion
        return None

    @staticmethod
    def _json_de(contenido: str) -> dict[str, Any]:
        """El resultado llega como string JSON; un error de herramienta no lo es."""
        try:
            datos = json.loads(contenido)
        except (json.JSONDecodeError, TypeError):
            return {}
        return datos if isinstance(datos, dict) else {}

    # -- Respuesta -------------------------------------------------------------

    def chat(
        self,
        messages: list[dict[str, str]],
        tools: list[dict[str, Any]],
        max_tokens: int | None = None,
    ) -> LLMResponse:
        user_text = ""
        for message in reversed(messages):
            if message.get("role") == "user":
                user_text = str(message.get("content", ""))
                break
        texto = user_text.lower().strip()

        # Segundo paso del bucle: hay un resultado de función esperando decisión.
        if messages and messages[-1].get("role") == "tool":
            return self._sobre_resultado(messages[-1], texto)

        if "qué puedes hacer" in texto or "qué sabes hacer" in texto:
            return LLMResponse(
                text=(
                    "Puedo buscar piezas del catálogo, reproducirlas en el piano, "
                    "pausar, reanudar, parar y abrir una sesión de práctica. "
                    "También sé señalarte cosas en pantalla con un bocadillo: "
                    "prueba con «¿dónde está el logo?» o «¿dónde está la "
                    "partitura?». "
                    "En la práctica también contesto a la oferta del mentor: "
                    "«muéstralo» para aceptarla, «sigo yo» para rechazarla y "
                    "«otra vez» para repetir la demostración. Dime qué necesitas."
                ),
                provider="mock",
            )

        # El bocadillo de señalización: «¿dónde está el logo?», «señálame el
        # logo». Va antes que la oferta del mentor porque «muéstrame el logo»
        # también empieza por «muéstrame». Sin `text`: el navegador congela
        # como texto del bocadillo esta misma respuesta.
        if self._palabra(texto, "logo"):
            modo = "focus" if any(
                self._palabra(texto, palabra)
                for palabra in ("enfoca", "enfocar", "resalta", "resaltar", "oscurece")
            ) else "signal"
            return LLMResponse(
                text=(
                    "El logo está arriba a la izquierda, en la cabecera: desde "
                    "cualquier página te devuelve al inicio."
                ),
                tool_call={
                    "name": "point_at",
                    "arguments": {"target": "logo", "mode": modo},
                },
                provider="mock",
            )

        # «¿dónde está la partitura?»: el destino existe en los dos estados
        # (plegada -> el icono que la abre; desplegada -> la franja), así que
        # el point_at siempre tiene un elemento al que anclarse.
        if self._palabra(texto, "partitura"):
            modo = "focus" if any(
                self._palabra(texto, palabra)
                for palabra in ("enfoca", "enfocar", "resalta", "resaltar", "oscurece")
            ) else "signal"
            return LLMResponse(
                text=(
                    "La partitura está justo debajo del piano: la franja se "
                    "abre con su icono, en la esquina inferior derecha."
                ),
                tool_call={
                    "name": "point_at",
                    "arguments": {"target": "partitura", "mode": modo},
                },
                provider="mock",
            )

        # B-032.7: la oferta del mentor también se contesta conversando.
        if "otra vez" in texto or self._palabra(texto, "repite") or self._palabra(
            texto, "repetir"
        ):
            return LLMResponse(
                text="Repetimos la demostración.",
                tool_call={"name": "repetir_demo", "arguments": {}},
                provider="mock",
            )

        if "muéstralo" in texto or "muestralo" in texto or "muéstrame" in texto:
            return LLMResponse(
                text="Muestro el compás tal y como lo prometí.",
                tool_call={"name": "aceptar_oferta", "arguments": {}},
                provider="mock",
            )

        if "sigo yo" in texto or "lo intento yo" in texto or "sigue yo" in texto:
            return LLMResponse(
                text="De acuerdo, sigue tú: dejo la oferta pendiente cerrada.",
                tool_call={"name": "descartar_oferta", "arguments": {}},
                provider="mock",
            )

        if self._palabra(texto, "pausa") or self._palabra(texto, "pausar"):
            return LLMResponse(
                text="Pausando la reproducción.",
                tool_call={"name": "pausar", "arguments": {}},
                provider="mock",
            )

        if self._palabra(texto, "reanuda") or self._palabra(texto, "reanudar") or self._palabra(texto, "sigue"):
            return LLMResponse(
                text="Reanudando la reproducción.",
                tool_call={"name": "reanudar", "arguments": {}},
                provider="mock",
            )

        # La práctica y la reproducción se miran antes que «para»: en
        # «abre práctica para el minueto» prima la apertura, no la detención.
        intencion = self._intencion(texto)

        if intencion == "practica":
            claves = self._claves_de(texto, self.RELLENO_PRACTICA)
            if not claves:
                return LLMResponse(
                    text=(
                        "¿Sobre qué pieza? Di el título, por ejemplo «abre práctica "
                        "del minueto de Bach»."
                    ),
                    provider="mock",
                )
            return LLMResponse(
                text=f"Buscando «{claves}» para abrir la práctica.",
                tool_call={"name": "buscar_pieza", "arguments": {"texto": claves}},
                provider="mock",
            )

        if intencion == "reproducir":
            claves = self._claves_de(texto)
            if not claves:
                return LLMResponse(
                    text=(
                        "¿Qué pieza? Di el título o el compositor, por ejemplo "
                        "«reproduce el minueto de Bach»."
                    ),
                    provider="mock",
                )
            return LLMResponse(
                text=f"Buscando «{claves}» en el catálogo.",
                tool_call={"name": "buscar_pieza", "arguments": {"texto": claves}},
                provider="mock",
            )

        if any(
            self._palabra(texto, palabra)
            for palabra in ("para", "parar", "detén", "deten", "detente", "detener")
        ):
            return LLMResponse(
                text="Deteniendo la reproducción.",
                tool_call={"name": "parar", "arguments": {}},
                provider="mock",
            )

        if (
            any(self._palabra(texto, palabra) for palabra in ("lista", "listar"))
            or "catálogo" in texto
            or "catalogo" in texto
        ):
            return LLMResponse(
                text="",
                tool_call={"name": "listar_piezas", "arguments": {}},
                provider="mock",
            )

        # Preguntas teóricas de música/piano: el Mock también las contesta para
        # que la demo funcione sin red ni clave (el LLM real las responde por el
        # system prompt de chat.py).
        teoria = self._respuesta_teoria(texto)
        if teoria is not None:
            return LLMResponse(text=teoria, provider="mock")

        return LLMResponse(
            text=(
                "Eso todavía no sé hacerlo. Puedo buscar piezas, reproducir, pausar, "
                "reanudar, parar, abrir una sesión de práctica y contestar a la "
                "oferta del mentor («otra vez», «muéstralo», «sigo yo»). También "
                "respondo preguntas de teoría musical (compás, acorde, tempo…)."
            ),
            provider="mock",
        )

    def _sobre_resultado(self, mensaje: dict[str, str], texto: str) -> LLMResponse:
        """Segundo paso: decidir con el resultado de la función que se pidió.

        Un modelo real lee el resultado antes de actuar; aquí se hace lo mismo de
        forma determinista, para que la demo encadene buscar → reproducir sin red
        y para que una búsqueda sin coincidencias termine en una negación honesta
        en vez de una acción inventada.
        """
        nombre = str(mensaje.get("name") or "")
        contenido = str(mensaje.get("content") or "")
        datos = self._json_de(contenido)

        if nombre == "listar_piezas":
            return LLMResponse(text=self._resumen_catalogo(datos), provider="mock")

        if nombre == "buscar_pieza":
            candidatos = [c for c in (datos.get("piezas") or []) if isinstance(c, dict)]
            if not candidatos:
                claves = self._claves_de(texto, self.RELLENO_PRACTICA) or texto
                return LLMResponse(
                    text=(
                        f"No he encontrado ninguna pieza con «{claves}». Prueba con otra "
                        "palabra (título o compositor) o di «lista las piezas» para ver "
                        "el catálogo."
                    ),
                    provider="mock",
                )
            pieza = candidatos[0]
            piece_id = str(pieza.get("id") or "")
            titulo = str(pieza.get("title") or piece_id)
            intencion = self._intencion(texto)
            if intencion == "practica":
                return LLMResponse(
                    text=f"Abro la práctica de «{titulo}».",
                    tool_call={"name": "abrir_practica", "arguments": {"piece_id": piece_id}},
                    provider="mock",
                )
            if intencion == "reproducir":
                return LLMResponse(
                    text=f"Reproduciendo «{titulo}».",
                    tool_call={
                        "name": "reproducir_pieza",
                        "arguments": {"piece_id": piece_id, "auto_play": True},
                    },
                    provider="mock",
                )
            # La búsqueda no la pidió este proveedor (por ejemplo Groq) y el
            # usuario no pidió reproducir: se informa sin mandar nada al navegador.
            return LLMResponse(text=self._resumen_candidatos(candidatos), provider="mock")

        # Otra función de servidor (info_pieza, estado_sesion…): se redacta el
        # resultado tal cual, sin repetir la llamada ni inventar nada.
        return LLMResponse(
            text=f"Resultado de «{nombre}»: {contenido[:300]}",
            provider="mock",
        )

    @staticmethod
    def _resumen_catalogo(datos: dict[str, Any]) -> str:
        piezas = [p for p in (datos.get("piezas") or []) if isinstance(p, dict)]
        if not piezas:
            return "El catálogo está vacío."
        etiqueta = "pieza" if len(piezas) == 1 else "piezas"
        nombradas = ", ".join(f"«{p.get('title')}»" for p in piezas[:5])
        resto = f" y otras {len(piezas) - 5} más" if len(piezas) > 5 else ""
        return (
            f"{len(piezas)} {etiqueta} en el catálogo: {nombradas}{resto}. "
            "Di «reproduce <título>» para escuchar alguna."
        )

    @staticmethod
    def _resumen_candidatos(candidatos: list[dict[str, Any]]) -> str:
        plural = "coincidencia" if len(candidatos) == 1 else "coincidencias"
        nombradas = ", ".join(f"«{c.get('title')}»" for c in candidatos[:3])
        resto = f" y otras {len(candidatos) - 3}" if len(candidatos) > 3 else ""
        return (
            f"He encontrado {len(candidatos)} {plural}: {nombradas}{resto}. "
            "Di «reproduce <título>» si quieres escuchar alguna."
        )

    def propose_action(self, state: dict[str, Any]) -> ActionProposal:
        """Propone una acción pedagógica determinista (B-012.6).

        Usa las mismas reglas simples que `AgentService.decide()`: el Mock
        no es un espejo de juguete, es el fallback que garantiza que la
        demo funciona sin red ni clave.
        """
        evaluation = state.get("evaluation") or {}
        control = state.get("control", "student")
        seconds_silent = float(state.get("seconds_since_last_note", 0.0) or 0.0)

        if control == "agent":
            return ActionProposal("wait", reason="mock_agent_control", provider="mock")

        if seconds_silent > 10.0:
            return ActionProposal("wait", reason="mock_student_silent", provider="mock")

        accuracy = float(evaluation.get("accuracy_pct", 100.0) or 0.0)
        counts = evaluation.get("counts") or {}
        wrong_pitch = int(counts.get("wrong_pitch", 0) or 0)
        timing_ms = float(evaluation.get("timing_ms", 0.0) or 0.0)

        if accuracy < 60.0:
            return ActionProposal(
                "demonstrate",
                params={"tempo_factor": 0.8},
                reason="mock_low_precision",
                provider="mock",
            )
        if wrong_pitch >= 3:
            return ActionProposal(
                "give_hint",
                params={"hint_type": "measure_focus"},
                reason="mock_repeated_errors",
                provider="mock",
            )
        if timing_ms > 200.0:
            return ActionProposal(
                "slow_down",
                params={"tempo_factor": 0.7},
                reason="mock_timing_off",
                provider="mock",
            )
        return ActionProposal("wait", reason="mock_all_good", provider="mock")


class OpenAICompatibleProvider(LLMProvider):
    """Proveedor compatible con OpenAI (Groq, Gemini, OpenCode Console).

    Se instancia con base_url, clave y modelo. El `tool_choice` es `"auto"` para
    que el modelo decida si usa una función o responde solo texto.
    """

    def __init__(
        self,
        base_url: str,
        api_key: str,
        model: str,
        provider_name: str,
        timeout_s: float = 10.0,
        max_tokens: int = 400,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self.api_key = api_key
        self.model = model
        self.provider_name = provider_name
        self.timeout_s = timeout_s
        self.max_tokens = max_tokens

    def _headers(self) -> dict[str, str]:
        return {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {self.api_key}",
        }

    def _post_con_reintentos(self, httpx_module: Any, payload: dict[str, Any]) -> Any:
        """POST /chat/completions con la política de reintentos (B-036.1).

        - Transitorios (429/5xx/timeout/red): hasta `llm_retry_intentos`
          reintentos con espera corta — `Retry-After` del proveedor si viene,
          si no 1 s, 2 s, ... — siempre con techo `llm_retry_espera_max_s`
          (el turno HTTP vivo no se congela minutos: para eso está la cola
          aplazada de B-036.3).
        - Contexto desbordado (400/413 «too large»): el historial se recorta a
          la mitad por turnos completos y se reintenta UNA vez, fuera de la
          cuenta de transitorios.
        - Resto (401, 403, 404, 400 sin marcas...): permanente, se propaga y
          la cadena `FallbackProvider` salta al siguiente proveedor.
        """
        historial = list(payload["messages"])
        reintentos = 0
        recortado = False
        intento = 0
        tope_reintentos = max(0, int(settings.llm_retry_intentos))
        while True:
            intento += 1
            payload["messages"] = historial
            try:
                # Caos de verificación (B-036.1, dev-only, menú Depurar): un
                # 429 de mentira con Retry-After, ANTES de tocar la red. Modo
                # "una": solo el primer intento de cada llamada; modo
                # "siempre": todos fallan simulados (se ve el agotamiento y
                # el salto de la cadena).
                modo_caos = llm_chaos_modo()
                if modo_caos == "siempre" or (modo_caos == "una" and intento == 1):
                    logger.warning(
                        "[llm] %s: 429 SIMULADO (caos «%s», intento %d)",
                        self.provider_name,
                        modo_caos,
                        intento,
                    )
                    raise _error_simulado(httpx_module, "rate limit simulado")
                with httpx_module.Client(timeout=self.timeout_s) as client:
                    response = client.post(
                        f"{self.base_url}/chat/completions",
                        headers=self._headers(),
                        json=payload,
                    )
                response.raise_for_status()
                return response
            except httpx_module.HTTPStatusError as exc:
                cuerpo = str(getattr(exc.response, "text", "") or "")
                if (
                    _es_error_de_contexto(cuerpo)
                    and not recortado
                    and len(historial) > 2
                ):
                    recortado = True
                    historial = _recortar_historial(historial)
                    logger.warning(
                        "[llm] %s: contexto desbordado; historial recortado a "
                        "%d mensajes y reintento",
                        self.provider_name,
                        len(historial),
                    )
                    continue
                status = int(exc.response.status_code)
                if _es_transitorio(status) and reintentos < tope_reintentos:
                    reintentos += 1
                    espera = min(
                        _espera_del_retry_after(exc) or float(reintentos),
                        settings.llm_retry_espera_max_s,
                    )
                    logger.warning(
                        "[llm] %s: HTTP %d; reintento %d/%d en %.1f s",
                        self.provider_name,
                        status,
                        reintentos,
                        tope_reintentos,
                        espera,
                    )
                    _dormir(espera)
                    continue
                raise
            except httpx_module.TransportError as exc:
                # TimeoutException cuelga de TransportError: cubre timeouts y
                # red caída con la misma rama.
                if reintentos < tope_reintentos:
                    reintentos += 1
                    espera = min(
                        float(reintentos),
                        settings.llm_retry_espera_max_s,
                    )
                    logger.warning(
                        "[llm] %s: %s; reintento %d/%d en %.1f s",
                        self.provider_name,
                        type(exc).__name__,
                        reintentos,
                        tope_reintentos,
                        espera,
                    )
                    _dormir(espera)
                    continue
                raise

    def chat(
        self,
        messages: list[dict[str, str]],
        tools: list[dict[str, Any]],
        max_tokens: int | None = None,
    ) -> LLMResponse:
        import httpx

        payload: dict[str, Any] = {
            "model": self.model,
            "messages": messages,
            # B-033.4 revisión: el turno puede pedir más presupuesto que el
            # default 400 (la interpretación en su ventana grande); el techo
            # lo acota ChatService antes de llegar aquí.
            "max_tokens": max_tokens if max_tokens is not None else self.max_tokens,
        }
        # Sin herramientas (última llamada para forzar texto) se omiten las claves
        # `tools`/`tool_choice`: algunos proveedores rechazan un `tools: []`.
        if tools:
            payload["tools"] = tools
            payload["tool_choice"] = "auto"
        response = self._post_con_reintentos(httpx, payload)
        data = response.json()
        choice = data["choices"][0]["message"]

        text = choice.get("content")
        tool_calls: list[dict[str, object]] = []
        for call in choice.get("tool_calls") or []:
            if call.get("type") != "function":
                continue
            function = call["function"]
            # El `id` es obligatorio al reenviar el tool_call al proveedor
            # (dialecto OpenAI): sin él Groq/Gemini devuelven 400.
            tool_calls.append({
                "id": call.get("id"),
                "name": function["name"],
                "arguments": _parse_arguments(function.get("arguments")),
            })

        return LLMResponse(
            text=text,
            tool_calls=tool_calls,
            provider=self.provider_name,
        )

    @staticmethod
    def _compact_state(state: dict[str, Any]) -> str:
        flat: dict[str, Any] = {}
        for key, value in state.items():
            if key == "evaluation" and isinstance(value, dict):
                for sub_key, sub_value in value.items():
                    if sub_key == "counts" and isinstance(sub_value, dict):
                        for count_key, count_value in sub_value.items():
                            flat["count_" + count_key] = count_value
                    elif sub_key not in ("notes", "extras"):
                        flat[sub_key] = sub_value
            else:
                flat[key] = value
        return json.dumps(flat, ensure_ascii=False, separators=(",", ":"), default=str)

    def propose_action(self, state: dict[str, Any]) -> ActionProposal | None:
        """Pide al LLM una acción pedagógica en JSON estructurado (B-012.6).

        El prompt lleva el estado de la sesión y el esquema de params de cada
        acción, derivado de los límites reales de validación. Si la respuesta
        no es JSON válido (por ejemplo, queda cortada por `max_tokens`) o la
        acción no está en la whitelist, devuelve `None` y el caller usa el
        fallback determinista.
        """
        import httpx

        from .agent import ALLOWED_ACTIONS  # import local para evitar ciclo

        prompt = (
            "Eres un profesor de piano. Dado el estado de la sesión, propón UNA acción pedagógica.\n"
            "Responde SOLO con este JSON, sin nada delante ni detrás y sin comentarios:\n"
            '{"action": "...", "params": {...}, "reason": "..."}\n'
            "Reglas:\n"
            f"- `action` debe ser una de: {', '.join(sorted(ALLOWED_ACTIONS))}.\n"
            "- `params` solo puede llevar los parámetros del esquema de esa acción: no inventes claves.\n"
            "- `reason`: el mensaje que le dirías al alumno en segunda persona (tú), con voz de profesor empático y corto (una frase). Debe hablar al alumno, no describir la tarea ni la decisión interna.\n"
            "Esquema de params por acción:\n"
            f"{_esquema_de_acciones()}\n\n"
            "Estado de la sesión (JSON compacto, claves aplanadas; `worst_units` son los "
            "segundos de inicio de los compases con más errores, `drift_direction` indica "
            "si el estudiante va temprano/tarde/a tiempo, `error_type` el error dominante):\n"
            f"{self._compact_state(state)}"
        )

        payload: dict[str, Any] = {
            "model": self.model,
            "messages": [{"role": "user", "content": prompt}],
            # Modelos con razonamiento interno (gpt-oss) se comen los tokens de
            # salida antes de escribir el JSON: con 200 la respuesta llegaba
            # cortada (`finish_reason=length`) y había que descartarla.
            "max_tokens": PROPOSE_MAX_TOKENS,
        }
        response = self._post_con_reintentos(httpx, payload)
        data = response.json()
        content = data["choices"][0]["message"].get("content") or ""

        # Parse JSON: el modelo puede envolverlo en ```json ... ```
        match = re.search(r"\{.*\}", content, re.DOTALL)
        if not match:
            return None
        try:
            parsed = json.loads(match.group())
        except json.JSONDecodeError:
            return None

        action = str(parsed.get("action") or "")
        if action not in ALLOWED_ACTIONS:
            return None

        return ActionProposal(
            action=action,
            params=parsed.get("params") or {},
            reason=str(parsed.get("reason") or ""),
            provider=self.provider_name,
        )


class FallbackProvider(LLMProvider):
    """Encadena proveedores hasta que uno responde; el último es siempre MockProvider.

    Cuenta como fallo tanto una excepción (timeout, 401, red caída) como una
    respuesta en balde: los modelos reales dejan de contestar de vez en cuando
    con un turno sin texto ni funciones, y eso llegaría a la interfaz como una
    burbuja en blanco. Ante cualquiera de los dos casos sigue el siguiente de la
    cadena, y solo entonces se marca `used_fallback`.
    """

    def __init__(self, providers: list[LLMProvider]) -> None:
        self.providers = providers
        # B-036.3: memoria del último turno — True si TODOS los proveedores
        # reales (todos menos el último recurso) lanzaron excepción y al menos
        # una fue transitoria (429/5xx/timeout): la cadena está saturada y el
        # turno puede aplazarse a la cola (ChatService decide). Un proveedor
        # que responde en balde (respuesta vacía) NO es saturación.
        self.saturado = False
        self.motivo_saturacion: str | None = None

    @staticmethod
    def _es_vacia(respuesta: LLMResponse) -> bool:
        """Un turno sin texto ni funciones no es una respuesta, es un fallo."""
        return not (respuesta.text or "").strip() and not respuesta.tool_calls

    def chat(
        self,
        messages: list[dict[str, str]],
        tools: list[dict[str, Any]],
        max_tokens: int | None = None,
    ) -> LLMResponse:
        motivo: str | None = None
        # B-036.3: rastro de la ronda para decidir si la cadena se saturó.
        reales_lanzaron = 0
        reales_totales = max(0, len(self.providers) - 1)  # el último es recurso final
        transitorio_visto = False
        self.saturado = False
        self.motivo_saturacion = None
        for provider in self.providers:
            nombre = getattr(provider, "provider_name", "proveedor") or "proveedor"
            try:
                # La regla del turno: el kwarg solo viaja si llegó (los
                # proveedores de test con firma corta siguen valiendo).
                if max_tokens is not None:
                    respuesta = provider.chat(messages, tools, max_tokens=max_tokens)
                else:
                    respuesta = provider.chat(messages, tools)
            except Exception as exc:  # pylint: disable=broad-except  # noqa: BLE001
                motivo = str(exc)
                reales_lanzaron += 1
                if _fallo_transitorio(exc):
                    transitorio_visto = True
                # B-036.1: el salto ya no es silencioso — en el log queda el
                # motivo (429, timeout, 401...) y a quién le toca ahora.
                logger.warning(
                    "[llm] %s falló (%s); salto al siguiente proveedor",
                    nombre,
                    motivo,
                )
                continue
            if self._es_vacia(respuesta):
                motivo = "respuesta vacía (sin texto ni funciones)"
                logger.warning(
                    "[llm] %s devolvió una respuesta vacía; salto al siguiente proveedor",
                    nombre,
                )
                continue
            if motivo:
                respuesta.used_fallback = True
            # B-036.3: el turno cerró aquí (respuestas reales y de recurso
            # final); si hubo saltos, queda anotado si la cadena se saturó.
            if motivo:
                self._anotar_saturacion(reales_lanzaron, reales_totales, transitorio_visto)
            return respuesta
        # Salida del bucle: no debería ocurrir porque el Mock siempre contesta,
        # pero el contrato es que un turno nunca se quede sin respuesta.
        respuesta = self.providers[-1].chat(messages, tools)
        respuesta.used_fallback = True
        self._anotar_saturacion(reales_lanzaron, reales_totales, transitorio_visto)
        return respuesta

    def _anotar_saturacion(
        self, reales_lanzaron: int, reales_totales: int, transitorio_visto: bool
    ) -> None:
        """B-036.3: saturación = todos los reales cayeron y con fallo transitorio.

        Si algún proveedor real devolvió una respuesta vacía (en balde, no
        caído) la cadena no cuenta como saturada: eso es flakiness del modelo,
        no tráfico. Se consulta tras el turno vía `provider.saturado` para
        encolar el aplazamiento (ChatService → cola de B-036.3).
        """
        if reales_totales > 0 and reales_lanzaron >= reales_totales and transitorio_visto:
            self.saturado = True
            self.motivo_saturacion = "saturación de la cadena LLM (429/5xx/timeout)"
            logger.warning("[llm] %s", self.motivo_saturacion)

    def propose_action(self, state: dict[str, Any]) -> ActionProposal | None:
        """Prueba cada proveedor hasta que uno propone una acción válida (B-012.6)."""
        for provider in self.providers:
            try:
                proposal = provider.propose_action(state)
            except Exception:  # noqa: BLE001, S112
                # Un proveedor caído no debe romper la cadena: se salta al siguiente.
                continue
            if proposal is not None:
                if provider is not self.providers[0]:
                    proposal.used_fallback = True
                return proposal
        return None
