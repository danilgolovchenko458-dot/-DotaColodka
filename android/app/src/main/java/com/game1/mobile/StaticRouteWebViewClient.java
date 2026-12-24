package com.game1.mobile;

import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebViewClient;
import java.util.Map;

/**
 * Отдаёт страницы статического экспорта Next.js при перезагрузке и прямом
 * заходе на маршрут без расширения: Capacitor на такой путь отдаёт корневой
 * index.html, поэтому /play/ открывал главную вместо меню и боя.
 */
public class StaticRouteWebViewClient extends BridgeWebViewClient {

    private final String localHost;

    public StaticRouteWebViewClient(Bridge bridge) {
        super(bridge);
        this.localHost = bridge.getHost();
    }

    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        Uri mapped = mapRequest(request);
        if (mapped == null) {
            return super.shouldInterceptRequest(view, request);
        }
        return super.shouldInterceptRequest(view, new MappedRequest(request, mapped));
    }

    private Uri mapRequest(WebResourceRequest request) {
        Uri url = request.getUrl();
        if (url == null || !request.isForMainFrame() || !"GET".equalsIgnoreCase(request.getMethod())) {
            return null;
        }
        if (localHost != null && !localHost.equalsIgnoreCase(url.getHost())) {
            return null;
        }
        String assetPath = StaticRoutePaths.documentAssetPath(url.getPath());
        if (assetPath == null) {
            return null;
        }
        return url.buildUpon().path(assetPath).build();
    }

    /** Запрос с подменённым URL для локального сервера; документ в WebView сохраняет исходный адрес. */
    private static final class MappedRequest implements WebResourceRequest {

        private final WebResourceRequest original;
        private final Uri url;

        MappedRequest(WebResourceRequest original, Uri url) {
            this.original = original;
            this.url = url;
        }

        @Override
        public Uri getUrl() {
            return url;
        }

        @Override
        public boolean isForMainFrame() {
            return original.isForMainFrame();
        }

        @Override
        public boolean isRedirect() {
            return original.isRedirect();
        }

        @Override
        public boolean hasGesture() {
            return original.hasGesture();
        }

        @Override
        public String getMethod() {
            return original.getMethod();
        }

        @Override
        public Map<String, String> getRequestHeaders() {
            return original.getRequestHeaders();
        }
    }
}
