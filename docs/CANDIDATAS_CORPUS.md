# Candidatas al corpus (post-MVP)

> **Estado:** ✅ **ALTA COMPLETADA (2026-12-03).** 46 piezas añadidas al corpus
> como `p19`–`p64` (64 piezas en total) siguiendo la skill
> `piano-mentor-add-piece`. 6 candidatas quedan descartadas de forma permanente
> (ver «Resultados» abajo). La **revisión manual en la práctica** de cada pieza
> (dificultad, calidad de la transcripción) queda pendiente por parte del
> usuario, como se acordó.

- **Fecha de la búsqueda:** 2026-12-03
- **Corpus tras el alta:** 64 piezas (p01–p64): las 18 previas (Bach ×4,
  Mozart ×3, Beethoven ×6, Chopin ×4 y la pieza propia p16) más 46 nuevas
  (p19–p64) de 11 compositores nuevos (Debussy, Satie, Joplin, Schumann,
  Grieg, Brahms, Schubert, Tchaikovsky, Bizet, Mendelssohn, Burgmüller) y
  ampliación de Bach, Mozart, Beethoven y Chopin.
- **Fuentes verificadas:**
  - Catálogo local de Mutopia (`catalog.json`, 1 873 piezas) → licencia leída
    del campo `license` de cada entrada.
  - Índice de Pianovera (75 MIDI, descarga directa sin cuenta) → todos PD,
    CC0 o CC BY-SA con licencia declarada en cada página.
- **Licencias admitidas por el proyecto (`ALLOWED_LICENSES`):** Public Domain,
  CC BY-SA 2.5/3.0 y CC0. **CC BY-SA 4.0 y CC BY simple no entran.**

---

## Resultados del alta (2026-12-03)

**46 piezas aptas → `p19`–`p64`** (23 de Mutopia con licencia verificada en el
catálogo local + 23 de Pianovera CC0). Fase 1: 43 aptas de 52 candidatas
(`descarga_lote.py` → `candidatas/resultados.json`); fase 2: 6 reemplazos +
10 cambios de fuente Pianovera → Mutopia donde existía (`descarga_v2.py` →
`candidatas/resultados_v2.json`). Las duraciones de Pianovera se cruzaron con
el JSON-LD de cada página FAQ: 25/25 coinciden (±1 s).

**6 descartes permanentes:**

| Pieza | Motivo |
|-------|--------|
| Musette in D BWV Anh. 126 (Anónimo/Bach) | Rangos de mano sin solape **en ambas fuentes** (Mutopia y Pianovera) |
| Gymnopédie No. 2 (Satie) | Rangos de mano sin solape **en ambas fuentes** |
| Military March No. 1 (Schubert) | 4 pistas con notas (no 2) y sin solape de rangos |
| Consolation No. 3 (Liszt) | **CC BY 3.0** (no está en `ALLOWED_LICENSES`) |
| Prelude Op. 3 No. 2 (Rachmaninoff) | **CC BY-SA 4.0** (no admitida) |
| Prelude Op. 23 No. 5 (Rachmaninoff) | **CC BY-SA 4.0** (no admitida) |

**Correcciones y notas:**

- Opus corregidos: *Old French Song* = Op. 39 No. 16; *March of the Wooden
  Soldiers* = Op. 39 No. 5.
- `mozart_sonata_k545_3` volvió a Pianovera: la copia de Mutopia (1007) tiene
  pistas `[2, 3]`, fuera de la validación.
- `joplin_magnetic_rag` dura 12:40 en ambas fuentes: Pianovera lo documenta en
  su FAQ (191 compases con repeticiones, a 60 bpm). Se conserva; el usuario lo
  revisa en la práctica.
- Los MIDI de Pianovera usan plantilla de práctica a **60 BPM / tpq=1000**
  (no es defecto: la duración real se calcula igual) — la densidad notacional
  por segundo de estas piezas queda por tanto baja y puede inflar la banda de
  dificultad; calibrar en la revisión manual.
- Dificultades asignadas por densidad (notas/s) frente a las bandas existentes
  (principiante 2.75–7.00, intermedio 3.92–9.74, avanzado 6.33–15.26).
- Portadas: 11 retratos nuevos PD de Wikimedia Commons descargados a 960 px y
  documentados en `frontend/public/assets/covers/CREDITS.md`.

---

## Tabla A — licencia verificada en Mutopia (la más fiable)

| # | Pieza | Compositor | Dif. | Dur. | Licencia | Fuente |
|---|-------|-----------|------|------|----------|--------|
| 1 | Clair de Lune (Suite Bergamasque) | Debussy | int-avz | 5:23 | **PD** | [Mutopia 1778](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1778) · [Pianovera](https://pianovera.com/en/midi/clair-de-lune/) |
| 2 | Première Arabesque | Debussy | int | 2:56 | **PD** | [Mutopia 1777](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1777) |
| 3 | Gymnopédie No. 1 | Satie | princ | 2:21 | **PD** | [Mutopia 37](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=37) · [Pianovera](https://pianovera.com/en/midi/gymnopedie-1/) |
| 4 | Gymnopédie No. 2 | Satie | princ | 3:15 | **PD** | [Mutopia 38](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=38) |
| 5 | Gymnopédie No. 3 | Satie | princ | 3:00 | **PD** | [Mutopia 39](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=39) |
| 6 | The Entertainer | Joplin | int | 4:13 | **PD** | [Mutopia 263](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=263) · [Pianovera](https://pianovera.com/en/midi/the-entertainer/) |
| 7 | Maple Leaf Rag | Joplin | avz | 2:24 | **PD** | [Mutopia 23](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=23) · [Pianovera](https://pianovera.com/en/midi/maple-leaf-rag/) |
| 8 | Träumerei (Kinderszenen) | Schumann | princ | 1:51 | **PD** | [Mutopia 504](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=504) · [Pianovera](https://pianovera.com/en/midi/traumerei/) |
| 9 | In the Hall of the Mountain King | Grieg | int | 2:25 | **PD** | [Mutopia 1888](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1888) · [Pianovera](https://pianovera.com/en/midi/antre-du-roi-de-la-montagne/) |
| 10 | Wedding Day at Troldhaugen | Grieg | avz | 6:06 | **PD** | [Mutopia 781](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=781) |
| 11 | Nocturne Op. 9 No. 2 | Chopin | avz | 3:22 | **CC BY-SA 3.0** | [Mutopia 1590](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1590) · [Pianovera](https://pianovera.com/en/midi/nocturne-op9-no2/) |
| 12 | Nocturne Op. 9 No. 1 | Chopin | avz | 4:24 | **CC BY-SA 2.5** | [Mutopia 582](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=582) |
| 13 | Nocturne Op. 27 No. 2 | Chopin | avz | 4:27 | **CC BY-SA 3.0** | [Mutopia 486](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=486) · [Pianovera](https://pianovera.com/en/midi/nocturne-op27-no2/) |
| 14 | Waltz Op. 39 No. 15 | Brahms | int | 1:08 | **PD** | [Mutopia 794](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=794) · [Pianovera](https://pianovera.com/en/midi/brahms-valse-15/) |
| 15 | Intermezzo Op. 118 No. 2 | Brahms | avz | 4:39 | **PD** | [Mutopia 535](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=535) · [Pianovera](https://pianovera.com/en/midi/brahms-intermezzo-op118-no2/) |
| 16 | Impromptu Op. 90 No. 3 | Schubert | avz | 5:54 | **PD** | [Mutopia 1193](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1193) · [Pianovera](https://pianovera.com/en/midi/impromptu-op90-3/) |
| 17 | Impromptu Op. 90 No. 4 | Schubert | avz | 7:35 | **PD** | [Mutopia 1552](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1552) · [Pianovera](https://pianovera.com/en/midi/impromptu-op90-4/) |
| 18 | Moment Musical No. 3 | Schubert | int | 1:57 | **PD** | [Mutopia 1023](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1023) · [Pianovera](https://pianovera.com/en/midi/moment-musical-3/) |

## Tabla B — descarga directa en Pianovera (licencia a confirmar en la página al dar de alta)

Pianovera declara que todos sus MIDI vienen de Mutopia (PD/CC) o son CC0
propios, y que cada pieza revisa manos, duración y pedal. Aun así, **al añadir
hay que leer la licencia de la página de la pieza** y comprobar que entra en
`ALLOWED_LICENSES`.

### Principiante

| Pieza | Compositor | Descarga directa (.mid) |
|-------|-----------|--------------------------|
| Minuet in G **menor** BWV Anh. 115 | Petzold | [menuet-sol-mineur](https://pianovera.com/assets/partitions/menuet-sol-mineur/menuet-sol-mineur.mid) |
| La Candeur Op. 100 No. 1 | Burgmüller | [burgmuller-candeur](https://pianovera.com/assets/partitions/burgmuller-candeur/burgmuller-candeur.mid) |
| Arabesque Op. 100 No. 2 | Burgmüller | [burgmuller-arabesque](https://pianovera.com/assets/partitions/burgmuller-arabesque/burgmuller-arabesque.mid) |
| Innocence Op. 100 No. 5 | Burgmüller | [burgmuller-innocence](https://pianovera.com/assets/partitions/burgmuller-innocence/burgmuller-innocence.mid) |
| Ballade Op. 100 No. 15 | Burgmüller | [burgmuller-ballade](https://pianovera.com/assets/partitions/burgmuller-ballade/burgmuller-ballade.mid) |
| The Happy Farmer | Schumann | [gai-laboureur](https://pianovera.com/assets/partitions/gai-laboureur/gai-laboureur.mid) |
| The Wild Horseman | Schumann | [cavalier-sauvage](https://pianovera.com/assets/partitions/cavalier-sauvage/cavalier-sauvage.mid) |
| Melody (Album for the Young No. 1) | Schumann | [melodie-schumann](https://pianovera.com/assets/partitions/melodie-schumann/melodie-schumann.mid) |
| Scenes from Childhood No. 1 | Schumann | [kinderszenen-1](https://pianovera.com/assets/partitions/kinderszenen-1/kinderszenen-1.mid) |
| Åse's Death (Peer Gynt) | Grieg | [mort-d-ase](https://pianovera.com/assets/partitions/mort-d-ase/mort-d-ase.mid) |
| March of the Wooden Soldiers | Chaikovski | [marche-soldats-bois](https://pianovera.com/assets/partitions/marche-soldats-bois/marche-soldats-bois.mid) |
| Old French Song | Chaikovski | [vieille-chanson-francaise](https://pianovera.com/assets/partitions/vieille-chanson-francaise/vieille-chanson-francaise.mid) |
| Musette in D BWV Anh. 126 | Anónimo | [bach-musette](https://pianovera.com/assets/partitions/bach-musette/bach-musette.mid) |
| Prelude in C **menor** BWV 847 | Bach | [prelude-bwv-847](https://pianovera.com/assets/partitions/prelude-bwv-847/prelude-bwv-847.mid) |

### Intermedio

| Pieza | Compositor | Descarga directa (.mid) |
|-------|-----------|--------------------------|
| Fantasia K. 397 | Mozart | [mozart-fantaisie-re-mineur](https://pianovera.com/assets/partitions/mozart-fantaisie-re-mineur/mozart-fantaisie-re-mineur.mid) |
| Sonata Facile K. 545 — 1.º / 2.º / 3.º | Mozart | [mov.1](https://pianovera.com/assets/partitions/sonata-facile/sonata-facile.mid) · [mov.2](https://pianovera.com/assets/partitions/sonata-facile-2/sonata-facile-2.mid) · [mov.3](https://pianovera.com/assets/partitions/sonata-facile-3/sonata-facile-3.mid) |
| Raindrop Prelude Op. 28 No. 15 | Chopin | [prelude-goutte-eau](https://pianovera.com/assets/partitions/prelude-goutte-eau/prelude-goutte-eau.mid) |
| Nocturne Op. 72 No. 1 | Chopin | [nocturne-op72-no1](https://pianovera.com/assets/partitions/nocturne-op72-no1/nocturne-op72-no1.mid) |
| Prelude Op. 28 No. 6 | Chopin | [chopin-prelude-6](https://pianovera.com/assets/partitions/chopin-prelude-6/chopin-prelude-6.mid) |
| Prelude Op. 28 No. 20 | Chopin | [chopin-prelude-20](https://pianovera.com/assets/partitions/chopin-prelude-20/chopin-prelude-20.mid) |
| Venetian Gondola Song Op. 30 No. 6 | Mendelssohn | [mendelssohn-gondoliere-op30-no6](https://pianovera.com/assets/partitions/mendelssohn-gondoliere-op30-no6/mendelssohn-gondoliere-op30-no6.mid) |
| Consolation No. 3 | Liszt | [consolation-3](https://pianovera.com/assets/partitions/consolation-3/consolation-3.mid) |
| Carmen · Preludio | Bizet | [carmen-prelude](https://pianovera.com/assets/partitions/carmen-prelude/carmen-prelude.mid) |
| Peacherine Rag | Joplin | [peacherine-rag](https://pianovera.com/assets/partitions/peacherine-rag/peacherine-rag.mid) |
| Elite Syncopations | Joplin | [elite-syncopations](https://pianovera.com/assets/partitions/elite-syncopations/elite-syncopations.mid) |
| Pineapple Rag | Joplin | [pineapple-rag](https://pianovera.com/assets/partitions/pineapple-rag/pineapple-rag.mid) |
| Solace | Joplin | [solace-joplin](https://pianovera.com/assets/partitions/solace-joplin/solace-joplin.mid) |
| Military March No. 1 | Schubert | [marche-militaire](https://pianovera.com/midi/files/marche-militaire.mid) |

### Avanzado

| Pieza | Compositor | Descarga directa (.mid) |
|-------|-----------|--------------------------|
| Prelude Op. 3 No. 2 en Do♯ menor | Rachmaninoff | [rachmaninov-prelude-do-diese-mineur](https://pianovera.com/assets/partitions/rachmaninov-prelude-do-diese-mineur/rachmaninov-prelude-do-diese-mineur.mid) |
| Prelude Op. 23 No. 5 en Sol menor | Rachmaninoff | [rachmaninov-prelude-op23-no5](https://pianovera.com/assets/partitions/rachmaninov-prelude-op23-no5/rachmaninov-prelude-op23-no5.mid) |
| Rondo a capriccio Op. 129 | Beethoven | [rondo-capriccio](https://pianovera.com/assets/partitions/rondo-capriccio/rondo-capriccio.mid) |
| Ballade No. 1 Op. 23 (11:35 — muy larga) | Chopin | [ballade-1-chopin](https://pianovera.com/assets/partitions/ballade-1-chopin/ballade-1-chopin.mid) |
| Magnetic Rag | Joplin | [magnetic-rag](https://pianovera.com/assets/partitions/magnetic-rag/magnetic-rag.mid) |

## Tabla C — pendiente de fuente con licencia limpia

Estas eran candidatas reconocibles que **no** aparecen en Mutopia con licencia
admitida ni en Pianovera; hace falta localizar una fuente (o ampliar
`ALLOWED_LICENSES`):

| Pieza | Problema |
|-------|----------|
| Gnossienne No. 1 / No. 3 (Satie) | Mutopia: **CC BY-SA 4.0** (no admitida). Pianovera las publica — comprobar si su copia es CC0 propio antes de usar. |
| Arabesque No. 2 (Debussy) | Mutopia: **CC BY-SA 4.0**; mismo caso que arriba con Pianovera. |
| The Blue Danube (tema) | Mutopia: **CC BY-SA 4.0**. |
| Night on Bald Mountain (Mussorgsky) | Mutopia: **CC BY 3.0** (sin SA → no admitida). |
| Solfegietto en Do menor (C.P.E. Bach) | Sin fuente verificada aún (piano-midi.de no especifica versión de licencia). |
| Canon en Re (Pachelbel) | Solo arreglo para violín en Mutopia; falta arreglo de piano con licencia limpia. |
| Sonatina Op. 36 No. 1 (Clementi) | Sin entrada en Mutopia/Pianovera. |
| El cisne (Saint-Saëns) | Sin fuente verificada (reducción para piano). |
| Ode a la Alegría / Eine kleine Nachtmusik (reducciones) | Reducciones: verificar que son ≤2 pistas con notas antes de nada (lección de p17). |
| Asturias (Albéniz) | En piano-midi.de sin versión de licencia clara. Mutopia sí tiene *Rumores de la Caleta* (PD) como alternativa reconocible. |
| Rhapsody in Blue (Gershwin) | Reducción pendiente de localizar con licencia. |
| Pavana (Ravel) | Sin entrada en Mutopia/Pianovera. |

---

## Reglas de alta (ejecutadas el 2026-12-03)

1. **Pieza de piano, ≤2 pistas con notas** → `analyze_piece.py` antes de nada
   (reducciones orquestales fuera, como la lección de p17). ✅
2. Portada con retrato **PD de Wikimedia Commons** para el compositor nuevo.
   ✅ Los 11 retratos nuevos (Debussy, Satie, Joplin, Schumann, Grieg, Brahms,
   Schubert, Tchaikovsky, Mendelssohn, Bizet, Burgmüller) están descargados y
   documentados en `CREDITS.md`; Liszt y Rachmaninoff no hacen falta (piezas
   descartadas). El script `cover_search.py` amplía la búsqueda a más fuentes.
3. Entrada en `catalog.json` respetando `ALLOWED_LICENSES`. ✅
4. Recuento de tests que fijan número de piezas + recarga obligatoria de
   SQLite (ver skill `piano-mentor-add-piece`). ✅
5. **Revisión manual del usuario en la práctica** antes de dar por buena cada
   una. ⏳ **PENDIENTE** (dificultad y calidad de transcripción).
