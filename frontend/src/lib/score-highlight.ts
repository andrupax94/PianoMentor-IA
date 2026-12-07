// description: Resaltado de notas sonando en la partitura (B-037.3): diffSounding(current, next) devuelve {add, remove} con dedup del timemap; el rAF de ScoreStrip lo usa para tocar el DOM lo mínimo (classList add/remove), sin re-render de React. Puro y sin DOM, testeado en score-highlight.test.ts.
// context: B-037.3; el timemap vive en verovio-loader (soundingNoteIdsAt) y el color es CSS (g.note.sounding → fill var(--gold)); aquí solo la matemática del diff mínimo.

/**
 * Cambios a aplicar: `add` gana la clase de resaltado, `remove` la pierde.
 * Determinista: mismas entradas → mismos cambios, y no toca los ids que ya
 * estaban bien (el DOM no se re-toca en cada frame).
 */
export function diffSounding(
  current: ReadonlySet<string>,
  next: readonly string[],
): { add: string[]; remove: string[] } {
  const nextSet = new Set(next); // sin duplicados: el timemap puede repetir ids
  const add = [...nextSet].filter((id) => !current.has(id));
  const remove = [...current].filter((id) => !nextSet.has(id));
  return { add, remove };
}

/** Entrada del timemap de Verovio: instante (ms) e ids de notas que EMPIEZAN ahí. */
export interface TimemapEntry {
  tstamp: number;
  on: readonly string[];
}

/**
 * Ids de las notas cuyo onset cae en la ventana [fromMs, toMs] del timemap.
 *
 * Puro: la lista viene ordenada por `tstamp` (Verovio la entrega así) y aquí
 * solo se filtra. Sin timemap o con ventanas invertidas, vacío.
 */
export function idsStartingBetween(
  entries: readonly TimemapEntry[],
  fromMs: number,
  toMs: number,
): string[] {
  if (entries.length === 0 || fromMs > toMs) return [];
  return entries.flatMap((entry) =>
    entry.tstamp >= fromMs && entry.tstamp <= toMs ? [...entry.on] : [],
  );
}
