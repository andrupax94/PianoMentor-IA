# description: Modelos Pydantic de peticiones y respuestas de la API. B-033.8: PracticeExecutionBlock y PracticeRunSummary nuevos, PracticeReportResponse lleva execution/runs y SessionRunResponse responde el nº de pasada abierta. B-033.9: PracticeSignalItem lleva anticipated (false en las señales anteriores a la migración). 2026-12-27: ScoreResponse añade hidden_symbols (simbología por pieza) y nuevos PieceSymbolsResponse/PieceSymbolsUpdate para GET/PUT /pieces/{id}/symbols.
# context: Contrato tipado entre frontend y backend.

from pydantic import BaseModel, Field, field_validator
from typing import Literal

from piano_mentor.midi import Hand


class HealthResponse(BaseModel):
    status: str
    service: str


class PieceMetadata(BaseModel):
    """Metadatos iniciales de una pieza MIDI cargada."""

    tracks: int | None = None
    duration_seconds: float | None = None
    tempo: float | None = None
    notes_count: int | None = None


class PieceResponse(BaseModel):
    """Respuesta de la API para una pieza cargada."""

    id: str
    filename: str
    stored_filename: str
    size_bytes: int
    extension: str
    status: str = "uploaded"
    source: str = "upload"
    deduplicated: bool = False
    metadata: PieceMetadata = PieceMetadata()


class SessionCreate(BaseModel):
    piece_id: str


class SessionResponse(BaseModel):
    """Sesión de práctica recién creada (B-012.1)."""

    id: str
    piece_id: str
    status: str = "idle"


class SessionStateResponse(BaseModel):
    """Estado vivo de una sesión; es también lo que empuja el WebSocket (B-012.1).

    `status` recorre idle/playing/paused y `control` indica quién tiene el piano
    (student/agent); `current_measure` y `position_s` sitúan al estudiante en la
    partitura y los rellenará el transporte de reproducción.

    `mode` y `hand` son el modo de práctica (B-032.4): `observe` (escuchar),
    `one_hand` (el alumno toca una mano y suena la otra) o `both_hands` (el
    alumno toca las dos y el transporte calla). `hand` es la mano que practica
    el alumno.
    """

    session_id: str
    piece_id: str
    status: str = "idle"
    control: str = "student"
    current_measure: int | None = None
    position_s: float = 0.0
    mode: str = "observe"
    hand: str = "both"


class SessionPracticeModeRequest(BaseModel):
    """Cambio del modo de práctica de la sesión (B-032.4).

    Es estado, no un evento: no viaja por `agent_action` ni entra en el log de
    eventos. `mode` y `hand` son opcionales: el que no viene conserva su valor
    vigente. `hand` solo tiene sentido en `one_hand` (la mano del alumno).
    """

    mode: str | None = None
    hand: str | None = None


class PracticeSignalItem(BaseModel):
    """Una señal cruda del modo espera, tal y como se persistió (B-033.3).

    `anticipated` (B-033.9): el gate se consumió SIN congelar — el bot toca
    con el modo espera auto-apagado, o el paso por anticipado fuera de la
    ventana. Es un hit igualmente; solo cambia cómo se resolvió.
    """

    id: int
    gate: str
    measure: int | None = None
    outcome: str
    wait_ms: float = 0.0
    hand: str = "both"
    created_at: str | None = None
    anticipated: bool = False


class PracticeMeasureReport(BaseModel):
    """Agregación de práctica de un compás (B-033.3).

    `counts` lleva los cuatro outcomes, incluidos los ceros; `arrival` son los
    ids de las señales en el orden en que llegaron y `last_outcome_by_gate` el
    último outcome de cada gate del compás — lo mismo que consumen las reglas.
    """

    measure: int | None = None
    counts: dict[str, int] = {}
    arrival: list[int] = []
    last_outcome_by_gate: dict[str, str] = {}


class PracticeDecisionItem(BaseModel):
    """Una intervención del agente grabada en `agent_decisions` (B-033.3)."""

    id: int
    measure: int | None = None
    action: str
    params: dict[str, object] = {}
    reason: str = ""
    provider: str = "deterministic"
    baseline_signal_id: int | None = None
    created_at: str | None = None


class PracticeSignalCount(BaseModel):
    """Recuento y truncado de `signals` del informe (B-033.3)."""

    total: int = 0
    returned: int = 0
    truncated: bool = False


class PracticeSignalsSection(PracticeSignalCount):
    """Sección de señales crudas truncadas del informe (B-033.3)."""

    items: list[PracticeSignalItem] = []


class PracticeSessionBlock(BaseModel):
    """Bloque de sesión del informe (B-033.3).

    La ventana (`first_signal_at`/`last_signal_at`) y la duración
    (`practiced_s`, entre la primera y la última señal) se derivan de las
    señales porque la «práctica activa» no está persistida; `None` si la
    sesión todavía no tiene señales.
    """

    session_id: str
    piece_id: str
    piece_title: str | None = None
    tempo: float | None = None
    status: str = "idle"
    control: str = "student"
    mode: str = "observe"
    hand: str = "both"
    created_at: str | None = None
    first_signal_at: str | None = None
    last_signal_at: str | None = None
    practiced_s: float | None = None
    signal_count: int = 0


class PracticeExecutionBlock(BaseModel):
    """Cola de la ejecución de la pasada informada (B-033.8).

    Dónde quedó la práctica: el último gate y compás alcanzados (de las
    señales persistidas), la duración del audio si se conoce (WAV del front;
    `None` mientras no se pase) y los contadores del canal WebSocket
    (recibidas vs persistidas, `None` sin instrumentación).
    """

    run: int = 1
    last_gate_reached: str | None = None
    last_measure_reached: int | None = None
    duration_audio_s: float | None = None
    signals_emitted_vs_persisted: dict[str, int] | None = None


class PracticeRunSummary(BaseModel):
    """Resumen comprimido de una pasada (B-033.8; base del histórico de B-033.7).

    Sin señales crudas ni arrivals: conteos por outcome (con ceros), ratio de
    aciertos y ventana temporal de la pasada.
    """

    run: int
    signal_count: int = 0
    outcomes: dict[str, int] = {}
    hit_ratio: float | None = None
    first_signal_at: str | None = None
    last_signal_at: str | None = None


class PracticeWorstMeasure(BaseModel):
    """Un compás a mejorar del `summary` del informe (B-033.4).

    `attempts` es el total de señales del compás y `hit_ratio` su proporción
    de aciertos (0-1, 3 decimales); los conteos vienen de lo ya agregado.
    """

    measure: int | None = None
    counts: dict[str, int] = {}
    attempts: int = 0
    hit_ratio: float


class PracticeDominantFailure(BaseModel):
    """El fallo dominante del `summary` (B-033.4).

    El outcome más repetido entre los fallidos y el gate con más fallos;
    `None` de bloque entero si la práctica no falló nada.
    """

    outcome: str
    count: int
    gate: str | None = None


class PracticeInterventionsSummary(BaseModel):
    """Intervenciones del agente agregadas del `summary` (B-033.4)."""

    count: int = 0
    by_action: dict[str, int] = {}
    by_reason: dict[str, int] = {}


class PracticeEvaluationSummary(BaseModel):
    """Lo clave de la evaluación compacta (B-032.3) citada en el `summary`."""

    score_total: float | None = None
    error_type: str | None = None
    received_ratio: float | None = None


class PracticeSummary(BaseModel):
    """Destacados deterministas del informe (B-033.4): lo que el alumno lee.

    Solo agrega lo ya servido; su forma vacía (sin señales) lleva ratios en
    `None` y listas vacías — el front enseña «todavía no hay práctica que
    comentar». Todos los desempates son estables (el mismo informe siempre).
    """

    signals: int = 0
    active_measures: int = 0
    distinct_gates: int = 0
    practiced_s: float | None = None
    outcomes: dict[str, int] = {}
    hit_ratio: float | None = None
    worst_measures: list[PracticeWorstMeasure] = []
    dominant_failure: PracticeDominantFailure | None = None
    interventions: PracticeInterventionsSummary = PracticeInterventionsSummary()
    evaluation: PracticeEvaluationSummary | None = None


class PracticeReportResponse(BaseModel):
    """Informe consolidado de una sesión de práctica (B-033.3).

    Es lectura de lo ya persistido por B-032.6 (señales e intervenciones);
    `evaluation` es la versión compacta de la evaluación de la sesión (B-032.3)
    o `null` si no hay nada que evaluar; `summary` (B-033.4) agrega los
    destacados deterministas que traduce la interpretación del chat.
    """

    session: PracticeSessionBlock
    by_measure: list[PracticeMeasureReport] = []
    agent_decisions: list[PracticeDecisionItem] = []
    summary: PracticeSummary = PracticeSummary()
    # B-033.8: la cola de la ejecución de la pasada informada y el resumen
    # comprimido de cada pasada de la sesión (vacía en las de una sola).
    execution: PracticeExecutionBlock = PracticeExecutionBlock()
    runs: list[PracticeRunSummary] = []
    signals: PracticeSignalsSection = PracticeSignalsSection()
    evaluation: dict[str, object] | None = None
    generated_at: str


class SessionRunResponse(BaseModel):
    """La pasada nueva abierta en la sesión (B-033.8, diseño de B-033.7).

    `run` es el número de la pasada vigente tras el reinicio explícito; las
    señales que lleguen a partir de ahora llevan ese `run_id`.
    """

    run: int


class ActionRequest(BaseModel):
    """Acción que el agente quiere ejecutar en la sesión (B-012.4).

    `params` es un dict plano: cada acción valida los suyos con límites
    específicos (`tempo_factor`, `from_measure`/`to_measure`, `duration_s`, etc.).
    """

    action: str = Field(default="wait")
    params: dict[str, object] = Field(default_factory=dict)


class ActionResponse(BaseModel):
    """Acción decidida/propuesta por el agente (B-012.4/B-012.6).

    `provider` dice quién la propuso (`deterministic`, `mock`, `groq`…),
    `reason` el disparador y `used_fallback` si hubo que caer en las reglas
    deterministas porque el LLM falló o propuso algo inválido.
    """

    action: str
    status: str = "validated"
    provider: str = "deterministic"
    reason: str = ""
    used_fallback: bool = False


class NoteEvaluation(BaseModel):
    """Una nota esperada (o acorde) y cómo se clasificó al compararla (B-012.2).

    `deviation_ms` es la desviación media de las teclas que sí sonaron: negativa
    si el estudiante fue rápido, positiva si fue tarde, y None si no sonó nada
    de lo esperado.
    """

    start_seconds: float
    expected_pitches: list[int] = []
    status: str
    received_pitches: list[int] = []
    deviation_ms: float | None = None


class ExtraNoteEvaluation(BaseModel):
    """Un ataque del estudiante que no corresponde a ninguna nota esperada."""

    pitch: int
    t_s: float
    status: str = "extra"


class EvaluationCounts(BaseModel):
    """Cuántas unidades cayeron en cada categoría (B-012.2)."""

    correct: int = 0
    early: int = 0
    late: int = 0
    wrong_pitch: int = 0
    omitted: int = 0
    extra: int = 0


class EvaluationResponse(BaseModel):
    """Resultado de evaluar la sesión contra su pieza (B-012.2).

    `notes_score`/`timing_score` van de 0 a 1 y son lo que consumen las reglas
    del agente (B-012.3); `score_total` (0-100) es el número que ve el
    estudiante. El detalle llega en `notes` (una entrada por nota esperada o
    acorde) y `extras` (sobras de la interpretación).
    """

    session_id: str
    piece_id: str
    status: str = "computed"
    tolerance_ms: int = 100
    from_s: float | None = None
    to_s: float | None = None
    expected_total: int = 0
    received_total: int = 0
    counts: EvaluationCounts = EvaluationCounts()
    notes_score: float = 0.0
    timing_score: float = 0.0
    accuracy_pct: float = 0.0
    timing_ms: float = 0.0
    drift_ms: float = 0.0
    score_total: float = 0.0
    notes: list[NoteEvaluation] = []
    extras: list[ExtraNoteEvaluation] = []


class NoteResponse(BaseModel):
    """Una nota normalizada lista para reproducir (tiempos en segundos).

    `hand` (B-009.3) solo viaja cuando el cliente pide la información de manos
    (`?with_hands=true`); sin pedirlo la nota es exactamente la de siempre.
    """

    pitch: int
    start_seconds: float
    duration_seconds: float
    velocity: int
    channel: int
    track: int
    hand: Hand | None = None


class TrackSummary(BaseModel):
    """Resumen de una pista con notas y la mano que le toca (B-009.2/B-009.3).

    Describe **la pieza completa**, no la ventana pedida: la mano es una
    propiedad de la pista, así que no cambia porque se pida un compás suelto.
    """

    track: int
    hand: Hand
    note_count: int
    channels: list[int] = []
    lowest_pitch: int
    highest_pitch: int
    median_pitch: float


class ChordSummary(BaseModel):
    """Notas que suenan a la vez (B-009.1/B-009.3).

    Un acorde puede cruzar manos; la mano de cada nota va en `NoteResponse.hand`.
    """

    start_seconds: float
    pitches: list[int] = []


class PieceSummary(BaseModel):
    """Resumen de una pieza para el selector del catálogo (B-027.3).

    Aplana la fila persistida a los campos que necesita la Library del frontend;
    `cover` es la ruta pública de la portada (NULL en subidas sin portada).
    """

    id: str
    title: str | None = None
    composer: str | None = None
    opus: str | None = None
    difficulty: str | None = None
    license: str | None = None
    cover: str | None = None
    source: str | None = None
    duration_seconds: float | None = None
    tempo: float | None = None
    notes_count: int | None = None
    tracks: int | None = None


class PieceMeasures(BaseModel):
    """Rejilla de compases servida al front para situar el compás actual (B-008.3).

    `starts_s` son los inicios de cada compás en segundos de partitura (sin
    escalar por el factor de tempo del transporte); `signatures` lleva la firma
    [numerador, denominador] vigente en cada compás, alineada con `starts_s`.
    """

    count: int = 0
    starts_s: list[float] = []
    signatures: list[list[int]] = []
    end_s: float = 0.0


class PieceNotesResponse(BaseModel):
    """Partitura servida para reproducción: notas ordenadas por tiempo (B-006.1 + B-008.2).

    `tracks` y `chords` (B-009.3) son opcionales y solo aparecen si el cliente los
    pide (`?with_hands=true`, `?with_chords=true`); sin pedirlos la respuesta es
    la de siempre.
    """

    piece_id: str
    tempo: float | None = None
    duration_seconds: float | None = None
    notes_total: int = 0
    from_s: float | None = None
    to_s: float | None = None
    from_measure: int | None = None
    to_measure: int | None = None
    measures: PieceMeasures | None = None
    tracks: list[TrackSummary] | None = None
    chords: list[ChordSummary] | None = None
    notes: list[NoteResponse] = []


class ScoreResponse(BaseModel):
    """Partitura grabada en MusicXML (B-037.1).

    `musicxml` es el XML completo de la pieza (pentagrama doble: clave de sol
    la mano derecha, clave de fa la izquierda) generado de forma determinista
    desde el motor y cacheado por `content_hash`. `total_measures` es el
    número de compases según la rejilla del motor (B-008), el mismo que
    `GET /pieces/{id}/notes` sirve en `measures.count`.
    """

    piece_id: str
    format: str = "musicxml"
    musicxml: str
    total_measures: int = 0
    title: str | None = None
    composer: str | None = None
    # Simbologia oculta por defecto de ESTA pieza (persistida en pieces.symbols).
    hidden_symbols: list[str] = []


class PieceSymbolsResponse(BaseModel):
    """Simbologia efectiva de una pieza (GET /pieces/{id}/symbols)."""

    piece_id: str
    hidden_symbols: list[str] = []


class PieceSymbolsUpdate(BaseModel):
    """Cambio de simbologia de una pieza (PUT /pieces/{id}/symbols, solo admin)."""

    hidden_symbols: list[str] = []


class PiecePreviewResponse(BaseModel):
    """Partitura efímera de un MIDI subido a mano (B-027.3).

    Se lee para escucharla en el piano y no se persiste: ni archivo en el
    almacén ni fila en `pieces`. Por eso no lleva `piece_id`; el navegador la
    reproduce en memoria y al recargar se pierde. `tracks` y `chords` son
    opcionales y siguen la misma regla que en `/notes` (B-009.3).
    """

    filename: str
    tempo: float | None = None
    duration_seconds: float | None = None
    notes_total: int = 0
    measures: PieceMeasures | None = None
    tracks: list[TrackSummary] | None = None
    chords: list[ChordSummary] | None = None
    notes: list[NoteResponse] = []


class ToolCallResult(BaseModel):
    """Una función invocada por el modelo y el resultado de ejecutarla (B-012.8)."""

    name: str
    arguments: dict[str, object]
    rejected: bool = False


class ChatMessageRequest(BaseModel):
    """Petición al chat del agente (B-012.8).

    `ephemeral` (B-033.4): turno que no se graba en la memoria de la
    conversación — la petición de interpretación de la práctica entra y sale
    sin ensuciar el historial que viaja al LLM, igual que el feed informativo.
    """

    message: str
    chat_id: str | None = None
    context: dict[str, object] | None = None
    ephemeral: bool = False
    # B-033.4 revisión: presupuesto de la respuesta que pide el turno; el
    # servicio lo acota al techo configurado (llm_max_tokens_techo).
    max_tokens: int | None = None


class LlmChaosRequest(BaseModel):
    """Modo de caos del LLM que pide el menú Depurar (B-036.1, dev-only).

    `""` apaga; «una» simula un 429 en el primer intento de cada llamada al
    proveedor; «siempre» los simula en todos los intentos (se ve el
    agotamiento de reintentos y el salto de la cadena).
    """

    modo: Literal["", "una", "siempre"] = ""


class LlmChaosResponse(BaseModel):
    """Estado del caos del LLM tras leerlo o fijarlo."""

    modo: str = ""


class ChatMessageResponse(BaseModel):
    """Respuesta del chat del agente (B-012.8).

    `reply` es la respuesta natural. `client_action`, cuando no es None, es una
    orden que el navegador debe ejecutar (reproducir, pausar, abrir práctica…);
    el backend nunca la ejecuta. `used_tools` detalla qué funciones se llamaron.
    """

    chat_id: str
    reply: str
    provider: str
    used_fallback: bool
    client_action: ToolCallResult | None = None
    used_tools: list[ToolCallResult] = []
    # B-036.3: la cadena LLM se saturó y el trabajo quedó en la cola aplazada
    # (el fallback determinista respondió igualmente); el front enseña la
    # nota del aplazamiento y, sin sesión, pide el correo (B-036.4).
    deferred: bool = False


class AuthUser(BaseModel):
    """Usuario identificado con lo mínimo que entrega Google (U-005).

    `id` es `google_sub`: el identificador estable de Google que usa
    `pieces.owner_id` (o el centinela `manual:<email>` para las cuentas
    creadas sin Google). `bubble_color` es el color del avatar asignado al
    crear la cuenta; los campos personales adicionales quedan para el futuro.
    """

    id: str
    email: str | None = None
    name: str | None = None
    picture: str | None = None
    bubble_color: str | None = None
    # U-009.4: estado de seguridad para la tarjeta «Cuenta» de /ajustes.
    has_password: bool = False
    google_linked: bool = False
    # U-009.3: rol y nivel (solo lectura) para el guard admin y el perfil.
    role: Literal["user", "admin"] = "user"
    level: str | None = None


class ProfileUpdateRequest(BaseModel):
    """Campos editables del perfil visible en /ajustes/cuenta."""

    name: str | None = Field(default=None, min_length=1, max_length=80)
    bubble_color: str | None = None

    @field_validator("name")
    @classmethod
    def normalize_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        name = value.strip()
        if not name:
            raise ValueError("El nombre no puede estar vacío")
        return name

    @field_validator("bubble_color")
    @classmethod
    def normalize_bubble_color(cls, value: str | None) -> str | None:
        if value is None:
            return None
        color = value.strip().lower()
        if len(color) != 7 or not color.startswith("#"):
            raise ValueError("El color debe usar formato hexadecimal #rrggbb")
        if any(char not in "0123456789abcdef" for char in color[1:]):
            raise ValueError("El color debe usar formato hexadecimal #rrggbb")
        return color


class ProfileUpdateResponse(BaseModel):
    """Usuario actualizado tras guardar el perfil."""

    user: AuthUser


class MusicProfileResponse(BaseModel):
    """Perfil musical visible en /ajustes/perfil (U-009.4)."""

    level: str | None = None
    genres: list[str] = Field(default_factory=list)
    default_hand: Literal["left", "right", "both"] = "both"
    weekly_goal_minutes: int = 90


class MusicProfileUpdateRequest(BaseModel):
    """Cambios del perfil musical; los campos omitidos conservan su valor."""

    genres: list[str] | None = None
    default_hand: Literal["left", "right", "both"] | None = None
    weekly_goal_minutes: int | None = Field(default=None, ge=15, le=10080)

    @field_validator("genres")
    @classmethod
    def validate_genres(cls, value: list[str] | None) -> list[str] | None:
        if value is None:
            return None
        cleaned: list[str] = []
        for genre in value:
            if genre not in GENRES_UI:
                raise ValueError(f"Género no reconocido: {genre}")
            if genre not in cleaned:
                cleaned.append(genre)
        return cleaned


class PracticePreferencesResponse(BaseModel):
    """Preferencias de práctica visibles en /ajustes/practica (U-009.5)."""

    default_mode: Literal["observe", "left", "right", "both_hands"] = "both_hands"
    wait_mode: bool = True
    initial_speed: int = 80
    metronome_enabled: bool = True
    metronome_volume: int = 70
    metronome_accent: bool = True
    piano_volume: int = 70
    hand_colors: bool = True
    note_names: bool = False


class PracticePreferencesUpdateRequest(BaseModel):
    """Cambios de práctica; los campos omitidos conservan su valor."""

    default_mode: Literal["observe", "left", "right", "both_hands"] | None = None
    wait_mode: bool | None = None
    initial_speed: int | None = Field(default=None, ge=50, le=100)
    metronome_enabled: bool | None = None
    metronome_volume: int | None = Field(default=None, ge=0, le=100)
    metronome_accent: bool | None = None
    piano_volume: int | None = Field(default=None, ge=0, le=100)
    hand_colors: bool | None = None
    note_names: bool | None = None


class MePreferencesResponse(BaseModel):
    """Preferencias híbridas devueltas por /me (U-009.3).

    La práctica y el perfil musical viven en backend; la apariencia se mezcla
    en cliente con localStorage.
    """

    practice: PracticePreferencesResponse = Field(default_factory=PracticePreferencesResponse)
    music_profile: MusicProfileResponse = Field(default_factory=MusicProfileResponse)


class MeResponse(BaseModel):
    """Perfil y preferencias de la cuenta autenticada (U-009.3)."""

    id: str
    email: str | None = None
    name: str | None = None
    picture: str | None = None
    bubble_color: str | None = None
    level: str | None = None
    genres: list[str] = Field(default_factory=list)
    role: Literal["user", "admin"] = "user"
    email_verified: bool = False
    preferences: MePreferencesResponse = Field(default_factory=MePreferencesResponse)


class UserPreferencesUpdateRequest(BaseModel):
    """Cuerpo de PUT /me/preferences (U-009.3).

    Cada bloque es opcional y reutiliza la validación de las secciones ya
    existentes; las claves desconocidas se ignoran (extra ignore de Pydantic).
    """

    practice: PracticePreferencesUpdateRequest | None = None
    music_profile: MusicProfileUpdateRequest | None = None


class PasswordUpdateRequest(BaseModel):
    """Crear o cambiar la contraseña de la cuenta autenticada (U-009.4)."""

    current_password: str | None = None
    new_password: str = ""


class PasswordUpdateResponse(BaseModel):
    """Usuario actualizado tras crear o cambiar la contraseña."""

    user: AuthUser


class AuthSessionResponse(BaseModel):
    """Respuesta de POST /api/v1/auth/session (U-005).

    Confirma el registro (o re-registro idempotente) del usuario identificado
    por un id_token de Google válido o por un token propio del login.
    """

    user: AuthUser


class AuthLoginRequest(BaseModel):
    """Cuerpo de POST /api/v1/auth/login (U-005, login simple).

    Con credenciales vacías y `autologin=True` el backend responde con la
    cuenta ADMIN_EMAIL, siempre que AUTOLOGIN esté activo fuera de producción.
    """

    email: str = ""
    password: str = ""
    autologin: bool = False


class AuthLoginResponse(BaseModel):
    """Respuesta de POST /api/v1/auth/login (U-005): usuario y token propio.

    `access_token` es el JWT HS256 emitido por el backend; viaja como
    `Authorization: Bearer` en las peticiones siguientes.
    """

    user: AuthUser
    access_token: str


# Nivel de piano del registro (U-006); el selector del front usa los mismos
# códigos. Cuando el perfil editable llegue, vivirá aquí mismo.
AUTH_LEVELS = ("beginner", "basic", "intermediate", "advanced")

# Géneros del paso 3; los chips del front traen exactamente estos valores.
GENRES_UI = (
    "Clásica", "Pop", "Rock", "Jazz", "Blues", "Latina", "Cine y videojuegos", "Electrónica"
)


class AuthRegisterRequest(BaseModel):
    """Cuerpo de POST /api/v1/auth/register (U-006, registro por pasos).

    `level` es obligatorio y va dentro de AUTH_LEVELS; `genres` y
    `accepted_terms` solo llegan con el interruptor de los extra steps activo.
    """

    email: str
    password: str
    display_name: str | None = None
    level: str
    genres: list[str] | None = None
    accepted_terms: bool | None = None


class AuthRegisterResponse(BaseModel):
    """Respuesta de POST /api/v1/auth/register (U-006).

    La cuenta queda creada e inactiva: la activa el enlace del email.
    """

    status: str = "verification_sent"
    email: str


class AuthForgotPasswordRequest(BaseModel):
    """Cuerpo de POST /api/v1/auth/forgot-password (U-007)."""

    email: str


class AuthForgotPasswordResponse(BaseModel):
    """Respuesta de POST /api/v1/auth/forgot-password (U-007).

    Siempre igual (mensaje neutro) para no revelar si el correo existe.
    """

    status: str = "sent"
    message: str = "Si el correo está registrado, te hemos enviado un enlace para restablecer la contraseña."


class AuthResetPasswordRequest(BaseModel):
    """Cuerpo de POST /api/v1/auth/reset-password (U-007)."""

    token: str
    password: str


class AuthResetPasswordResponse(BaseModel):
    """Respuesta de POST /api/v1/auth/reset-password (U-007)."""

    status: str = "done"
    message: str = "Contraseña actualizada. Por seguridad, hemos cerrado tus otras sesiones: inicia sesión con la nueva."
