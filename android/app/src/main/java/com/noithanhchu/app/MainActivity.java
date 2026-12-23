package com.noithanhchu.app;

import android.Manifest;
import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.util.Base64;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.core.content.FileProvider;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;

/**
 * Ứng dụng Android: hiện giao diện web (thư mục web/ được đóng gói sẵn trong app)
 * và dùng bộ nhận giọng nói của điện thoại, vì WebView của Android không có Web Speech API.
 */
public class MainActivity extends Activity {

    private static final int REQ_MIC = 1;

    private WebView web;
    private SpeechRecognizer recognizer;
    private boolean wantListening = false;
    private String pendingLang = null;
    private String lang = "vi-VN";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        web = new WebView(this);
        setContentView(web);
        applyInsets(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);

        web.addJavascriptInterface(new Bridge(), "AndroidApp");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                if ("file".equals(u.getScheme())) return false;
                // Liên kết ra ngoài: mở bằng trình duyệt của máy
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) { }
                return true;
            }
        });
        if (savedInstanceState != null) web.restoreState(savedInstanceState);
        else web.loadUrl("file:///android_asset/index.html");
    }

    /** Android 15 vẽ tràn viền: chừa chỗ cho thanh trạng thái, thanh điều hướng và bàn phím. */
    private void applyInsets(View v) {
        v.setOnApplyWindowInsetsListener((view, insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets i = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.ime());
                view.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            }
            view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets.consumeSystemWindowInsets();
        });
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        web.saveState(outState);
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (wantListening) stopListening();
    }

    @Override
    protected void onDestroy() {
        if (recognizer != null) recognizer.destroy();
        web.destroy();
        super.onDestroy();
    }

    // ---------- Gửi sự kiện cho trang web ----------
    private void emit(String type, String data) {
        final String js = "window.__nativeSpeech&&window.__nativeSpeech(" + JSONObject.quote(type) + "," + JSONObject.quote(data == null ? "" : data) + ")";
        runOnUiThread(() -> web.evaluateJavascript(js, null));
    }

    // ---------- Nhận giọng nói ----------
    private void startListening(String language) {
        lang = language;
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            pendingLang = language;
            requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQ_MIC);
            return;
        }
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            emit("error", "unavailable");
            emit("state", "idle");
            return;
        }
        if (recognizer == null) {
            recognizer = SpeechRecognizer.createSpeechRecognizer(this);
            recognizer.setRecognitionListener(listener);
        }
        wantListening = true;
        emit("state", "starting");
        recognizer.startListening(buildIntent());
    }

    private Intent buildIntent() {
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, lang);
        i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        i.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getPackageName());
        i.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 2500L);
        i.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 2500L);
        return i;
    }

    private void stopListening() {
        wantListening = false;
        if (recognizer != null) {
            emit("state", "finishing");
            recognizer.stopListening();
        } else {
            emit("state", "idle");
        }
    }

    /** Bộ nhận giọng nói của Android tự dừng sau mỗi câu, nên khởi động lại cho tới khi người dùng bấm dừng. */
    private void restartOrIdle() {
        if (wantListening && recognizer != null) {
            web.postDelayed(() -> { if (wantListening) recognizer.startListening(buildIntent()); }, 150);
        } else {
            emit("state", "idle");
        }
    }

    private final RecognitionListener listener = new RecognitionListener() {
        @Override public void onReadyForSpeech(Bundle params) { emit("state", "listening"); }
        @Override public void onBeginningOfSpeech() { }
        @Override public void onRmsChanged(float rmsdB) { }
        @Override public void onBufferReceived(byte[] buffer) { }
        @Override public void onEndOfSpeech() { }
        @Override public void onEvent(int eventType, Bundle params) { }

        @Override public void onPartialResults(Bundle b) {
            ArrayList<String> r = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
            if (r != null && !r.isEmpty()) emit("partial", r.get(0));
        }

        @Override public void onResults(Bundle b) {
            ArrayList<String> r = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
            if (r != null && !r.isEmpty() && r.get(0).trim().length() > 0) emit("final", r.get(0));
            restartOrIdle();
        }

        @Override public void onError(int error) {
            switch (error) {
                case SpeechRecognizer.ERROR_NO_MATCH:
                case SpeechRecognizer.ERROR_SPEECH_TIMEOUT:
                case SpeechRecognizer.ERROR_CLIENT:
                    restartOrIdle();
                    return;
                case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS:
                    emit("error", "permission"); break;
                case SpeechRecognizer.ERROR_NETWORK:
                case SpeechRecognizer.ERROR_NETWORK_TIMEOUT:
                case SpeechRecognizer.ERROR_SERVER:
                    emit("error", "network"); break;
                case SpeechRecognizer.ERROR_RECOGNIZER_BUSY:
                    emit("error", "busy"); break;
                case 12: // ERROR_LANGUAGE_NOT_SUPPORTED
                case 13: // ERROR_LANGUAGE_UNAVAILABLE
                    emit("error", "language"); break;
                default:
                    emit("error", "other");
            }
            wantListening = false;
            emit("state", "idle");
        }
    };

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode != REQ_MIC) return;
        String l = pendingLang; pendingLang = null;
        if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED && l != null) {
            startListening(l);
        } else {
            emit("error", "permission");
            emit("state", "idle");
        }
    }

    // ---------- Lưu và chia sẻ file ----------
    private void shareBytes(String name, String mime, byte[] data) {
        String safe = name.replaceAll("[^A-Za-z0-9._-]", "_");
        boolean saved = false;
        // Android 10 trở lên: lưu thêm một bản vào thư mục Tải xuống/NoiThanhChu
        if (Build.VERSION.SDK_INT >= 29) {
            try {
                ContentValues v = new ContentValues();
                v.put(MediaStore.Downloads.DISPLAY_NAME, safe);
                v.put(MediaStore.Downloads.MIME_TYPE, mime);
                v.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/NoiThanhChu");
                Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                if (u != null) {
                    try (OutputStream os = getContentResolver().openOutputStream(u)) { os.write(data); }
                    saved = true;
                }
            } catch (Exception ignored) { }
        }
        try {
            File dir = new File(getCacheDir(), "share");
            dir.mkdirs();
            File f = new File(dir, safe);
            try (FileOutputStream fos = new FileOutputStream(f)) { fos.write(data); }
            Uri uri = FileProvider.getUriForFile(this, getPackageName() + ".files", f);
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType(mime);
            send.putExtra(Intent.EXTRA_STREAM, uri);
            send.putExtra(Intent.EXTRA_SUBJECT, safe);
            send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivity(Intent.createChooser(send, saved ? "Đã lưu vào Tải xuống. Chia sẻ tới…" : "Lưu hoặc chia sẻ tới…"));
        } catch (Exception e) {
            Toast.makeText(this, saved ? "Đã lưu vào thư mục Tải xuống/NoiThanhChu" : "Không lưu được file", Toast.LENGTH_LONG).show();
        }
    }

    /** Các hàm trang web gọi được qua window.AndroidApp */
    private class Bridge {
        @JavascriptInterface public void startSpeech(String language) { runOnUiThread(() -> startListening(language)); }
        @JavascriptInterface public void stopSpeech() { runOnUiThread(MainActivity.this::stopListening); }
        @JavascriptInterface public boolean isSpeechAvailable() { return SpeechRecognizer.isRecognitionAvailable(MainActivity.this); }
        @JavascriptInterface public void shareText(String name, String text) {
            final byte[] b = ("\uFEFF" + text).getBytes(StandardCharsets.UTF_8);
            runOnUiThread(() -> shareBytes(name, "text/plain", b));
        }
        @JavascriptInterface public void shareFile(String name, String mime, String base64) {
            final byte[] b = Base64.decode(base64, Base64.DEFAULT);
            runOnUiThread(() -> shareBytes(name, mime, b));
        }
    }
}
