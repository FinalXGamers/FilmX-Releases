package com.finalxgamers.filmx;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;

@CapacitorPlugin(name = "FilmXUpdater")
public class FilmXUpdaterPlugin extends Plugin {
    private static final long MAX_APK_BYTES = 250L * 1024L * 1024L;

    @PluginMethod
    public void checkForUpdate(PluginCall call) {
        new Thread(() -> {
            HttpURLConnection connection = null;
            try {
                String feedName = getContext().getPackageName().endsWith(".filmxtv")
                    ? "app-update-tv.json" : "app-update.json";
                String updateUrl =
                    "https://raw.githubusercontent.com/FinalXGamers/FilmX-Releases/main/" + feedName;
                connection = (HttpURLConnection) new URL(updateUrl).openConnection();
                connection.setConnectTimeout(10000);
                connection.setReadTimeout(10000);
                connection.setRequestProperty("Accept", "application/json");

                if (connection.getResponseCode() != HttpURLConnection.HTTP_OK) {
                    call.reject("Update server returned HTTP " + connection.getResponseCode());
                    return;
                }

                StringBuilder body = new StringBuilder();
                try (InputStream input = connection.getInputStream();
                     BufferedReader reader = new BufferedReader(new InputStreamReader(input))) {
                    String line;
                    while ((line = reader.readLine()) != null) body.append(line);
                }

                JSONObject feed = new JSONObject(body.toString());
                String versionName = feed.optString("versionName", "").trim();
                String apkUrl = feed.optString("apkUrl", "").trim();
                String sha256 = feed.optString("sha256", "").trim().toLowerCase();
                if (versionName.isEmpty() || !isApprovedApkUrl(apkUrl)
                    || !sha256.matches("[a-f0-9]{64}")) {
                    call.reject("Update feed contains an invalid version, checksum, or download URL");
                    return;
                }

                int latestVersionCode = feed.optInt("versionCode", 0);
                if (latestVersionCode <= 0) {
                    call.reject("Update feed contains an invalid version code");
                    return;
                }
                int currentVersionCode = getContext().getPackageManager()
                    .getPackageInfo(getContext().getPackageName(), 0).versionCode;

                JSObject result = new JSObject();
                result.put("available", latestVersionCode > currentVersionCode);
                result.put("versionName", versionName);
                result.put("apkUrl", apkUrl);
                result.put("sha256", sha256);
                result.put("releaseNotes", feed.optString("releaseNotes", ""));
                call.resolve(result);
            } catch (Exception error) {
                call.reject("Could not check for FilmX updates", error);
            } finally {
                if (connection != null) connection.disconnect();
            }
        }, "filmx-update-check").start();
    }

    @PluginMethod
    public void downloadAndInstall(PluginCall call) {
        String apkUrl = call.getString("apkUrl", "").trim();
        String expectedSha256 = call.getString("sha256", "").trim().toLowerCase();
        if (!isApprovedApkUrl(apkUrl) || !expectedSha256.matches("[a-f0-9]{64}")) {
            call.reject("The update URL or checksum is not an approved FilmX release");
            return;
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            && !getContext().getPackageManager().canRequestPackageInstalls()) {
            Intent settingsIntent = new Intent(
                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:" + getContext().getPackageName())
            );
            try {
                getActivity().startActivity(settingsIntent);
                call.reject("Allow FilmX to install updates in Settings, then tap Install update again.");
            } catch (Exception error) {
                call.reject("Could not open Android's install-permission settings", error);
            }
            return;
        }

        new Thread(() -> downloadAndLaunchInstaller(call, apkUrl, expectedSha256),
            "filmx-update-download").start();
    }

    private void downloadAndLaunchInstaller(PluginCall call, String apkUrl, String expectedSha256) {
        HttpURLConnection connection = null;
        File temporaryFile = null;
        try {
            File updateDirectory = new File(getContext().getCacheDir(), "updates");
            if (!updateDirectory.isDirectory() && !updateDirectory.mkdirs()) {
                throw new IllegalStateException("Could not create FilmX's private update folder");
            }

            temporaryFile = new File(updateDirectory, "FilmX.apk.download");
            File apkFile = new File(updateDirectory, "FilmX.apk");
            if (temporaryFile.exists() && !temporaryFile.delete()) {
                throw new IllegalStateException("Could not clear the previous partial update");
            }

            connection = (HttpURLConnection) new URL(apkUrl).openConnection();
            connection.setConnectTimeout(15000);
            connection.setReadTimeout(30000);
            connection.setRequestProperty("Accept", "application/vnd.android.package-archive");
            int responseCode = connection.getResponseCode();
            if (responseCode != HttpURLConnection.HTTP_OK) {
                throw new IllegalStateException("APK download returned HTTP " + responseCode);
            }
            long totalBytes = connection.getContentLengthLong();
            if (totalBytes > MAX_APK_BYTES) {
                throw new IllegalStateException("The update APK is larger than the allowed size");
            }

            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            long downloadedBytes = 0;
            try (InputStream input = connection.getInputStream();
                 FileOutputStream output = new FileOutputStream(temporaryFile)) {
                byte[] buffer = new byte[16384];
                int count;
                while ((count = input.read(buffer)) != -1) {
                    downloadedBytes += count;
                    if (downloadedBytes > MAX_APK_BYTES) {
                        throw new IllegalStateException("The update APK is larger than the allowed size");
                    }
                    digest.update(buffer, 0, count);
                    output.write(buffer, 0, count);
                    notifyDownloadProgress(downloadedBytes, totalBytes);
                }
            }

            String actualSha256 = toHex(digest.digest());
            if (!expectedSha256.equals(actualSha256)) {
                throw new IllegalStateException("The update APK checksum did not match");
            }
            if (apkFile.exists() && !apkFile.delete()) {
                throw new IllegalStateException("Could not replace the previous update APK");
            }
            if (!temporaryFile.renameTo(apkFile)) {
                throw new IllegalStateException("Could not prepare the update for Android");
            }

            Uri apkUri = FileProvider.getUriForFile(
                getContext(),
                getContext().getPackageName() + ".fileprovider",
                apkFile
            );
            Intent installIntent = new Intent(Intent.ACTION_VIEW);
            installIntent.setDataAndType(apkUri, "application/vnd.android.package-archive");
            installIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            installIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getActivity().runOnUiThread(() -> {
                try {
                    getActivity().startActivity(installIntent);
                    call.resolve();
                } catch (Exception error) {
                    call.reject("Could not open Android's package installer", error);
                }
            });
        } catch (Exception error) {
            if (temporaryFile != null && temporaryFile.exists()) temporaryFile.delete();
            call.reject("Could not download or verify the FilmX update", error);
        } finally {
            if (connection != null) connection.disconnect();
        }
    }

    private void notifyDownloadProgress(long downloadedBytes, long totalBytes) {
        JSObject progress = new JSObject();
        progress.put("downloadedBytes", downloadedBytes);
        progress.put("totalBytes", totalBytes);
        progress.put("percent", totalBytes > 0
            ? Math.min(100, downloadedBytes * 100.0 / totalBytes) : -1);
        notifyListeners("downloadProgress", progress);
    }

    private String toHex(byte[] bytes) {
        StringBuilder value = new StringBuilder(bytes.length * 2);
        for (byte item : bytes) value.append(String.format("%02x", item & 0xff));
        return value.toString();
    }

    private boolean isApprovedApkUrl(String value) {
        Uri uri = Uri.parse(value);
        if (!"https".equals(uri.getScheme())
            || uri.getQuery() != null
            || uri.getFragment() != null
            || uri.getPort() != -1
            || uri.getUserInfo() != null) {
            return false;
        }

        String path = uri.getPath();
        if (path == null) {
            return false;
        }

        String[] parts = path.split("/");
        if (parts.length == 6 && "raw.githubusercontent.com".equals(uri.getHost())
            && parts[1].equals("FinalXGamers") && parts[2].equals("FilmX-Releases")
            && parts[4].equals("downloads")) {
            return isPhoneRelease(parts[3]) && parts[5].equals("FilmX.apk")
                || isTvRelease(parts[3]) && parts[5].equals("FilmX-TV.apk");
        }

        if (parts.length == 7 && "github.com".equals(uri.getHost())
            && parts[1].equals("FinalXGamers") && parts[2].equals("FilmX-Releases")
            && parts[3].equals("releases") && parts[4].equals("download")) {
            return isPhoneRelease(parts[5]) && parts[6].equals("FilmX.apk")
                || isTvRelease(parts[5]) && parts[6].equals("FilmX-TV.apk");
        }
        return false;
    }

    private boolean isPhoneRelease(String tag) {
        return tag.matches("v[0-9]+\\.[0-9]+\\.[0-9]+");
    }

    private boolean isTvRelease(String tag) {
        return tag.matches("tv-v[0-9]+\\.[0-9]+\\.[0-9]+");
    }
}
