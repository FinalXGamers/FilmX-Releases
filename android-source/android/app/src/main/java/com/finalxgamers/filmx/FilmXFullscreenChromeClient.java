package com.finalxgamers.filmx;

import android.app.Activity;
import android.content.pm.ActivityInfo;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.widget.FrameLayout;
import android.webkit.WebChromeClient;

import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebChromeClient;

public class FilmXFullscreenChromeClient extends BridgeWebChromeClient {
    private final Bridge bridge;
    private View fullscreenView;
    private View webView;
    private ViewGroup contentView;
    private WebChromeClient.CustomViewCallback fullscreenCallback;
    private int previousSystemUiVisibility;
    private int previousOrientation;

    public FilmXFullscreenChromeClient(Bridge bridge) {
        super(bridge);
        this.bridge = bridge;
    }

    @Override
    public void onShowCustomView(View view, WebChromeClient.CustomViewCallback callback) {
        if (fullscreenView != null) {
            callback.onCustomViewHidden();
            return;
        }

        Activity activity = bridge.getActivity();
        Window window = activity.getWindow();
        fullscreenView = view;
        fullscreenCallback = callback;
        webView = bridge.getWebView();
        contentView = activity.findViewById(android.R.id.content);
        previousSystemUiVisibility = window.getDecorView().getSystemUiVisibility();
        previousOrientation = activity.getRequestedOrientation();

        activity.setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
        window.getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
        );
        webView.setVisibility(View.GONE);
        contentView.addView(view, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        ));
    }

    @Override
    public void onHideCustomView() {
        if (fullscreenView == null) return;

        Activity activity = bridge.getActivity();
        if (fullscreenView.getParent() instanceof ViewGroup) {
            ((ViewGroup) fullscreenView.getParent()).removeView(fullscreenView);
        }
        webView.setVisibility(View.VISIBLE);
        activity.getWindow().getDecorView().setSystemUiVisibility(previousSystemUiVisibility);
        activity.setRequestedOrientation(previousOrientation);

        WebChromeClient.CustomViewCallback callback = fullscreenCallback;
        fullscreenView = null;
        webView = null;
        contentView = null;
        fullscreenCallback = null;
        if (callback != null) callback.onCustomViewHidden();
    }
}
