package com.androsdev.pianomentoria.app;

import android.content.res.AssetManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.SystemBarStyle;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

public class MainActivity extends BridgeActivity {

    private int safeTopPx;
    private int safeRightPx;
    private int safeBottomPx;
    private int safeLeftPx;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // M-001.7: BridgeActivity.onCreate llama a super.onCreate antes de su
        // setTheme(AppTheme.NoActionBar), así que AppCompat crea la ActionBar
        // nativa con el tema de lanzamiento y tapa la cabecera web (se come los
        // toques de la hamburguesa y de Iniciar sesión). Fijamos el tema sin
        // ActionBar y pedimos FEATURE_NO_TITLE ANTES de super.onCreate.
        setTheme(R.style.AppTheme_NoActionBar);
        supportRequestWindowFeature(Window.FEATURE_NO_TITLE);
        // M-001.5: edge-to-edge con barras transparentes e iconos claros desde
        // antes de crear el contenido (el tema de la app es oscuro).
        EdgeToEdge.enable(
            this,
            SystemBarStyle.dark(Color.TRANSPARENT),
            SystemBarStyle.dark(Color.TRANSPARENT)
        );
        // Plugins propios de identidad (M-001.3) y shell (M-001.5) antes del Bridge.
        registerPlugin(SecureSessionPlugin.class);
        registerPlugin(GoogleAuthPlugin.class);
        registerPlugin(KeepAwakePlugin.class);
        registerPlugin(FileSaverPlugin.class);
        registerPlugin(NativeMidiPlugin.class);
        super.onCreate(savedInstanceState);

        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(
            getWindow(),
            getWindow().getDecorView()
        );
        bars.setAppearanceLightStatusBars(false);
        bars.setAppearanceLightNavigationBars(false);
        getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);

        Bridge bridge = getBridge();
        if (bridge != null) {
            bridge.setWebViewClient(new StaticRouteWebViewClient(this, bridge));
            WebView webView = bridge.getWebView();
            if (webView != null) {
                configureWebView(webView);
                installSafeAreaBridge(webView);
            }
        }
    }

    /** Ajustes de WebView (M-001.5): sin zoom accidental ni overscroll; Pointer Events y multi-touch intactos. */
    private void configureWebView(WebView webView) {
        webView.setBackgroundColor(Color.parseColor("#0c1829"));
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings settings = webView.getSettings();
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
    }

    /**
     * Publica las safe areas reales de Android como variables CSS (--safe-*)
     * en píxeles CSS; viewport-fit=cover + env() no siempre está disponible en
     * WebView. Se recalcula con cada cambio de insets y al terminar de cargar.
     */
    private void installSafeAreaBridge(WebView webView) {
        View root = getWindow().getDecorView();
        if (root == null) return;
        ViewCompat.setOnApplyWindowInsetsListener(root, (view, insets) -> {
            Insets safe = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
            );
            safeTopPx = safe.top;
            safeRightPx = safe.right;
            safeBottomPx = safe.bottom;
            safeLeftPx = safe.left;
            injectSafeArea(webView);
            return insets;
        });
        ViewCompat.requestApplyInsets(root);
    }

    void injectSafeArea(WebView webView) {
        if (webView == null) return;
        float density = getResources().getDisplayMetrics().density;
        if (density <= 0f) density = 1f;
        String js = "(function(){var s=document.documentElement.style;"
            + "s.setProperty('--safe-top','" + cssPx(safeTopPx, density) + "');"
            + "s.setProperty('--safe-right','" + cssPx(safeRightPx, density) + "');"
            + "s.setProperty('--safe-bottom','" + cssPx(safeBottomPx, density) + "');"
            + "s.setProperty('--safe-left','" + cssPx(safeLeftPx, density) + "');"
            + "})();";
        webView.evaluateJavascript(js, null);
    }

    private static String cssPx(int pixels, float density) {
        float css = pixels / density;
        if (css <= 0f) return "0px";
        return String.format(Locale.US, "%.2fpx", css);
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

        private final MainActivity activity;
        private final Bridge bridge;
        private final String appHost;

        StaticRouteWebViewClient(MainActivity activity, Bridge bridge) {
            super(bridge);
            this.activity = activity;
            this.bridge = bridge;
            Uri local = Uri.parse(bridge.getLocalUrl());
            this.appHost = local.getHost();
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            super.onPageFinished(view, url);
            // Las variables inline de <html> se pierden al recargar el documento.
            activity.injectSafeArea(view);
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
