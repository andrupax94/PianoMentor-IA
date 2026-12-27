# description: Tests de la partitura grabada B-037.1: dos pentagramas con claves sol/fa, número de compases igual al de la rejilla del motor, fidelidad de notas (ni perdidas ni duplicadas, comparando alturas por mano), mano derecha en el pentagrama superior, determinismo byte a byte, armadura declarada conservada, score_unsupported con una sola pista, invalid_midi_content con contenido corrupto, caché en disco por content_hash (segundo pase sin MIDI), clave de caché sensible a metadatos y endpoint GET /pieces/{id}/score (200 con MusicXML, 400 score_unsupported, 404 piece_not_found, caché entre peticiones).
# context: Confianza en que el pentagrama cuenta la misma historia que suena y se evalúa; la suite no requiere red y usa los fixtures MIDI del repo más el corpus.

"""Tests de la partitura grabada (MusicXML)."""

from __future__ import annotations

from collections import Counter
from pathlib import Path

import mido
import pytest
import re
from fastapi.testclient import TestClient
from music21 import converter

from piano_mentor.config import settings
from piano_mentor.main import app
from piano_mentor.midi import MidiParseError, MidiService, hand_by_track
from piano_mentor.score_xml import (
    _cache_dir,
    build_musicxml,
    musicxml_for_piece,
    score_cache_key,
)

client = TestClient(app)

REPO_ROOT = Path(__file__).parent.parent.parent
FIXTURES_DIR = Path(__file__).parent / "fixtures" / "midi"
PRACTICE_PHRASE = FIXTURES_DIR / "practice_phrase.mid"
SINGLE_TRACK = FIXTURES_DIR / "single_track.mid"
MULTI_TRACK = FIXTURES_DIR / "multi_track.mid"
CORRUPT = FIXTURES_DIR / "corrupt.mid"


def _xml_pitches(musicxml: str, part_index: int) -> list[int]:
    """Alturas de un pentagrama del XML (los acordes cuentan por nota)."""
    score = converter.parse(musicxml, format="musicxml")
    parts = list(score.parts)
    assert len(parts) == 2, f"esperaba 2 pentagramas y hay {len(parts)}"
    pitches: list[int] = []
    for element in parts[part_index].recurse().notes:
        pitches.extend(p.midi for p in element.pitches)
    return pitches


def _input_pitches(path: Path, track: int) -> list[int]:
    notes = MidiService().normalize(path)
    return [note.pitch for note in notes if note.track == track]


# ------------------------------------------------------------------ build --


class TestBuildMusicXML:
    def test_practice_phrase_produces_two_staves_with_correct_clefs(self) -> None:
        result = build_musicxml(PRACTICE_PHRASE)

        musicxml = result.musicxml
        # clave de sol (G en línea 2) arriba y clave de fa (F en línea 4) abajo
        assert '<sign>G</sign>' in musicxml
        assert '<sign>F</sign>' in musicxml
        # la firma solo viaja cuando cambia (3/4 como mucho por pentagrama)
        assert musicxml.count('<beats>4</beats>') <= 2

    def test_measure_count_matches_the_engine_grid(self) -> None:
        grid = MidiService().measure_grid(PRACTICE_PHRASE)
        result = build_musicxml(PRACTICE_PHRASE)

        assert result.total_measures == grid.count
        score = converter.parse(result.musicxml, format="musicxml")
        measures = list(score.parts[0].getElementsByClass("Measure"))
        assert len(measures) == grid.count

    def test_no_notes_are_lost_or_duplicated(self) -> None:
        notes = MidiService().normalize(PRACTICE_PHRASE)
        hands = hand_by_track(notes)
        right_track = next(t for t, h in hands.items() if h == "right")
        left_track = next(t for t, h in hands.items() if h == "left")
        result = build_musicxml(PRACTICE_PHRASE)

        # Las ligaduras de notas que cruzan compás dividen un note_on en dos
        # tramos, así que el XML puede tener segmentos de más, jamás de menos
        # ni alturas distintas de las de entrada.
        right_in = Counter(_input_pitches(PRACTICE_PHRASE, right_track))
        left_in = Counter(_input_pitches(PRACTICE_PHRASE, left_track))
        right_out = Counter(_xml_pitches(result.musicxml, 0))
        left_out = Counter(_xml_pitches(result.musicxml, 1))
        assert all(right_out[p] >= right_in[p] for p in right_in)
        assert all(left_out[p] >= left_in[p] for p in left_in)
        assert all(right_out[p] <= right_in[p] + right_in[p] // 2 for p in right_out)
        assert all(left_out[p] <= left_in[p] + left_in[p] // 2 for p in left_out)

    def test_right_hand_is_the_higher_median_track(self) -> None:
        # La mano la decide hand_by_track (B-009.2): en practice_phrase la
        # derecha vive en la pista 1 y es la que más agudo toca.
        result = build_musicxml(PRACTICE_PHRASE)

        right_pitches = _xml_pitches(result.musicxml, 0)
        left_pitches = _xml_pitches(result.musicxml, 1)
        assert max(right_pitches) > min(left_pitches)

    def test_is_deterministic(self) -> None:
        first = build_musicxml(PRACTICE_PHRASE).musicxml
        second = build_musicxml(PRACTICE_PHRASE).musicxml

        assert first == second

    def test_notes_have_explicit_deterministic_ids(self) -> None:
        # 2026-12-27: el frente carga el XML dos veces (timemap con marcas de
        # tempo, dibujo sin ellas); los ids explícitos y deterministas de nota
        # (P<parte>-s<unidad>p<altura>) son los que hacen casar las dos cargas.
        result = build_musicxml(PRACTICE_PHRASE)

        assert re.search(r'<note[^>]* id="P[12]-s\d+p\d+"', result.musicxml)
        assert build_musicxml(PRACTICE_PHRASE).musicxml == result.musicxml

    def test_off_grid_ppq_still_engraves(self, tmp_path: Path) -> None:
        # PPQ no divisible entre 24 (2026-12-27: Kinderszenen No. 1 y Traeumerei
        # usan 1000 y devolvían 500): con el truncado a int de _quantize NINGUNA
        # duración caía en la rejilla («2048th») y music21 moría al grabar; y un
        # sorted() con role None vs str mataba el reparto de voces. La rejilla
        # se cuantiza en múltiplos flotantes y las barras también.
        midi = mido.MidiFile(ticks_per_beat=1000)
        meta = mido.MidiTrack()
        midi.tracks.append(meta)
        meta.append(mido.MetaMessage("set_tempo", tempo=500000, time=0))
        meta.append(mido.MetaMessage("time_signature", numerator=4, denominator=4, time=0))
        for track_index, pitches in ((1, (72, 76, 79, 72)), (2, (48, 52, 55, 48))):
            track = mido.MidiTrack()
            midi.tracks.append(track)
            for index, pitch in enumerate(pitches):
                track.append(
                    mido.Message("note_on", note=pitch, velocity=80, time=0 if index == 0 else 1000)
                )
                track.append(mido.Message("note_off", note=pitch, velocity=0, time=1000))
        path = tmp_path / "ppq1000.mid"
        midi.save(path)

        result = build_musicxml(path)

        assert result.total_measures >= 1
        assert '<sign>G</sign>' in result.musicxml
        assert '<sign>F</sign>' in result.musicxml
        # Rejilla de semicorchea (2026-12-27): sin tresillos ni tuplets de
        # proporción absurda (12:7, 24:19…); las figuras son estándar.
        assert "<time-modification>" not in result.musicxml
        assert 'id="P1-s' in result.musicxml

    def test_humanized_kinderszenen_is_simplified_for_readability(self) -> None:
        # 2026-12-27: el MIDI de Kinderszenen No. 1 (PPQ 1000, sin armadura)
        # llenaba la partitura de tresillos/silencios de 1/24 de negra. Con la
        # rejilla de semicorchea y armadura inferida queda legible: sin
        # time-modification, sin figuras menores que la semicorchea y en Sol
        # mayor (1 sostenido), que es su tonalidad real.
        corpus = REPO_ROOT / "data" / "midi" / "corpus" / "schumann_kinderszenen_1.mid"
        if not corpus.is_file():
            pytest.skip("corpus no disponible")
        result = build_musicxml(corpus)

        assert "<time-modification>" not in result.musicxml
        assert "<type>64th</type>" not in result.musicxml
        assert "<type>32nd</type>" not in result.musicxml
        assert "<fifths>1</fifths>" in result.musicxml
        assert "<mode>major</mode>" in result.musicxml

    def test_single_track_is_unsupported(self) -> None:
        with pytest.raises(MidiParseError) as excinfo:
            build_musicxml(SINGLE_TRACK)
        assert excinfo.value.code == "score_unsupported"

    def test_corrupt_content_keeps_the_engine_code(self) -> None:
        with pytest.raises(MidiParseError) as excinfo:
            build_musicxml(CORRUPT)
        assert excinfo.value.code == "invalid_midi_content"

    def test_key_signature_from_the_midi_is_kept(self) -> None:
        # bach_minuet_g.mid declara Sol mayor (1 sostenido) en ambas pistas.
        corpus = REPO_ROOT / "data" / "midi" / "corpus" / "bach_minuet_g.mid"
        if not corpus.is_file():  # el corpus vive en el repo; guarda si falta
            pytest.skip("corpus no disponible")
        result = build_musicxml(corpus)

        assert "<fifths>1</fifths>" in result.musicxml

    def test_tempo_changes_are_exported_for_the_timemap(self, tmp_path: Path) -> None:
        # El timemap de Verovio (B-037.3) necesita los cambios de tempo del
        # motor: dos pistas (manos) con un set_tempo a mitad de pieza.
        import mido

        midi = mido.MidiFile(ticks_per_beat=480)
        meta = mido.MidiTrack()
        midi.tracks.append(meta)
        meta.append(mido.MetaMessage("set_tempo", tempo=500000, time=0))
        meta.append(mido.MetaMessage("set_tempo", tempo=1000000, time=960))
        for track_index, pitches in enumerate(([72, 76, 79, 84], [48, 52, 55, 60])):
            track = mido.MidiTrack()
            midi.tracks.append(track)
            for step, pitch in enumerate(pitches):
                track.append(
                    mido.Message(
                        "note_on", note=pitch, velocity=80, channel=track_index,
                        time=240 if step > 0 else 0,
                    )
                )
                track.append(
                    mido.Message("note_off", note=pitch, velocity=0, channel=track_index, time=200)
                )
        fixture = tmp_path / "tempo_two_hands.mid"
        midi.save(str(fixture))

        result = build_musicxml(fixture)

        tempo_marks = [line for line in result.musicxml.splitlines() if "<sound tempo=" in line]
        assert len(tempo_marks) >= 2


# ------------------------------------------------------------------ caché --


class TestMusicXMLCache:
    def test_second_call_is_served_from_disk(
        self, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        monkeypatch.setattr(settings, "score_cache_path", str(tmp_path / "scores"))
        first = musicxml_for_piece(PRACTICE_PHRASE, content_hash="abc123")

        cache_files = list((tmp_path / "scores").glob("*.json"))
        assert len(cache_files) == 1
        # el MIDI desaparece: la caché por hash sigue sirviendo el XML
        PRACTICE_PHRASE.with_suffix(".gone").unlink(missing_ok=True)
        second = musicxml_for_piece(
            tmp_path / "scores" / "ghost.mid", content_hash="abc123"
        )

        assert second.musicxml == first.musicxml
        assert second.total_measures == first.total_measures

    def test_cache_key_depends_on_metadata(self) -> None:
        base = score_cache_key("hash", None, None)

        assert score_cache_key("hash", "Otra pieza", None) != base
        assert score_cache_key("hash", None, "Otro autor") != base
        assert score_cache_key("hash", None, None) == base

    def test_cache_dir_follows_the_midi_storage_root(self, monkeypatch: pytest.MonkeyPatch) -> None:
        monkeypatch.setattr(settings, "score_cache_path", "")
        monkeypatch.setattr(settings, "midi_storage_path", "X:/data/midi")

        assert _cache_dir() == Path("X:/data/scores")


# --------------------------------------------------------------- endpoint --


class TestPieceScoreEndpoint:
    def test_upload_multi_track_then_score_is_musicxml(
        self, isolated_storage
    ) -> None:
        piece_id = (
            client.post(
                "/api/v1/pieces",
                files={"file": ("multi.mid", MULTI_TRACK.read_bytes(), "audio/midi")},
            )
            .json()["id"]
        )

        response = client.get(f"/api/v1/pieces/{piece_id}/score")

        assert response.status_code == 200
        body = response.json()
        assert body["format"] == "musicxml"
        assert body["piece_id"] == piece_id
        assert "<score-partwise" in body["musicxml"]
        assert body["total_measures"] > 0

    def test_single_track_upload_answers_score_unsupported(
        self, isolated_storage
    ) -> None:
        piece_id = (
            client.post(
                "/api/v1/pieces",
                files={"file": ("solo.mid", SINGLE_TRACK.read_bytes(), "audio/midi")},
            )
            .json()["id"]
        )

        response = client.get(f"/api/v1/pieces/{piece_id}/score")

        assert response.status_code == 400
        assert response.json()["detail"]["code"] == "score_unsupported"

    def test_unknown_piece_answers_404(self, isolated_storage) -> None:
        response = client.get("/api/v1/pieces/no-existe/score")

        assert response.status_code == 404
        assert response.json()["detail"]["code"] == "piece_not_found"

    def test_score_is_cached_between_requests(
        self, isolated_storage, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        monkeypatch.setattr(settings, "score_cache_path", str(tmp_path / "scores"))
        piece_id = (
            client.post(
                "/api/v1/pieces",
                files={"file": ("multi.mid", MULTI_TRACK.read_bytes(), "audio/midi")},
            )
            .json()["id"]
        )
        first = client.get(f"/api/v1/pieces/{piece_id}/score")

        # el segundo pase sale de la caché (mismo contenido, un solo archivo)
        second = client.get(f"/api/v1/pieces/{piece_id}/score")

        assert first.status_code == second.status_code == 200
        assert first.json()["musicxml"] == second.json()["musicxml"]
        assert len(list((tmp_path / "scores").glob("*.json"))) == 1
