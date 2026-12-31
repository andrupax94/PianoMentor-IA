# description: Tests de la simbología por pieza (migración 0019): default por canción persistido en pieces.symbols al pedir /score (p45 densa oculta silencios; p01 todo visible), GET /pieces/{id}/symbols, PUT solo administrador (401 sin token, 403 otra cuenta, 200 admin, claves inválidas 400) y persistencia independiente por pieza.
# context: La configuración vive en SQLite; el endpoint PUT queda listo para el menú de administración futuro. Corpus real bajo data/midi con caché de partituras en tmp.

from __future__ import annotations

import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from piano_mentor.auth import create_pm_token
from piano_mentor.catalog import load_catalog
from piano_mentor.config import settings
from piano_mentor.database import connect, get_piece, open_db, upsert_user
from piano_mentor.main import app
from piano_mentor.score_symbols import default_hidden_symbols

client = TestClient(app)

REPO_ROOT = Path(__file__).parent.parent.parent
CATALOG_FILE = REPO_ROOT / "data" / "midi" / "catalog.json"
ADMIN_EMAIL = "palenciadj94@gmail.com"
OTHER_EMAIL = "otro@gmail.com"


@pytest.fixture(autouse=True)
def _auth_secret(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "auth_secret", "secreto-de-prueba-0123456789abcdef")


def _load_corpus(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    monkeypatch.setattr(settings, "midi_storage_path", str(REPO_ROOT / "data" / "midi"))
    monkeypatch.setattr(settings, "score_cache_path", str(tmp_path / "scores"))
    load_catalog(CATALOG_FILE)


def _token_for(email: str, sub: str, role: str = "user") -> str:
    with open_db() as conn:
        upsert_user(
            conn,
            {"google_sub": sub, "email": email, "name": "Cuenta de prueba", "picture": None},
        )
        conn.execute("UPDATE users SET role = ? WHERE google_sub = ?", (role, sub))
        conn.commit()
    return create_pm_token(sub)


def _auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _stored_symbols(piece_id: str) -> str | None:
    conn = connect(settings.database_url)
    try:
        row = get_piece(conn, piece_id)
        return row["symbols"] if row is not None else None
    finally:
        conn.close()


class TestPieceSymbolDefaults:
    def test_default_deriva_de_la_densidad_de_silencios(self) -> None:
        sparse = "<score><part>" + "<measure><note><rest/></note></measure>" * 4 + "</part></score>"
        assert default_hidden_symbols(sparse) == []
        dense_measure = "<measure>" + "<note><rest/></note>" * 5 + "</measure>"
        dense = f"<score><part>{dense_measure * 4}</part></score>"
        assert default_hidden_symbols(dense) == ["rests"]

    def test_score_persiste_un_default_distinto_por_pieza(
        self, monkeypatch: pytest.MonkeyPatch, tmp_path: Path
    ) -> None:
        _load_corpus(monkeypatch, tmp_path)

        p45 = client.get("/api/v1/pieces/p45/score")
        assert p45.status_code == 200
        assert p45.json()["hidden_symbols"] == ["rests"]
        assert json.loads(_stored_symbols("p45") or "{}") == {"hidden": ["rests"]}

        p01 = client.get("/api/v1/pieces/p01/score")
        assert p01.status_code == 200
        assert p01.json()["hidden_symbols"] == []
        assert json.loads(_stored_symbols("p01") or "{}") == {"hidden": []}

    def test_get_symbols_devuelve_lo_persistido(
        self, monkeypatch: pytest.MonkeyPatch, tmp_path: Path
    ) -> None:
        _load_corpus(monkeypatch, tmp_path)
        client.get("/api/v1/pieces/p45/score")

        response = client.get("/api/v1/pieces/p45/symbols")
        assert response.status_code == 200
        assert response.json() == {"piece_id": "p45", "hidden_symbols": ["rests"]}

    def test_unknown_piece_404(self, monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
        _load_corpus(monkeypatch, tmp_path)
        assert client.get("/api/v1/pieces/no-existe/symbols").status_code == 404


class TestPieceSymbolsAdmin:
    def test_solo_el_administrador_puede_modificar(
        self, monkeypatch: pytest.MonkeyPatch, tmp_path: Path
    ) -> None:
        _load_corpus(monkeypatch, tmp_path)
        payload = {"hidden_symbols": ["rests", "accid"]}

        assert client.put("/api/v1/pieces/p45/symbols", json=payload).status_code == 401

        rival = _auth(_token_for(OTHER_EMAIL, "sub-otro"))
        forbidden = client.put("/api/v1/pieces/p45/symbols", json=payload, headers=rival)
        assert forbidden.status_code == 403
        assert forbidden.json()["detail"]["code"] == "auth_forbidden"

        admin = _auth(_token_for(ADMIN_EMAIL, "sub-admin", role="admin"))
        changed = client.put("/api/v1/pieces/p45/symbols", json=payload, headers=admin)
        assert changed.status_code == 200
        assert changed.json() == {"piece_id": "p45", "hidden_symbols": ["rests", "accid"]}

        assert client.get("/api/v1/pieces/p45/symbols").json()["hidden_symbols"] == ["rests", "accid"]
        assert json.loads(_stored_symbols("p45") or "{}") == {"hidden": ["rests", "accid"]}
        # La configuración de otra pieza no se toca.
        assert client.get("/api/v1/pieces/p01/symbols").json()["hidden_symbols"] == []

    def test_claves_invalidas_400_y_duplicados_normalizados(
        self, monkeypatch: pytest.MonkeyPatch, tmp_path: Path
    ) -> None:
        _load_corpus(monkeypatch, tmp_path)
        admin = _auth(_token_for(ADMIN_EMAIL, "sub-admin", role="admin"))

        bad = client.put(
            "/api/v1/pieces/p45/symbols",
            json={"hidden_symbols": ["rests", "inventado"]},
            headers=admin,
        )
        assert bad.status_code == 400
        assert bad.json()["detail"]["code"] == "invalid_symbols"

        good = client.put(
            "/api/v1/pieces/p45/symbols",
            json={"hidden_symbols": ["accid", "rests", "rests"]},
            headers=admin,
        )
        assert good.status_code == 200
        assert good.json()["hidden_symbols"] == ["rests", "accid"]
