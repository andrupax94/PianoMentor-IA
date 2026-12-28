// description: Descarga de Blobs en web (M-001.5): ancla con URL.createObjectURL y atributo download, comportamiento previo de snapshot-pack/sync-pack.
// context: En el build Android next.config.ts resuelve file-download.android.ts (plugin nativo FileSaver que guarda en Descargas/PianoMentor). El web no cambia.

/** Descarga un Blob con el nombre indicado en el navegador. */
export async function saveBlob(blob: Blob, filename: string): Promise<void> {
  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
  } finally {
    URL.revokeObjectURL(url);
  }
}
