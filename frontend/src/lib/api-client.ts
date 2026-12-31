// description: Cliente HTTP tipado hacia FastAPI con tipos de los contratos Pydantic (PieceResponse con source y deduplicated; PieceNotesResponse con la rejilla PieceMeasures y los opcionales tracks/chords y PlayableNote.hand de B-009.3; PieceCatalogItem para la lista del catálogo) y errores ApiError con código estable. Expone previewPiece (POST /pieces/preview, efímero), getPieceList (GET /pieces?source=corpus|upload), getPieceNotes (con opciones withHands/withChords) y uploadPiece (conservado sin uso, ahora con id_token opcional de Google para owner_id); desde B-012.1 añade createSession (POST /sessions) y getSessionState (GET /sessions/{id}/state) con los tipos SessionResponse/SessionState, los estados idle/playing/paused y el control student/agent; y desde B-012.8 añade sendAgentMessage (POST /agent/chat) con los tipos AgentChatRequest/AgentChatResponse, AgentClientAction y AgentToolCall; desde B-012.6 añade runAgentStep (POST /sessions/{id}/agent-step) con el tipo AgentStepResponse (action, status, provider, reason y used_fallback); desde U-005 añade registerAuthSession (POST /auth/session) con AuthUser/AuthSessionResponse y los códigos auth_*, y loginWithPassword (POST /auth/login) para el login simple con contraseña (AuthLoginResponse con access_token); desde B-033.3 añade getPracticeReport (GET /sessions/{id}/practice-report, con PracticeReport y sus bloques) y desde B-033.4 los tipos del resumen determinista (PracticeSummary y sus subobjetos) y la bandera ephemeral del turno de chat que no graba historial. B-033.8: finishSession (POST /sessions/{id}/finish, estado terminal finished) y startSessionRun (POST /sessions/{id}/runs); SessionStatus acepta finished.
// context: Único punto de llamadas REST desde componentes; usado por B-004 y reutilizado por B-012. La subida persistente se conserva a propósito, aunque hoy la interfaz use previewPiece. Los campos de B-009.3 son opcionales en los tipos y no los pide ningún componente todavía: el uso visible (manos, acordes) es de B-012. Los códigos session_not_found, invalid_event_payload y ws_error se reconocen como errores estables, al igual que invalid_chat_payload, unknown_tool y tool_failed del chat; los auth_* de identidad llegan con U-005.

import { getAccessToken, notifyAuthInvalid, resetAuthTokenCache } from "./auth-token";
import { isInvalidAuthError } from "./auth-provider.types";

export interface ProfileUpdateResponse {
  user: AuthUser;
}

export interface PasswordUpdateResponse {
  user: AuthUser;
}

/** Mano por defecto con la que se abre una pieza nueva (U-009.4). */
export type MusicDefaultHand = "left" | "right" | "both";

/** Perfil musical persistido de la cuenta (U-009.4). */
export interface MusicProfile {
  level: string | null;
  genres: string[];
  default_hand: MusicDefaultHand;
  weekly_goal_minutes: number;
}

/** Rol de la cuenta (U-009.3): solo admin puede entrar en el bloque de administración. */
export type UserRole = "user" | "admin";

/** Preferencias híbridas devueltas por GET /me (U-009.3). */
export interface MePreferences {
  practice: PracticePreferences;
  music_profile: MusicProfile;
}

/** Perfil y preferencias de la cuenta autenticada (U-009.3). */
export interface MeProfile {
  id: string;
  email: string | null;
  name: string | null;
  picture: string | null;
  bubble_color: string | null;
  level: string | null;
  genres: string[];
  role: UserRole;
  email_verified: boolean;
  preferences: MePreferences;
}

/** Cambios parciales de PUT /me/preferences (U-009.3). */
export interface PreferencesUpdate {
  practice?: Partial<PracticePreferences>;
  music_profile?: {
    genres?: string[];
    default_hand?: MusicDefaultHand;
    weekly_goal_minutes?: number;
  };
}

/** Modo con el que se abre una pieza nueva (U-009.5). */
export type PracticeDefaultMode = "observe" | "left" | "right" | "both_hands";

/** Preferencias de práctica persistidas de la cuenta (U-009.5). */
export interface PracticePreferences {
  default_mode: PracticeDefaultMode;
  wait_mode: boolean;
  initial_speed: number;
  metronome_enabled: boolean;
  metronome_volume: number;
  metronome_accent: boolean;
  piano_volume: number;
  hand_colors: boolean;
  note_names: boolean;
}

export interface PieceMetadata {
  tracks: number | null;
  duration_seconds: number | null;
  tempo: number | null;
  notes_count: number | null;
}

/** Respuesta de POST /api/v1/pieces, alineada con PieceResponse de Pydantic. */
export interface PieceResponse {
  id: string;
  filename: string;
  stored_filename: string;
  size_bytes: number;
  extension: string;
  status: string;
  /** Procedencia de la pieza: 'corpus' (catálogo) o 'upload' (subida). */
  source: string;
  /** true cuando el contenido ya existía y se ha reutilizado en vez de duplicarlo. */
  deduplicated: boolean;
  metadata: PieceMetadata;
}

/**
 * Resumen de una pieza del catálogo, alineado con PieceSummary de Pydantic (B-027.3).
 * `cover` es la ruta pública de la portada; null en las subidas sin portada.
 */
export interface PieceCatalogItem {
  id: string;
  title: string | null;
  composer: string | null;
  opus: string | null;
  difficulty: string | null;
  license: string | null;
  cover: string | null;
  source: string | null;
  duration_seconds: number | null;
  tempo: number | null;
  notes_count: number | null;
  tracks: number | null;
}

/** Mano de una nota, derivada por el motor de la altura de su pista (B-009.2). */
export type NoteHand = "left" | "right" | "unknown";

/** Una nota normalizada lista para reproducir; tiempos en segundos, alineada con NoteResponse. */
export interface PlayableNote {
  pitch: number;
  start_seconds: number;
  duration_seconds: number;
  velocity: number;
  channel: number;
  track: number;
  /** Mano de la pista; solo llega si se pide con `withHands` (B-009.3). */
  hand?: NoteHand;
}

/** Resumen de una pista con notas y su mano (B-009.3); describe la pieza completa. */
export interface TrackSummary {
  track: number;
  hand: NoteHand;
  note_count: number;
  channels: number[];
  lowest_pitch: number;
  highest_pitch: number;
  median_pitch: number;
}

/** Notas que suenan a la vez (B-009.1/B-009.3); un acorde puede cruzar manos. */
export interface ChordSummary {
  start_seconds: number;
  pitches: number[];
}

/** Lo que puede pedir el cliente además de la partitura (B-009.3). */
export interface PolyphonyOptions {
  /** Añade `hand` a cada nota y el resumen `tracks`. */
  withHands?: boolean;
  /** Añade los `chords` de la partitura devuelta. */
  withChords?: boolean;
}

/** Rejilla de compases servida por el motor para situar el compás actual (B-008.3). */
export interface PieceMeasures {
  /** Número total de compases. */
  count: number;
  /** Inicio de cada compás en segundos de partitura (sin escalar por tempo). */
  starts_s: number[];
  /** Firma [numerador, denominador] de cada compás, alineada con `starts_s`. */
  signatures: [number, number][];
  /** Fin de la pieza en segundos. */
  end_s: number;
}

/**
 * Respuesta de GET /api/v1/pieces/{id}/notes, alineada con PieceNotesResponse de Pydantic.
 * `tracks` y `chords` solo llegan si se piden con `withHands`/`withChords` (B-009.3).
 */
export interface PieceNotesResponse {
  piece_id: string;
  tempo: number | null;
  duration_seconds: number | null;
  notes_total: number;
  from_s: number | null;
  to_s: number | null;
  /** Rejilla de compases; null si el motor no la sirve. */
  measures: PieceMeasures | null;
  /** Pistas de la pieza con su mano; solo con `withHands`. */
  tracks?: TrackSummary[];
  /** Acordes de la partitura devuelta; solo con `withChords`. */
  chords?: ChordSummary[];
  notes: PlayableNote[];
}

/**
 * Respuesta de POST /api/v1/pieces/preview, alineada con PiecePreviewResponse (B-027.3).
 * Partitura efímera: no lleva `piece_id` porque no se persiste en el catálogo.
 */
export interface PiecePreviewResponse {
  filename: string;
  tempo: number | null;
  duration_seconds: number | null;
  notes_total: number;
  measures: PieceMeasures | null;
  /** Pistas de la pieza con su mano; solo con `withHands` (B-009.3). */
  tracks?: TrackSummary[];
  /** Acordes de la partitura devuelta; solo con `withChords` (B-009.3). */
  chords?: ChordSummary[];
  notes: PlayableNote[];
}

/** Respuesta de GET /health. */
export interface HealthResponse {
  status: string;
  service: string;
}

/** Estados por los que pasa una sesión de práctica (B-012.1). */
export type SessionStatus = "idle" | "playing" | "paused" | "finished";

/** Quién tiene el piano: el estudiante o el agente (B-012.1). */
export type SessionControl = "student" | "agent";

/**
 * Modo de práctica de la sesión (B-032.4): `observe` es escuchar y ver, sin
 * evaluación; `one_hand` practica una mano mientras suena la otra; `both_hands`
 * practica las dos con el transporte callado (referencia solo al pulsar play).
 */
export type PracticeMode = "observe" | "one_hand" | "both_hands";

/** Mano que practica el alumno (B-032.4); solo tiene sentido en `one_hand`. */
export type StudentHand = "left" | "right";

/** Respuesta de POST /api/v1/sessions, alineada con SessionResponse (B-012.1). */
export interface SessionResponse {
  id: string;
  piece_id: string;
  status: SessionStatus;
}

/**
 * Estado vivo de una sesión, alineado con SessionStateResponse (B-012.1).
 * Es el mismo objeto que el WebSocket empuja envuelto en `{type: "state"}`.
 */
export interface SessionState {
  session_id: string;
  piece_id: string;
  status: SessionStatus;
  control: SessionControl;
  current_measure: number | null;
  position_s: number;
  /** Modo de práctica (B-032.4). */
  mode: PracticeMode;
  /** Mano que practica el alumno (B-032.4). */
  hand: StudentHand | "both";
}

/** Cambio de modo de práctica (B-032.4): lo que manda el selector. */
export interface PracticeModeChange {
  mode?: PracticeMode;
  hand?: StudentHand;
}

const ERROR_CODES = [  "invalid_extension",
  "invalid_filename",
  "empty_file",
  "file_too_large",
  "persistence_error",
  "invalid_window",
  "piece_not_found",
  "piece_file_not_found",
  "invalid_midi_content",
  // B-037.1: partitura grabada
  "score_unsupported",
  "score_conversion_failed",
  "session_not_found",
  "invalid_event_payload",
  "invalid_mode",
  "invalid_hand",
  "ws_error",
  "auth_missing_header",
  "auth_invalid_header",
  "auth_not_configured",
  "auth_invalid_token",
  "auth_invalid_credentials",
  "auth_forbidden",
  "auth_invalid_email",
  "auth_weak_password",
  "auth_invalid_level",
  "auth_invalid_genre",
  "auth_email_exists",
  "auth_email_unverified",
  "profile_update_empty",
  "music_profile_update_empty",
  "practice_preferences_update_empty",
  "preferences_update_empty",
  "invalid_chat_payload",
  "unknown_tool",
  "tool_failed",
  // B-036.1: el caos del LLM es dev-only; el backend responde 404 con este
  // código en producción y el front lo traduce honesto (sin formularios raros).
  "dev_only",
  "unexpected_response",
  "network_error",
] as const;

export type ApiErrorCode = (typeof ERROR_CODES)[number];

/** Error tipado que el cliente entrega al llamador: código estable y mensaje legible. */
export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number | null;

  constructor(code: ApiErrorCode, message: string, status: number | null = null) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
  }
}

function getBaseUrl(): string {
  // En Android, next.config.ts inyecta producción por defecto (M-001).
  return (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");
}

// --- Sesión actual para las piezas de uso personal (p65) --------------------
// Las piezas con `visibility: "admin"` del catálogo solo responden con el
// header Authorization (el listado, la ficha, las notas y la partitura devuelven
// 404 para el resto de cuentas), así que esas llamadas traen el token de la
// sesión de la plataforma (M-001.3: fachada auth-session; en web NextAuth y en
// Android el almacén seguro). Sin sesión el backend contesta 404 y la pieza
// simplemente no existe.
/**
 * Cabecera Authorization con el token de la sesión actual.
 *
 * Devuelve `undefined` (no `{}`) cuando no hay sesión: así la petición sale
 * sin header y el backend aplica el 404 de las piezas de uso personal.
 */
async function sessionHeaders(): Promise<Record<string, string> | undefined> {
  const token = await getAccessToken();
  return token ? { Authorization: `Bearer ${token}` } : undefined;
}

/** Vuelca la caché del token de sesión: la piden el cierre de sesión y los tests. */
export function resetSessionAccessToken(): void {
  resetAuthTokenCache();
}

/** Extrae el detalle {code, message} que FastAPI devuelve en los HTTPException del backend. */
async function toApiError(response: Response): Promise<ApiError> {
  let code: ApiErrorCode = "unexpected_response";
  let message = `El servidor respondió ${response.status}`;

  try {
    const body: unknown = await response.json();
    const detail = (body as { detail?: unknown }).detail;
    if (detail && typeof detail === "object") {
      const { code: rawCode, message: rawMessage } = detail as { code?: unknown; message?: unknown };
      if (typeof rawCode === "string" && (ERROR_CODES as readonly string[]).includes(rawCode)) {
        code = rawCode as ApiErrorCode;
      }
      if (typeof rawMessage === "string" && rawMessage.trim().length > 0) {
        message = rawMessage;
      }
    } else if (Array.isArray(detail) && detail.length > 0) {
      const first = detail[0] as { msg?: unknown };
      if (typeof first.msg === "string" && first.msg.trim().length > 0) {
        message = first.msg;
      }
    } else if (typeof detail === "string" && detail.trim().length > 0) {
      message = detail;
    }
  } catch {
    // Respuesta sin cuerpo JSON: mantenemos el mensaje genérico.
  }

  return new ApiError(code, message, response.status);
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${getBaseUrl()}${path}`, init);
  } catch {
    throw new ApiError("network_error", "No se pudo conectar con el servicio. Inténtalo de nuevo más tarde.");
  }

  if (!response.ok) {
    const error = await toApiError(response);
    // Token caducado o inválido en una llamada autenticada (no en los
    // endpoints de identidad, donde auth_invalid_token puede ser el token de
    // recuperación): la sesión se limpia y se pide login de nuevo (M-001.3).
    if (isInvalidAuthError(error) && !path.startsWith("/api/v1/auth/")) {
      notifyAuthInvalid();
    }
    throw error;
  }

  try {
    return (await response.json()) as T;
  } catch {
    throw new ApiError("unexpected_response", "La respuesta del servidor no tiene el formato esperado.");
  }
}

/**
 * Sube un archivo MIDI a POST /api/v1/pieces como multipart/form-data con el campo `file`.
 * Hoy la interfaz no lo usa (subir a mano va por `previewPiece`, que no persiste nada),
 * pero se conserva a propósito: la subida persistente puede volver a necesitarse.
 */
export async function uploadPiece(file: File, accessToken?: string): Promise<PieceResponse> {
  const form = new FormData();
  form.append("file", file, file.name);

  // U-005: con id_token de Google la pieza queda asociada a su dueño.
  const headers: Record<string, string> = {};
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  return request<PieceResponse>("/api/v1/pieces", { method: "POST", body: form, headers });
}

// ---------------------------------------------------------------------------
// Identidad con Google (U-005)
// ---------------------------------------------------------------------------

/** Respuesta de POST /api/v1/auth/session, alineada con AuthSessionResponse de Pydantic. */
export interface AuthSessionResponse {
  user: AuthUser;
}

/** Usuario identificado por el backend; `id` es el `google_sub` de Google. */
export interface AuthUser {
  id: string;
  email: string | null;
  name: string | null;
  picture: string | null;
  /** Color del avatar asignado al crear la cuenta (formato #rrggbb). */
  bubble_color: string | null;
  /** true si la cuenta ya tiene contraseña propia (U-009.4). */
  has_password?: boolean;
  /** true si la cuenta está vinculada con Google (U-009.4). */
  google_linked?: boolean;
  /** Rol de la cuenta (U-009.3). */
  role?: UserRole;
  /** Nivel de piano de solo lectura (U-009.3). */
  level?: string | null;
  /** Estado de verificación del correo (U-009.3). */
  email_verified?: boolean;
}

/** Respuesta de POST /api/v1/auth/login, alineada con AuthLoginResponse de Pydantic. */
export interface AuthLoginResponse {
  user: AuthUser;
  /** JWT propio del backend; viaja como `Authorization: Bearer` en lo que sigue. */
  access_token: string;
}

/**
 * Registra (o re-registra, idempotente) al usuario dueño de un id_token de
 * Google en POST /api/v1/auth/session (U-005). Usa los códigos de error
 * auth_missing_header, auth_invalid_header, auth_invalid_token y
 * auth_not_configured, además de los comunes.
 */
export async function registerAuthSession(idToken: string): Promise<AuthUser> {
  const response = await request<AuthSessionResponse>("/api/v1/auth/session", {
    method: "POST",
    headers: { Authorization: `Bearer ${idToken}` },
  });
  return response.user;
}

/** Actualiza el nombre visible y/o el color del avatar (U-009). */
export async function updateProfile(changes: {
  name?: string;
  bubble_color?: string;
}): Promise<ProfileUpdateResponse> {
  const headers = await sessionHeaders();
  if (!headers?.Authorization) {
    throw new ApiError("auth_missing_header", "No hay una sesión activa.", 401);
  }
  return request<ProfileUpdateResponse>("/api/v1/me/profile", {
    method: "PATCH",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify(changes),
  });
}

/** Compatibilidad para el flujo anterior que solo actualizaba nombre. */
export async function updateProfileName(name: string): Promise<ProfileUpdateResponse> {
  return updateProfile({ name });
}

/** Lee el perfil y las preferencias de la cuenta (U-009.3). */
export async function getMe(): Promise<MeProfile> {
  const headers = await sessionHeaders();
  if (!headers?.Authorization) {
    throw new ApiError("auth_missing_header", "No hay una sesión activa.", 401);
  }
  return request<MeProfile>("/api/v1/me", { headers });
}

/** Actualiza nombre y/o color y devuelve el perfil completo (U-009.3). */
export async function updateMe(changes: {
  name?: string;
  bubble_color?: string;
}): Promise<MeProfile> {
  const headers = await sessionHeaders();
  if (!headers?.Authorization) {
    throw new ApiError("auth_missing_header", "No hay una sesión activa.", 401);
  }
  return request<MeProfile>("/api/v1/me", {
    method: "PATCH",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify(changes),
  });
}

/** Guarda práctica y/o perfil musical y devuelve las preferencias mezcladas (U-009.3). */
export async function updatePreferences(
  changes: PreferencesUpdate,
): Promise<MePreferences> {
  const headers = await sessionHeaders();
  if (!headers?.Authorization) {
    throw new ApiError("auth_missing_header", "No hay una sesión activa.", 401);
  }
  return request<MePreferences>("/api/v1/me/preferences", {
    method: "PUT",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify(changes),
  });
}

/** Lee el perfil musical de la cuenta (U-009.4). */
export async function getMusicProfile(): Promise<MusicProfile> {
  const headers = await sessionHeaders();
  if (!headers?.Authorization) {
    throw new ApiError("auth_missing_header", "No hay una sesión activa.", 401);
  }
  return request<MusicProfile>("/api/v1/me/music-profile", { headers });
}

/** Guarda los cambios del perfil musical; los campos omitidos no se tocan (U-009.4). */
export async function updateMusicProfile(changes: {
  genres?: string[];
  default_hand?: MusicDefaultHand;
  weekly_goal_minutes?: number;
}): Promise<MusicProfile> {
  const headers = await sessionHeaders();
  if (!headers?.Authorization) {
    throw new ApiError("auth_missing_header", "No hay una sesión activa.", 401);
  }
  return request<MusicProfile>("/api/v1/me/music-profile", {
    method: "PATCH",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify(changes),
  });
}

/** Lee las preferencias de práctica de la cuenta (U-009.5). */
export async function getPracticePreferences(): Promise<PracticePreferences> {
  const headers = await sessionHeaders();
  if (!headers?.Authorization) {
    throw new ApiError("auth_missing_header", "No hay una sesión activa.", 401);
  }
  return request<PracticePreferences>("/api/v1/me/practice-preferences", { headers });
}

/** Guarda los cambios de práctica; los campos omitidos no se tocan (U-009.5). */
export async function updatePracticePreferences(
  changes: Partial<PracticePreferences>,
): Promise<PracticePreferences> {
  const headers = await sessionHeaders();
  if (!headers?.Authorization) {
    throw new ApiError("auth_missing_header", "No hay una sesión activa.", 401);
  }
  return request<PracticePreferences>("/api/v1/me/practice-preferences", {
    method: "PATCH",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify(changes),
  });
}

/** Crea (cuenta Google) o cambia (verificando la actual) la contraseña (U-009.4). */
export async function changePassword(changes: {
  current_password?: string;
  new_password: string;
}): Promise<PasswordUpdateResponse> {
  const headers = await sessionHeaders();
  if (!headers?.Authorization) {
    throw new ApiError("auth_missing_header", "No hay una sesión activa.", 401);
  }
  return request<PasswordUpdateResponse>("/api/v1/me/password", {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify(changes),
  });
}

/**
 * Login simple con cuenta y contraseña (U-005): POST /api/v1/auth/login.
 * Devuelve el usuario (con su color de burbuja) y el token del backend.
 * Con `autologin` y credenciales vacías, el backend entra en la cuenta
 * ADMIN_EMAIL solo si AUTOLOGIN está activo fuera de producción.
 * El error con credenciales erróneas, correo desconocido o cuenta de
 * Google sin contraseña es siempre auth_invalid_credentials (401), con el
 * típico mensaje de combinación incorrecta.
 */
export async function loginWithPassword(
  email: string,
  password: string,
  autologin = false,
): Promise<AuthLoginResponse> {
  return request<AuthLoginResponse>("/api/v1/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, autologin }),
  });
}

/**
 * Carga del registro por pasos (U-006): POST /api/v1/auth/register.
 * La cuenta queda creada pero inactiva; el usuario la activa con el enlace
 * del email (step 5 del wizard). El backend puede devolver cuatro códigos
 * propios del formulario (auth_invalid_email, auth_weak_password,
 * auth_invalid_level, auth_invalid_genre) más auth_email_exists cuando el
 * correo ya pertenece a una cuenta verificada: son los que la UI mapea.
 */
export interface AuthRegisterRequest {
  email: string;
  password: string;
  display_name?: string | null;
  level: string;
  genres?: string[] | null;
  accepted_terms?: boolean | null;
}

export interface AuthRegisterResponse {
  status: "verification_sent";
  email: string;
}

export async function registerUser(payload: AuthRegisterRequest): Promise<AuthRegisterResponse> {
  return request<AuthRegisterResponse>("/api/v1/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

/**
 * Solicita enlace de restablecimiento (U-007): POST /api/v1/auth/forgot-password.
 * Respuesta siempre neutra (mismo mensaje/código) para no revelar si el correo existe.
 * Códigos: 429 (rate limit), 422 (email inválido), 500 (servidor).
 */
export interface AuthForgotPasswordRequest {
  email: string;
}

export interface AuthForgotPasswordResponse {
  status: "sent";
  message: string;
}

export async function requestPasswordReset(
  payload: AuthForgotPasswordRequest,
): Promise<AuthForgotPasswordResponse> {
  return request<AuthForgotPasswordResponse>("/api/v1/auth/forgot-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

/**
 * Consume el token y fija la nueva contraseña (U-007): POST /api/v1/auth/reset-password.
 * Códigos: 400/404/410 (token inválido/caducado/usado), 422 (contraseña débil),
 * 429 (rate limit), 500 (servidor).
 */
export interface AuthResetPasswordRequest {
  token: string;
  password: string;
}

export interface AuthResetPasswordResponse {
  status: "done";
  message: string;
}

export async function resetPassword(
  payload: AuthResetPasswordRequest,
): Promise<AuthResetPasswordResponse> {
  return request<AuthResetPasswordResponse>("/api/v1/auth/reset-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

/**
 * Prepara un MIDI a mano para escucharlo en el piano sin guardarlo (B-027.3).
 * El backend lo lee en memoria: no entra en el almacén ni en el catálogo, así que
 * la Library sigue mostrando solo las piezas del corpus. Con `options` puede
 * pedirse la mano de cada nota y los acordes (B-009.3).
 */
export async function previewPiece(
  file: File,
  options: PolyphonyOptions = {},
): Promise<PiecePreviewResponse> {
  const form = new FormData();
  form.append("file", file, file.name);

  const params = polyphonyParams(options);
  const query = params.size > 0 ? `?${params.toString()}` : "";
  return request<PiecePreviewResponse>(`/api/v1/pieces/preview${query}`, {
    method: "POST",
    body: form,
  });
}

/**
 * Pide la partitura ordenada de una pieza, con ventana opcional por segundos.
 * Con `options` añade la mano de cada nota y/o los acordes (B-009.3).
 */
export async function getPieceNotes(
  pieceId: string,
  window?: { from_s?: number; to_s?: number },
  options: PolyphonyOptions = {},
): Promise<PieceNotesResponse> {
  const params = new URLSearchParams();
  if (window?.from_s !== undefined) params.set("from_s", String(window.from_s));
  if (window?.to_s !== undefined) params.set("to_s", String(window.to_s));
  for (const [key, value] of polyphonyParams(options)) params.set(key, value);
  const query = params.size > 0 ? `?${params.toString()}` : "";
  return request<PieceNotesResponse>(`/api/v1/pieces/${encodeURIComponent(pieceId)}/notes${query}`, {
    headers: await sessionHeaders(),
  });
}

/** Traduce las opciones de polifonía a los parámetros que entiende el backend (B-009.3). */
function polyphonyParams(options: PolyphonyOptions): URLSearchParams {
  const params = new URLSearchParams();
  if (options.withHands) params.set("with_hands", "true");
  if (options.withChords) params.set("with_chords", "true");
  return params;
}

/** Respuesta de GET /api/v1/pieces/{id}/score, alineada con ScoreResponse (B-037.1). */
export interface PieceScoreResponse {
  piece_id: string;
  format: string;
  /** MusicXML completo de la pieza (pentagrama doble), generado y cacheado por el backend. */
  musicxml: string;
  total_measures: number;
  title: string | null;
  composer: string | null;
  /** Símbolos ocultos por defecto de ESTA pieza (pieces.symbols, migración 0019). */
  hidden_symbols?: string[];
}

/** Simbología efectiva de una pieza (GET /pieces/{id}/symbols). */
export interface PieceSymbolsResponse {
  piece_id: string;
  hidden_symbols: string[];
}

/** Pide la simbología guardada de una pieza (pública salvo piezas restringidas). */
export async function getPieceSymbols(pieceId: string): Promise<PieceSymbolsResponse> {
  return request<PieceSymbolsResponse>(
    `/api/v1/pieces/${encodeURIComponent(pieceId)}/symbols`,
    { headers: await sessionHeaders() },
  );
}

/** Cambia la simbología de una pieza: solo el administrador (menú futuro). */
export async function updatePieceSymbols(
  pieceId: string,
  hiddenSymbols: string[],
  accessToken?: string,
): Promise<PieceSymbolsResponse> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  return request<PieceSymbolsResponse>(
    `/api/v1/pieces/${encodeURIComponent(pieceId)}/symbols`,
    { method: "PUT", headers, body: JSON.stringify({ hidden_symbols: hiddenSymbols }) },
  );
}

/**
 * Partitura grabada en MusicXML de una pieza en GET /api/v1/pieces/{id}/score (B-037.1).
 * Es pesada (la pieza entera en XML): la pide solo la franja de partitura al
 * abrirse, con caché propia en memoria (score-xml.ts).
 */
export async function getPieceScore(pieceId: string): Promise<PieceScoreResponse> {
  return request<PieceScoreResponse>(
    `/api/v1/pieces/${encodeURIComponent(pieceId)}/score`,
    { headers: await sessionHeaders() },
  );
}

/**
 * Lista las piezas del catálogo en GET /api/v1/pieces (B-027.3).
 * Sin `source` devuelve corpus y subidas (el corpus primero).
 */
export async function getPieceList(
  source?: "corpus" | "upload",
  accessToken?: string,
): Promise<PieceCatalogItem[]> {
  const query = source ? `?${new URLSearchParams({ source }).toString()}` : "";
  const headers: Record<string, string> = {};
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  return request<PieceCatalogItem[]>(`/api/v1/pieces${query}`, { headers });
}

/** Consulta el healthcheck del backend en GET /health. */
export async function getHealth(): Promise<HealthResponse> {
  return request<HealthResponse>("/health");
}

/**
 * Ficha de UNA pieza del catálogo en GET /api/v1/pieces/{id} (B-027.3):
 * título, autor y portada sin pasar por el listado del selector, que viene
 * filtrado y no sirve para resolver una pieza concreta.
 */
export async function getPieceDetail(pieceId: string): Promise<PieceCatalogItem> {
  return request<PieceCatalogItem>(`/api/v1/pieces/${pieceId}`, {
    headers: await sessionHeaders(),
  });
}

/**
 * Abre una sesión de práctica sobre una pieza en POST /api/v1/sessions (B-012.1).
 * El backend rechaza con `piece_not_found` si la pieza no existe.
 */
export async function createSession(pieceId: string): Promise<SessionResponse> {
  return request<SessionResponse>("/api/v1/sessions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ piece_id: pieceId }),
  });
}

// --- Ciclo de vida de la ronda (B-033.8) --------------------------------------

/** Cierra la sesión: estado terminal finished (POST /sessions/{id}/finish). */
export async function finishSession(sessionId: string): Promise<SessionState> {
  return request<SessionState>(`/api/v1/sessions/${sessionId}/finish`, {
    method: "POST",
  });
}

/** Abre la siguiente pasada de la sesión (POST /sessions/{id}/runs, B-033.7). */
export async function startSessionRun(sessionId: string): Promise<{ run: number }> {
  return request<{ run: number }>(`/api/v1/sessions/${sessionId}/runs`, {
    method: "POST",
  });
}

// --- Caos del LLM para verificar a mano (B-036.1, dev-only) -------------------

/** Modo de caos del LLM: "" apagado, «una» (un 429 simulado en el primer
 * intento de cada llamada) y «siempre» (todos: se ve el salto de cadena). */
export type LlmChaosModo = "" | "una" | "siempre";

export interface LlmChaosState {
  modo: LlmChaosModo;
}

/** Lee el modo de caos activo en el backend (GET /api/v1/dev/llm/chaos). */
export async function getLlmChaos(): Promise<LlmChaosState> {
  return request<LlmChaosState>("/api/v1/dev/llm/chaos");
}

/** Fija el modo de caos del LLM (POST /api/v1/dev/llm/chaos). */
export async function setLlmChaos(modo: LlmChaosModo): Promise<LlmChaosState> {
  return request<LlmChaosState>("/api/v1/dev/llm/chaos", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ modo }),
  });
}

/**
 * Lee el estado de una sesión en GET /api/v1/sessions/{id}/state (B-012.1).
 * Es el mismo estado que el WebSocket empuja en tiempo real; sirve para el
 * primer pintado sin esperar a que abra el socket.
 */
/**
 * Pide la evaluación de la sesión (POST /sessions/{id}/evaluation). La mano
 * decide qué se evalúa (B-032.3) y, si no se manda, el backend usa la del
 * modo de práctica de la sesión (B-032.4).
 */
export async function evaluateSession(
  sessionId: string,
  options: { hand?: StudentHand | "both"; from_measure?: number; to_measure?: number } = {},
): Promise<SessionEvaluation> {
  const params = new URLSearchParams();
  if (options.hand) params.set("hand", options.hand);
  if (options.from_measure !== undefined) params.set("from_measure", String(options.from_measure));
  if (options.to_measure !== undefined) params.set("to_measure", String(options.to_measure));
  const query = params.size > 0 ? `?${params.toString()}` : "";
  return request<SessionEvaluation>(
    `/api/v1/sessions/${encodeURIComponent(sessionId)}/evaluation${query}`,
    { method: "POST" },
  );
}

/** Resumen de la evaluación (B-012.2), alineado con EvaluationResponse. */
export interface SessionEvaluation {
  session_id: string;
  piece_id: string;
  status: string;
  tolerance_ms: number;
  expected_total: number;
  received_total: number;
  counts: {
    correct: number;
    early: number;
    late: number;
    wrong_pitch: number;
    omitted: number;
    extra: number;
  };
  notes_score: number;
  timing_score: number;
  accuracy_pct: number;
  timing_ms: number;
  drift_ms: number;
  score_total: number;
}

export async function getSessionState(sessionId: string): Promise<SessionState> {
  return request<SessionState>(`/api/v1/sessions/${encodeURIComponent(sessionId)}/state`);
}

/** Bloque de sesión del informe de práctica (B-033.3), alineado con `PracticeSessionBlock`. */
export interface PracticeReportSession {
  session_id: string;
  piece_id: string;
  piece_title: string | null;
  tempo: number | null;
  status: string;
  control: string;
  mode: string;
  hand: string;
  created_at: string | null;
  first_signal_at: string | null;
  last_signal_at: string | null;
  practiced_s: number | null;
  signal_count: number;
}

/** Agregado por compás del informe: conteos por outcome y orden de llegada (B-033.3). */
export interface PracticeReportMeasure {
  measure: number | null;
  counts: Record<string, number>;
  arrival: number[];
  last_outcome_by_gate: Record<string, string>;
}

/** Una intervención del agente grabada en `agent_decisions` (B-033.3). */
export interface PracticeReportDecision {
  id: number;
  measure: number | null;
  action: string;
  params: Record<string, unknown>;
  reason: string;
  provider: string;
  baseline_signal_id: number | null;
  created_at: string | null;
}

/** Señal cruda del modo espera truncada, alineada con `PracticeSignalItem` (B-033.3). */
export interface PracticeReportSignal {
  id: number;
  gate: string;
  measure: number | null;
  outcome: string;
  wait_ms: number;
  hand: string;
  created_at: string | null;
}

/** Un compás a mejorar del resumen, alineado con `PracticeWorstMeasure` (B-033.4). */
export interface PracticeSummaryWorstMeasure {
  measure: number | null;
  counts: Record<string, number>;
  attempts: number;
  hit_ratio: number;
}

/** El fallo dominante del resumen, alineado con `PracticeDominantFailure` (B-033.4). */
export interface PracticeSummaryDominantFailure {
  outcome: string;
  count: number;
  gate: string | null;
}

/** Intervenciones del agente agregadas, alineado con `PracticeInterventionsSummary` (B-033.4). */
export interface PracticeSummaryInterventions {
  count: number;
  by_action: Record<string, number>;
  by_reason: Record<string, number>;
}

/** Lo clave de la evaluación compacta citado en el resumen (B-032.3 vía B-033.4). */
export interface PracticeSummaryEvaluation {
  score_total: number | null;
  error_type: string | null;
  received_ratio: number | null;
}

/** Destacados deterministas del informe, alineado con `PracticeSummary` (B-033.4). */
export interface PracticeSummary {
  signals: number;
  active_measures: number;
  distinct_gates: number;
  practiced_s: number | null;
  outcomes: Record<string, number>;
  hit_ratio: number | null;
  worst_measures: PracticeSummaryWorstMeasure[];
  dominant_failure: PracticeSummaryDominantFailure | null;
  interventions: PracticeSummaryInterventions;
  evaluation: PracticeSummaryEvaluation | null;
}

/** Informe consolidado de la sesión (B-033.3), alineado con `PracticeReportResponse`. */
export interface PracticeReport {
  session: PracticeReportSession;
  by_measure: PracticeReportMeasure[];
  agent_decisions: PracticeReportDecision[];
  summary: PracticeSummary;
  /** B-033.8: la cola de la ejecución de la pasada informada. */
  execution: {
    run: number;
    last_gate_reached: string | null;
    last_measure_reached: number | null;
    duration_audio_s: number | null;
    signals_emitted_vs_persisted: {
      received: number;
      persisted: number;
      lost: number;
    } | null;
  };
  /** B-033.8: resumen comprimido de cada pasada de la sesión (una entrada por run). */
  runs: Array<{
    run: number;
    signal_count: number;
    outcomes: Record<string, number>;
    hit_ratio: number | null;
    first_signal_at: string | null;
    last_signal_at: string | null;
  }>;
  signals: {
    total: number;
    returned: number;
    truncated: boolean;
    items: PracticeReportSignal[];
  };
  evaluation: Record<string, unknown> | null;
  generated_at: string;
}

/**
 * Lee el informe consolidado de la sesión en GET /api/v1/sessions/{id}/practice-report
 * (B-033.3). `limit` trunca solo las señales crudas (`signals.items`); una
 * sesión inexistente responde 404 con `ApiError.code === "session_not_found"`.
 */
export async function getPracticeReport(
  sessionId: string,
  limit?: number,
): Promise<PracticeReport> {
  const query = limit === undefined ? "" : `?limit=${limit}`;
  return request<PracticeReport>(
    `/api/v1/sessions/${encodeURIComponent(sessionId)}/practice-report${query}`,
  );
}

/**
 * Cambia el modo de práctica de la sesión en PATCH /api/v1/sessions/{id}
 * (B-032.4). Es estado, no un evento: el backend lo persiste y lo difunde por
 * el WebSocket. Un modo o una mano inválidos se rechazan con `invalid_mode` o
 * `invalid_hand`.
 */
export async function updateSessionPracticeMode(
  sessionId: string,
  change: PracticeModeChange,
): Promise<SessionState> {
  return request<SessionState>(`/api/v1/sessions/${encodeURIComponent(sessionId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(change),
  });
}

/**
 * Acción propuesta por el agente, alineada con `ActionResponse` (B-012.4/B-012.6).
 * `provider` dice quién la propuso (`deterministic`, `mock`, `groq`…) y
 * `used_fallback` si hubo que caer en las reglas deterministas porque el LLM
 * falló o propuso algo fuera de límites.
 */
export interface AgentStepResponse {
  action: string;
  status: string;
  provider: string;
  reason: string;
  used_fallback: boolean;
}

/**
 * Pide el siguiente paso del agente en POST /api/v1/sessions/{id}/agent-step (B-012.6).
 * El backend decide con el proveedor de `LLM_PROVIDER` y valida la propuesta:
 * la respuesta es siempre una acción de la lista blanca.
 */
export async function runAgentStep(sessionId: string): Promise<AgentStepResponse> {
  return request<AgentStepResponse>(
    `/api/v1/sessions/${encodeURIComponent(sessionId)}/agent-step`,
    { method: "POST" },
  );
}

/** Acción ya validada y ejecutada por el backend, alineada con `ActionResponse`. */
export interface AgentActionResponse {
  action: string;
  status: string;
}

/**
 * Ejecuta una acción del agente en la sesión (POST /sessions/{id}/actions).
 * La usa el front para degradar el acompañamiento a demostración cuando el
 * WebSocket no es lo bastante rápido (B-012.7): la decisión sigue siendo del
 * backend, que valida la acción y la difunde por el socket.
 */
export async function executeAgentAction(
  sessionId: string,
  action: string,
  params: Record<string, unknown> = {},
): Promise<AgentActionResponse> {
  return request<AgentActionResponse>(
    `/api/v1/sessions/${encodeURIComponent(sessionId)}/actions`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, params }),
    },
  );
}

// ---------------------------------------------------------------------------
// Chat del agente (B-012.8)
// ---------------------------------------------------------------------------

/**
 * Una función invocada por el modelo, alineada con ToolCallResult de Pydantic.
 * `rejected` es true cuando el registro la rechazó por estar fuera de la lista
 * blanca; en ese caso no se ejecutó nada.
 */
export interface AgentToolCall {
  name: string;
  arguments: Record<string, unknown>;
  rejected?: boolean;
}

/**
 * Orden que el navegador debe ejecutar tras un turno del agente, alineada con
 * ToolCallResult. El backend nunca la ejecuta: solo devuelve la intención
 * (reproducir, pausar, abrir práctica…), porque el transporte vive aquí.
 */
export interface AgentClientAction {
  name: string;
  arguments: Record<string, unknown>;
}

/** Contexto opcional que el front cuenta al agente: dónde está el usuario. */
export interface AgentChatContext {
  page?: string;
  piece_id?: string | null;
  session_id?: string | null;
  transport?: string | null;
}

/** Petición a POST /api/v1/agent/chat, alineada con ChatMessageRequest. */
export interface AgentChatRequest {
  message: string;
  chat_id?: string | null;
  context?: AgentChatContext | null;
  /** B-033.4: turno que no se graba en la memoria de la conversación. */
  ephemeral?: boolean;
  /**
   * B-033.4 revisión (2026-11-09): presupuesto de la respuesta; el backend lo
   * acota al techo (`llm_max_tokens_techo`). La interpretación pide más que el
   * default del proveedor (400): su ventana es grande.
   */
  max_tokens?: number;
}

/** Respuesta de POST /api/v1/agent/chat, alineada con ChatMessageResponse. */
export interface AgentChatResponse {
  chat_id: string;
  reply: string;
  provider: string;
  used_fallback: boolean;
  client_action: AgentClientAction | null;
  used_tools: AgentToolCall[];
}

/**
 * Envía un mensaje al chat del agente en POST /api/v1/agent/chat (B-012.8).
 * El backend valida contra la lista blanca, ejecuta las funciones de servidor
 * y devuelve `client_action` cuando la orden es del navegador.
 */
export async function sendAgentMessage(
  payload: AgentChatRequest,
  accessToken?: string,
): Promise<AgentChatResponse> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  return request<AgentChatResponse>("/api/v1/agent/chat", {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
}
