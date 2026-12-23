package io.github.halburka13.evermore;

import android.app.Activity;
import android.app.WallpaperManager;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Intent;
import android.graphics.Color;
import android.os.Bundle;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.LinearLayout;

/** The app's own screen: city, sign-in, and the button that sets the wallpaper. */
public class Settings extends Activity {
    WebView web;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setBackgroundColor(Color.rgb(27, 26, 43));
        box.setFitsSystemWindows(true); // stay clear of the status bar and the keyboard
        web = Evermore.page(this, () -> web.evaluateJavascript("window.wpPause=true", null), () -> { }); // a still picture is enough here
        box.addView(web, new LinearLayout.LayoutParams(-1, 0, 1));
        Button set = new Button(this);
        set.setText(R.string.set);
        set.setOnClickListener(v -> choose());
        box.addView(set, new LinearLayout.LayoutParams(-1, -2));
        setContentView(box);
        web.loadUrl(Evermore.URL + "?settings=1");
    }

    void choose() {
        try {
            startActivity(new Intent(WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER).putExtra(WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT, new ComponentName(this, Evermore.class)));
        } catch (ActivityNotFoundException e) {
            startActivity(new Intent(WallpaperManager.ACTION_LIVE_WALLPAPER_CHOOSER)); // some makers only offer the list
        }
    }

    @Override protected void onStop() { Evermore.settingsUsed++; super.onStop(); }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
}
