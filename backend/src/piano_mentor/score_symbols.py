# description: Simbologia de la partitura por pieza (2026-12-27): claves validas (rests, accid, tie, dots, clef, meter, key), parseo/serializacion del JSON guardado en pieces.symbols, normalizacion y default por pieza derivado del MusicXML (oculta silencios por defecto en partituras densas: >=4 silencios por compas). Puro y testeable.
# context: La columna symbols la anade la migracion 0019. El backend persiste el default la primera vez que se pide la partitura; solo el administrador puede sobrescribirlo (PUT /pieces/{id}/symbols). El frontend solo lee hidden_symbols. Default por pieza: si <rest> por parte / compases por parte >= 4 (p45: 105 silencios / 20 compases = 5.25) arranca ocultando silencios; el resto, todo visible.

from __future__ import annotations

import json
import re
from collections.abc import Iterable

SYMBOL_KEYS: tuple[str, ...] = ("rests", "accid", "tie", "dots", "clef", "meter", "key")

# Umbral del default por pieza: silencios por compas a partir de los cuales se
# ocultan los silencios por defecto (p. ej. Kinderszenen p45: 105/20 = 5.25).
DEFAULT_HIDE_RESTS_PER_MEASURE = 4.0


def normalize_hidden_symbols(keys: Iterable[str]) -> list[str]:
    """Claves conocidas, sin duplicados y en el orden canonico de SYMBOL_KEYS."""
    wanted = {str(key) for key in keys}
    return [key for key in SYMBOL_KEYS if key in wanted]


def parse_hidden_symbols(raw: str | None) -> list[str] | None:
    """Lee pieces.symbols; None si es NULL o no contiene una configuracion valida."""
    if raw is None or not str(raw).strip():
        return None
    try:
        data = json.loads(raw)
    except (TypeError, ValueError):
        return None
    if isinstance(data, dict):
        hidden = data.get("hidden", [])
    elif isinstance(data, list):
        hidden = data
    else:
        return None
    if not isinstance(hidden, list):
        return None
    return normalize_hidden_symbols(str(item) for item in hidden)


def serialize_hidden_symbols(hidden: Iterable[str]) -> str:
    """JSON compacto y determinista que se guarda en pieces.symbols."""
    payload = {"hidden": normalize_hidden_symbols(hidden)}
    return json.dumps(payload, ensure_ascii=False, separators=(",", ":"))


def default_hidden_symbols(musicxml: str) -> list[str]:
    """Default por pieza: oculta silencios si la partitura es densa en silencios.

    Cada pieza guarda su propio default en la base al pedirla por primera vez;
    las piezas densas (>= 4 silencios por compas) arrancan sin silencios y las
    demas con toda la simbologia visible.
    """
    rests = len(re.findall(r"<rest[ />]", musicxml))
    measures = len(re.findall(r"<measure[ >]", musicxml))
    if measures > 0:
        # Dos pentagramas: cada compas aparece una vez por parte. OJO: `<part\b`
        # también casaba `<part-list` y contaba una parte de más.
        parts = len(re.findall(r"<part[ >]", musicxml))
        per_part_measures = measures / parts if parts > 0 else measures
        if per_part_measures > 0 and rests / per_part_measures >= DEFAULT_HIDE_RESTS_PER_MEASURE:
            return ["rests"]
    return []
