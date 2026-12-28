<!-- description: Fuentes locales empaquetadas en public/fonts y sus licencias (M-001.4). -->
<!-- context: Sustituyen a Google Fonts en la web y en el APK; no se pide ninguna fuente a la red. -->

# Fuentes locales

| Fichero | Familia | Licencia | Origen |
|---|---|---|---|
| `manrope-latin-var.woff2` | Manrope (variable, 200–800) | SIL OFL 1.1 (`OFL-Manrope.txt`) | Google Fonts v23, subconjunto latin |
| `jetbrains-mono-latin-var.woff2` | JetBrains Mono (variable, 400–700) | SIL OFL 1.1 (`OFL-JetBrainsMono.txt`) | Google Fonts v24, subconjunto latin |
| `material-symbols-outlined.woff2` | Material Symbols Outlined (variable) | Apache 2.0 (`LICENSE-MaterialSymbols.txt`) | Google Fonts v391, subconjunto de iconos usados |

Manrope también se copia en `src/app/fonts/` porque `next/font/local`
(`src/app/fonts.ts`) necesita el fichero junto al código y lo sirve con hash
desde `_next/static/media`.

## Material Symbols

El fichero de `public/fonts/material-symbols-outlined.woff2` es un subconjunto
generado con `scripts/subset-material-symbols.py` a partir del woff2 completo
de Google Fonts (~4 MB). Conserva las reglas de ligadura (`rlig`) de los iconos
listados en el script. Si se añade un icono nuevo en la interfaz, hay que
añadirlo a `ICONS` y regenerar el subconjunto:

```powershell
pip install fonttools brotli
python scripts/subset-material-symbols.py ruta/al/woff2-completo
```
