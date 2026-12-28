"""Genera el subconjunto local de Material Symbols Outlined (M-001.4).

Uso:
    python scripts/subset-material-symbols.py <ruta-al-woff2-completo>

El woff2 completo se descarga de Google Fonts (licencia Apache 2.0, ver
public/fonts/LICENSE-MaterialSymbols.txt). El resultado va a
public/fonts/material-symbols-outlined.woff2 y conserva solo las letras ASCII,
dígitos, guion bajo y los glifos de los iconos que usa la app, con sus reglas
de ligadura (rlig). Si se añade un icono nuevo, añádelo a ICONS y regenera el
subconjunto; si no, el icono se verá como texto literal.

Requiere fonttools y brotli (pip install fonttools brotli).
"""

from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "fonts" / "material-symbols-outlined.woff2"

ICONS = [
    "menu_book",
    "schedule",
    "description",
    "lock",
    "settings",
    "expand_more",
    "construction",
    "link",
    "flag",
    "save",
    "login",
    "logout",
    "dns",
    "music_note",
    "person",
    "admin_panel_settings",
    "account_circle",
    "tune",
    "palette",
    "notifications",
    "shield",
    "help",
    "dashboard",
    "library_music",
    "group",
    "history",
    "smart_toy",
    "gavel",
    "chat_bubble",
    "monitor_heart",
    "database",
    "verified_user",
    "piano",
    "pause_circle",
    "volume_up",
    "visibility",
    "badge",
    "warning",
    "psychology",
    "storage",
    "school",
    "animation",
    "text_fields",
    "widgets",
    "translate",
    "mail",
    "info",
    "security",
    "cookie",
    "inventory_2",
    "dictionary",
    "play_circle",
    "build",
    "favorite",
]


def main() -> int:
    if len(sys.argv) != 2:
        print(__doc__)
        return 1
    source = Path(sys.argv[1])
    if not source.is_file():
        print(f"No existe el woff2 completo: {source}")
        return 1
    OUT.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        sys.executable,
        "-m",
        "fontTools.subset",
        str(source),
        f"--output-file={OUT}",
        "--flavor=woff2",
        # Letras ASCII (componentes de las ligaduras), dígitos, espacio, punto,
        # mayúsculas y guion bajo.
        "--unicodes=0020,002E,0030-0039,0041-005A,005F,0061-007A",
        "--glyphs=" + ",".join(ICONS),
        "--layout-features=rlig",
        "--no-layout-closure",
        "--no-hinting",
        "--desubroutinize",
    ]
    subprocess.run(cmd, check=True)
    print(f"OK: {len(ICONS)} iconos -> {OUT} ({OUT.stat().st_size} bytes)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
