# description: Partitura grabada (B-037.1): conversión determinista del motor a MusicXML con music21. Lee el MIDI con el motor (filtro de canales de B-029), empareja notas en ticks (`PairedNoteEvent`), cuantiza a rejilla de 4 divisiones por pulso (semicorchea: legibilidad para aprender piano; 2026-12-27 se cambió desde 24 — tresillos 3:2/64avos/silencios de 1/24 de negra en MIDI humano como Kinderszenen; el audio y la rejilla del motor NO cambian; los múltiplos siguen siendo flotantes para PPQ no divisible como 1000), decide los compases desde `MeasureGrid` (no `makeMeasures`) con las barras también cuantizadas a la rejilla, asigna pentagramas con `hand_by_track` (sol la mano derecha, fa la izquierda), trocea y liga las notas que cruzan compás, agrupa acordes por (inicio, figura, ligadura), reparte voces por solape para la polifonía intra-mano (empaquetando por (inicio, longitud) ÚNICO: con dos spans para el mismo (s,l) y distinto rol las notas se duplicaban — ligaduras «stop» huérfanas en Traumerei, 2026-12-27), inserta las armaduras del propio MIDI (`key_signature`) y, si el MIDI no declara ninguna, infiere una tonalidad candidata con music21 (`_infer_key`: Krumhansl con correlación ≥0,80 y ≥30 notas, formato mido; si es ambigua graba sin armadura), resuelve becuadros compás a compás con contexto y escribe firmas solo cuando cambian. DIBUJO (2026-12-27): cada nota lleva `id` explícito determinista (`P<parte>-s<unidad>p<altura>`) para que el frente haga dos pasadas (timemap con tempo, dibujo sin marcas); toda duración visible se ajusta a figura GRABABLE validada por music21 (tabla de unidades exactas de la rejilla: figuras estándar, ≤2 puntillos, tuplets simples 3:2 — fuera 12:7/24:19/«Unknown dur») y los huecos se enlosan con silencios grabables propios (`_fill_rests`, Fractions exactas); el export va con `makeNotation=False` (makeNotation recreaba ligaduras tuplets absurdas) y se piden aparte `makeAccidentals` y `makeBeams`. `build_musicxml` lanza MidiParseError estable (`score_unsupported` sin dos manos etiquetables, `score_conversion_failed` si el grabado falla) y `musicxml_for_piece` cachea el XML en disco por content_hash + metadatos (JSON, escritura atómica en `<midi_storage_path>/../scores`).
# context: Capa del motor determinista (ADR 0002): music21 solo graba, nunca releerá el MIDI; la fuente única de emparejamiento es `_pair_note_events` de midi.py. Determinista: misma pieza produce el mismo XML byte a byte (los tests lo comprueban, incluidos los ids estables de parte e instrumento que music21 genera de memoria). Fuera del camino de reproducción: solo lo llama GET /pieces/{id}/score bajo demanda del front.

"""Conversión determinista de un MIDI del motor a MusicXML para el pentagrama.

Decisiones fijadas por la prueba aislada del 2026-12-03 (evidencia en
`docs/issues/B-037/B-037.1.md`):

- El contenido musical es el del motor: eventos emparejados en ticks
  (`midi._pair_note_events`), compases del `MeasureGrid` (no `makeMeasures`),
  manos de `hand_by_track`. music21 solo hace el grabado (figuras, barras,
  silencios, becuadros), nunca releerá el MIDI.
- Cuantización a rejilla de 4 divisiones por pulso (semicorchea, 2026-12-27):
  sin cuantizar music21 genera duraciones absurdas («2048th») y el XML se
  rompe; con 24 la interpretación humana del MIDI (PPQ 1000 sin rejilla
  musical) se grababa literalmente y llenaba la partitura de tresillos 3:2,
  64avos y silencios de relleno de 1/24 de negra. Con semicorchea la notación
  es estándar y legible; solo cambia la representación escrita, no el audio.
  Las BARRAS de compás también se cuantizan a la misma rejilla (2026-12-27):
  venían del MIDI y desalineadas creaban tramos fuera de rejilla aunque las
  notas estuvieran cuantizadas (Kinderszenen No. 1, medida 1).
- Polifonía intra-mano con voces por solape (Op. 13 tiene 148 grupos con
  duraciones mixtas), no una voz por cada figura.
- La firma de compás se escribe solo cuando cambia y los becuadros se
  resuelven compás a compás con la armadura vigente como contexto. Si el MIDI
  no declara armadura, se infiere la tonalidad solo cuando el análisis es
  claro (correlación Krumhansl ≥0,80); si no, se graba sin armadura.
- Determinismo: misma pieza → mismo XML (los tests lo comprueban).
"""

from __future__ import annotations

import json
import logging
import tempfile
from bisect import bisect_right
from collections import defaultdict
from dataclasses import dataclass
from fractions import Fraction
from hashlib import sha256
from pathlib import Path

import mido
from music21 import (
    chord as m21chord,
)
from music21 import (
    clef as m21clef,
)
from music21 import (
    duration as m21duration,
)
from music21 import (
    instrument as m21instrument,
)
from music21 import (
    key as m21key,
)
from music21 import (
    metadata as m21metadata,
)
from music21 import (
    meter as m21meter,
)
from music21 import (
    note as m21note,
)
from music21 import (
    stream as m21stream,
)
from music21 import (
    tempo as m21tempo,
)
from music21 import (
    tie as m21tie,
)

from .config import settings
from .midi import (
    HAND_LEFT,
    HAND_RIGHT,
    HAND_UNKNOWN,
    MICROSECONDS_PER_MINUTE,
    MeasureGrid,
    MidiParseError,
    NormalizedNote,
    TempoMap,
    _pair_note_events,
    _read_midi_file,
    _track_end_tick,
    hand_by_track,
)

logger = logging.getLogger(__name__)

# Divisiones por pulso de la rejilla de cuantización: 4 = semicorchea (16avo).
# 2026-12-27 (petición del usuario: app para aprender piano, la simbología
# excesiva abruma): con 24 la interpretación humana del MIDI (onsets fuera del
# pulso, p. ej. Kinderszenen con PPQ 1000) se grababa literalmente y llenaba la
# partitura de tresillos 3:2, figuras de 64avo y silencios de relleno de 1/24
# de negra. Con semicorcheas la notación es estándar (redonda/negra/corchea/
# semicorchea y puntillos), sin tresillos ni 64avos; el audio y el motor NO
# cambian: solo la representación escrita (el timemap se renormaliza por compás
# en el frente, plan B de B-037.5).
DIVISIONS_PER_BEAT = 4


@dataclass(frozen=True)
class TickNote:
    """Nota del motor en ticks absolutos (tras cuantizar, múltiplos flotantes
    de la división de rejilla), lista para el grabado."""

    pitch: int
    channel: int
    track: int
    velocity: int
    start_tick: float
    end_tick: float


@dataclass(frozen=True)
class ScoreXMLResult:
    """Resultado de la conversión: el XML de la pieza y su número de compases."""

    musicxml: str
    total_measures: int


# ---------------------------------------------------------------- Lectura --


def _read_tick_notes(path: Path) -> tuple[mido.MidiFile, TempoMap, list[TickNote]]:
    """Lee el MIDI con el motor (con el filtro de canales de B-029) y devuelve notas en ticks."""
    midi = _read_midi_file(path)
    tempo_map = TempoMap.build(midi)
    piece_end_tick = _track_end_tick(midi)

    notes: list[TickNote] = []
    for event in _pair_note_events(midi):
        start = event.start_tick
        end = event.end_tick if event.end_tick is not None else piece_end_tick
        # Un cierre igual al inicio (nota de cero ticks) no puede grabarse: un
        # mínimo de una división de rejilla la mantiene viva sin mentir mucho.
        if end <= start:
            end = start + max(1, midi.ticks_per_beat // DIVISIONS_PER_BEAT)
        notes.append(
            TickNote(
                pitch=event.pitch,
                channel=event.channel,
                track=event.track,
                velocity=event.velocity,
                start_tick=start,
                end_tick=end,
            )
        )
    return midi, tempo_map, notes


# ----------------------------------------------------------- Cuantización --


def _quantize(tick: float, tick_unit: float) -> float:
    """Redondea un tick al múltiplo MÁS CERCANO de la división de rejilla.

    Devuelve un float múltiplo exacto de `tick_unit` (NO lo trunca a int):
    con PPQ no divisible entre 24 (p. ej. 1000, Kinderszenen) ningún entero
    cae en la rejilla y truncar dejaba duraciones fuera de ella («2048th»,
    500 del endpoint). music21 convierte esos floats a fracciones k/24 con
    su opFrac, así que el grabado sale con figuras y tresillos legítimos.
    """
    return round(tick / tick_unit) * tick_unit


def _measure_index_of(tick: float, starts_ticks: tuple[float, ...]) -> int:
    """Compás que contiene un tick absoluto (misma semántica que `MeasureGrid.measure_at`)."""
    return max(bisect_right(starts_ticks, tick) - 1, 0)


def _segment_note(
    note: TickNote, starts_ticks: tuple[float, ...], piece_end_tick: float
) -> list[tuple[float, float, str | None]]:
    """Trocea una nota en los compases que cruza: [(inicio, fin, ligadura)].

    La ligadura es `start`/`continue`/`stop`/None según el tramo respecto a la
    nota original: las notas que cruzan compás se graban como tramos ligados,
    nunca como notas repetidas. Una nota dentro de un compás no lleva ligadura.
    """
    first = _measure_index_of(note.start_tick, starts_ticks)
    last = _measure_index_of(min(note.end_tick - 1, piece_end_tick - 1), starts_ticks)
    segments: list[tuple[int, int, str | None]] = []
    for measure in range(first, last + 1):
        seg_start = max(note.start_tick, starts_ticks[measure])
        seg_end = (
            min(note.end_tick, starts_ticks[measure + 1])
            if measure + 1 < len(starts_ticks)
            else min(note.end_tick, piece_end_tick)
        )
        if seg_end <= seg_start:
            continue
        if first == last:
            role: str | None = None
        elif measure == first:
            role = "start"
        elif measure == last:
            role = "stop"
        else:
            role = "continue"
        segments.append((seg_start, seg_end, role))
    return segments


# ------------------------------------------------------------ Construcción --


def _tie_for(role: str | None) -> m21tie.Tie | None:
    return m21tie.Tie(role) if role else None


# ------------------------------------------------- Duraciones grabables --

# 2026-12-27 (diagnóstico del dibujo, p45 Kinderszenen): con timing humano la
# rejilla fina producía longitudes que music21 solo sabía escribir como
# tuplets de proporción absurda (12:7, 12:11, 24:17, 48:35…) — Verovio las
# dibujaba con corchetes «12», «24», «48» por todo el pentagrama y avisaba
# «Unknown dur». Se conserva la validación por music21 (no una tabla a mano)
# como red de seguridad: grabable = una figura (hasta 128avo), como mucho dos
# puntillos y como mucho un grupo simple (n en el sitio de 2, 4 u 8; n ≤ 9).
# Todo lo demás se ajusta a la figura grabable más cercana que NO la exceda
# (solo notación: el audio y la sesión leen el MIDI, nunca este XML).
_CLEAN_TYPES = ("whole", "half", "quarter", "eighth", "16th", "32nd", "64th", "128th")


def _music21_engraveable(units: int) -> bool:
    """¿music21 graba `units`/24 de negra como UNA figura simple?

    Lo valida music21 (no una tabla a mano): tipo hasta 128avo, hasta dos
    puntillos y como mucho un grupo simple con base 2, 4 u 8. Así quedan fuera
    los combos que music21 convierte en tuplets absurdos (p. ej. 7/24 =
    16avo doble-punteado con tresillo → 12:7) y los «Unknown dur» de Verovio.
    """
    d = m21duration.Duration(Fraction(units, DIVISIONS_PER_BEAT))
    if d.type not in _CLEAN_TYPES or d.dots > 2:
        return False
    if len(d.tuplets) > 1:
        return False
    for tup in d.tuplets:
        if tup.tupletNormal[0] not in (2, 4, 8) or not (2 <= tup.tupletActual[0] <= 9):
            return False
    return True


def _engraveable_units() -> tuple[int, ...]:
    """Longitudes grabables EXACTAS en la rejilla (unidades de 1/24 de negra).

    Incluye 1 (64avo con tresillo = 1/24 de negra), así que TODO hueco entero
    de la rejilla se puede enlosar con estas piezas (el 1 garantiza terminar).
    Hasta la redonda doble-punteada (168 unidades).
    """
    return tuple(u for u in range(1, 4 * DIVISIONS_PER_BEAT * 2) if _music21_engraveable(u))


_ENGRAVEABLE_UNITS = _engraveable_units()
_MIN_ENGRAVEABLE_UNITS = _ENGRAVEABLE_UNITS[0]
# Longitudes en negras (floats) coherentes con las unidades, para los ayudantes
# de abajo; el camino real (notas y silencios) trabaja en unidades enteras.
_ENGRAVEABLE_LENGTHS = tuple(u / DIVISIONS_PER_BEAT for u in _ENGRAVEABLE_UNITS)


def _snap_engraveable(quarter_length: float) -> float:
    """Duración grabable más cercana que no exceda `quarter_length` (mínima si es menor)."""
    if quarter_length <= 0:
        return _ENGRAVEABLE_LENGTHS[0]
    best = _ENGRAVEABLE_LENGTHS[0]
    for candidate in _ENGRAVEABLE_LENGTHS:
        if candidate <= quarter_length + 1e-9:
            best = candidate
        else:
            break
    return best


def _is_engraveable(quarter_length: float) -> bool:
    return any(abs(candidate - quarter_length) < 1e-9 for candidate in _ENGRAVEABLE_LENGTHS)


def _snap_units(units: int) -> int:
    """Mayor longitud grabable (en unidades) que no exceda `units`; mínimo 1."""
    best = _MIN_ENGRAVEABLE_UNITS
    for candidate in _ENGRAVEABLE_UNITS:
        if candidate <= units:
            best = candidate
        else:
            break
    return best


def _rest_tiles(units: int) -> list[int]:
    """Enlosa un hueco de `units` en silencios grabables (voraz, termina por el 1)."""
    tiles: list[int] = []
    while units > 0:
        tile = _snap_units(units)
        tiles.append(tile)
        units -= tile
    return tiles


def _object_for(
    group: list[TickNote],
    quarter_length: float,
    start_units: int,
    id_prefix: str,
) -> m21note.GeneralNote:
    """Nota o acorde de music21 a partir de las notas de una misma capa.

    Lleva `id` explícito y determinista (`<id_prefix>s<inicio>p<altura>`): Verovio
    lo conserva tal cual en el SVG y en el timemap, de modo que el frente puede
    cargar el XML dos veces (timemap con las marcas de tempo, dibujo sin ellas)
    y los ids de nota siguen casando (2026-12-27).
    """
    if len(group) == 1:
        obj: m21note.GeneralNote = m21note.Note(group[0].pitch)
        obj.volume.velocity = group[0].velocity
        obj.id = f"{id_prefix}s{start_units}p{group[0].pitch}"
    else:
        pitches = sorted(g.pitch for g in group)
        obj = m21chord.Chord(pitches)
        for pitch, inner in zip(pitches, obj.notes, strict=True):
            inner.id = f"{id_prefix}s{start_units}p{pitch}"
    if not _is_engraveable(float(quarter_length)):
        quarter_length = _snap_engraveable(float(quarter_length))
    obj.duration = m21duration.Duration(quarter_length)
    return obj


def _fill_rests(container: m21stream.Stream, from_unit: int, to_unit: int) -> None:
    """Rellena el hueco [from_unit, to_unit) con silencios grabables enlosados.

    Se hace aquí (y no con makeRests) para que el exportador de music21 no
    invente sus propios silencios rellenando huecos: sus duraciones caen fuera
    de lo grabable y abortan la exportación («inexpressible»).
    """
    cursor = from_unit
    for tile in _rest_tiles(to_unit - from_unit):
        rest = m21note.Rest()
        # Fraction exacta: con floats, la suma de duraciones dejaba huecos
        # epsilon que el exportador rellenaba con silencios «2048th».
        rest.duration = m21duration.Duration(Fraction(tile, DIVISIONS_PER_BEAT))
        container.insert(Fraction(cursor, DIVISIONS_PER_BEAT), rest)
        cursor += tile


def _assign_voices(
    classes: dict[tuple[float, float, str | None], list[TickNote]],
) -> list[list[tuple[float, float]]]:
    """Reparte las clases en voces por solape, no una voz por clase.

    Dos capas solo necesitan voces distintas si se pisan en el tiempo; lo que
    no se pisa comparte voz (la prueba aislada pasó de ~10 voces por compás
    a 2-3 con esta regla). El papel de ligadura no decide la voz.
    """
    voices: list[list[tuple[int, int]]] = []
    # 2026-12-27 (p25 Traeumerei devolvía 500): la clave puede llevar role=None
    # y role="start"/"stop" con el MISMO (start, length); sorted() comparaba
    # None con str y moría. El orden solo lo necesita (start, length): el
    # papel va al final con "" para que ninguna comparación mezcle tipos.
    # Y se empaqueta por (inicio, longitud) ÚNICO: dos clases con el mismo
    # (inicio, longitud) y distinto papel van JUNTAS a la misma voz (después el
    # llamador las inserta todas en esa voz). Si fueran dos spans, cada voz
    # insertaría todas las clases que casan con su (s, l) y las notas saldrían
    # DUPLICADAS (ligaduras «stop» huérfanas en p25, 2026-12-27).
    unique_spans = sorted({(key[0], key[1]) for key in classes})
    for start, length in unique_spans:
        for voice in voices:
            if all(start >= s + l or start + length <= s for s, l in voice):
                voice.append((start, length))
                break
        else:
            voices.append([(start, length)])
    return voices


def _build_part(
    notes: list[TickNote],
    grid: MeasureGrid,
    piece_end_tick: int,
    ticks_per_beat: int,
    clef: m21clef.Clef,
    id_prefix: str = "P-",
) -> tuple[m21stream.PartStaff, int]:
    """Construye un pentagrama (PartStaff) con los compases del MeasureGrid.

    Devuelve la parte y cuántas voces de polifonía hizo falta (diagnóstico).
    """
    tick_unit = ticks_per_beat / DIVISIONS_PER_BEAT
    # Las barras del MeasureGrid vienen del MIDI y pueden caer FUERA de la
    # rejilla (2026-12-27, petición del usuario: p45 Kinderszenen No. 1 y p25
    # Traeumerei devolvían 500). Un tramo que nace o muere en una barra
    # desalineada produce duraciones fuera de rejilla («2048th») y music21
    # muere al grabar. Aquí las barras solo sirven para trocear y para
    # offsets/longitudes: se cuantizan (desplazamiento máximo: medio tramo,
    # 1/48 de pulso, inaudible; determinista porque es función pura del
    # grid). Con barras en la rejilla, una nota cuantizada justo antes de una
    # barra desalineada ya no genera tramos de 1 tick ni desajusta silencios.
    starts_ticks = tuple(_quantize(tick, tick_unit) for tick in grid.starts_ticks)
    piece_end = _quantize(piece_end_tick, tick_unit)
    part = m21stream.PartStaff()
    part.insert(0, m21instrument.Instrument())  # sin nombre: sin etiqueta "Piano" en el SVG

    # 1) cuantiza y trocea por compases
    segments: list[tuple[int, int, str | None, TickNote]] = []
    for note in notes:
        quantized = TickNote(
            pitch=note.pitch,
            channel=note.channel,
            track=note.track,
            velocity=note.velocity,
            start_tick=_quantize(note.start_tick, tick_unit),
            end_tick=_quantize(note.end_tick, tick_unit),
        )
        if quantized.end_tick <= quantized.start_tick:
            quantized = TickNote(
                pitch=quantized.pitch,
                channel=quantized.channel,
                track=quantized.track,
                velocity=quantized.velocity,
                start_tick=quantized.start_tick,
                end_tick=quantized.start_tick + tick_unit,
            )
        for seg_start, seg_end, tie_role in _segment_note(
            quantized, starts_ticks, piece_end
        ):
            segments.append((seg_start, seg_end, tie_role, quantized))

    # 2) reparte por compás; clase = (inicio, figura, ligadura): misma clase y
    #    varias alturas = acorde, clases que se pisan = voces distintas
    by_measure: dict[int, list[tuple[int, int, str | None, TickNote]]] = defaultdict(list)
    for segment in segments:
        by_measure[_measure_index_of(segment[0], starts_ticks)].append(segment)

    voices_used = 0
    for measure_index in range(grid.count):
        measure = m21stream.Measure(number=measure_index + 1)
        measure_start = starts_ticks[measure_index]
        measure_end = (
            starts_ticks[measure_index + 1] if measure_index + 1 < grid.count else piece_end
        )
        measure_units = round((measure_end - measure_start) / tick_unit)
        previous = grid.signatures[measure_index - 1] if measure_index > 0 else None
        if previous is None or previous != grid.signatures[measure_index]:
            signature = grid.signatures[measure_index]
            measure.timeSignature = m21meter.TimeSignature(f"{signature[0]}/{signature[1]}")
        if measure_index == 0:
            measure.clef = clef

        classes: dict[tuple[int, int, str | None], list[TickNote]] = defaultdict(list)
        for seg_start, seg_end, tie_role, note in by_measure.get(measure_index, []):
            classes[(seg_start, seg_end - seg_start, tie_role)].append(note)

        if not classes:
            _fill_rests(measure, 0, measure_units)
        elif len(classes) == 1:
            (start, length, role), group = next(iter(classes.items()))
            start_u = round((start - measure_start) / tick_unit)
            length_u = _snap_units(round(length / tick_unit))
            obj = _object_for(
                group,
                Fraction(length_u, DIVISIONS_PER_BEAT),
                round(start / tick_unit),
                id_prefix,
            )
            obj.tie = _tie_for(role)
            measure.insert(Fraction(start_u, DIVISIONS_PER_BEAT), obj)
            _fill_rests(measure, 0, start_u)
            _fill_rests(measure, start_u + length_u, measure_units)
        else:
            for voice_id, voice_keys in enumerate(_assign_voices(classes), start=1):
                voice = m21stream.Voice(id=voice_id)
                spans: list[tuple[int, int]] = []
                for start, length in sorted(voice_keys):
                    start_u = round((start - measure_start) / tick_unit)
                    length_u = _snap_units(round(length / tick_unit))
                    if (start_u, length_u) not in spans:
                        spans.append((start_u, length_u))
                    # bajo la misma (inicio, figura) puede haber clases con
                    # distinto papel de ligadura; todas van en esta voz
                    for (s, l, role), group in classes.items():
                        if s != start or l != length:
                            continue
                        obj = _object_for(
                            group,
                            Fraction(length_u, DIVISIONS_PER_BEAT),
                            round(start / tick_unit),
                            id_prefix,
                        )
                        obj.tie = _tie_for(role)
                        voice.insert(Fraction(start_u, DIVISIONS_PER_BEAT), obj)
                cursor = 0
                for start_u, span_u in sorted(spans):
                    if start_u > cursor:
                        _fill_rests(voice, cursor, start_u)
                    cursor = max(cursor, start_u + span_u)
                _fill_rests(voice, cursor, measure_units)
                measure.insert(0, voice)
                voices_used += 1
        part.append(measure)

    return part, voices_used


def _collect_keys(midi: mido.MidiFile) -> dict[int, str]:
    """Armaduras declaradas por tick absoluto (`key_signature`) del MIDI."""
    keys: dict[int, str] = {}
    for track in midi.tracks:
        tick = 0
        for message in track:
            tick += message.time
            if message.type == "key_signature":
                keys[tick] = message.key
    return keys


# Umbral de correlación de Krumhansl-Schmuckler para aceptar una armadura
# inferida: por debajo, la pieza es ambigua y es preferible escribir sin
# armadura (con alteraciones explícitas) antes que imponer una tonalidad falsa.
_KEY_INFERENCE_MIN_NOTES = 30
_KEY_INFERENCE_MIN_CORR = 0.80


def _infer_key(notes: list[TickNote], ticks_per_beat: int) -> str | None:
    """Tonalidad candidata (formato mido: «G», «Am», «E-») si es clara.

    Solo se usa cuando el MIDI no declara `key_signature` (p. ej. Schumann
    Kinderszenen, que llega sin armadura). Pesa las alturas por duración,
    analiza con music21 y exige correlación alta; determinista. Devuelve None
    si hay pocas notas o la tonalidad no es concluyente.
    """
    if len(notes) < _KEY_INFERENCE_MIN_NOTES:
        return None
    try:
        stream = m21stream.Stream()
        unit = max(int(ticks_per_beat), 1)
        for item in notes:
            quarter_length = max(1.0, float(item.end_tick - item.start_tick)) / unit
            stream.append(m21note.Note(item.pitch, quarterLength=quarter_length))
        analyzed = stream.analyze("key")
        if float(getattr(analyzed, "correlationCoefficient", 0.0) or 0.0) < _KEY_INFERENCE_MIN_CORR:
            return None
        tonic = analyzed.tonic.name if analyzed.tonic is not None else ""
        if not tonic:
            return None
        return f"{tonic}{'m' if analyzed.mode == 'minor' else ''}"
    except Exception:  # análisis no concluyente: mejor sin armadura que fallar
        logger.debug("No se pudo inferir la tonalidad; se graba sin armadura", exc_info=True)
        return None


def _apply_keys_and_accidentals(
    score: m21stream.Score,
    key_events: dict[int, str],
    grid: MeasureGrid,
    ticks_per_beat: int,
) -> None:
    """Inserta las armaduras en su compás y resuelve becuadros con contexto.

    La armadura de un compás es la del último evento anterior (o el que cae
    dentro de él). Los becuadros se resuelven compás a compás CON esa armadura:
    sin contexto, music21 marca a mano notas que la armadura ya cubre (la
    prueba aislada pasó de 139 naturales a 6 legítimos en el Minueto).
    """
    if not key_events:
        # sin armadura declarada, los becuadros/acordes alterados a mano se
        # resuelven igual (esta pasada la hacía makeNotation cuando el export
        # la ejecutaba; ahora el export va sin makeNotation).
        for part in score.parts:
            for measure in part.getElementsByClass("Measure"):
                measure.makeAccidentals(inPlace=True)
        return
    measures_by_part = {
        part: list(part.getElementsByClass("Measure")) for part in score.parts
    }
    active_key: str | None = None
    ordered_keys = sorted(key_events)
    for measure_index in range(grid.count):
        measure_tick = grid.starts_ticks[measure_index]
        next_tick = (
            grid.starts_ticks[measure_index + 1]
            if measure_index + 1 < grid.count
            else None
        )
        for key_tick in ordered_keys:
            if next_tick is not None and measure_tick <= key_tick < next_tick:
                # evento dentro del compás: se inserta aquí y queda vigente
                active_key = key_events[key_tick]
                offset = (key_tick - measure_tick) / ticks_per_beat
                for part in score.parts:
                    measures_by_part[part][measure_index].insert(
                        offset, m21key.Key(key_events[key_tick])
                    )
            elif key_tick < measure_tick:
                # evento anterior: solo actualiza el contexto vigente
                active_key = key_events[key_tick]
        if active_key is not None:
            for part in score.parts:
                measures_by_part[part][measure_index].makeAccidentals(
                    useKeySignature=m21key.Key(active_key), inPlace=True
                )


# ----------------------------------------------------------- API pública --


def build_musicxml(
    path: Path,
    *,
    title: str | None = None,
    composer: str | None = None,
) -> ScoreXMLResult:
    """Convierte un MIDI a MusicXML de piano (sol arriba, fa abajo), determinista.

    Lanza `MidiParseError` con códigos estables:
    - los del motor (`midi_file_not_found`, `invalid_midi_content`,
      `no_piano_channel`) al leer;
    - `score_unsupported` si no hay dos manos etiquetables (`hand_by_track`):
      una sola pista con notas, o notas en pistas sin mano, no se puede grabar
      sin perderlas o inventar dónde van;
    - `score_conversion_failed` si el grabado de music21 falla.
    """
    midi, tempo_map, notes = _read_tick_notes(path)
    if not notes:
        raise MidiParseError("score_unsupported", "El MIDI no contiene notas")

    hands = hand_by_track(
        [
            NormalizedNote(
                pitch=note.pitch,
                start_seconds=0.0,
                duration_seconds=0.0,
                velocity=note.velocity,
                channel=note.channel,
                track=note.track,
            )
            for note in notes
        ]
    )
    right_track = next((t for t, h in hands.items() if h == HAND_RIGHT), None)
    left_track = next((t for t, h in hands.items() if h == HAND_LEFT), None)
    if right_track is None or left_track is None:
        raise MidiParseError(
            "score_unsupported",
            "No se identifican las dos manos: el pentagrama doble necesita "
            "dos pistas con alturas comparables",
        )
    unlabeled = [
        note for note in notes if hands[note.track] in (HAND_UNKNOWN,)
    ]
    if unlabeled:
        raise MidiParseError(
            "score_unsupported",
            f"{len(unlabeled)} notas están en pistas sin mano identificada: "
            "el pentagrama no puede perderlas ni inventar dónde van",
        )

    grid = MeasureGrid.build(midi, tempo_map)
    piece_end_tick = _track_end_tick(midi)
    key_events = _collect_keys(midi)
    if not key_events:
        inferred_key = _infer_key(notes, tempo_map.ticks_per_beat)
        if inferred_key is not None:
            key_events = {0: inferred_key}

    score = m21stream.Score()
    for part_number, (track_id, staff_clef) in enumerate(
        (
            (right_track, m21clef.TrebleClef()),
            (left_track, m21clef.BassClef()),
        ),
        start=1,
    ):
        part, _voices = _build_part(
            [note for note in notes if note.track == track_id],
            grid,
            piece_end_tick,
            tempo_map.ticks_per_beat,
            staff_clef,
            id_prefix=f"P{part_number}-",
        )
        # ids estables: sin ellos music21 usa la dirección de memoria (en el
        # Instrument.partId/instrumentId que el exportador escribe) y el mismo
        # MIDI produciría XML distintos entre pasadas
        part.id = f"P{part_number}"
        for instrument in part.getElementsByClass(m21instrument.Instrument):
            instrument.id = f"I{part_number}"
            instrument.partId = f"P{part_number}"
            instrument.instrumentId = f"I{part_number}"
        score.insert(0, part)

    _apply_keys_and_accidentals(score, key_events, grid, tempo_map.ticks_per_beat)
    # Barras de corchea/semicorchea: las hacía makeNotation, y el export va sin
    # él (makeNotation=False, ver _score_to_xml). Se piden explícitamente.
    for part in score.parts:
        part.makeBeams(inPlace=True)
    # MetronomeMark por cada cambio de tempo del motor (TempoMap): sin ellos
    # Verovio grabaría su timemap con el tempo inicial y el resaltado de notas
    # sonando (B-037.3) divergería del motor en piezas con rubato (Op. 66).
    # Viven DENTRO del compás de la parte superior: a nivel de score o de
    # parte el exportador de music21 los descarta en silencio (comprobado).
    top_measures = None
    first_part = score.parts.first()
    if first_part is not None:
        top_measures = list(first_part.getElementsByClass("Measure"))
        if top_measures:
            top_measures[0].insert(
                0, m21tempo.MetronomeMark(number=round(tempo_map.initial_tempo()))
            )
        for change_tick, tempo_us in tempo_map.changes[1:]:
            measure_index = _measure_index_of(change_tick, grid.starts_ticks)
            offset = (change_tick - grid.starts_ticks[measure_index]) / tempo_map.ticks_per_beat
            top_measures[measure_index].insert(
                offset,
                m21tempo.MetronomeMark(number=round(MICROSECONDS_PER_MINUTE / tempo_us)),
            )

    # Título y compositor reales del catálogo cuando se conocen (nada de
    # "Music21 Fragment"); entran en la clave de caché, no rompen la dedup.
    if title is not None or composer is not None:
        metadata = m21metadata.Metadata()
        metadata.title = title or None
        metadata.composer = composer or None
        score.insert(0, metadata)

    musicxml = _score_to_xml(score)
    return ScoreXMLResult(musicxml=musicxml, total_measures=grid.count)


def _score_to_xml(score: m21stream.Score) -> str:
    """Serializa el score a MusicXML en texto (directorio temporal, autolimpio)."""
    with tempfile.TemporaryDirectory() as tmp:
        target = Path(tmp) / "score.musicxml"
        # makeNotation=False (2026-12-27): el score ya viene con medidas, voces,
        # silencios enlosados, ligaduras y becuadros resueltos. Con makeNotation
        # music21 recreaba las ligaduras/tuplets sobre una copia y volvía a
        # inventar duraciones absurdas (19/24, 13/12 → 24:19, 12:11) que Verovio
        # no sabe dibujar y avisaba «tie identical startid/endid».
        score.write("musicxml", fp=str(target), makeNotation=False)
        return target.read_text(encoding="utf-8")


# ------------------------------------------------------------------ Caché --


def _cache_dir() -> Path:
    """Directorio de caché: junto al almacén MIDI salvo override explícito.

    Con el `.env` local (`MIDI_STORAGE_PATH=./data/midi`) vive en
    `./data/scores`; en Docker (`/data/midi`) en `/data/scores`, sobre el
    mismo volumen que ya se monta.
    """
    if settings.score_cache_path:
        return Path(settings.score_cache_path)
    return Path(settings.midi_storage_path).parent / "scores"


def score_cache_key(content_hash: str, title: str | None, composer: str | None) -> str:
    """Clave de caché: el hash del MIDI más los metadatos que entran en el XML."""
    raw = json.dumps([content_hash, title or "", composer or ""])
    return f"{content_hash[:16]}-{sha256(raw.encode('utf-8')).hexdigest()[:16]}"


def musicxml_for_piece(
    path: Path,
    *,
    content_hash: str | None,
    title: str | None = None,
    composer: str | None = None,
) -> ScoreXMLResult:
    """Conversión con caché en disco por `content_hash` (los pases repetidos salen del disco).

    `content_hash` es el de la fila `pieces` (B-005.4/B-028); si la fila no lo
    trae, se calcula del archivo. La escritura es atómica (temporal + replace)
    para que dos peticiones concurrentes no dejen un XML a medias.
    """
    from .storage import content_hash as hash_bytes

    digest = content_hash or hash_bytes(path.read_bytes())
    cache_file = _cache_dir() / f"{score_cache_key(digest, title, composer)}.json"
    if cache_file.is_file():
        payload = json.loads(cache_file.read_text(encoding="utf-8"))
        return ScoreXMLResult(
            musicxml=payload["musicxml"], total_measures=payload["total_measures"]
        )

    try:
        result = build_musicxml(path, title=title, composer=composer)
    except MidiParseError:
        raise
    except Exception as exc:
        logger.exception("Conversión a MusicXML falló para %s", path)
        raise MidiParseError(
            "score_conversion_failed",
            "No se pudo grabar la partitura de esta pieza",
        ) from exc

    cache_file.parent.mkdir(parents=True, exist_ok=True)
    payload = json.dumps(
        {"musicxml": result.musicxml, "total_measures": result.total_measures},
        ensure_ascii=False,
    )
    with tempfile.NamedTemporaryFile(
        "w", encoding="utf-8", dir=cache_file.parent, delete=False, suffix=".tmp"
    ) as handle:
        handle.write(payload)
        tmp_name = handle.name
    Path(tmp_name).replace(cache_file)
    return result
