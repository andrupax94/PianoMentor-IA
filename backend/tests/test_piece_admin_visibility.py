# description: Piezas de uso personal (p65, visibility "admin"): sin sesión o con cualquier otra cuenta, GET /pieces no la lista y /pieces/{id}, /pieces/{id}/notes y /pieces/{id}/score devuelven 404 piece_not_found; con una cuenta de ADMIN_PIECE_EMAILS responden 200 y las piezas normales siguen públicas.
# context: Restricción de uso personal de Tetris (Korobeiniki); el gate vive en api.py (_can_serve_piece y el filtro de list_pieces) sobre la columna visibility (migracion 0018).

"""Tests del gate de visibilidad de las piezas restringidas del catálogo."""

from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from piano_mentor.api import ADMIN_PIECE_EMAILS
from piano_mentor.auth import create_pm_token
from piano_mentor.catalog import load_catalog
from piano_mentor.config import settings
from piano_mentor.main import app
from piano_mentor.database import open_db, upsert_user

client = TestClient(app)

REPO_ROOT = Path(__file__).parent.parent.parent
CATALOG_FILE = REPO_ROOT / "data" / "midi" / "catalog.json"
RESTRICTED_ID = "p65"
PUBLIC_ID = "p01"

# Cuentas del gate: la admin (ADMIN_EMAIL) y la cuenta personal.
AUTHORISED_EMAIL = "palenciadj94@gmail.com"
OTHER_EMAIL = "vecino@gmail.com"


@pytest.fixture(autouse=True)
def _auth_secret(monkeypatch: pytest.MonkeyPatch) -> None:
    """AUTH_SECRET de prueba para poder firmar el token propio del backend."""
    monkeypatch.setattr(settings, "auth_secret", "secreto-de-prueba-0123456789abcdef")


def _load_corpus(monkeypatch: pytest.MonkeyPatch) -> None:
    """Catálogo y corpus bajo la misma raíz, como en producción."""
    monkeypatch.setattr(settings, "midi_storage_path", str(REPO_ROOT / "data" / "midi"))
    load_catalog(CATALOG_FILE)


def _token_for(email: str, sub: str) -> str:
    """Crea la cuenta (si no existe) y devuelve un token propio válido para ella."""
    with open_db() as conn:
        upsert_user(
            conn,
            {"google_sub": sub, "email": email, "name": "Cuenta de prueba", "picture": None},
        )
    return create_pm_token(sub)


def _auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _grant(piece_id: str, sub: str) -> None:
    """Da la pieza a la biblioteca del usuario, como haría el siembra de U-008.2."""
    with open_db() as conn:
        conn.execute(
            "INSERT OR IGNORE INTO user_piece_library (user_sub, piece_id) VALUES (?, ?)",
            (sub, piece_id),
        )
        conn.commit()


class TestRestrictedPieceListing:
    def test_sin_sesion_no_aparece_en_el_listado(
        self, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        _load_corpus(monkeypatch)

        response = client.get("/api/v1/pieces", params={"source": "corpus"})

        assert response.status_code == 200
        assert RESTRICTED_ID not in {piece["id"] for piece in response.json()}

    def test_con_cuenta_autorizada_si_aparece(
        self, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        _load_corpus(monkeypatch)
        token = _token_for(AUTHORISED_EMAIL, "sub-autorizada")

        response = client.get(
            "/api/v1/pieces",
            params={"source": "corpus"},
            headers=_auth(token),
        )

        assert response.status_code == 200
        assert RESTRICTED_ID in {piece["id"] for piece in response.json()}

    def test_otra_cuenta_con_la_pieza_en_su_biblioteca_sigue_sin_verla(
        self, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        # La biblioteca del usuario (U-008.2) no abre la pieza: el gate manda.
        _load_corpus(monkeypatch)
        token = _token_for(OTHER_EMAIL, "sub-vecina")
        _grant(RESTRICTED_ID, "sub-vecina")

        response = client.get(
            "/api/v1/pieces",
            params={"source": "corpus"},
            headers=_auth(token),
        )

        assert response.status_code == 200
        assert RESTRICTED_ID not in {piece["id"] for piece in response.json()}


class TestRestrictedPieceEndpoints:
    def test_sin_sesion_ficha_notas_y_partitura_devuelven_404(
        self, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        _load_corpus(monkeypatch)

        for path in (
            f"/api/v1/pieces/{RESTRICTED_ID}",
            f"/api/v1/pieces/{RESTRICTED_ID}/notes",
            f"/api/v1/pieces/{RESTRICTED_ID}/score",
        ):
            response = client.get(path)
            assert response.status_code == 404, path
            assert response.json()["detail"]["code"] == "piece_not_found", path

    def test_con_cuenta_autorizada_las_tres_responden_200(
        self, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        _load_corpus(monkeypatch)
        headers = _auth(_token_for(AUTHORISED_EMAIL, "sub-autorizada"))

        ficha = client.get(f"/api/v1/pieces/{RESTRICTED_ID}", headers=headers)
        notas = client.get(f"/api/v1/pieces/{RESTRICTED_ID}/notes", headers=headers)
        partitura = client.get(f"/api/v1/pieces/{RESTRICTED_ID}/score", headers=headers)

        assert ficha.status_code == 200
        assert ficha.json()["id"] == RESTRICTED_ID
        assert notas.status_code == 200
        assert notas.json()["notes_total"] > 0
        assert partitura.status_code == 200
        assert partitura.json()["piece_id"] == RESTRICTED_ID

    def test_otra_cuenta_recibe_404_aunque_pida_las_tres(
        self, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        _load_corpus(monkeypatch)
        headers = _auth(_token_for(OTHER_EMAIL, "sub-vecina"))

        for path in (
            f"/api/v1/pieces/{RESTRICTED_ID}",
            f"/api/v1/pieces/{RESTRICTED_ID}/notes",
            f"/api/v1/pieces/{RESTRICTED_ID}/score",
        ):
            response = client.get(path, headers=headers)
            assert response.status_code == 404, path
            assert response.json()["detail"]["code"] == "piece_not_found", path

    def test_con_token_invalido_no_se_disfraza_de_404(
        self, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        # Igual que GET /pieces: header presente e inválido es 401, no 404.
        _load_corpus(monkeypatch)

        response = client.get(
            f"/api/v1/pieces/{RESTRICTED_ID}",
            headers={"Authorization": "Bearer token-de-mierda"},
        )

        assert response.status_code == 401

    def test_las_piezas_normales_siguen_publicas(
        self, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        _load_corpus(monkeypatch)

        ficha = client.get(f"/api/v1/pieces/{PUBLIC_ID}")
        notas = client.get(f"/api/v1/pieces/{PUBLIC_ID}/notes")

        assert ficha.status_code == 200
        assert notas.status_code == 200


def test_el_gate_conoce_las_cuentas_de_la_restriccion() -> None:
    assert AUTHORISED_EMAIL in ADMIN_PIECE_EMAILS
    assert OTHER_EMAIL not in ADMIN_PIECE_EMAILS
    assert "" not in ADMIN_PIECE_EMAILS
