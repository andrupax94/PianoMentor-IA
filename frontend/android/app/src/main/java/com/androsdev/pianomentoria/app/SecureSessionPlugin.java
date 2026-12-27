package com.androsdev.pianomentoria.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * Almacén de la sesión Android cifrado con AES-GCM y una clave no exportable
 * del Android Keystore (M-001.3). Sustituye a localStorage/cookie de NextAuth:
 * la app guarda aquí el JSON {user, accessToken, expiresAt}.
 */
@CapacitorPlugin(name = "SecureSession")
public class SecureSessionPlugin extends Plugin {

    private static final String PREFS_NAME = "piano_mentor_secure_session";
    private static final String KEY_IV = "iv";
    private static final String KEY_DATA = "data";
    private static final String KEY_ALIAS = "piano_mentor_session_key_v1";
    private static final String TRANSFORMATION = "AES/GCM/NoPadding";
    private static final int GCM_TAG_BITS = 128;

    private SharedPreferences prefs() {
        return getContext().getApplicationContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    private SecretKey loadOrCreateKey() throws Exception {
        KeyStore keyStore = KeyStore.getInstance("AndroidKeyStore");
        keyStore.load(null);
        if (keyStore.containsAlias(KEY_ALIAS)) {
            KeyStore.Entry entry = keyStore.getEntry(KEY_ALIAS, null);
            if (entry instanceof KeyStore.SecretKeyEntry) {
                return ((KeyStore.SecretKeyEntry) entry).getSecretKey();
            }
        }
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        KeyGenParameterSpec spec = new KeyGenParameterSpec.Builder(
            KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT
        )
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .build();
        generator.init(spec);
        return generator.generateKey();
    }

    @PluginMethod
    public void get(PluginCall call) {
        try {
            SharedPreferences store = prefs();
            String iv = store.getString(KEY_IV, null);
            String data = store.getString(KEY_DATA, null);
            if (iv == null || data == null) {
                call.resolve(new JSObject());
                return;
            }
            Cipher cipher = Cipher.getInstance(TRANSFORMATION);
            SecretKey key = loadOrCreateKey();
            cipher.init(
                Cipher.DECRYPT_MODE,
                key,
                new GCMParameterSpec(GCM_TAG_BITS, Base64.decode(iv, Base64.NO_WRAP))
            );
            byte[] plain = cipher.doFinal(Base64.decode(data, Base64.NO_WRAP));
            JSObject result = new JSObject();
            result.put("value", new String(plain, StandardCharsets.UTF_8));
            call.resolve(result);
        } catch (Exception error) {
            // Clave invalidada o datos corruptos: la sesión local ya no es
            // recuperable, se limpia y la app arranca como anónima.
            prefs().edit().remove(KEY_IV).remove(KEY_DATA).apply();
            call.resolve(new JSObject());
        }
    }

    @PluginMethod
    public void set(PluginCall call) {
        String value = call.getString("value");
        if (value == null) {
            call.reject("Falta el valor de la sesión.", "storage_error");
            return;
        }
        try {
            Cipher cipher = Cipher.getInstance(TRANSFORMATION);
            SecretKey key = loadOrCreateKey();
            cipher.init(Cipher.ENCRYPT_MODE, key);
            byte[] encrypted = cipher.doFinal(value.getBytes(StandardCharsets.UTF_8));
            boolean saved = prefs()
                .edit()
                .putString(KEY_IV, Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP))
                .putString(KEY_DATA, Base64.encodeToString(encrypted, Base64.NO_WRAP))
                .commit();
            if (!saved) {
                call.reject("No se pudo guardar la sesión en el dispositivo.", "storage_error");
                return;
            }
            call.resolve();
        } catch (Exception error) {
            call.reject("No se pudo cifrar la sesión en el dispositivo.", "storage_error", error);
        }
    }

    @PluginMethod
    public void clear(PluginCall call) {
        prefs().edit().remove(KEY_IV).remove(KEY_DATA).apply();
        call.resolve();
    }
}
