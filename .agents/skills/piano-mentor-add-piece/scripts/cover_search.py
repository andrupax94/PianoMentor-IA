# description: Buscador multi-fuente de portadas (Commons, Openverse, MusicBrainz, Cover Art Archive, iTunes, Internet Archive) con filtro PD, caché de 24 h y reintentos.
# context: Soporte de la skill piano-mentor-add-piece; amplía cover_from_commons.py con más fuentes y descarga redimensionada a 960 px.

"""Busqueda de portadas en varias fuentes con licencia filtrable.

Uso (desde la raiz del repositorio):

    # Buscar (por defecto: fuentes de dominio publico y licencias abiertas)
    python .agents/skills/piano-mentor-add-piece/scripts/cover_search.py --search "Johannes Brahms portrait"

    # Elegir fuente(s) y limite
    python ... --search "Brahms Intermezzo" --sources commons,openverse --limit 8

    # Fuentes cuyo material esta (c) del sello (Cover Art Archive, iTunes):
    python ... --search "Brahms Intermezzo op 118" --sources caa --license any

    # Descargar la candidata elegida (indice de la ultima busqueda) y guardar la fila de CREDITS
    python ... --pick "openverse:3" --save brahms

Fuentes:
    commons          Wikimedia Commons (retratos, material historico) - PD/CC0 por defecto
    openverse        api.openverse.org (agregador con licencia filtrable) - PD/CC0 por defecto
    musicbrainz      MusicBrainz: metadatos de compositor/obra (datos CC0); sin imagen
    caa              Cover Art Archive: portadas de ediciones (NORMALMENTE (c) del sello)
    itunes           Apple iTunes Search: portadas de albums (c) del sello/artistas
    internetarchive  Internet Archive: material historico con licencia por item (PD por defecto)

TheAudioDB quedo fuera: su clave de prueba responde 404 (comprobado 2026-12).

Convenciones del proyecto:
  - Por defecto solo se muestran imagenes de dominio publico o CC0 (CREDITS.md
    exige portadas PD; el CC BY-SA arrastraria ShareAlike al repositorio).
  - `--license any` muestra tambien material (c) MARCADO como no apto para el repo.
  - La cache vive en `.cache/cover-search.json` (gitignorada): 24 h de TTL,
    evita repetir consultas y respeta los limites de cada API.
  - No toca el motor MIDI ni el frontend: descarga a frontend/public/assets/covers
    igual que cover_from_commons.py.
"""
from __future__ import annotations

import argparse
import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.stdout.reconfigure(encoding="utf-8")

import cover_from_commons as cfc  # noqa: E402  (reutiliza API de Commons y guardado)

TIMEOUT = 25
CACHE_TTL = 24 * 3600
DEFAULT_SOURCES = "commons,openverse,musicbrainz,internetarchive"
ALL_SOURCES = ("commons", "openverse", "musicbrainz", "caa", "itunes", "internetarchive")
# Fuentes cuyo material es (c) de terceros: solo con --license any.
COPYRIGHTED_SOURCES = {"caa", "itunes"}
PD_MARKERS = cfc.PD_MARKERS  # ("public domain", "pd-old", "cc-zero", "cc0", "no rights reserved")


# ---------------------------------------------------------------- utilidades


def fetch(url: str, *, timeout: int = TIMEOUT, retries: int = 3) -> bytes:
    """GET con reintentos ante 429/5xx y backoff creciente."""
    delay = 15
    for attempt in range(retries + 1):
        request = urllib.request.Request(url, headers={"User-Agent": cfc.USER_AGENT})
        try:
            with urllib.request.urlopen(request, timeout=timeout) as response:
                return response.read()
        except urllib.error.HTTPError as exc:
            if exc.code in (429, 500, 502, 503, 504) and attempt < retries:
                print(f"  (HTTP {exc.code}, reintento {attempt + 1} en {delay}s)")
                time.sleep(delay)
                delay *= 2
                continue
            raise
    raise RuntimeError("sin exito tras reintentos")  # pragma: no cover


def fetch_json(url: str, **kwargs) -> dict:
    return json.loads(fetch(url, **kwargs))


def repo_root() -> Path:
    return cfc.find_repo_root(Path.cwd())


def cache_path() -> Path:
    return repo_root() / ".cache" / "cover-search.json"


def load_cache() -> dict:
    path = cache_path()
    if not path.is_file():
        return {}
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:  # noqa: BLE001 - cache corrupta se descarta
        return {}


def save_cache(cache: dict) -> None:
    path = cache_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(cache, ensure_ascii=False, indent=1), encoding="utf-8")


def cache_get(key: str, refresh: bool) -> list[dict] | None:
    entry = load_cache().get(key)
    if not entry or refresh:
        return None
    if time.time() - entry.get("ts", 0) > CACHE_TTL:
        return None
    return entry.get("results")


def cache_put(key: str, results: list[dict], listing: bool = False) -> None:
    cache = load_cache()
    cache[key] = {"ts": time.time(), "results": results}
    if listing:
        cache["__last__"] = {"ts": time.time(), "results": results}
    save_cache(cache)


# ------------------------------------------------------------- normalizacion


def row(**fields) -> dict:
    """Fila normalizada: lo que todas las fuentes rellenan igual."""
    base = {
        "source": "", "title": "", "width": None, "height": None,
        "license": "", "license_url": "", "author": "", "date": "",
        "page": "", "image_url": "", "copyrighted": False, "kind": "imagen",
    }
    base.update(fields)
    return base


def is_pd(license_name: str, *, extra_markers: tuple[str, ...] = ()) -> bool:
    low = (license_name or "").lower()
    return any(marker in low for marker in (*PD_MARKERS, *extra_markers))


# ------------------------------------------------------------------ fuentes


def search_commons(query: str, limit: int, license_mode: str) -> list[dict]:
    params = urllib.parse.urlencode({
        "action": "query", "generator": "search", "gsrsearch": query,
        "gsrnamespace": "6", "gsrlimit": str(limit * 2), "prop": "imageinfo",
        "iiprop": "url|size|extmetadata", "format": "json",
    })
    data = fetch_json(f"https://commons.wikimedia.org/w/api.php?{params}")
    results = []
    for page in data.get("query", {}).get("pages", {}).values():
        info = (page.get("imageinfo") or [{}])[0]
        meta = info.get("extmetadata", {}) or {}
        license_name = cfc.strip_html(meta.get("LicenseShortName", {}).get("value"))
        if license_mode == "pd" and not is_pd(license_name):
            continue
        results.append(row(
            source="commons",
            title=page.get("title", ""),
            width=info.get("width"), height=info.get("height"),
            license=license_name or "desconocida",
            author=cfc.strip_html(meta.get("Artist", {}).get("value")),
            date=cfc.clean_date(meta.get("DateTimeOriginal", {}).get("value")),
            page=info.get("descriptionurl", ""),
            image_url=info.get("url", ""),
            copyrighted=not is_pd(license_name),
        ))
        if len(results) >= limit:
            break
    return results


def search_openverse(query: str, limit: int, license_mode: str) -> list[dict]:
    params = {"q": query, "page_size": str(limit * 2)}
    if license_mode == "pd":
        params["license"] = "pdm,cc0"
    data = fetch_json(
        "https://api.openverse.org/v1/images/?" + urllib.parse.urlencode(params)
    )
    results = []
    for item in data.get("results", []):
        license_name = item.get("license") or ""
        version = item.get("license_version") or ""
        pretty = {
            "pdm": "Public Domain Mark",
            "cc0": f"CC0 {version}".strip(),
            "by": f"CC BY {version}".strip(),
            "by-sa": f"CC BY-SA {version}".strip(),
        }.get(license_name, license_name.upper())
        pd = license_name in ("pdm", "cc0")
        if license_mode == "pd" and not pd:
            continue
        results.append(row(
            source="openverse",
            title=str(item.get("title") or "")[:90],
            width=item.get("width"), height=item.get("height"),
            license=pretty or "desconocida",
            license_url=item.get("license_url") or "",
            author=item.get("creator") or "",
            page=item.get("foreign_landing_url") or "",
            image_url=item.get("url") or "",
            copyrighted=not pd,
        ))
        if len(results) >= limit:
            break
    return results


def search_musicbrainz(query: str, limit: int, license_mode: str) -> list[dict]:
    """Metadatos (datos MB en CC0): compositor y obra; sin imagen que descargar."""
    results = []
    artist_q = urllib.parse.quote(f'artist:"{query}"')
    data = fetch_json(
        f"https://musicbrainz.org/ws/2/artist?query={artist_q}&fmt=json&limit=3"
    )
    for artist in data.get("artists", [])[:3]:
        results.append(row(
            source="musicbrainz",
            title=f"Compositor: {artist.get('name')}"
                  + (f" ({artist.get('disambiguation')})" if artist.get("disambiguation") else ""),
            license="CC0 2.0 (datos MusicBrainz)",
            author="MusicBrainz",
            page=f"https://musicbrainz.org/artist/{artist.get('id')}",
            kind="metadatos",
        ))
    time.sleep(1.1)  # MB exige <= 1 peticion/segundo
    work_q = urllib.parse.quote(query)
    data = fetch_json(
        f"https://musicbrainz.org/ws/2/work?query={work_q}&fmt=json&limit=3"
    )
    for work in data.get("works", [])[:3]:
        results.append(row(
            source="musicbrainz",
            title=f"Obra: {work.get('title')}",
            license="CC0 2.0 (datos MusicBrainz)",
            author="MusicBrainz",
            page=f"https://musicbrainz.org/work/{work.get('id')}",
            kind="metadatos",
        ))
    time.sleep(1.1)
    return results[: limit * 2]


def search_caa(query: str, limit: int, license_mode: str) -> list[dict]:
    """Cover Art Archive: portadas de ediciones encontradas via MusicBrainz."""
    if license_mode == "pd":
        print("  (caa: material normalmente (c) del sello; omitido con --license pd)")
        return []
    q = urllib.parse.quote(query)
    data = fetch_json(
        f"https://musicbrainz.org/ws/2/release-group?query={q}&fmt=json&limit={limit}"
    )
    time.sleep(1.1)
    results = []
    for group in data.get("release-groups", [])[:limit]:
        rgid = group.get("id")
        url = f"https://coverartarchive.org/release-group/{rgid}/front-500"
        try:
            image = fetch(url, retries=0)
        except Exception:  # noqa: BLE001 - sin portada para ese release-group
            continue
        results.append(row(
            source="caa",
            title=f"{group.get('title', '')} — {group.get('artist-credit', [{}])[0].get('name', '')}".strip(" —"),
            width=500,
            license="(c) del sello / ver ficha",
            page=f"https://coverartarchive.org/release-group/{rgid}",
            image_url=url,
            copyrighted=True,
        ))
        time.sleep(0.5)
    return results


def search_itunes(query: str, limit: int, license_mode: str) -> list[dict]:
    if license_mode == "pd":
        print("  (itunes: artwork (c) del sello; omitido con --license pd)")
        return []
    params = urllib.parse.urlencode({"term": query, "entity": "album", "limit": str(limit)})
    data = fetch_json(f"https://itunes.apple.com/search?{params}")
    results = []
    for item in data.get("results", [])[:limit]:
        artwork = (item.get("artworkUrl100") or "").replace("100x100bb", "600x600bb")
        results.append(row(
            source="itunes",
            title=str(item.get("collectionName", ""))[:90],
            width=600, height=600,
            license="(c) del sello / ver ficha",
            author=item.get("artistName", ""),
            page=item.get("collectionViewUrl", ""),
            image_url=artwork,
            copyrighted=True,
        ))
    return results


def search_internetarchive(query: str, limit: int, license_mode: str) -> list[dict]:
    clauses = [f'title:("{query}")']
    if license_mode == "pd":
        clauses.append("mediatype:(image)")
    params = urllib.parse.urlencode([
        ("q", " AND ".join(clauses)),
        ("fl[]", "identifier,title,licenseurl,creator"),
        ("rows", str(limit * 2)),
        ("output", "json"),
    ])
    data = fetch_json(f"https://archive.org/advancedsearch.php?{params}")
    results = []
    for doc in data.get("response", {}).get("docs", []):
        license_url = str(doc.get("licenseurl") or "")
        pd = is_pd(license_url, extra_markers=("publicdomain", "pdm"))
        if license_mode == "pd" and not pd:
            continue
        identifier = doc.get("identifier")
        results.append(row(
            source="internetarchive",
            title=str(doc.get("title") or "")[:90],
            license=("Public Domain" if pd else "sin declarar / ver item"),
            license_url=license_url,
            author=str(doc.get("creator") or "")[:60],
            page=f"https://archive.org/details/{identifier}",
            image_url="",  # se resuelve al elegir (metadata del item)
            copyrighted=not pd,
        ))
        if len(results) >= limit:
            break
    return results


SEARCHERS = {
    "commons": search_commons,
    "openverse": search_openverse,
    "musicbrainz": search_musicbrainz,
    "caa": search_caa,
    "itunes": search_itunes,
    "internetarchive": search_internetarchive,
}


def resolve_ia_image(item: dict) -> str:
    """Primer JPG/PNG real del item de Internet Archive (sin miniaturas)."""
    identifier = item["page"].rsplit("/", 1)[-1]
    data = fetch_json(f"https://archive.org/metadata/{identifier}")
    files = [
        f for f in data.get("files", [])
        if str(f.get("name", "")).lower().endswith((".jpg", ".jpeg", ".png"))
        and "thumb" not in str(f.get("name", "")).lower()
    ]
    if not files:
        return ""
    files.sort(key=lambda f: int(f.get("size") or 0), reverse=True)
    name = urllib.parse.quote(files[0]["name"])
    return f"https://archive.org/download/{identifier}/{name}"


# ------------------------------------------------------------------ salida


def show(results: list[dict]) -> None:
    if not results:
        print("Sin resultados.")
        return
    for position, item in enumerate(results, 1):
        size = f"{item['width']}x{item['height']}" if item.get("width") else item["kind"]
        flags = []
        if item["copyrighted"]:
            flags.append("NO APTA para el repo (c)")
        elif item["license"]:
            flags.append("PD/CC0 OK" if is_pd(item["license"]) else item["license"])
        if item.get("width") and item["width"] < 960:
            flags.append(f"AVISO estrecha ({item['width']} px)")
        print(f"{position:2d}. [{item['source']}] {item['title'][:80]}")
        print(f"    {size} | {' | '.join(flags)} | autor: {item['author'] or '?'} | fecha: {item['date'] or '?'}")
        if item["page"]:
            print(f"    {item['page']}")
    print('\nElegir: --pick "fuente:indice" --save <slug> (el indice es de esta busqueda)')


def credits_row(slug: str, item: dict) -> str:
    return (
        f"| `{slug}.jpg` | <RETRATADO> | <OBRA> | {item['author'] or '?'} | "
        f"{item['date'] or '?'} | {item['license']} | {item['page']} |"
    )


# ------------------------------------------------------------------ accion


def save_resized(raw: bytes, destination: Path) -> None:
    """Guarda la imagen a 960 px de ancho (convencion de CREDITS.md).

    Si PIL falla o el formato no es soportado, escribe los bytes tal cual
    para no perder la descarga.
    """
    try:
        import io

        from PIL import Image

        image = Image.open(io.BytesIO(raw))
        if image.width > cfc.WIDTH:
            height = round(image.height * cfc.WIDTH / image.width)
            image = image.resize((cfc.WIDTH, height), Image.LANCZOS)
        if image.mode not in ("RGB", "L"):
            image = image.convert("RGB")
        image.save(destination, format="JPEG", quality=88)
    except Exception as exc:  # noqa: BLE001 - fallback: bytes originales
        print(f"  (sin redimensionar: {exc}; se guardan los bytes originales)")
        destination.write_bytes(raw)


def do_search(args) -> int:
    sources = [s.strip() for s in args.sources.split(",") if s.strip()]
    unknown = [s for s in sources if s not in ALL_SOURCES]
    if unknown:
        print(f"Fuentes desconocidas: {unknown}. Validas: {', '.join(ALL_SOURCES)}")
        return 1

    results: list[dict] = []
    for source in sources:
        key = f"{source}|{args.search}|{args.license}|{args.limit}"
        cached = cache_get(key, args.refresh)
        if cached is not None:
            print(f"--- {source}: {len(cached)} resultados (cache 24h)")
            results.extend(cached)
            continue
        print(f"--- {source}: buscando...")
        try:
            found = SEARCHERS[source](args.search, args.limit, args.license)
        except Exception as exc:  # noqa: BLE001 - una fuente caida no tira la busqueda
            print(f"    ERROR {source}: {exc}")
            found = []
        cache_put(key, found)
        results.extend(found)
        time.sleep(0.5)

    # `__last__` guarda la lista COMBINADA: los indices mostrados son de aqui.
    cache_put("__last__", results, listing=False)
    print(f"\n{len(results)} candidatas:")
    show(results)
    return 0


def do_pick(args) -> int:
    cache = load_cache()
    last = cache.get("__last__")
    if not last:
        print("No hay busqueda previa en cache: lanza primero --search.")
        return 1
    try:
        source, index = args.pick.split(":", 1)
        item = last["results"][int(index) - 1]
    except (ValueError, IndexError):
        print(f'No encuentro "{args.pick}" en la ultima busqueda.')
        return 1
    if item["source"] != source:
        print(f"El indice {index} es de [{item['source']}], no de [{source}].")
        return 1
    if item["kind"] == "metadatos":
        print(f'"{args.pick}" es metadatos ({item["title"]}): no hay imagen que descargar.')
        return 1
    if item["copyrighted"] and args.license != "any":
        print("Material (c): para usarlo en el repo haria falta --license any y revision manual.")
        return 1

    image_url = item["image_url"]
    if source == "internetarchive" and not image_url:
        image_url = resolve_ia_image(item)
    if not image_url:
        print("La fila no tiene URL de imagen.")
        return 1

    raw = fetch(image_url, timeout=60)
    covers = repo_root() / cfc.COVERS_DIR
    covers.mkdir(parents=True, exist_ok=True)
    destination = covers / f"{args.save}.jpg"
    save_resized(raw, destination)
    print(f"Descargada: {destination} ({destination.stat().st_size} bytes)")
    print(f"Procedencia: {item['page']} | licencia: {item['license']}")
    print("\nFila para frontend/public/assets/covers/CREDITS.md:")
    print(credits_row(args.save, item))
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--search", metavar="TEXTO", help="busca portadas en las fuentes elegidas")
    mode.add_argument("--pick", metavar="FUENTE:INDICE", help="elige una candidata de la ultima busqueda")
    parser.add_argument("--sources", default=DEFAULT_SOURCES,
                        help=f"lista de fuentes (defecto: {DEFAULT_SOURCES}; validas: {', '.join(ALL_SOURCES)})")
    parser.add_argument("--license", choices=("pd", "any"), default="pd",
                        help="pd = solo dominio publico/CC0 (defecto); any = incluye material (c) marcado")
    parser.add_argument("--limit", type=int, default=5, help="resultados por fuente (defecto 5)")
    parser.add_argument("--refresh", action="store_true", help="ignora la cache de 24 h")
    parser.add_argument("--save", metavar="SLUG", help="con --pick: nombre del fichero en covers/")
    args = parser.parse_args()

    if args.pick:
        if not args.save:
            parser.error("--pick requiere --save <slug>")
        return do_pick(args)
    return do_search(args)


if __name__ == "__main__":
    raise SystemExit(main())
