# description: Tests herméticos de identidad: /auth/session (sin header, malformado, token expirado, aud distinto, sin client id, registro y re-registro) y owner_id en POST /pieces.
# context: U-005; clave RSA de juguete y JWKS falsos, la suite nunca toca la red.

# por otro que responde con una clave RSA generada en el propio test. Se cubren
# el endpoint /auth/session, el header en nombre-only y el owner_id de la subida.

"""Tests de identidad con Google (U-005)."""

from __future__ import annotations

import re
import time
from pathlib import Path

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient

from piano_mentor import auth
from piano_mentor.config import settings
from piano_mentor.database import connect, init_db, new_user_google, upsert_manual_user
from piano_mentor.main import app
from piano_mentor.passwords import hash_password

client = TestClient(app)

FIXTURES_DIR = Path(__file__).parent / "fixtures" / "midi"
VALID_FIXTURE = FIXTURES_DIR / "test_scale.mid"

# Clave RSA de juguete para signar los tokens del test. El JWKS real de
# Google no se toca: el stub de abajo devuelve esta clave pública.
PRIVATE_KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)
PUBLIC_KEY = PRIVATE_KEY.public_key()

GOOGLE_AUD = "test-google-client-id"
GOOGLE_SUB = "google-sub-123"


class _StubSigningKey:
    def __init__(self, key: object) -> None:
        self.key = key


class _StubJwksClient:
    """Mismo contrato que jwt.PyJWKClient, sin red."""

    def __init__(self, key: object) -> None:
        self._key = key

    def get_signing_key_from_jwt(self, token: str) -> _StubSigningKey:
        return _StubSigningKey(self._key)


@pytest.fixture(autouse=True)
def fake_jwks(monkeypatch: pytest.MonkeyPatch):
    """JWKS falsos, Client ID de prueba y secreto del token propio."""
    monkeypatch.setattr(auth, "_jwks_client", lambda cache_keys=True: _StubJwksClient(PUBLIC_KEY))
    monkeypatch.setattr(settings, "google_client_id", GOOGLE_AUD)
    monkeypatch.setattr(settings, "auth_secret", "test-auth-secret-0123456789abcdef-generada")


def _id_token(**extra: object) -> str:
    """Signa un id_token de Google con las claims mínimas de la práctica."""
    now = int(time.time())
    claims: dict[str, object] = {
        "iss": "https://accounts.google.com",
        "aud": GOOGLE_AUD,
        "sub": GOOGLE_SUB,
        "email": "practica@gmail.com",
        "name": "Práctica de Piano",
        "picture": "https://lh3.googleusercontent.com/avatar.png",
        "iat": now,
        "exp": now + 300,
    }
    claims.update(extra)
    return jwt.encode(claims, PRIVATE_KEY, algorithm="RS256")


def _auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _users() -> list:
    conn = connect(settings.database_url)
    try:
        init_db(conn)
        return conn.execute("SELECT * FROM users ORDER BY id").fetchall()
    finally:
        conn.close()


def _row(piece_id):
    conn = connect(settings.database_url)
    try:
        init_db(conn)
        return conn.execute("SELECT * FROM pieces WHERE id = ?", (piece_id,)).fetchone()
    finally:
        conn.close()


# --------------------------- POST /auth/session -----------------------------


def test_auth_session_rechaza_sin_header() -> None:
    response = client.post("/api/v1/auth/session")
    assert response.status_code == 401
    assert response.json()["detail"]["code"] == "auth_missing_header"


def test_auth_session_rechaza_header_malformado() -> None:
    for header in ["Token abc", "Bearer", "Bearer  "]:
        response = client.post("/api/v1/auth/session", headers={"Authorization": header})
        assert response.status_code == 401
        assert response.json()["detail"]["code"] == "auth_invalid_header"


def test_auth_session_rechaza_token_expirado() -> None:
    now = int(time.time())
    token = _id_token(iat=now - 1000, exp=now - 500)
    response = client.post("/api/v1/auth/session", headers=_auth(token))
    assert response.status_code == 401
    assert response.json()["detail"]["code"] == "auth_invalid_token"


def test_auth_session_rechaza_aud_distinto() -> None:
    token = _id_token(aud="otro-cliente")
    response = client.post("/api/v1/auth/session", headers=_auth(token))
    assert response.status_code == 401
    assert response.json()["detail"]["code"] == "auth_invalid_token"


def test_auth_session_rechaza_sin_google_client_id(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "google_client_id", "")
    response = client.post(
        "/api/v1/auth/session", headers=_auth(_id_token())
    )
    assert response.status_code == 401
    assert response.json()["detail"]["code"] == "auth_not_configured"


def test_auth_session_registra_usuario() -> None:
    response = client.post("/api/v1/auth/session", headers=_auth(_id_token()))

    assert response.status_code == 200
    user = response.json()["user"]
    assert user["id"] == GOOGLE_SUB
    assert user["email"] == "practica@gmail.com"
    assert user["name"] == "Práctica de Piano"
    assert user["picture"].startswith("https://lh3")

    rows = _users()
    assert len(rows) == 1
    assert rows[0]["google_sub"] == GOOGLE_SUB
    assert rows[0]["id"] and rows[0]["id"] > 0  # PK interna aparte del sub


def test_auth_session_reregistro_actualiza_sin_duplicar() -> None:
    client.post("/api/v1/auth/session", headers=_auth(_id_token()))
    refreshed = _id_token(name="Nombre actualizado")
    response = client.post("/api/v1/auth/session", headers=_auth(refreshed))

    assert response.status_code == 200
    rows = _users()
    assert len(rows) == 1
    assert rows[0]["name"] == "Nombre actualizado"


# ---------------------------- owner_id en /pieces ---------------------------


def test_upload_con_id_token_asocia_owner() -> None:
    response = client.post(
        "/api/v1/pieces",
        headers=_auth(_id_token()),
        files={"file": ("practica.mid", VALID_FIXTURE.read_bytes(), "audio/midi")},
    )
    assert response.status_code == 200
    piece_id = response.json()["id"]
    row = _row(piece_id)
    assert row["owner_id"] == GOOGLE_SUB
    assert row["source"] == "upload"


def test_upload_sin_header_queda_anonimo() -> None:
    response = client.post(
        "/api/v1/pieces",
        files={"file": ("practica.mid", VALID_FIXTURE.read_bytes(), "audio/midi")},
    )
    assert response.status_code == 200
    row = _row(response.json()["id"])
    assert row["owner_id"] is None


def test_upload_con_header_invalido_devuelve_401() -> None:
    response = client.post(
        "/api/v1/pieces",
        headers=_auth(_id_token(exp=int(time.time()) - 100)),
        files={"file": ("practica.mid", VALID_FIXTURE.read_bytes(), "audio/midi")},
    )
    assert response.status_code == 401
    assert response.json()["detail"]["code"] == "auth_invalid_token"


# --------------------------- color de burbuja --------------------------------


def test_registro_asigna_color_y_reregistro_lo_conserva() -> None:
    user = client.post("/api/v1/auth/session", headers=_auth(_id_token())).json()["user"]
    color_re = re.compile("^#[0-9a-f]{6}$")
    assert color_re.match(user["bubble_color"]) is not None

    client.post("/api/v1/auth/session", headers=_auth(_id_token(name="Cambio")))
    row = _users()[0]
    assert row["bubble_color"] == user["bubble_color"]

    # Solo la fila nueva recibe color: el upsert no lo toca después.
    otro = client.post(
        "/api/v1/auth/session", headers=_auth(_id_token(sub="otro-usuario"))
    ).json()["user"]
    # Con 360 matices posibles puede repetir: solo se valida el formato.
    assert color_re.match(otro["bubble_color"]) is not None


# --------------------------- login simple (U-005) ----------------------------


def _manual_user(email: str, password: str, name: str = "Usuario manual") -> None:
    conn = connect(settings.database_url)
    try:
        init_db(conn)
        upsert_manual_user(
            conn,
            {"email": email, "name": name, "password_hash": hash_password(password)},
        )
    finally:
        conn.close()


def _delete_email(email: str) -> None:
    "Limpia la fila antes de crear la de prueba con contraseña."
    conn = connect(settings.database_url)
    try:
        init_db(conn)
        conn.execute("DELETE FROM users WHERE lower(email) = lower(?)", (email,))
        conn.commit()
    finally:
        conn.close()


def test_login_contrasena_correcta_devuelve_usuario_y_token() -> None:
    _delete_email("practica@gmail.com")
    _manual_user("Practica@gmail.com", "152930", name="Admin")
    response = client.post(
        "/api/v1/auth/login",
        # El correo no distingue mayúsculas: el lookup compara en minúsculas.
        json={"email": "practica@gmail.com", "password": "152930"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["user"]["email"].lower() == "practica@gmail.com"
    assert data["user"]["name"] == "Admin"
    assert re.match("^#[0-9a-f]{6}$", data["user"]["bubble_color"])
    assert len(data["access_token"].split(".")) == 3  # JWT de tres segmentos


def test_login_token_propio_pasa_por_auth_session() -> None:
    _delete_email("practica@gmail.com")
    _manual_user("practica@gmail.com", "152930", name="Admin")
    token = client.post(
        "/api/v1/auth/login",
        json={"email": "practica@gmail.com", "password": "152930"},
    ).json()["access_token"]

    session = client.post("/api/v1/auth/session", headers=_auth(token))
    assert session.status_code == 200
    assert session.json()["user"]["name"] == "Admin"


def test_login_token_propio_falsificado_devuelve_401() -> None:
    _manual_user("practica@gmail.com", "152930")
    forged = jwt.encode(
        {"iss": "piano-mentor", "sub": "manual:practica@gmail.com", "exp": int(time.time()) + 100},
        "otra-clave-larga-1234567890abcdef-que-no-es-la-del-test",
        algorithm="HS256",
    )
    response = client.post("/api/v1/auth/session", headers=_auth(forged))
    assert response.status_code == 401
    assert response.json()["detail"]["code"] == "auth_invalid_token"


def test_login_contrasena_erronea_da_el_mensaje_tipico() -> None:
    _delete_email("practica@gmail.com")
    _manual_user("practica@gmail.com", "152930", name="Admin")
    response = client.post(
        "/api/v1/auth/login", json={"email": "practica@gmail.com", "password": "000000"}
    )
    assert response.status_code == 401
    assert response.json()["detail"] == {
        "code": "auth_invalid_credentials",
        "message": "No existe esta combinación de usuario y contraseña.",
    }


def test_login_correo_desconocido_mismo_mensaje() -> None:
    response = client.post(
        "/api/v1/auth/login", json={"email": "nadie@gmail.com", "password": "152930"}
    )
    assert response.status_code == 401
    assert response.json()["detail"]["code"] == "auth_invalid_credentials"


def test_login_usuario_de_google_sin_contrasena_mismo_mensaje() -> None:
    _delete_email("practica@gmail.com")
    # Cuenta creada por vía Google (upsert con id_token): sin password_hash.
    client.post("/api/v1/auth/session", headers=_auth(_id_token()))
    response = client.post(
        "/api/v1/auth/login", json={"email": "practica@gmail.com", "password": "152930"}
    )
    assert response.status_code == 401
    assert response.json()["detail"]["code"] == "auth_invalid_credentials"


def test_google_login_vincula_cuenta_existente_por_correo() -> None:
    _delete_email("practica@gmail.com")
    _manual_user("practica@gmail.com", "152930", name="Admin")
    color = _users()[0]["bubble_color"]

    # El mismo correo llega por Google con un sub distinto: se vincula.
    session = client.post("/api/v1/auth/session", headers=_auth(_id_token()))
    rows = _users()

    assert session.status_code == 200
    assert len(rows) == 1
    assert rows[0]["google_sub"] == GOOGLE_SUB
    assert rows[0]["bubble_color"] == color  # el color de la fila original
    assert rows[0]["password_hash"]  # y la contraseña sigue ahí

    # La contraseña del grupo vinculado sigue funcionando en el login.
    login = client.post(
        "/api/v1/auth/login", json={"email": "practica@gmail.com", "password": "152930"}
    )
    assert login.status_code == 200
    assert login.json()["user"]["id"] == GOOGLE_SUB


# --------------------------------- autologin ---------------------------------


def test_autologin_devuelve_la_cuenta_admin() -> None:
    _delete_email("admin@pianomentor.local")
    _manual_user("admin@pianomentor.local", "152930", name="Admin")
    _autologin_settings("admin@pianomentor.local", enabled=True)
    response = client.post("/api/v1/auth/login", json={"autologin": True})

    assert response.status_code == 200
    data = response.json()
    assert data["user"]["email"] == "admin@pianomentor.local"
    assert data["user"]["name"] == "Admin"


def test_autologin_inactivo_o_produccion_no_entra(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    _delete_email("admin@pianomentor.local")
    _manual_user("admin@pianomentor.local", "152930", name="Admin")
    monkeypatch.setattr(settings, "admin_email", "admin@pianomentor.local")

    # AUTOLOGIN=false (valor del .env por defecto): ni aunque el front lo pida.
    monkeypatch.setattr(settings, "autologin", False)
    off = client.post("/api/v1/auth/login", json={"autologin": True})
    assert off.status_code == 401
    assert off.json()["detail"] == {
        "code": "auth_invalid_credentials",
        "message": "No existe esta combinación de usuario y contraseña.",
    }

    # Con AUTOLOGIN=true pero environment=production (despliegue real): tampoco.
    monkeypatch.setattr(settings, "autologin", True)
    monkeypatch.setattr(settings, "environment", "production")
    prod = client.post("/api/v1/auth/login", json={"autologin": True})
    assert prod.status_code == 401


def _autologin_settings(admin_email: str, *, enabled: bool) -> None:
    """Fija las settings de autologin para un test concreto (sin fixture global)."""
    settings.autologin = enabled
    settings.admin_email = admin_email
    settings.environment = "development"


# ------------------------- perfil y contraseña (U-009.4) --------------------


def test_patch_me_profile_guarda_nombre_y_color() -> None:
    _delete_email("perfil@ejemplo.com")
    _manual_user("perfil@ejemplo.com", "152930", name="Antes")
    token = client.post(
        "/api/v1/auth/login",
        json={"email": "perfil@ejemplo.com", "password": "152930"},
    ).json()["access_token"]

    response = client.patch(
        "/api/v1/me/profile",
        headers=_auth(token),
        json={"name": "  Después  ", "bubble_color": "#A4D1FD"},
    )

    assert response.status_code == 200
    user = response.json()["user"]
    assert user["name"] == "Después"
    assert user["bubble_color"] == "#a4d1fd"
    row = client.post(
        "/api/v1/auth/session", headers=_auth(token)
    ).json()["user"]
    assert row["name"] == "Después"
    assert row["bubble_color"] == "#a4d1fd"


def test_patch_me_profile_rechaza_color_invalido() -> None:
    _delete_email("perfil@ejemplo.com")
    _manual_user("perfil@ejemplo.com", "152930")
    token = client.post(
        "/api/v1/auth/login",
        json={"email": "perfil@ejemplo.com", "password": "152930"},
    ).json()["access_token"]

    response = client.patch(
        "/api/v1/me/profile",
        headers=_auth(token),
        json={"bubble_color": "azul"},
    )

    assert response.status_code == 422


def test_me_password_crea_contrasena_en_cuenta_de_google() -> None:
    _delete_email("googlepass@ejemplo.com")
    conn = connect(settings.database_url)
    try:
        init_db(conn)
        new_user_google(conn, "google-pass-sub", "googlepass@ejemplo.com", "Google", None)
    finally:
        conn.close()
    token = auth.create_pm_token("google-pass-sub")

    session = client.post("/api/v1/auth/session", headers=_auth(token))
    assert session.json()["user"]["has_password"] is False
    assert session.json()["user"]["google_linked"] is True

    created = client.post(
        "/api/v1/me/password",
        headers=_auth(token),
        json={"new_password": "segura123"},
    )
    assert created.status_code == 200
    assert created.json()["user"]["has_password"] is True

    login = client.post(
        "/api/v1/auth/login",
        json={"email": "googlepass@ejemplo.com", "password": "segura123"},
    )
    assert login.status_code == 200


def test_me_password_cambia_exigiendo_la_actual() -> None:
    _delete_email("cambio@ejemplo.com")
    _manual_user("cambio@ejemplo.com", "152930")
    token = client.post(
        "/api/v1/auth/login",
        json={"email": "cambio@ejemplo.com", "password": "152930"},
    ).json()["access_token"]

    weak = client.post(
        "/api/v1/me/password",
        headers=_auth(token),
        json={"current_password": "152930", "new_password": "corta"},
    )
    assert weak.status_code == 422
    assert weak.json()["detail"]["code"] == "auth_weak_password"

    wrong = client.post(
        "/api/v1/me/password",
        headers=_auth(token),
        json={"current_password": "incorrecta", "new_password": "nueva1234"},
    )
    assert wrong.status_code == 400
    assert wrong.json()["detail"]["code"] == "auth_invalid_current_password"

    changed = client.post(
        "/api/v1/me/password",
        headers=_auth(token),
        json={"current_password": "152930", "new_password": "nueva1234"},
    )
    assert changed.status_code == 200
    assert changed.json()["user"]["has_password"] is True

    old_login = client.post(
        "/api/v1/auth/login",
        json={"email": "cambio@ejemplo.com", "password": "152930"},
    )
    assert old_login.status_code == 401
    new_login = client.post(
        "/api/v1/auth/login",
        json={"email": "cambio@ejemplo.com", "password": "nueva1234"},
    )
    assert new_login.status_code == 200


def test_me_password_rechaza_sin_sesion() -> None:
    response = client.post("/api/v1/me/password", json={"new_password": "segura123"})
    assert response.status_code == 401
    assert response.json()["detail"]["code"] == "auth_missing_header"


# ------------------------- perfil musical (U-009.4) -------------------------


def _login_manual(email: str, name: str = "Perfil") -> str:
    _delete_email(email)
    _manual_user(email, "152930", name=name)
    response = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "152930"},
    )
    assert response.status_code == 200
    return response.json()["access_token"]


def test_get_music_profile_devuelve_defaults() -> None:
    token = _login_manual("musica-default@ejemplo.com")

    response = client.get("/api/v1/me/music-profile", headers=_auth(token))

    assert response.status_code == 200
    assert response.json() == {
        "level": None,
        "genres": [],
        "default_hand": "both",
        "weekly_goal_minutes": 90,
    }


def test_get_music_profile_lee_nivel_y_generos_del_registro() -> None:
    token = _login_manual("musica-registro@ejemplo.com")
    conn = connect(settings.database_url)
    try:
        init_db(conn)
        conn.execute(
            "UPDATE users SET level = ?, genres = ? WHERE lower(email) = lower(?)",
            ("intermediate", '["Jazz", "Rock", "Jazz"]', "musica-registro@ejemplo.com"),
        )
        conn.commit()
    finally:
        conn.close()

    response = client.get("/api/v1/me/music-profile", headers=_auth(token))

    assert response.status_code == 200
    assert response.json()["level"] == "intermediate"
    assert response.json()["genres"] == ["Jazz", "Rock"]


def test_patch_music_profile_persiste_generos_mano_y_objetivo() -> None:
    token = _login_manual("musica-guarda@ejemplo.com")

    response = client.patch(
        "/api/v1/me/music-profile",
        headers=_auth(token),
        json={
            "genres": ["Clásica", "Jazz", "Clásica"],
            "default_hand": "left",
            "weekly_goal_minutes": 180,
        },
    )

    assert response.status_code == 200
    assert response.json()["genres"] == ["Clásica", "Jazz"]
    assert response.json()["default_hand"] == "left"
    assert response.json()["weekly_goal_minutes"] == 180

    reread = client.get("/api/v1/me/music-profile", headers=_auth(token))
    assert reread.status_code == 200
    assert reread.json()["genres"] == ["Clásica", "Jazz"]
    assert reread.json()["default_hand"] == "left"
    assert reread.json()["weekly_goal_minutes"] == 180


def test_patch_music_profile_permite_vaciar_generos() -> None:
    token = _login_manual("musica-vacio@ejemplo.com")
    client.patch(
        "/api/v1/me/music-profile",
        headers=_auth(token),
        json={"genres": ["Pop"]},
    )

    response = client.patch(
        "/api/v1/me/music-profile",
        headers=_auth(token),
        json={"genres": []},
    )

    assert response.status_code == 200
    assert response.json()["genres"] == []


def test_patch_music_profile_valida_genero_y_rango() -> None:
    token = _login_manual("musica-valida@ejemplo.com")

    bad_genre = client.patch(
        "/api/v1/me/music-profile",
        headers=_auth(token),
        json={"genres": ["Reguetón"]},
    )
    assert bad_genre.status_code == 422

    bad_goal = client.patch(
        "/api/v1/me/music-profile",
        headers=_auth(token),
        json={"weekly_goal_minutes": 5},
    )
    assert bad_goal.status_code == 422

    bad_hand = client.patch(
        "/api/v1/me/music-profile",
        headers=_auth(token),
        json={"default_hand": "boca"},
    )
    assert bad_hand.status_code == 422


def test_patch_music_profile_rechaza_cuerpo_vacio() -> None:
    token = _login_manual("musica-vacio-patch@ejemplo.com")

    response = client.patch("/api/v1/me/music-profile", headers=_auth(token), json={})

    assert response.status_code == 422
    assert response.json()["detail"]["code"] == "music_profile_update_empty"


def test_music_profile_rechaza_sin_sesion() -> None:
    response = client.get("/api/v1/me/music-profile")
    assert response.status_code == 401
    assert response.json()["detail"]["code"] == "auth_missing_header"


# ------------------------- preferencias de práctica (U-009.5) -------------------------


def test_get_practice_preferences_devuelve_defaults() -> None:
    token = _login_manual("practica-default@ejemplo.com")

    response = client.get("/api/v1/me/practice-preferences", headers=_auth(token))

    assert response.status_code == 200
    assert response.json() == {
        "default_mode": "both_hands",
        "wait_mode": True,
        "initial_speed": 80,
        "metronome_enabled": True,
        "metronome_volume": 70,
        "metronome_accent": True,
        "piano_volume": 70,
        "hand_colors": True,
        "note_names": False,
    }


def test_patch_practice_preferences_persiste_y_conserva_el_resto() -> None:
    token = _login_manual("practica-guarda@ejemplo.com")

    response = client.patch(
        "/api/v1/me/practice-preferences",
        headers=_auth(token),
        json={
            "default_mode": "left",
            "wait_mode": False,
            "initial_speed": 60,
            "piano_volume": 35,
        },
    )

    assert response.status_code == 200
    assert response.json()["default_mode"] == "left"
    assert response.json()["wait_mode"] is False
    assert response.json()["initial_speed"] == 60
    assert response.json()["piano_volume"] == 35
    assert response.json()["metronome_enabled"] is True

    partial = client.patch(
        "/api/v1/me/practice-preferences",
        headers=_auth(token),
        json={"note_names": True},
    )
    assert partial.status_code == 200
    assert partial.json()["note_names"] is True
    assert partial.json()["default_mode"] == "left"
    assert partial.json()["initial_speed"] == 60

    reread = client.get("/api/v1/me/practice-preferences", headers=_auth(token))
    assert reread.status_code == 200
    assert reread.json()["default_mode"] == "left"
    assert reread.json()["wait_mode"] is False
    assert reread.json()["initial_speed"] == 60
    assert reread.json()["piano_volume"] == 35
    assert reread.json()["note_names"] is True


def test_patch_practice_preferences_valida_modo_y_rangos() -> None:
    token = _login_manual("practica-valida@ejemplo.com")

    bad_mode = client.patch(
        "/api/v1/me/practice-preferences",
        headers=_auth(token),
        json={"default_mode": "boca"},
    )
    assert bad_mode.status_code == 422

    bad_speed = client.patch(
        "/api/v1/me/practice-preferences",
        headers=_auth(token),
        json={"initial_speed": 20},
    )
    assert bad_speed.status_code == 422

    bad_volume = client.patch(
        "/api/v1/me/practice-preferences",
        headers=_auth(token),
        json={"piano_volume": 150},
    )
    assert bad_volume.status_code == 422


def test_patch_practice_preferences_rechaza_cuerpo_vacio() -> None:
    token = _login_manual("practica-vacio@ejemplo.com")

    response = client.patch(
        "/api/v1/me/practice-preferences", headers=_auth(token), json={}
    )

    assert response.status_code == 422
    assert response.json()["detail"]["code"] == "practice_preferences_update_empty"


def test_practice_preferences_rechaza_sin_sesion() -> None:
    response = client.get("/api/v1/me/practice-preferences")
    assert response.status_code == 401
    assert response.json()["detail"]["code"] == "auth_missing_header"
