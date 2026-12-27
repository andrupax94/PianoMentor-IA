package com.androsdev.pianomentoria.app;

import android.app.Activity;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.credentials.exceptions.NoCredentialException;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.libraries.identity.googleid.GetGoogleIdOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

/**
 * Inicio de sesión nativo con Google mediante Credential Manager (M-001.3):
 * devuelve el id_token al JS para canjearlo en POST /api/v1/auth/session.
 */
@CapacitorPlugin(name = "GoogleAuth")
public class GoogleAuthPlugin extends Plugin {

    @PluginMethod
    public void signIn(PluginCall call) {
        String serverClientId = call.getString("serverClientId", "");
        if (serverClientId == null || serverClientId.trim().isEmpty()) {
            call.reject("Falta el cliente OAuth de Google en este build.", "config");
            return;
        }

        Activity activity = getActivity();
        if (activity == null) {
            call.reject("La actividad no está disponible.", "google_error");
            return;
        }

        GetGoogleIdOption googleIdOption = new GetGoogleIdOption.Builder()
            .setFilterByAuthorizedAccounts(false)
            .setServerClientId(serverClientId.trim())
            .setAutoSelectEnabled(false)
            .build();
        GetCredentialRequest request = new GetCredentialRequest.Builder()
            .addCredentialOption(googleIdOption)
            .build();

        CredentialManager credentialManager = CredentialManager.create(getContext());
        credentialManager.getCredentialAsync(
            activity,
            request,
            null,
            ContextCompat.getMainExecutor(activity),
            new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                @Override
                public void onResult(GetCredentialResponse response) {
                    handleResult(call, response);
                }

                @Override
                public void onError(GetCredentialException error) {
                    handleError(call, error);
                }
            }
        );
    }

    private void handleResult(PluginCall call, GetCredentialResponse response) {
        Credential credential = response.getCredential();
        try {
            GoogleIdTokenCredential googleCredential;
            if (credential instanceof GoogleIdTokenCredential) {
                googleCredential = (GoogleIdTokenCredential) credential;
            } else if (GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(credential.getType())) {
                googleCredential = GoogleIdTokenCredential.createFrom(credential.getData());
            } else {
                call.reject("Google no devolvió un id_token.", "google_error");
                return;
            }
            String idToken = googleCredential.getIdToken();
            if (idToken == null || idToken.isEmpty()) {
                call.reject("Google no devolvió un id_token.", "google_error");
                return;
            }
            JSObject result = new JSObject();
            result.put("idToken", idToken);
            call.resolve(result);
        } catch (RuntimeException error) {
            call.reject("No se pudo leer la respuesta de Google.", "google_error");
        }
    }

    private void handleError(PluginCall call, GetCredentialException error) {
        if (error instanceof GetCredentialCancellationException) {
            call.reject("Inicio de sesión con Google cancelado.", "cancelled");
            return;
        }
        if (error instanceof NoCredentialException) {
            call.reject("No hay cuentas de Google disponibles en el dispositivo.", "no_credentials");
            return;
        }
        String message = error.getMessage() != null && !error.getMessage().isEmpty()
            ? error.getMessage()
            : "No se pudo iniciar sesión con Google.";
        call.reject(message, "google_error");
    }
}
