package com.finalxgamers.filmx;

import android.graphics.Color;
import android.os.Bundle;
import android.webkit.WebSettings;

import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(FilmXUpdaterPlugin.class);
        registerPlugin(FilmXOrientationPlugin.class);
        registerPlugin(FilmXBrowserPlugin.class);
        super.onCreate(savedInstanceState);
        if (getBridge() != null) {
            WebSettings settings = getBridge().getWebView().getSettings();
            settings.setJavaScriptCanOpenWindowsAutomatically(false);
            // Route target=_blank and window.open requests to WebChromeClient, which declines them.
            settings.setSupportMultipleWindows(true);
            getBridge().getWebView().setWebChromeClient(new FilmXFullscreenChromeClient(getBridge()));
            if ("tv".equals(BuildConfig.FLAVOR)) {
                settings.setUserAgentString(settings.getUserAgentString() + " FilmXAndroidTV");
            }
        }
        WindowCompat.setDecorFitsSystemWindows(getWindow(), true);
        getWindow().setStatusBarColor(Color.rgb(7, 8, 12));
        getWindow().setNavigationBarColor(Color.rgb(7, 8, 12));
        getWindow().getDecorView().setSystemUiVisibility(0);
        WindowInsetsControllerCompat bars =
            new WindowInsetsControllerCompat(getWindow(), getWindow().getDecorView());
        bars.setAppearanceLightStatusBars(false);
        bars.setAppearanceLightNavigationBars(false);
    }
}
