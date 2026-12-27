package com.androsdev.pianomentoria.app;

import android.content.res.AssetManager;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Plugins propios de identidad (M-001.3) antes de crear el Bridge.
        registerPlugin(SecureSessionPlugin.class);
        registerPlugin(GoogleAuthPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        Bridge bridge = getBridge();
        if (bridge != null) {
            bridge.setWebViewClient(new StaticRouteWebViewClient(bridge));
        }
    }

    /**
     * Capacitor con html5mode sirve siempre el index.html de la raíz para cualquier
     * ruta sin extensión. El export de Next genera un index.html por ruta
     * (public/library/index.html, public/recuperar/index.html...), así que al
     * cargar directamente una ruta (recarga, enlace profundo o Page.navigate) hay
     * que devolver su HTML real para que la hidratación coincida. El resto de
     * peticiones las sigue resolviendo Capacitor.
     */
    private static final class StaticRouteWebViewClient extends BridgeWebViewClient {

        private final Bridge bridge;
        private final String appHost;

        StaticRouteWebViewClient(Bridge bridge) {
            super(bridge);
            this.bridge = bridge;
            Uri local = Uri.parse(bridge.getLocalUrl());
            this.appHost = local.getHost();
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            if (request.isForMainFrame()) {
                WebResourceResponse response = serveStaticRoute(view, request.getUrl());
                if (response != null) {
                    return response;
                }
            }
            return super.shouldInterceptRequest(view, request);
        }

        private WebResourceResponse serveStaticRoute(WebView view, Uri url) {
            if (appHost == null || !appHost.equalsIgnoreCase(url.getHost())) {
                return null;
            }
            String path = url.getPath();
            if (path == null || path.equals("/") || path.contains("..")) {
                return null;
            }
            // Solo rutas de página sin extensión (con o sin barra final).
            String base = path.endsWith("/") ? path : path + "/";
            String lastSegment = base.substring(0, base.length() - 1);
            lastSegment = lastSegment.substring(lastSegment.lastIndexOf('/') + 1);
            if (lastSegment.isEmpty() || lastSegment.contains(".")) {
                return null;
            }
            String assetPath = "public" + base + "index.html";
            AssetManager assets = view.getContext().getAssets();
            InputStream stream;
            try {
                stream = assets.open(assetPath, AssetManager.ACCESS_STREAMING);
            } catch (IOException missing) {
                return null;
            }
            stream = bridge.getLocalServer().getJavaScriptInjectedStream(stream);
            Map<String, String> headers = new HashMap<>();
            headers.put("Cache-Control", "no-cache");
            return new WebResourceResponse("text/html", "utf-8", 200, "OK", headers, stream);
        }
    }
}
