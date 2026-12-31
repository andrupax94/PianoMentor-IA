# description: Tests de U-009.3: migración 0022 (rol sobre base existente), GET/PATCH/PUT /me con defaults y validación, rol admin en AuthUser y promoción de ADMIN_EMAIL.
# context: Identidad manual con contraseña para aislar de Google; base temporal por test (conftest).

from __future__ import annotations

import json

import pytest
from fastapi.testclient import TestClient

from piano_mentor.config import settings
from piano_mentor.database import (
    MIGRATIONS_DIR,
    connect,
    find_user_by_google_sub,
    init_db,
    open_db,
    upsert_manual_user,
)
from piano_mentor.main import app
from piano_mentor.passwords import hash_password

client = TestClient(app)


@pytest.fixture(autouse=True)
def _auth_secret(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "auth_secret", "secreto-de-prueba-0123456789abcdef")


def _auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _login(email: str, name: str = "Ajustes") -> str:
    with open_db() as conn:
        upsert_manual_user(
            conn,
            {
                "email": email,
                "name": name,
                "password_hash": hash_password("152930"),
            },
        )
    response = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "152930"},
    )
    assert response.status_code == 200
    return response.json()["access_token"]


def test_migracion_0022_se_aplica_sobre_base_existente_sin_perder_datos() -> None:
    conn = connect(settings.database_url)
    try:
        conn.execute(
            "CREATE TABLE IF NOT EXISTS schema_migrations ("
            " version TEXT PRIMARY KEY,"
            " applied_at TEXT NOT NULL DEFAULT (datetime('now'))"
            ")"
        )
        for script in sorted(MIGRATIONS_DIR.glob("*.sql")):
            if script.stem == "0022_add_user_role":
                continue
            conn.executescript(script.read_text(encoding="utf-8"))
            conn.execute(
                "INSERT INTO schema_migrations (version) VALUES (?)", (script.stem,)
            )
        conn.execute(
            "INSERT INTO users (google_sub, email, name, email_verified, bubble_color, "
            "level, genres, default_hand, weekly_goal_minutes, preferences) "
            "VALUES (?, ?, ?, 1, '#f5a623', 'basic', ?, 'left', 180, ?)",
            (
                "manual:mantener@ejemplo.com",
                "mantener@ejemplo.com",
                "Mantener",
                json.dumps(["Jazz"]),
                json.dumps({"practice": {"wait_mode": False}}),
            ),
        )
        conn.execute(
            "INSERT INTO users (google_sub, email, name, email_verified) "
            "VALUES (?, ?, ?, 1)",
            (
                "manual:palenciadj94@gmail.com",
                "palenciadj94@gmail.com",
                "Admin histórico",
            ),
        )
        conn.commit()

        applied = init_db(conn)

        assert "0022_add_user_role" in applied
        row = find_user_by_google_sub(conn, "manual:mantener@ejemplo.com")
        assert row is not None
        assert row["role"] == "user"
        assert row["name"] == "Mantener"
        assert row["level"] == "basic"
        assert row["default_hand"] == "left"
        assert row["weekly_goal_minutes"] == 180
        assert json.loads(row["preferences"]) == {"practice": {"wait_mode": False}}

        admin = find_user_by_google_sub(conn, "manual:palenciadj94@gmail.com")
        assert admin is not None
        assert admin["role"] == "admin"
    finally:
        conn.close()


def test_get_me_devuelve_perfil_y_preferencias_con_defaults() -> None:
    token = _login("me-default@ejemplo.com", name="Default")

    response = client.get("/api/v1/me", headers=_auth(token))

    assert response.status_code == 200
    body = response.json()
    assert body["id"] == "manual:me-default@ejemplo.com"
    assert body["email"] == "me-default@ejemplo.com"
    assert body["name"] == "Default"
    assert body["level"] is None
    assert body["genres"] == []
    assert body["role"] == "user"
    assert body["email_verified"] is True
    assert body["preferences"] == {
        "practice": {
            "default_mode": "both_hands",
            "wait_mode": True,
            "initial_speed": 80,
            "metronome_enabled": True,
            "metronome_volume": 70,
            "metronome_accent": True,
            "piano_volume": 70,
            "hand_colors": True,
            "note_names": False,
        },
        "music_profile": {
            "level": None,
            "genres": [],
            "default_hand": "both",
            "weekly_goal_minutes": 90,
        },
    }


def test_get_me_rechaza_sin_sesion() -> None:
    response = client.get("/api/v1/me")
    assert response.status_code == 401
    assert response.json()["detail"]["code"] == "auth_missing_header"


def test_patch_me_actualiza_perfil_y_valida_campos() -> None:
    token = _login("me-patch@ejemplo.com")

    updated = client.patch(
        "/api/v1/me",
        headers=_auth(token),
        json={"name": "  Nuevo  ", "bubble_color": "#A4D1FD"},
    )
    assert updated.status_code == 200
    assert updated.json()["name"] == "Nuevo"
    assert updated.json()["bubble_color"] == "#a4d1fd"
    assert updated.json()["preferences"]["practice"]["default_mode"] == "both_hands"

    empty = client.patch("/api/v1/me", headers=_auth(token), json={})
    assert empty.status_code == 422
    assert empty.json()["detail"]["code"] == "profile_update_empty"

    blank_name = client.patch("/api/v1/me", headers=_auth(token), json={"name": "   "})
    assert blank_name.status_code == 422

    bad_color = client.patch(
        "/api/v1/me", headers=_auth(token), json={"bubble_color": "azul"}
    )
    assert bad_color.status_code == 422


def test_put_me_preferences_guarda_ignora_desconocidas_y_valida_rangos() -> None:
    token = _login("me-prefs@ejemplo.com")

    saved = client.put(
        "/api/v1/me/preferences",
        headers=_auth(token),
        json={
            "clave_desconocida": True,
            "practice": {
                "wait_mode": False,
                "initial_speed": 60,
                "piano_volume": 35,
                "clave_rara": "ignorar",
            },
            "music_profile": {
                "genres": ["Jazz", "Clásica", "Jazz"],
                "default_hand": "left",
                "weekly_goal_minutes": 180,
                "level": "advanced",
                "clave_rara": 1,
            },
        },
    )

    assert saved.status_code == 200
    body = saved.json()
    assert body["practice"]["wait_mode"] is False
    assert body["practice"]["initial_speed"] == 60
    assert body["practice"]["piano_volume"] == 35
    assert body["practice"]["metronome_enabled"] is True
    assert body["music_profile"]["genres"] == ["Jazz", "Clásica"]
    assert body["music_profile"]["default_hand"] == "left"
    assert body["music_profile"]["weekly_goal_minutes"] == 180
    # El nivel es de solo lectura: no lo cambia PUT /me/preferences.
    assert body["music_profile"]["level"] is None

    me = client.get("/api/v1/me", headers=_auth(token))
    assert me.status_code == 200
    assert me.json()["preferences"] == body

    bad_speed = client.put(
        "/api/v1/me/preferences",
        headers=_auth(token),
        json={"practice": {"initial_speed": 20}},
    )
    assert bad_speed.status_code == 422

    bad_mode = client.put(
        "/api/v1/me/preferences",
        headers=_auth(token),
        json={"practice": {"default_mode": "boca"}},
    )
    assert bad_mode.status_code == 422

    bad_goal = client.put(
        "/api/v1/me/preferences",
        headers=_auth(token),
        json={"music_profile": {"weekly_goal_minutes": 5}},
    )
    assert bad_goal.status_code == 422

    empty = client.put(
        "/api/v1/me/preferences",
        headers=_auth(token),
        json={"clave_desconocida": True},
    )
    assert empty.status_code == 422
    assert empty.json()["detail"]["code"] == "preferences_update_empty"


def test_admin_email_configurado_se_promueve_a_admin(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "admin_email", "jefe@ejemplo.com")
    token = _login("jefe@ejemplo.com", name="Jefe")

    me = client.get("/api/v1/me", headers=_auth(token))

    assert me.status_code == 200
    assert me.json()["role"] == "admin"

    login = client.post(
        "/api/v1/auth/login",
        json={"email": "jefe@ejemplo.com", "password": "152930"},
    )
    assert login.status_code == 200
    assert login.json()["user"]["role"] == "admin"
    assert login.json()["user"]["level"] is None


def test_auth_user_expone_rol_y_nivel() -> None:
    token = _login("me-rol@ejemplo.com")
    conn = connect(settings.database_url)
    try:
        init_db(conn)
        conn.execute(
            "UPDATE users SET role = 'admin', level = 'advanced' "
            "WHERE google_sub = 'manual:me-rol@ejemplo.com'"
        )
        conn.commit()
    finally:
        conn.close()
    # El token vale aunque se cambie la fila: _current_user la relee en cada llamada.
    session = client.post("/api/v1/auth/session", headers=_auth(token))
    assert session.status_code == 200
    assert session.json()["user"]["role"] == "admin"
    assert session.json()["user"]["level"] == "advanced"

    me = client.get("/api/v1/me", headers=_auth(token))
    assert me.status_code == 200
    assert me.json()["role"] == "admin"
    assert me.json()["level"] == "advanced"
