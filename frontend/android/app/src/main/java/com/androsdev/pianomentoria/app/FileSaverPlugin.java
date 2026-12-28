package com.androsdev.pianomentoria.app;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.provider.MediaStore;
import android.util.Base64;
import android.widget.Toast;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Guardado de descargas Blob en Android (M-001.5): el ancla download de WebView
 * no guarda blob:. El JS envía el contenido por trozos en base64; aquí se
 * escribe un temporal en la caché y al terminar se publica en
 * Descargas/PianoMentor (MediaStore.Downloads en Android 10+; almacenamiento
 * propio de la app en versiones anteriores, sin permisos amplios).
 */
@CapacitorPlugin(name = "FileSaver")
public class FileSaverPlugin extends Plugin {

    private static final String SUBDIR = "PianoMentor";
    private static final int COPY_BUFFER = 64 * 1024;

    private static final class Pending {
        final File temp;
        final FileOutputStream stream;
        final String filename;
        final String mimeType;

        Pending(File temp, FileOutputStream stream, String filename, String mimeType) {
            this.temp = temp;
            this.stream = stream;
            this.filename = filename;
            this.mimeType = mimeType;
        }
    }

    private final Map<String, Pending> pending = new ConcurrentHashMap<>();

    @PluginMethod
    public void begin(PluginCall call) {
        String filename = sanitize(call.getString("filename"));
        String mimeType = call.getString("mimeType", "application/octet-stream");
        if (mimeType == null || mimeType.trim().isEmpty()) {
            mimeType = "application/octet-stream";
        }
        try {
            File dir = new File(getContext().getCacheDir(), "file-saver");
            if (!dir.exists() && !dir.mkdirs()) {
                call.reject("No se pudo preparar la descarga.", "io_error");
                return;
            }
            String token = UUID.randomUUID().toString();
            File temp = new File(dir, token + ".part");
            Pending item = new Pending(temp, new FileOutputStream(temp), filename, mimeType);
            pending.put(token, item);
            JSObject result = new JSObject();
            result.put("token", token);
            call.resolve(result);
        } catch (Exception error) {
            call.reject("No se pudo preparar la descarga.", "io_error", error);
        }
    }

    @PluginMethod
    public void append(PluginCall call) {
        String token = call.getString("token");
        String data = call.getString("data");
        Pending item = token == null ? null : pending.get(token);
        if (item == null) {
            call.reject("Descarga no encontrada o ya cerrada.", "invalid_download");
            return;
        }
        if (data == null) {
            call.reject("Falta el trozo de datos.", "invalid_data");
            return;
        }
        try {
            byte[] chunk = Base64.decode(data, Base64.DEFAULT);
            item.stream.write(chunk);
            call.resolve();
        } catch (Exception error) {
            discard(token);
            call.reject("No se pudo escribir la descarga.", "io_error", error);
        }
    }

    @PluginMethod
    public void finish(PluginCall call) {
        String token = call.getString("token");
        Pending item = token == null ? null : pending.remove(token);
        if (item == null) {
            call.reject("Descarga no encontrada o ya cerrada.", "invalid_download");
            return;
        }
        try {
            item.stream.flush();
            item.stream.close();
            JSObject result = publish(item);
            notifySaved(item.filename);
            call.resolve(result);
        } catch (Exception error) {
            call.reject("No se pudo guardar la descarga.", "io_error", error);
        } finally {
            //noinspection ResultOfMethodCallIgnored
            item.temp.delete();
            discard(token);
        }
    }

    @PluginMethod
    public void abort(PluginCall call) {
        String token = call.getString("token");
        if (token != null) {
            discard(token);
        }
        call.resolve();
    }

    private JSObject publish(Pending item) throws Exception {
        JSObject result = new JSObject();
        result.put("name", item.filename);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ContentResolver resolver = getContext().getContentResolver();
            ContentValues values = new ContentValues();
            values.put(MediaStore.Downloads.DISPLAY_NAME, item.filename);
            values.put(MediaStore.Downloads.MIME_TYPE, item.mimeType);
            values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/" + SUBDIR);
            values.put(MediaStore.Downloads.IS_PENDING, 1);
            Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
            if (uri == null) {
                throw new Exception("MediaStore no devolvió una URI para la descarga");
            }
            try {
                try (InputStream in = new FileInputStream(item.temp);
                     OutputStream out = resolver.openOutputStream(uri)) {
                    if (out == null) {
                        throw new Exception("No se pudo abrir el destino de la descarga");
                    }
                    copy(in, out);
                }
                ContentValues ready = new ContentValues();
                ready.put(MediaStore.Downloads.IS_PENDING, 0);
                resolver.update(uri, ready, null, null);
            } catch (Exception error) {
                try {
                    resolver.delete(uri, null, null);
                } catch (Exception ignored) {
                    // si no se puede limpiar la fila pendiente, se propaga el error original
                }
                throw error;
            }
            result.put("uri", uri.toString());
            result.put("location", Environment.DIRECTORY_DOWNLOADS + "/" + SUBDIR);
        } else {
            File base = getContext().getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
            if (base == null) {
                base = new File(getContext().getFilesDir(), Environment.DIRECTORY_DOWNLOADS);
            }
            File dir = new File(base, SUBDIR);
            if (!dir.exists() && !dir.mkdirs()) {
                throw new Exception("No se pudo crear la carpeta de descargas");
            }
            File destination = new File(dir, item.filename);
            try (InputStream in = new FileInputStream(item.temp);
                 OutputStream out = new FileOutputStream(destination)) {
                copy(in, out);
            }
            result.put("uri", Uri.fromFile(destination).toString());
            result.put("location", destination.getAbsolutePath());
        }
        return result;
    }

    private void discard(String token) {
        if (token == null) return;
        Pending item = pending.remove(token);
        if (item == null) return;
        try {
            item.stream.close();
        } catch (Exception ignored) {
            // ya cerrado o roto
        }
        //noinspection ResultOfMethodCallIgnored
        item.temp.delete();
    }

    private static void copy(InputStream in, OutputStream out) throws Exception {
        byte[] buffer = new byte[COPY_BUFFER];
        int read;
        while ((read = in.read(buffer)) != -1) {
            out.write(buffer, 0, read);
        }
        out.flush();
    }

    private static String sanitize(String raw) {
        String name = raw == null ? "" : raw.replace('\\', '/');
        int slash = name.lastIndexOf('/');
        if (slash >= 0) name = name.substring(slash + 1);
        name = name.replaceAll("[\\p{Cntrl}<>:\"|?*]", "_").trim();
        if (name.isEmpty() || ".".equals(name) || "..".equals(name)) {
            name = "archivo";
        }
        return name;
    }

    private void notifySaved(String filename) {
        new Handler(Looper.getMainLooper()).post(() -> {
            Toast.makeText(
                getContext(),
                "Guardado en " + Environment.DIRECTORY_DOWNLOADS + "/" + SUBDIR + "/" + filename,
                Toast.LENGTH_SHORT
            ).show();
        });
    }
}
