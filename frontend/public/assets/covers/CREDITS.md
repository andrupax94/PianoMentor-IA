<!-- description: Procedencia y licencia de los retratos usados como portadas del corpus. -->
<!-- context: Activos preparados para B-027.3 (selector de piezas); todas las imagenes son de dominio publico. -->

# Creditos de las portadas del corpus

Retratos usados como portada de las piezas del corpus. Todas las imagenes son de
**dominio publico** (PD-old), descargadas de Wikimedia Commons a 960 px de ancho.
**Sin texto superpuesto**: el titulo y el compositor los pinta la interfaz, no la
imagen.

| Archivo | Retratado | Obra | Autor | Fecha | Licencia | Fuente (Wikimedia Commons) |
|---|---|---|---|---|---|---|
| `bach.jpg` | Johann Sebastian Bach | Retrato con el Canon triplex a 6 Voc. | Elias Gottlob Haussmann | 1748 | Public domain | https://commons.wikimedia.org/wiki/File:Johann_Sebastian_Bach.jpg |
| `beethoven.jpg` | Ludwig van Beethoven | Retrato con el manuscrito de la Missa solemnis | Joseph Karl Stieler | 1820 | Public domain | https://commons.wikimedia.org/wiki/File:Joseph_Karl_Stieler%27s_Beethoven_mit_dem_Manuskript_der_Missa_solemnis.jpg |
| `bizet.jpg` | Georges Bizet | Retrato fotografico | Etienne Carjat | 1875 | Public domain | https://commons.wikimedia.org/wiki/File:Georges_Bizet_(flipped).jpg |
| `brahms.jpg` | Johannes Brahms | Retrato fotografico | C. Brasch, Berlin | 1889 | Public domain | https://commons.wikimedia.org/wiki/File:JohannesBrahms.jpg |
| `burgmuller.jpg` | Friedrich Burgmuller | Retrato litografico | Fr. Meyer | circa 1840 | Public domain | https://commons.wikimedia.org/wiki/File:Friedrich_Burgm%C3%BCller.jpg |
| `chopin.jpg` | Frederic Chopin | Daguerrotipo de Chopin | Louis-Auguste Bisson | 1849 | Public domain | https://commons.wikimedia.org/wiki/File:Frederic_Chopin_photo.jpeg |
| `debussy.jpg` | Claude Debussy | Retrato fotografico | Otto Wegener | 1908 | Public domain | https://commons.wikimedia.org/wiki/File:Claude_Debussy_portrait.jpg |
| `grieg.jpg` | Edvard Grieg | Retrato fotografico | Anders Beer Wilse | 1903 | Public domain | https://commons.wikimedia.org/wiki/File:Anders_Beer_Wilse_-_Edvard_Grieg_-_NMK.2006.5769_-_National_Museum_of_Art,_Architecture_and_Design.jpg |
| `joplin.jpg` | Scott Joplin | Retrato fotografico | Desconocido | 1907 | Public domain | https://commons.wikimedia.org/wiki/File:Scott_Joplin_portrait_photo_highres.jpg |
| `mendelssohn.jpg` | Felix Mendelssohn | Retrato al oleo | Eduard Magnus | 1846 | Public domain | https://commons.wikimedia.org/wiki/File:Felix_Mendelssohn_Bartholdy_by_Eduard_Magnus_(1833).jpg |
| `mozart.jpg` | Wolfgang Amadeus Mozart | Retrato de Mozart | Barbara Krafft | 1819 | Public domain | https://commons.wikimedia.org/wiki/File:Barbara_Krafft_-_Portr%C3%A4t_Wolfgang_Amadeus_Mozart_(1819).jpg |
| `satie.jpg` | Erik Satie | Detalle de The Bohemian, Poet of Montmartre | Ramon Casas | 1891 | Public domain | https://commons.wikimedia.org/wiki/File:The_Bohemian,_Poet_of_Monmartre_(Erik_Satie)_by_Ramon_Casas_-_detail.jpg |
| `schubert.jpg` | Franz Schubert | Retrato al acuarela | Wilhelm August Rieder | 1825 | Public domain | https://commons.wikimedia.org/wiki/File:Franz_Schubert,_watercolor_portrait_by_Wilhelm_August_Rieder,_1825.jpg |
| `schumann.jpg` | Robert Schumann | Retrato litografico | Josef Kriehuber | 1839 | Public domain | https://commons.wikimedia.org/wiki/File:Robert_Schumann_1839.jpg |
| `tchaikovsky.jpg` | Pyotr Ilyich Tchaikovsky | Retrato al oleo | Nikolai Kuznetsov | 1906 | Public domain | https://commons.wikimedia.org/wiki/File:Portr%C3%A4t_des_Komponisten_Pjotr_I._Tschaikowski_(1840-1893).jpg |

## Asignacion a las piezas

Las 64 piezas del corpus pertenecen a 15 compositores de terceros (mas p16, la
pieza propia, que no lleva portada); el retrato se elige por el slug del
compositor (minusculas, sin espacios):

- `bach.jpg` → p01, p02, p03, p04, p36, p37
- `mozart.jpg` → p05, p06, p07, p49, p50, p51
- `beethoven.jpg` → p08, p09, p10, p11, p17, p18, p63
- `chopin.jpg` → p12, p13, p14, p15, p28, p29, p30, p52, p53, p54, p55, p64
- `debussy.jpg` → p19, p20
- `satie.jpg` → p21, p22
- `joplin.jpg` → p23, p24, p58, p59, p60, p61, p62
- `schumann.jpg` → p25, p42, p43, p44, p45
- `grieg.jpg` → p26, p27, p46
- `brahms.jpg` → p31, p32
- `schubert.jpg` → p33, p34, p35
- `burgmuller.jpg` → p38, p39, p40, p41
- `tchaikovsky.jpg` → p47, p48
- `mendelssohn.jpg` → p56
- `bizet.jpg` → p57

## Notas

- Las imagenes conservan su proporcion original; el recorte (por ejemplo a cuadrado)
  queda pendiente del diseno final del selector.
- La composicion musical de las 63 piezas de terceros ya esta en dominio publico;
  la licencia del fichero MIDI concreto se documenta en `data/midi/catalog.json`.
- Las portadas nuevas se buscaron con el buscador multi-fuente de la skill
  `piano-mentor-add-piece` (`cover_search.py`): por defecto solo acepta
  dominio publico/CC0 y guarda la procedencia de cada imagen.
