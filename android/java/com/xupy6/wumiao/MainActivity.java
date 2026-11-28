package com.xupy6.wumiao;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.util.Log;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;

public class MainActivity extends Activity {
    private static final String TAG = "Wumiao";
    private static final String ASSET_HOST = "appassets.local";
    private static final String LOCAL_URL = "http://127.0.0.1:4173/?apk=1";
    private static final int AUDIO_PERMISSION = 411;
    private WebView webView;
    private String mode = "standalone";
    private TextToSpeech tts;
    private boolean ttsReady = false;
    private final Handler main = new Handler(Looper.getMainLooper());
    private SpeechRecognizer recognizer;
    private String pendingAsrId = null;
    private boolean asrPermissionRequested = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        mode = readMode();
        Window window = getWindow();
        window.setStatusBarColor(Color.parseColor("#121A17"));
        window.setNavigationBarColor(Color.parseColor("#121A17"));

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#121A17"));
        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#121A17"));
        root.addView(webView, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setLoadsImagesAutomatically(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        if (Build.VERSION.SDK_INT >= 26) s.setSafeBrowsingEnabled(true);
        webView.setWebContentsDebuggingEnabled(false);
        webView.addJavascriptInterface(new NativeBridge(), "WumiaoNative");
        webView.setWebViewClient(new LocalClient());
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(android.webkit.ConsoleMessage msg) {
                Log.d(TAG, msg.message() + " @" + msg.lineNumber());
                return true;
            }
        });

        initTts();
        if ("local".equals(mode)) {
            webView.loadUrl(LOCAL_URL);
        } else {
            webView.loadUrl("https://" + ASSET_HOST + "/index.html?standalone=1&apk=1");
        }
    }

    private String readMode() {
        try (InputStream in = getAssets().open("app-config.json")) {
            byte[] buf = new byte[in.available()];
            int n = in.read(buf);
            JSONObject o = new JSONObject(new String(buf, 0, n, StandardCharsets.UTF_8));
            return o.optString("mode", "standalone");
        } catch (Exception e) {
            return "standalone";
        }
    }

    private class LocalClient extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (uri != null && ASSET_HOST.equals(uri.getHost())) {
                return serveAsset(uri.getPath());
            }
            return null;
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (uri == null) return false;
            String scheme = uri.getScheme() == null ? "" : uri.getScheme();
            String host = uri.getHost() == null ? "" : uri.getHost();
            if (ASSET_HOST.equals(host) || "127.0.0.1".equals(host) || "localhost".equals(host)) return false;
            if ("http".equals(scheme) || "https".equals(scheme)) {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "无法打开链接", Toast.LENGTH_SHORT).show();
                }
                return true;
            }
            return false;
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (request.isForMainFrame() && "local".equals(mode)) {
                view.loadDataWithBaseURL(null, offlinePage(), "text/html", "utf-8", null);
            }
        }
    }

    private WebResourceResponse serveAsset(String rawPath) {
        String path = rawPath == null ? "/" : rawPath;
        if (path.equals("/") || path.isEmpty()) path = "/index.html";
        try { path = URLDecoder.decode(path, "UTF-8"); } catch (Exception ignored) { }
        String rel = "www/" + (path.startsWith("/") ? path.substring(1) : path);
        try {
            InputStream in = getAssets().open(rel);
            return new WebResourceResponse(mimeFor(path), "UTF-8", in);
        } catch (IOException e) {
            try {
                InputStream fallback = getAssets().open("www/index.html");
                return new WebResourceResponse("text/html", "UTF-8", fallback);
            } catch (IOException e2) {
                return new WebResourceResponse("text/plain", "UTF-8", new ByteArrayInputStream("Not found".getBytes(StandardCharsets.UTF_8)));
            }
        }
    }

    private String mimeFor(String path) {
        if (path.endsWith(".js")) return "application/javascript";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".svg")) return "image/svg+xml";
        if (path.endsWith(".png")) return "image/png";
        if (path.endsWith(".json") || path.endsWith(".webmanifest")) return "application/json";
        if (path.endsWith(".woff2")) return "font/woff2";
        if (path.endsWith(".woff")) return "font/woff";
        if (path.endsWith(".mp3")) return "audio/mpeg";
        if (path.endsWith(".wav")) return "audio/wav";
        return "application/octet-stream";
    }

    private String offlinePage() {
        return "<!doctype html><html lang='zh-CN'><meta name='viewport' content='width=device-width,initial-scale=1'>"
            + "<body style='margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#121A17;color:#E8DEC4;font-family:serif;padding:28px;box-sizing:border-box'>"
            + "<div style='max-width:360px;border-left:1px solid #C6A15B;padding-left:18px'>"
            + "<p style='color:#B84A32;font-size:11px;letter-spacing:.16em'>本机服务未点亮</p>"
            + "<h1 style='font-size:30px;margin:8px 0 12px'>灯还没点上</h1>"
            + "<p style='font-size:13px;line-height:1.85;color:#BFae8b'>这个版本需要本机 <b style='color:#E8DEC4'>127.0.0.1:4173</b> 的雾灯村服务。请先在 DSH 终端启动：</p>"
            + "<pre style='background:#1B2620;padding:12px;border:1px solid #2f3d34;color:#C6A15B;font-size:11px;overflow:auto'>cd /root/workspace/werewolf-ai\n./scripts/start.sh</pre>"
            + "<p style='font-size:11px;line-height:1.8;color:#6E8177'>需要不依赖本机服务的版本，请安装「雾灯村」独立版 APK。</p>"
            + "<a href='" + LOCAL_URL + "' style='display:inline-block;margin-top:12px;background:#C6A15B;color:#162018;padding:10px 16px;text-decoration:none;font-weight:bold'>重新点灯</a>"
            + "</div></body></html>";
    }

    private void initTts() {
        tts = new TextToSpeech(getApplicationContext(), status -> {
            if (status != TextToSpeech.SUCCESS) {
                Log.w(TAG, "TTS init failed: " + status);
                ttsReady = false;
                return;
            }
            int lang = tts.setLanguage(Locale.SIMPLIFIED_CHINESE);
            ttsReady = lang != TextToSpeech.LANG_MISSING_DATA && lang != TextToSpeech.LANG_NOT_SUPPORTED;
            if (!ttsReady) Log.w(TAG, "Chinese TTS not available: " + lang);
            tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override public void onStart(String utteranceId) { }
                @Override public void onDone(String utteranceId) { notifyTts(utteranceId, true); }
                @Override public void onError(String utteranceId) { notifyTts(utteranceId, false); }
                @Override public void onError(String utteranceId, int errorCode) { notifyTts(utteranceId, false); }
            });
        });
    }

    private void notifyTts(String id, boolean ok) {
        if (id == null || webView == null) return;
        final String js = "window.__wumiaoNativeTTSDone(" + JSONObject.quote(id) + "," + (ok ? "true" : "false") + ");";
        webView.post(() -> webView.evaluateJavascript(js, null));
    }

    private void notifyAsrResult(String text, boolean isFinal) {
        if (webView == null) return;
        final String js = "window.__wumiaoNativeAsrResult(" + JSONObject.quote(text == null ? "" : text) + "," + (isFinal ? "true" : "false") + ");";
        webView.post(() -> webView.evaluateJavascript(js, null));
    }

    private void notifyAsrError(String message) {
        if (webView == null) return;
        final String js = "window.__wumiaoNativeAsrError(" + JSONObject.quote(message == null ? "语音识别失败" : message) + ");";
        webView.post(() -> webView.evaluateJavascript(js, null));
    }

    private void notifyAsrEnd() {
        if (webView == null) return;
        webView.post(() -> webView.evaluateJavascript("window.__wumiaoNativeAsrEnd && window.__wumiaoNativeAsrEnd();", null));
    }

    private void doSpeak(String id, String text, String voice, String rate, String pitch) {
        if (!ttsReady) { notifyTts(id, false); return; }
        try {
            float r = parsePercent(rate, 1.0f);
            float p = parseHz(pitch, 1.0f);
            tts.setSpeechRate(Math.max(0.65f, Math.min(1.35f, r)));
            tts.setPitch(Math.max(0.7f, Math.min(1.3f, p)));
            if (Build.VERSION.SDK_INT >= 21) {
                Set<Voice> voices = tts.getVoices();
                if (voices != null) {
                    List<Voice> zh = new ArrayList<>();
                    for (Voice v : voices) {
                        if (v.getLocale() != null && v.getLocale().getLanguage().startsWith("zh")) zh.add(v);
                    }
                    if (!zh.isEmpty()) {
                        int idx = Math.abs((voice == null ? "voice" : voice).hashCode()) % zh.size();
                        tts.setVoice(zh.get(idx));
                    }
                }
            }
            int result = tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, id);
            if (result == TextToSpeech.ERROR) notifyTts(id, false);
        } catch (Exception e) {
            Log.w(TAG, "speak failed", e);
            notifyTts(id, false);
        }
    }

    private float parsePercent(String value, float fallback) {
        if (value == null) return fallback;
        try {
            if (value.endsWith("%")) {
                int n = Integer.parseInt(value.substring(0, value.length() - 1).replace("+", ""));
                return 1.0f + n / 100.0f;
            }
        } catch (Exception ignored) { }
        return fallback;
    }

    private float parseHz(String value, float fallback) {
        if (value == null) return fallback;
        try {
            if (value.endsWith("Hz")) {
                int n = Integer.parseInt(value.substring(0, value.length() - 2).replace("+", ""));
                return 1.0f + n / 100.0f;
            }
        } catch (Exception ignored) { }
        return fallback;
    }

    private class NativeBridge {
        @JavascriptInterface
        public void speak(String id, String text, String voice, String rate, String pitch) {
            main.post(() -> doSpeak(id, text, voice, rate, pitch));
        }

        @JavascriptInterface
        public void stopSpeak() {
            main.post(() -> { if (tts != null) tts.stop(); });
        }

        @JavascriptInterface
        public void startListening(String id) {
            main.post(() -> beginListening(id));
        }

        @JavascriptInterface
        public void stopListening() {
            main.post(() -> stopListeningInternal(false));
        }
    }

    private void beginListening(String id) {
        pendingAsrId = id;
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            if (!asrPermissionRequested) {
                asrPermissionRequested = true;
                requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, AUDIO_PERMISSION);
            } else {
                notifyAsrError("麦克风权限被拒绝。请在系统设置中允许本应用录音。");
            }
            return;
        }
        startRecognizerInternal();
    }

    private void startRecognizerInternal() {
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            notifyAsrError("这台设备没有可用的语音识别服务，请改用打字。");
            return;
        }
        stopListeningInternal(true);
        recognizer = SpeechRecognizer.createSpeechRecognizer(this);
        recognizer.setRecognitionListener(new RecognitionListener() {
            @Override public void onReadyForSpeech(Bundle params) { }
            @Override public void onBeginningOfSpeech() { }
            @Override public void onRmsChanged(float rmsdB) { }
            @Override public void onBufferReceived(byte[] buffer) { }
            @Override public void onEndOfSpeech() { }
            @Override public void onError(int error) {
                String msg = asrErrorText(error);
                if (error != SpeechRecognizer.ERROR_NO_MATCH) notifyAsrError(msg);
                notifyAsrEnd();
            }
            @Override public void onResults(Bundle results) {
                String text = firstResult(results);
                if (text != null && !text.trim().isEmpty()) notifyAsrResult(text.trim(), true);
                else notifyAsrError("没有听清，请再说一次。");
                notifyAsrEnd();
            }
            @Override public void onPartialResults(Bundle partialResults) {
                String text = firstResult(partialResults);
                if (text != null && !text.trim().isEmpty()) notifyAsrResult(text.trim(), false);
            }
            @Override public void onEvent(int eventType, Bundle params) { }
        });
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "zh-CN");
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, "zh-CN");
        intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        recognizer.startListening(intent);
    }

    private String firstResult(Bundle bundle) {
        if (bundle == null) return null;
        ArrayList<String> list = bundle.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        return list != null && !list.isEmpty() ? list.get(0) : null;
    }

    private String asrErrorText(int error) {
        switch (error) {
            case SpeechRecognizer.ERROR_AUDIO: return "麦克风没有声音。";
            case SpeechRecognizer.ERROR_CLIENT: return "语音识别被中断。";
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS: return "麦克风权限被拒绝。";
            case SpeechRecognizer.ERROR_NETWORK:
            case SpeechRecognizer.ERROR_NETWORK_TIMEOUT: return "语音识别需要网络，当前没有连上。";
            case SpeechRecognizer.ERROR_NO_MATCH: return "没有听清，请再说一次。";
            case SpeechRecognizer.ERROR_RECOGNIZER_BUSY: return "识别器正忙，请稍后再试。";
            case SpeechRecognizer.ERROR_SERVER: return "语音识别服务暂时不可用。";
            case SpeechRecognizer.ERROR_SPEECH_TIMEOUT: return "没有听到声音，再说一次。";
            default: return "语音识别失败，请改用打字。";
        }
    }

    private void stopListeningInternal(boolean keepPending) {
        if (recognizer != null) {
            try { recognizer.stopListening(); } catch (Exception ignored) { }
            try { recognizer.cancel(); } catch (Exception ignored) { }
            try { recognizer.destroy(); } catch (Exception ignored) { }
            recognizer = null;
        }
        if (!keepPending) notifyAsrEnd();
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == AUDIO_PERMISSION) {
            asrPermissionRequested = false;
            if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
                startRecognizerInternal();
            } else {
                notifyAsrError("麦克风权限被拒绝。可以改用打字，或到系统设置里重新允许。");
                notifyAsrEnd();
            }
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        stopListeningInternal(true);
        if (tts != null) {
            tts.stop();
            tts.shutdown();
        }
        if (webView != null) {
            webView.loadUrl("about:blank");
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
