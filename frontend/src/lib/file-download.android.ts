// description: Descarga de Blobs en Android (M-001.5): puente al plugin nativo FileSaver que escribe por chunks en Descargas/PianoMentor (MediaStore en Android 10+).
// context: next.config.ts resuelve ./file-download a este fichero en APP_TARGET=android. El ancla download de WebView no guarda blob:; el plugin evita el límite de tamaño de un único puente y limpia el temporal si falla.

import { registerPlugin } from "@capacitor/core";

interface FileSaverPlugin {
  begin(options: { filename: string; mimeType: string }): Promise<{ token: string }>;
  append(options: { token: string; data: string }): Promise<void>;
  finish(options: { token: string }): Promise<{ uri: string; name: string; location: string }>;
  abort(options: { token: string }): Promise<void>;
}

const FileSaver = registerPlugin<FileSaverPlugin>("FileSaver");

/** Tamaño de cada trozo antes de pasar a base64 (512 KiB). */
const CHUNK_BYTES = 512 * 1024;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const step = 0x8000;
  for (let index = 0; index < bytes.length; index += step) {
    binary += String.fromCharCode(...bytes.subarray(index, index + step));
  }
  return btoa(binary);
}

/** Guarda el Blob en Descargas/PianoMentor con el nombre indicado. */
export async function saveBlob(blob: Blob, filename: string): Promise<void> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const { token } = await FileSaver.begin({
    filename,
    mimeType: blob.type || "application/octet-stream",
  });
  try {
    for (let offset = 0; offset < bytes.length; offset += CHUNK_BYTES) {
      const chunk = bytes.subarray(offset, offset + CHUNK_BYTES);
      await FileSaver.append({ token, data: bytesToBase64(chunk) });
    }
    await FileSaver.finish({ token });
  } catch (error) {
    try {
      await FileSaver.abort({ token });
    } catch {
      /* si el plugin ya limpió el temporal, no hay nada más que hacer */
    }
    throw error;
  }
}
