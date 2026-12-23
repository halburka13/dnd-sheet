package io.github.halburka13.evermore;

import android.annotation.SuppressLint;
import android.app.Presentation;
import android.content.Context;
import android.graphics.Color;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.os.Handler;
import android.os.Looper;
import android.service.wallpaper.WallpaperService;
import android.view.SurfaceHolder;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Live wallpaper: shows the wallpaper page. A web view can't draw on a wallpaper directly, so it gets a private virtual screen that does. */
public class Evermore extends WallpaperService {
    static final String URL = "https://halburka13.github.io/dnd-sheet/wallpaper/";
    static int settingsUsed; // goes up when the settings close, so the wallpaper knows to load again

    @SuppressLint("SetJavaScriptEnabled")
    static WebView page(Context context, Runnable loaded, Runnable failed) {
        WebView web = new WebView(context);
        web.setBackgroundColor(Color.rgb(20, 26, 51));
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !r.getUrl().toString().startsWith(URL); } // only ever the wallpaper page
            @Override public void onPageFinished(WebView v, String url) { loaded.run(); }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) { if (r.isForMainFrame()) failed.run(); }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { failed.run(); return true; } // Android took the memory back
        });
        return web;
    }

    @Override public Engine onCreateEngine() { return new Picture(); }

    class Picture extends Engine {
        final Handler handler = new Handler(Looper.getMainLooper());
        final Runnable again = this::rebuild;
        VirtualDisplay screen;
        Presentation window;
        WebView web;
        int width, height, seen;

        @Override public void onSurfaceChanged(SurfaceHolder holder, int format, int w, int h) {
            if (screen != null && w == width && h == height) { screen.setSurface(holder.getSurface()); return; }
            width = w; height = h; rebuild();
        }

        void rebuild() {
            close();
            if (width == 0 || !getSurfaceHolder().getSurface().isValid()) return;
            seen = settingsUsed;
            screen = getSystemService(DisplayManager.class).createVirtualDisplay("Evermore", width, height, getResources().getDisplayMetrics().densityDpi, getSurfaceHolder().getSurface(), DisplayManager.VIRTUAL_DISPLAY_FLAG_OWN_CONTENT_ONLY);
            window = new Presentation(Evermore.this, screen.getDisplay(), android.R.style.Theme_Material_NoActionBar_Fullscreen);
            web = page(window.getContext(), this::pause, () -> handler.postDelayed(again, 30000));
            window.setContentView(web);
            window.show();
            web.loadUrl(URL);
        }

        // Draw only while the home screen can be seen; this is what saves the battery
        void pause() {
            if (web == null) return;
            boolean on = isVisible();
            if (on) web.onResume();
            web.evaluateJavascript("window.wpPause=" + !on, done -> { if (web != null && !isVisible()) web.onPause(); });
        }

        @Override public void onVisibilityChanged(boolean visible) {
            if (visible && web == null) { rebuild(); return; }
            pause();
            if (visible && seen != settingsUsed) { seen = settingsUsed; web.reload(); } // the old picture stays up until the new one is ready
        }

        void close() {
            handler.removeCallbacks(again);
            if (window != null) window.dismiss();
            if (web != null) web.destroy();
            if (screen != null) screen.release();
            window = null; web = null; screen = null;
        }

        @Override public void onSurfaceDestroyed(SurfaceHolder holder) { close(); width = height = 0; }
        @Override public void onDestroy() { close(); super.onDestroy(); }
    }
}
