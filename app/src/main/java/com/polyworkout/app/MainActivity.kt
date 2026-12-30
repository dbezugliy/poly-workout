package com.polyworkout.app

import android.annotation.SuppressLint
import android.content.ClipData
import android.content.ClipboardManager
import android.content.pm.ApplicationInfo
import android.graphics.Color
import android.os.Bundle
import android.os.VibrationEffect
import android.os.Vibrator
import android.util.AtomicFile
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.activity.addCallback
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewClientCompat
import java.io.File
import kotlin.math.roundToInt

private const val HOST = "appassets.androidplatform.net"

/**
 * Shows the bundled screens from assets/web. The internet is used for workout buddies' messages, Darebee's list of
 * workouts, and showing a Darebee page as it is, in a view of its own that cannot reach the app.
 */
class MainActivity : ComponentActivity() {
    private lateinit var web: WebView
    private lateinit var root: FrameLayout
    private var card: Card? = null
    private val runs = Runs(this) { json -> if (::web.isInitialized) web.evaluateJavascript("window.gotRuns && gotRuns($json)", null) }
    @Volatile private var top = 0
    @Volatile private var bottom = 0

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        @Suppress("DEPRECATION")
        run { window.statusBarColor = Color.TRANSPARENT; window.navigationBarColor = Color.TRANSPARENT }
        WindowCompat.getInsetsController(window, window.decorView).isAppearanceLightStatusBars = false

        val assets = WebViewAssetLoader.Builder().addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this)).build()
        web = WebView(this).apply {
            setBackgroundColor(Color.rgb(0x18, 0xA0, 0xFF))
            overScrollMode = WebView.OVER_SCROLL_NEVER
            isVerticalScrollBarEnabled = false
            settings.javaScriptEnabled = true
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.textZoom = 100
            webViewClient = object : WebViewClientCompat() {
                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? = assets.shouldInterceptRequest(request.url)
                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = request.url.host != HOST
                // Android may reclaim the page's memory in the background. Start it again; the workout is saved.
                override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean { recreate(); return true }
            }
            addJavascriptInterface(Bridge(), "Native")
        }
        WebView.setWebContentsDebuggingEnabled(applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0)
        root = FrameLayout(this).apply { setBackgroundColor(Color.rgb(0xFD, 0xFD, 0xF8)); addView(web, MATCH_PARENT, MATCH_PARENT) }
        setContentView(root)

        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            val keyboard = insets.getInsets(WindowInsetsCompat.Type.ime()).bottom
            val d = resources.displayMetrics.density
            top = (bars.top / d).roundToInt()
            bottom = if (keyboard > 0) 0 else (bars.bottom / d).roundToInt()
            v.setPadding(0, 0, 0, keyboard)
            web.evaluateJavascript("window.setInsets && setInsets($top, $bottom)", null)
            WindowInsetsCompat.CONSUMED
        }
        onBackPressedDispatcher.addCallback(this) {
            card?.let { if (it.canGoBack()) { it.goBack(); return@addCallback } }
            web.evaluateJavascript("!!(window.goBack && goBack())") { handled -> if (handled != "true") moveTaskToBack(true) }
        }
        web.loadUrl("https://$HOST/assets/web/index.html")
    }

    private fun openCard(name: String, at: FrameLayout.LayoutParams) {
        closeCard()
        val tell = { state: String -> web.evaluateJavascript("window.cardState && cardState('$state')", null) }
        card = Card(this, name, { tell("ready") }, { tell("failed") }).also { root.addView(it, at) }
    }
    private fun closeCard() { card?.let { root.removeView(it); it.destroy() }; card = null }

    override fun onPause() { card?.onPause(); web.onPause(); super.onPause() }
    override fun onResume() { super.onResume(); web.onResume(); card?.onResume() }
    override fun onDestroy() { closeCard(); (web.parent as? FrameLayout)?.removeView(web); web.destroy(); super.onDestroy() }

    /** What the page may ask of the phone. Called from the page's own thread. */
    inner class Bridge {
        private val file = AtomicFile(File(filesDir, "workouts.json"))

        @JavascriptInterface fun load(): String = synchronized(file) { runCatching { String(file.readFully()) }.getOrDefault("null") }

        // AtomicFile keeps the previous version if the phone dies halfway through writing.
        @JavascriptInterface fun save(text: String) = synchronized(file) {
            val out = file.startWrite()
            try { out.write(text.toByteArray()); file.finishWrite(out) } catch (e: Exception) { file.failWrite(out); throw e }
        }

        @JavascriptInterface fun buzz(ms: Int) {
            getSystemService(Vibrator::class.java)?.vibrate(VibrationEffect.createOneShot(ms.coerceIn(1, 200).toLong(), VibrationEffect.DEFAULT_AMPLITUDE))
        }

        @JavascriptInterface fun copy(text: String) = runOnUiThread {
            getSystemService(ClipboardManager::class.java)?.setPrimaryClip(ClipData.newPlainText("Workout", text))
        }

        @JavascriptInterface fun keepOn(on: Boolean) = runOnUiThread {
            if (on) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        }

        /** Reads recent activities and answers through window.gotRuns. May ask for access only when told to. */
        @JavascriptInterface fun runs(ask: Boolean) = runOnUiThread { runs.read(ask) }

        /** Shows a workout's own page on darebee.com over the given part of the screen, in the page's own pixels. */
        @JavascriptInterface fun card(name: String, x: Float, y: Float, w: Float, h: Float) {
            val d = resources.displayMetrics.density
            val at = FrameLayout.LayoutParams((w * d).roundToInt(), (h * d).roundToInt()).apply { leftMargin = (x * d).roundToInt(); topMargin = (y * d).roundToInt() }
            if (Regex("[a-z0-9-]{1,90}").matches(name)) runOnUiThread { openCard(name, at) }
        }
        @JavascriptInterface fun hideCard() = runOnUiThread { closeCard() }

        /** Dark clock and battery icons, for themes with a pale background. */
        @JavascriptInterface fun darkIcons(on: Boolean) = runOnUiThread { WindowCompat.getInsetsController(window, window.decorView).isAppearanceLightStatusBars = on }
        @JavascriptInterface fun top() = top
        @JavascriptInterface fun bottom() = bottom
    }
}
