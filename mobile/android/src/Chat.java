package dev.dsh.phone;

import android.app.Activity;
import android.net.Uri;
import android.os.Message;
import android.view.ViewGroup;
import android.webkit.*;
import java.io.ByteArrayInputStream;

final class Chat {
    final WebView view;
    private final CookieManager cookies;
    private volatile boolean closed;

    static boolean valid(String base) {
        return base != null && base.matches("http://127[.]0[.]0[.]1:[1-9][0-9]{0,4}/")
                && Uri.parse(base).getPort() <= 65535;
    }

    @SuppressWarnings("deprecation")
    Chat(Activity activity, String base, String cookie, Runnable error) {
        if (!valid(base)) throw new IllegalArgumentException();
        String authority = Uri.parse(base).getEncodedAuthority();
        view = new WebView(activity);
        view.setSaveEnabled(false);
        view.setImportantForAutofill(WebView.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
        view.setOnLongClickListener(v -> true);
        WebSettings settings = view.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        settings.setSupportMultipleWindows(true); // No onCreateWindow: refuse popups.
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        ServiceWorkerController.getInstance().getServiceWorkerWebSettings().setBlockNetworkLoads(true);
        view.setDownloadListener((url, agent, disposition, type, length) -> {});
        view.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(ConsoleMessage message) { return true; }
        });
        view.setWebViewClient(new WebViewClient() {
            private boolean allowed(Uri uri) {
                return !closed && "http".equals(uri.getScheme())
                        && authority.equals(uri.getEncodedAuthority());
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return !allowed(r.getUrl());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                if (allowed(r.getUrl())) return null;
                return new WebResourceResponse("text/plain", "UTF-8", 403, "Forbidden",
                        java.util.Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
            }
            @Override public void onPageStarted(WebView v, String url, android.graphics.Bitmap icon) {
                if (!closed && !allowed(Uri.parse(url))) {
                    v.stopLoading();
                    v.post(error);
                }
            }
            @Override public void onFormResubmission(WebView v, Message no, Message yes) {
                no.sendToTarget();
            }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (!closed && r.isForMainFrame()) v.post(error);
            }
            @Override public void onReceivedHttpError(WebView v, WebResourceRequest r, WebResourceResponse e) {
                if (!closed && r.isForMainFrame()) v.post(error);
            }
        });
        cookies = CookieManager.getInstance();
        cookies.setAcceptCookie(true);
        cookies.setAcceptThirdPartyCookies(view, false);
        clear();
        // Cookies are scoped to a host, not a port. Finish purging before setting the new one.
        cookies.removeAllCookies(removed -> {
            if (closed) return;
            cookies.setCookie(base, cookie, ok -> {
                if (closed) return;
                if (Boolean.TRUE.equals(ok)) view.loadUrl(base);
                else error.run();
            });
        });
    }

    private void clear() {
        view.clearHistory();
        view.clearCache(true);
        view.clearFormData();
        WebStorage.getInstance().deleteAllData();
    }

    void close() {
        closed = true;
        if (view.getParent() instanceof ViewGroup parent) parent.removeView(view);
        view.stopLoading();
        view.getSettings().setJavaScriptEnabled(false);
        clear();
        view.destroy();
        cookies.removeAllCookies(null);
    }
}
