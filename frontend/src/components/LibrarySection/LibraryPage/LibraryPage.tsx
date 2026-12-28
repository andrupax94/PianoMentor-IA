// description: Página de la Library (cliente): pide el corpus con getPieceList('corpus'), filtra y ordena las piezas (LibraryFilters + SortState) con la lógica pura de library.ts, pagina, guarda la pieza seleccionada y compone el hero de detalle, el panel de filtros colapsable (oculto por defecto) y la rejilla de tarjetas. Además es dueña del transporte de preview, así que reproduce la pieza pulsada sin salir de la lista.
// context: B-027.3/B-027.4/M-001.3; cambiar cualquier filtro o el orden vuelve a la primera página. El estado filtersOpen vive aquí y el botón del hero lo alterna. La decisión del play por tarjeta vive en src/lib/library-preview.ts y las partituras del preview se cachean en memoria mientras dura la visita. Desde M-001.3 lee la sesión por la fachada común, avisa de tokens inválidos y recarga el corpus al cambiar la sesión sin recarga de página (Android).

// El play de cada tarjeta suena aquí mismo con el motor del piano (src/lib/usePlayback),
// sin navegar a Learn: el transporte de esta página es propio y muere al desmontarla.

"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { getPieceList, getPieceNotes, type PieceNotesResponse } from "../../../lib/api-client";
import {
  getSession,
  isInvalidAuthError,
  subscribeAuthSession,
} from "../../../lib/auth-session";
import {
  EMPTY_FILTERS,
  matchesFilters,
  paginate,
  sortSongs,
  toSongs,
  type LibraryFilters,
  type Song,
  type SortState,
} from "../../../lib/library";
import { previewStep } from "../../../lib/library-preview";
import { usePlayback } from "../../../lib/usePlayback";

import { LibraryToolbar } from "../LibraryToolbar/LibraryToolbar";
import { SongDetailPanel } from "../SongDetailPanel/SongDetailPanel";
import { SongTable } from "../SongTable/SongTable";
import { TablePagination } from "../TablePagination/TablePagination";
import styles from "./LibraryPage.module.css";

/** Piezas por página en la rejilla. */
const PAGE_SIZE = 10;

type LoadState = "loading" | "ready" | "error";

export function LibraryPage() {
  const [songs, setSongs] = useState<Song[]>([]);
  const [state, setState] = useState<LoadState>("loading");
  const [filters, setFilters] = useState<LibraryFilters>(EMPTY_FILTERS);
  const [sort, setSort] = useState<SortState | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filtersPanelId = useId();
  const [sesionVersion, setSesionVersion] = useState(0);

  // En Android el login/logout no recargan la página: el corpus se vuelve a
  // pedir con el token nuevo (en web no hay eventos y basta el montaje).
  useEffect(() => subscribeAuthSession(() => setSesionVersion((v) => v + 1)), []);

  // Preview de la lista: mismo motor que el piano, pero transporte propio de la página.
  const preview = usePlayback();
  const { load, play, pause, status } = preview;
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  // Partituras ya pedidas en esta visita: repetir una tarjeta no vuelve a llamar al backend.
  const scoresRef = useRef(new Map<string, PieceNotesResponse>());

  useEffect(() => {
    let active = true;

    let accessToken: string | null = null;
    getSession()
      .then((session) => {
        if (!active) return;
        accessToken = session.accessToken;
        // Solo el corpus: lo que se sube a mano suena en el piano y no entra aquí (B-027.3).
        return getPieceList("corpus", accessToken ?? undefined);
      })
      .then((items) => {
        if (!active) return;
        const loaded = toSongs(items ?? []);
        setSongs(loaded);
        setSelectedId((current) => current ?? loaded[0]?.id ?? null);
        setState("ready");
      })
      .catch((err) => {
        if (!active) return;
        // Sesión caducada en el backend: avisar a la cabecera (que limpia la
        // cookie de Auth.js) y reintentar el listado como anónimo para no
        // dejar la biblioteca vacía.
        if (isInvalidAuthError(err)) {
          window.dispatchEvent(new CustomEvent("piano-mentor:auth-invalid"));
          getPieceList("corpus", undefined)
            .then((items) => {
              if (!active) return;
              const loaded = toSongs(items ?? []);
              setSongs(loaded);
              setSelectedId((current) => current ?? loaded[0]?.id ?? null);
              setState("ready");
            })
            .catch(() => {
              if (active) setState("error");
            });
          return;
        }
        setState("error");
      });

    return () => {
      active = false;
    };
  }, [sesionVersion]);

  const visibleSongs = useMemo(
    () => sortSongs(songs.filter((song) => matchesFilters(song, filters)), sort),
    [songs, filters, sort],
  );

  /** Aplica un cambio parcial de filtros sin pisar el resto. */
  const handleFiltersChange = useCallback(
    (patch: Partial<LibraryFilters>) => setFilters((current) => ({ ...current, ...patch })),
    [],
  );

  // Cambiar cualquier filtro o el orden devuelve a la primera página.
  useEffect(() => {
    setPage(1);
  }, [filters, sort]);

  /** Play/pausa de una tarjeta: reproduce la pieza en la propia Library. */
  const handlePreview = useCallback(
    async (song: Song) => {
      const step = previewStep(previewId, song.id, status);
      if (step === "pause") {
        pause();
        return;
      }
      if (step === "resume") {
        void play().catch(() => undefined);
        return;
      }

      setPreviewError(null);
      flushSync(() => setLoadingId(song.id));
      try {
        let score = scoresRef.current.get(song.id);
        if (!score) {
          score = await getPieceNotes(song.id);
          scoresRef.current.set(song.id, score);
        }
        load(score.notes, {
          tempo_bpm: score.tempo ?? undefined,
          duration_s: score.duration_seconds ?? undefined,
          measures: score.measures,
        });
        setPreviewId(song.id);
        // El gesto del clic desbloquea el AudioContext; si el navegador lo rechaza,
        // la pieza queda cargada y el botón sigue ahí para reintentar.
        const loadStartedAt = Date.now();
        await play().catch(() => undefined);
        // Duración mínima del spinner para que la carga se perciba.
        const remaining = 1000 - (Date.now() - loadStartedAt);
        if (remaining > 0) {
          await new Promise((resolve) => setTimeout(resolve, remaining));
        }
      } catch {
        setPreviewError("No se pudo cargar la pieza para escucharla. Comprueba el backend.");
      } finally {
        setLoadingId(null);
      }
    },
    [load, pause, play, previewId, status],
  );

  const current = paginate(visibleSongs, page, PAGE_SIZE);
  const selectedSong = songs.find((song) => song.id === selectedId) ?? null;
  const mastered = songs.filter((song) => song.status === "mastered").length;
  const inProgress = songs.filter((song) => song.status === "in-progress").length;

  return (
    <div className={styles.page}>
      <h1 className={styles.srOnly}>Library</h1>
      <p className={styles.subtitle}>
        {songs.length} canciones · {mastered} dominadas · {inProgress} en progreso
      </p>

      <SongDetailPanel
        song={selectedSong}
        filtersOpen={filtersOpen}
        onToggleFilters={() => setFiltersOpen((open) => !open)}
        filtersPanelId={filtersPanelId}
      />

      <section className={styles.card} aria-label="Catálogo de canciones">
        {filtersOpen && (
          <div id={filtersPanelId}>
            <LibraryToolbar
              filters={filters}
              sort={sort}
              onFiltersChange={handleFiltersChange}
              onSortChange={setSort}
            />
          </div>
        )}

        {state === "loading" && (
          <p className={`${styles.notice} cristal`} role="status">
            Cargando catálogo…
          </p>
        )}

        {state === "error" && (
          <p className={`${styles.notice} cristal`} role="alert">
            No se pudo cargar el catálogo. Comprueba que el backend está en marcha.
          </p>
        )}

        {state === "ready" && (
          <>
            <SongTable
              songs={current.items}
              selectedId={selectedId}
              onSelect={setSelectedId}
              preview={{ id: previewId, playing: status === "playing" || status === "preroll", loadingId }}
              onPlay={handlePreview}
            />

            {previewError && (
              <p className={`${styles.notice} cristal`} role="alert">
                {previewError}
              </p>
            )}

            <TablePagination
              page={current.page}
              totalPages={current.totalPages}
              shown={current.items.length}
              total={visibleSongs.length}
              onPageChange={setPage}
            />
          </>
        )}
      </section>
    </div>
  );
}
