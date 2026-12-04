package com.finalxgamers.filmx;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "FilmXBrowser")
public class FilmXBrowserPlugin extends Plugin {
    @PluginMethod
    public void openFeedback(PluginCall call) {
        String url = call.getString("url", "").trim();
        Uri uri = Uri.parse(url);
        String fragment = uri.getFragment();
        if (!"https".equalsIgnoreCase(uri.getScheme())
            || !"filmx.is-best.net".equalsIgnoreCase(uri.getHost())
            || uri.getPort() != -1
            || uri.getUserInfo() != null
            || !"/".equals(uri.getPath())
            || fragment == null
            || !"/suggest".equals(fragment)
            || uri.getQuery() != null) {
            call.reject("The feedback link is not an approved FilmX URL");
            return;
        }

        getActivity().runOnUiThread(() -> {
            try {
                getActivity().startActivity(new Intent(Intent.ACTION_VIEW, uri));
                call.resolve();
            } catch (ActivityNotFoundException error) {
                call.reject("No browser is available to open FilmX feedback", error);
            } catch (SecurityException error) {
                call.reject("Android could not open FilmX feedback in a browser", error);
            }
        });
    }
}
