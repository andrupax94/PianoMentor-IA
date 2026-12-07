# description: Script que combina base + filetree real + files.csv y escribe ARCHITECTURE.md.
# context: Ejecutar con python tras editar la base o el CSV; no modifica la base. Localiza la raíz del repo por .git, así que funciona desde cualquier carpeta.

"""Genera ARCHITECTURE.md desde architecture_base.md + filetree real + files.csv.

Uso (desde cualquier carpeta; el script localiza la raíz del repo):
    python docs/architecture/generate_architecture.py            # solo regenera ARCHITECTURE.md
    python docs/architecture/generate_architecture.py --write    # escribe cabeceras en archivos + regenera
    python docs/architecture/generate_architecture.py --write --dry-run   # previsualiza sin escribir

Reglas:
- Lee `docs/architecture/architecture_base.md` (fuente manual, NO la modifica).
- Lee `docs/architecture/files.csv` (columnas: path,description,context).
- Genera el filetree real del repo (omite ruido: .git, __pycache__, node_modules, .next, etc.;
  el banco de muestras de frontend/public/audio/ se refleja solo con su manifiesto, y los
  archivos locales ignorados —SKIP_NAMES, como nota.txt— no entran porque no se clonan).
- Escribe `ARCHITECTURE.md` = base + Anexo A (filetree) + Anexo B (tabla del CSV).
- Con --write, inserta `description` y `context` del CSV como comentario de
  cabecera en cada archivo (estilo según extensión: `#`, `//`, `<!-- -->`, `/* */`).
  Reemplaza la cabecera anterior si existe; nunca duplica. Sin --write no toca código.
- Nunca modifica la base ni el CSV. Reejecutable sin duplicar anexos ni cabeceras.
"""

from __future__ import annotations

import csv
import re
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent


def _repo_root(start: Path) -> Path:
    """Sube desde el script hasta el primer ancestro con `.git` (o `AGENTS.md`)."""
    for candidate in (start, *start.parents):
        if (candidate / ".git").exists() or (candidate / "AGENTS.md").is_file():
            return candidate
    raise SystemExit(f"[ERROR] No se encontró la raíz del repo desde {start}")


ROOT = _repo_root(HERE)
SCRIPT_REL = Path(__file__).resolve().relative_to(ROOT).as_posix()
BASE = HERE / "architecture_base.md"
CSV = HERE / "files.csv"
CSV_REL = CSV.relative_to(ROOT).as_posix()
OUT = ROOT / "ARCHITECTURE.md"

SKIP_DIRS = {
    ".git",
    "__pycache__",
    ".pytest_cache",
    ".mypy_cache",
    ".ruff_cache",
    "node_modules",
    ".next",
    ".venv",
    "venv",
    "env",
    ".nx",
    ".turbo",
    "htmlcov",
    ".work",
    "out",
    "dist",
    "build",
    # Trabajo local que nunca se versiona (ver .gitignore y la política de issues):
    "scratchpad",
    ".cache",
}

SKIP_SUFFIXES = {".pyc", ".pyo", ".bak", ".skill"}
# Archivos locales que no son parte del proyecto (están en .gitignore): no se
# documentan aunque existan en disco, porque no los recibirá nadie al clonar.
SKIP_NAMES = {"opencode.exe", "nota.txt"}


def tracked_paths() -> set[str] | None:
    """Rutas que git conoce (indexadas o confirmadas). None si git falla.

    El filetree documenta lo que alguien recibe al clonar: los ficheros
    todavía sin `git add` (trabajo local en curso de otra sesión, por ejemplo)
    no aparecen hasta que se versionan.
    """
    try:
        result = subprocess.run(
            ["git", "ls-files", "-z"],
            cwd=ROOT,
            capture_output=True,
            check=True,
            timeout=60,
        )
    except Exception:  # noqa: BLE001 - sin git se documenta el disco tal cual
        return None
    return {p for p in result.stdout.decode("utf-8", "replace").split("\0") if p}
# Ficheros locales con secretos (.env, .env.local, .env.production…): sus
# nombres no se documentan aunque existan en disco. La excepción es
# .env.example, versionado y solo con placeholders.
SKIP_ENV_EXAMPLE = ".env.example"

# Dentro de data/ solo se documentan los archivos versionados (el resto es volátil).
DATA_TRACKED_FILES = {".gitkeep", "catalog.json"}

# El banco de muestras son 120 binarios casi idénticos: en el filetree solo se
# refleja el manifiesto y la carpeta, el detalle está en files.csv.
ASSET_PREFIX = ("frontend", "public", "audio")
ASSET_TRACKED_FILES = {"manifest.json"}

# Estilo de comentario por extensión. None = sin sintaxis de comentario (se omite en --write).
HASH_SUFFIXES = {".py", ".toml", ".yml", ".yaml", ".sh", ".ps1", ".example", ".gitignore", ""}
SLASH_SUFFIXES = {".js", ".mjs", ".ts", ".tsx"}
HASH_NAMES = {"Dockerfile", ".env.example", ".gitignore"}

WRITE_SKIP_SUFFIXES = {".json", ".jsonl"}  # modificarlos rompería contratos/esquemas
WRITE_SKIP_NAMES = {"files.csv", ".gitkeep", "LICENSE", "ARCHITECTURE.md"}

HEADER_KEYS = ("description", "context")
SCAN_LINES = 15


def one_line(text: str) -> str:
    return re.sub(r"\s+", " ", text or "").strip()


def comment_style(path: Path) -> str | None:
    if path.name in WRITE_SKIP_NAMES or path.suffix.lower() in WRITE_SKIP_SUFFIXES:
        return None
    if path.name in HASH_NAMES:
        return "hash"
    suffix = path.suffix.lower()
    if suffix in HASH_SUFFIXES:
        # Archivos sin extensión solo si son nombres conocidos (ya filtrados arriba)
        if suffix == "" and path.name not in HASH_NAMES:
            return None
        return "hash"
    if suffix in SLASH_SUFFIXES:
        return "slash"
    if suffix in (".md", ".svg"):
        # SVG es XML: los comentarios <!-- --> antes del elemento raíz son válidos
        return "html"
    if suffix == ".css":
        return "css"
    return None


def header_block(style: str, description: str, context: str) -> list[str]:
    desc, ctx = one_line(description), one_line(context)
    if style == "hash":
        return [f"# description: {desc}", f"# context: {ctx}"]
    if style == "slash":
        return [f"// description: {desc}", f"// context: {ctx}"]
    if style == "html":
        return [f"<!-- description: {desc} -->", f"<!-- context: {ctx} -->"]
    if style == "css":
        desc = desc.replace("*/", "* /")
        ctx = ctx.replace("*/", "* /")
        return [f"/* description: {desc} */", f"/* context: {ctx} */"]
    raise ValueError(style)


def header_key_re(style: str) -> re.Pattern[str]:
    if style == "hash":
        return re.compile(r"^\s*#\s*(description|context)\s*:", re.IGNORECASE)
    if style == "slash":
        return re.compile(r"^\s*//\s*(description|context)\s*:", re.IGNORECASE)
    if style == "html":
        return re.compile(r"^\s*<!--\s*(description|context)\s*:", re.IGNORECASE)
    if style == "css":
        return re.compile(r"^\s*/\*\s*(description|context)\s*:", re.IGNORECASE)
    raise ValueError(style)


def apply_header(path: Path, description: str, context: str, dry_run: bool) -> str:
    """Inserta o reemplaza la cabecera. Devuelve: written | unchanged | skipped:<motivo>."""
    try:
        raw = path.read_bytes()
    except OSError:
        return "skipped:no-legible"
    if b"\x00" in raw[:8192]:
        return "skipped:binario"
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        return "skipped:binario"
    # Normalizar saltos de línea para comparar bien (el disco puede tener CRLF)
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    style = comment_style(path)
    if style is None:
        return "skipped:sin-sintaxis-de-comentario"

    lines = text.splitlines()
    key_re = header_key_re(style)
    # Quitar cabeceras previas dentro de las primeras líneas (evita duplicados).
    # En css/html la cabecera puede ocupar VARIAS líneas (el comentario abre en
    # `/* context: …` y cierra `*/` más abajo): la continuación hay que TRAGARSELA,
    # porque si no queda suelta fuera del comentario nuevo de una línea y rompe
    # la sintaxis del fichero (ocurrió con PlaybackArea.module.css y
    # ChatSpotlight.module.css: «Parsing CSS source code failed» en el build).
    kept: list[str] = []
    removed = 0
    # Token de cierre del comentario según estilo: `*/` en CSS, `-->` en HTML.
    # (Con el cierre mal puesto, el consumido se comía el cuerpo entero del
    # fichero: ocurrió con 34 .md/.svg el 2026-12-07.)
    close_token = "*/" if style == "css" else "-->"
    consuming_block = False
    for i, line in enumerate(lines):
        if consuming_block:
            if close_token in line:
                consuming_block = False
                removed += 1  # la línea del cierre también era cabecera
            continue
        if i < SCAN_LINES and key_re.match(line):
            removed += 1
            if style in ("css", "html") and close_token not in line:
                consuming_block = True
            continue
        kept.append(line)

    block = header_block(style, description, context)
    # Quitar blancos iniciales residuales tras la limpieza (si no, ocultan shebang/frontmatter)
    while kept and kept[0].strip() == "":
        kept.pop(0)
    insert_at = 0
    if kept and kept[0].startswith("#!"):
        insert_at = 1
    elif kept and kept[0].startswith("<?xml"):
        # SVG/XML con declaración: debe seguir siendo el primer byte del
        # documento (un comentario antes la invalida y el icono se rompe),
        # así que la cabecera va justo después de ella.
        insert_at = 1
    elif kept and kept[0].strip() == "---":
        # Frontmatter YAML (SKILL.md): la cabecera va después del bloque ---...---
        for i in range(1, min(30, len(kept))):
            if kept[i].strip() in ("---", "..."):
                insert_at = i + 1
                break
    # Evitar línea en blanco duplicada entre cabecera y cuerpo
    rest = kept[insert_at:]
    while rest and rest[0].strip() == "":
        rest.pop(0)
    new_lines = kept[:insert_at] + block + [""] + rest
    new_text = "\n".join(new_lines) + "\n"

    if new_text == text:
        return "unchanged"
    if not dry_run:
        path.write_text(new_text, encoding="utf-8")  # UTF-8 sin BOM
    return "written" if not dry_run else "would-write"


def iter_tree_lines() -> list[str]:
    """Devuelve el filetree como lista de líneas `path/` o `path` ordenadas."""
    entries: list[str] = []
    tracked = tracked_paths()
    tracked_dirs: set[str] = set()
    if tracked is not None:
        for item in tracked:
            parts = item.split("/")
            for index in range(1, len(parts)):
                tracked_dirs.add("/".join(parts[:index]))
    for path in sorted(ROOT.rglob("*")):
        try:
            rel = path.relative_to(ROOT)
        except ValueError:
            continue
        parts = rel.parts
        if any(p in SKIP_DIRS for p in parts):
            continue
        # Solo se documentan ficheros que git conoce (staged o confirmados).
        if tracked is not None:
            posix = rel.as_posix()
            if path.is_file():
                if posix not in tracked:
                    continue
            elif posix not in tracked_dirs:
                continue
        name = path.name
        if name in SKIP_NAMES:
            continue
        if path.is_file() and name.startswith(".env") and name != SKIP_ENV_EXAMPLE:
            continue
        if path.is_file() and path.suffix in SKIP_SUFFIXES:
            continue
        # Omitir contenido volátil de data/ (solo los archivos versionados)
        if parts[0] == "data" and path.is_file() and name not in DATA_TRACKED_FILES:
            continue
        # El banco de muestras es un lote de binarios: solo se refleja el manifiesto
        if parts[: len(ASSET_PREFIX)] == ASSET_PREFIX and path.is_file() and name not in ASSET_TRACKED_FILES:
            continue
        suffix = "/" if path.is_dir() else ""
        entries.append(rel.as_posix() + suffix)
    # Quitar la propia salida generada y directorios vacíos de ruido ya filtrados
    entries = [e for e in entries if e != "ARCHITECTURE.md"]
    return entries


def read_csv_rows() -> list[dict[str, str]]:
    with CSV.open("r", encoding="utf-8-sig", newline="") as fh:
        reader = csv.DictReader(fh)
        rows = []
        for row in reader:
            path = (row.get("path") or "").strip()
            if not path:
                continue
            rows.append(
                {
                    "path": path,
                    "description": (row.get("description") or "").strip(),
                    "context": (row.get("context") or "").strip(),
                }
            )
    return rows


def md_escape(text: str) -> str:
    return text.replace("|", "\\|").replace("\n", " ").strip()


def build_annex(tree: list[str], rows: list[dict[str, str]]) -> str:
    stamp = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    lines = [
        "---",
        "",
        f"> Anexo generado automáticamente el {stamp} por `{SCRIPT_REL}`. No editar a mano.",
        "",
        "## Anexo A — Filetree real del repositorio",
        "",
        "```text",
        "piano-mentor-ai/",
    ]
    lines.extend(f"├── {e}" for e in tree)
    lines.append("```")
    lines.append("")
    lines.append(f"## Anexo B — Contexto por archivo (`{CSV_REL}`)")
    lines.append("")
    lines.append("| Ruta | Descripción | Contexto para el agente |")
    lines.append("|---|---|---|")
    for r in rows:
        lines.append(
            f"| `{md_escape(r['path'])}` | {md_escape(r['description'])} | {md_escape(r['context'])} |"
        )
    lines.append("")
    lines.append(
        f"_Para añadir un archivo nuevo: agrega su fila en `{CSV_REL}` "
        f"y ejecuta `python {SCRIPT_REL}`._"
    )
    lines.append("")
    return "\n".join(lines)


def main() -> None:
    flags = set(sys.argv[1:])
    write_mode = "--write" in flags
    dry_run = "--dry-run" in flags

    if not BASE.exists():
        raise SystemExit(f"[ERROR] No existe la base: {BASE}")
    if not CSV.exists():
        raise SystemExit(f"[ERROR] No existe el CSV: {CSV}")

    rows = read_csv_rows()

    if write_mode:
        stats: dict[str, int] = {}
        for r in rows:
            target = ROOT / r["path"]
            if not target.exists():
                print(f"  [omitido] {r['path']} (no existe en disco)")
                stats["skipped:no-existe"] = stats.get("skipped:no-existe", 0) + 1
                continue
            if target.is_dir():
                print(f"  [omitido] {r['path']} (es carpeta)")
                stats["skipped:carpeta"] = stats.get("skipped:carpeta", 0) + 1
                continue
            if not r["description"] and not r["context"]:
                print(f"  [omitido] {r['path']} (fila vacía en CSV)")
                stats["skipped:vacio"] = stats.get("skipped:vacio", 0) + 1
                continue
            result = apply_header(target, r["description"], r["context"], dry_run)
            stats[result] = stats.get(result, 0) + 1
            if result in ("written", "would-write"):
                print(f"  [{'escrito' if result == 'written' else 'escribiría'}] {r['path']}")
            elif result == "unchanged":
                print(f"  [igual] {r['path']}")
            else:
                print(f"  [omitido] {r['path']} ({result.split(':', 1)[1]})")
        label = " (dry-run, sin cambios)" if dry_run else ""
        print(f"[WRITE{label}] {stats}")

    base_text = BASE.read_text(encoding="utf-8").rstrip() + "\n"
    tree = iter_tree_lines()
    annex = build_annex(tree, rows)

    if not dry_run:
        OUT.write_text(base_text + "\n" + annex, encoding="utf-8")
        print(f"[DONE] {OUT} generado desde {BASE.name} + filetree ({len(tree)} entradas) + {CSV.name} ({len(rows)} filas).")
    else:
        print(f"[DRY-RUN] {OUT} no modificado; filetree ({len(tree)} entradas), CSV ({len(rows)} filas).")

    # Avisos útiles (no bloquean): CSV vs realidad
    real_files = {e.rstrip("/") for e in tree}
    # Normalizar barras finales: una fila de carpeta (`frontend/public/audio/piano/`)
    # debe compararse con el filetree, que la escribe sin ellas.
    csv_paths = {r["path"].rstrip("/") for r in rows} - {"ARCHITECTURE.md"}
    missing = sorted(csv_paths - real_files)
    # Solo avisar de archivos fuente relevantes, no de carpetas genéricas
    relevant_missing = [m for m in missing if not m.startswith("docs/issues/")]
    if relevant_missing:
        print("[WARN] En files.csv pero fuera del filetree (no versionados en git o no existen):")
        for m in relevant_missing:
            print(f"  - {m}")


if __name__ == "__main__":
    main()
