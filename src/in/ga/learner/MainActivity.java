package in.ga.learner;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.Toast;
import org.json.JSONException;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.concurrent.atomic.AtomicBoolean;

public final class MainActivity extends Activity {
    private static final String ROOT = "https://appassets.androidplatform.net/";
    private WebView web;
    private NewsStore store;
    private volatile boolean dailyScheduled;
    private final AtomicBoolean updating = new AtomicBoolean();

    @Override public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        store = NewsStore.get(this);
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(Color.WHITE);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            frame.setOnApplyWindowInsetsListener((v, insets) -> {
                android.graphics.Insets safe = insets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(safe.left, safe.top, safe.right, safe.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        if (Build.VERSION.SDK_INT >= 26) {
            getWindow().setNavigationBarColor(Color.WHITE);
            getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        }
        web = new WebView(this);
        frame.addView(web);
        setContentView(frame);
        WebSettings settings = web.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        web.setWebViewClient(new LocalAssets());
        web.addJavascriptInterface(new Bridge(), "Device");
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::goBack);
        }
        try {
            dailyScheduled = RefreshJob.schedule(this);
        } catch (RuntimeException unavailable) {
            // Foreground and manual refresh still work when background jobs are restricted.
        }
        web.loadUrl(ROOT + "index.html");
    }

    // Serve a closed list of packaged assets. News HTML and outbound links never run in this WebView.
    private final class LocalAssets extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
            return true;
        }

        @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
            String url = req.getUrl().toString();
            if (url.startsWith(ROOT)) {
                String file = url.substring(ROOT.length());
                String mime = null;
                switch (file) {
                    case "index.html": mime = "text/html"; break;
                    case "app.js": mime = "application/javascript"; break;
                    case "style.css": mime = "text/css"; break;
                    case "brief.svg": mime = "image/svg+xml"; break;
                    case "edition.json":
                    case "library.json": mime = "application/json"; break;
                    case "PlusJakartaSans.ttf": mime = "font/ttf"; break;
                }
                if (mime != null) {
                    try {
                        return new WebResourceResponse(mime, file.endsWith(".ttf") ? null : "UTF-8",
                                getAssets().open(file));
                    } catch (IOException ignored) {}
                }
            }
            return new WebResourceResponse("text/plain","UTF-8",404,"Not found",null,
                    new ByteArrayInputStream(new byte[0]));
        }
    }

    private final class Bridge {
        @JavascriptInterface public boolean scheduled() { return dailyScheduled; }
        @JavascriptInterface public String calendar() throws JSONException { return store.calendar(); }
        @JavascriptInterface public String news(String period, String query, int offset) throws JSONException {
            return store.page(period, query, offset);
        }
        @JavascriptInterface public String items(String ids) throws JSONException { return store.byIds(ids); }

        @JavascriptInterface public void refresh() {
            if (!updating.compareAndSet(false, true)) return;
            new Thread(() -> {
                int count = -1;
                try {
                    count = store.refresh();
                } catch (Exception unavailable) {
                    // Keep the last successful archive and report a failed refresh to the reader.
                } finally {
                    updating.set(false);
                    send("window.synced && window.synced(" + count + ")");
                }
            }, "Update news").start();
        }

        @JavascriptInterface public void openSource(String url) {
            if (url == null || url.length() > 4096) return;
            Uri uri = Uri.parse(url);
            if (!"https".equals(uri.getScheme()) || uri.getHost() == null || uri.getUserInfo() != null) return;
            runOnUiThread(() -> {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE));
                } catch (RuntimeException noBrowser) {
                    Toast.makeText(MainActivity.this, "No browser available", Toast.LENGTH_SHORT).show();
                }
            });
        }
    }

    private void send(String script) {
        runOnUiThread(() -> {
            if (web != null && !isFinishing()) web.evaluateJavascript(script, null);
        });
    }

    @Override public void onResume() {
        super.onResume();
        send("window.resumeBrief && window.resumeBrief()");
    }

    private void goBack() {
        if (web == null) { finish(); return; }
        web.evaluateJavascript("window.backInApp && window.backInApp()", handled -> {
            if (!"true".equals(handled)) moveTaskToBack(true);
        });
    }

    @Override public void onBackPressed() { goBack(); }

    @Override public void onDestroy() {
        if (web != null) {
            ((FrameLayout) web.getParent()).removeView(web);
            web.removeJavascriptInterface("Device");
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
