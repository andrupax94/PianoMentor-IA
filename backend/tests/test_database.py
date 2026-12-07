# description: Conexión SQLite, carga de sqlite-vec, WAL + busy_timeout, esquemas de pieces y de sesiones (sessions y session_events, con sus valores por defecto) e idempotencia de migraciones.
# context: Confianza en la persistencia de metadatos y de sesiones de práctica.

"""Tests de conexión, extensión sqlite-vec y esquemas de piezas y sesiones."""

from __future__ import annotations

import sqlite3

import pytest

from piano_mentor.config import settings
from piano_mentor.database import (
    MIGRATIONS_DIR,
    _database_path,
    connect,
    init_db,
    list_pieces,
    pending_migrations,
)


class TestConnection:
    def test_connect_uses_settings_url(self, tmp_path, monkeypatch) -> None:
        db_file = tmp_path / "settings.db"
        monkeypatch.setattr(settings, "database_url", f"sqlite:///{db_file.as_posix()}")
        conn = connect()
        try:
            assert isinstance(conn, sqlite3.Connection)
            assert db_file.exists()
            assert conn.execute("SELECT 1").fetchone()[0] == 1
        finally:
            conn.close()

    def test_sqlite_vec_extension_loaded(self) -> None:
        conn = connect("sqlite:///:memory:")
        try:
            version = conn.execute("SELECT vec_version()").fetchone()[0]
            assert version.startswith("v")
        finally:
            conn.close()

    def test_rows_returned_as_dict_like(self) -> None:
        conn = connect("sqlite:///:memory:")
        try:
            row = conn.execute("SELECT 1 AS value").fetchone()
            assert row["value"] == 1
        finally:
            conn.close()

    def test_creates_parent_directory(self, tmp_path) -> None:
        db_file = tmp_path / "nested" / "piano.db"
        conn = connect(f"sqlite:///{db_file.as_posix()}")
        try:
            assert db_file.exists()
        finally:
            conn.close()

    def test_rejects_non_sqlite_url(self) -> None:
        with pytest.raises(ValueError, match="DATABASE_URL"):
            _database_path("postgresql://localhost/piano")

    def test_enables_wal_and_busy_timeout(self, tmp_path) -> None:
        """WAL deja leer mientras se escribe y el timeout evita fallos por lock (B-012.1)."""
        conn = connect(f"sqlite:///{(tmp_path / 'wal.db').as_posix()}")
        try:
            assert conn.execute("PRAGMA journal_mode").fetchone()[0].lower() == "wal"
            assert conn.execute("PRAGMA busy_timeout").fetchone()[0] == 3000
        finally:
            conn.close()

    def test_memory_database_still_opens(self) -> None:
        """WAL no aplica en memoria; la conexión debe seguir funcionando igual."""
        conn = connect("sqlite:///:memory:")
        try:
            assert conn.execute("PRAGMA busy_timeout").fetchone()[0] == 3000
        finally:
            conn.close()


class TestSchema:
    def test_pieces_table_created(self, tmp_path) -> None:
        conn = connect(f"sqlite:///{(tmp_path / 'pieces.db').as_posix()}")
        try:
            init_db(conn)
            columns = {row["name"] for row in conn.execute("PRAGMA table_info(pieces)").fetchall()}
            expected = {
                "id",
                "filename",
                "stored_filename",
                "midi_path",
                "size_bytes",
                "extension",
                "title",
                "composer",
                "opus",
                "tracks",
                "duration_s",
                "notes_count",
                "license",
                "source_url",
                "difficulty",
                "created_at",
            }
            assert expected <= columns
        finally:
            conn.close()

    def test_musical_metadata_is_nullable(self, tmp_path) -> None:
        conn = connect(f"sqlite:///{(tmp_path / 'nullable.db').as_posix()}")
        try:
            init_db(conn)
            conn.execute(
                "INSERT INTO pieces (id, filename) VALUES (?, ?)",
                ("abc123", "scale.mid"),
            )
            conn.commit()
            row = conn.execute(
                "SELECT title, tracks, duration_s, created_at FROM pieces WHERE id = ?",
                ("abc123",),
            ).fetchone()
            assert row["title"] is None
            assert row["tracks"] is None
            assert row["duration_s"] is None
            assert row["created_at"]
        finally:
            conn.close()

    def test_session_tables_created(self, tmp_path) -> None:
        """B-012.1 crea el esquema de sesiones y su log de eventos MIDI."""
        conn = connect(f"sqlite:///{(tmp_path / 'sessions.db').as_posix()}")
        try:
            init_db(conn)
            sessions = {
                row["name"] for row in conn.execute("PRAGMA table_info(sessions)").fetchall()
            }
            events = {
                row["name"] for row in conn.execute("PRAGMA table_info(session_events)").fetchall()
            }
            assert {
                "id",
                "piece_id",
                "status",
                "control",
                "current_measure",
                "position_s",
                "created_at",
                "updated_at",
            } <= sessions
            assert {"id", "session_id", "type", "pitch", "velocity", "t_s"} <= events
        finally:
            conn.close()

    def test_session_defaults(self, tmp_path) -> None:
        """Una sesión nace en idle y bajo control del estudiante."""
        conn = connect(f"sqlite:///{(tmp_path / 'defaults.db').as_posix()}")
        try:
            init_db(conn)
            conn.execute("INSERT INTO sessions (id, piece_id) VALUES (?, ?)", ("s1", "p01"))
            conn.commit()
            row = conn.execute("SELECT * FROM sessions WHERE id = ?", ("s1",)).fetchone()
            assert row["status"] == "idle"
            assert row["control"] == "student"
            assert row["current_measure"] is None
            assert row["position_s"] == 0
            assert row["created_at"]
            assert row["updated_at"] is None
        finally:
            conn.close()

    def test_init_db_is_reproducible_and_idempotent(self, tmp_path) -> None:
        url = f"sqlite:///{(tmp_path / 'idempotent.db').as_posix()}"
        conn = connect(url)
        try:
            first = init_db(conn)
            second = init_db(conn)
            # Se aplican todas las migraciones versionadas, en orden.
            assert first == sorted(script.stem for script in MIGRATIONS_DIR.glob("*.sql"))
            assert second == []
            applied = conn.execute(
                "SELECT version FROM schema_migrations ORDER BY version"
            ).fetchall()
            assert [row["version"] for row in applied] == first
        finally:
            conn.close()

    def test_pending_migrations_lists_unapplied(self, tmp_path) -> None:
        conn = connect(f"sqlite:///{(tmp_path / 'pending.db').as_posix()}")
        try:
            assert len(pending_migrations(conn)) >= 1
            init_db(conn)
            assert pending_migrations(conn) == []
        finally:
            conn.close()


class TestDefaultConfiguration:
    def test_default_url_is_sqlite(self) -> None:
        assert _database_path(settings.database_url)

class TestPieceVisibility:
    """B-029: visibilidad de subidas por propietario."""

    def test_list_pieces_filters_uploads_by_owner(self, tmp_path) -> None:
        db = tmp_path / "vis.db"
        url = f"sqlite:///{db.as_posix()}"
        conn = connect(url)
        try:
            init_db(conn)
            conn.execute(
                "INSERT INTO pieces (id, filename, source, owner_id, composer, opus) "
                "VALUES ('c1', 'c.mid', 'corpus', NULL, 'C', '1')"
            )
            conn.execute(
                "INSERT INTO pieces (id, filename, source, owner_id, composer, opus) "
                "VALUES ('uA', 'a.mid', 'upload', 'userA', 'A', '1')"
            )
            conn.execute(
                "INSERT INTO pieces (id, filename, source, owner_id, composer, opus) "
                "VALUES ('uB', 'b.mid', 'upload', 'userB', 'B', '1')"
            )
            conn.execute(
                "INSERT INTO pieces (id, filename, source, owner_id, composer, opus) "
                "VALUES ('u0', 'z.mid', 'upload', NULL, 'Z', '1')"
            )
            conn.commit()

            ids = {r["id"] for r in list_pieces(conn, owner_id="userA")}
            assert ids == {"c1", "uA"}

            ids = {r["id"] for r in list_pieces(conn, owner_id="userB")}
            assert ids == {"c1", "uB"}

            ids = {r["id"] for r in list_pieces(conn, include_anonymous=True)}
            assert ids == {"c1", "u0"}
        finally:
            conn.close()
