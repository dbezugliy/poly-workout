package com.polyworkout.app

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color
import android.view.Gravity
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.LinearLayout
import android.widget.TextView

/** A page of darebee.com, unchanged, under a bar that leads back to the workout. It stays on that site. */
@SuppressLint("SetJavaScriptEnabled", "ViewConstructor")
class Card(context: Context, name: String, close: () -> Unit) : LinearLayout(context) {
    private val dp = resources.displayMetrics.density
    private val page = WebView(context)

    init {
        orientation = VERTICAL
        setBackgroundColor(Color.rgb(0x1B, 0x1E, 0x2E))
        isClickable = true
        addView(TextView(context).apply {
            text = "‹  Back to workout"
            textSize = 17f
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER_VERTICAL
            setPadding((20 * dp).toInt(), 0, (20 * dp).toInt(), 0)
            setOnClickListener { close() }
        }, LayoutParams(MATCH_PARENT, (52 * dp).toInt()))
        page.settings.javaScriptEnabled = true
        page.settings.domStorageEnabled = true
        page.settings.allowFileAccess = false
        page.settings.allowContentAccess = false
        page.settings.builtInZoomControls = true
        page.settings.displayZoomControls = false
        page.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val host = request.url.host.orEmpty()
                return request.isForMainFrame && !(request.url.scheme == "https" && (host == "darebee.com" || host.endsWith(".darebee.com")))
            }
            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean { post(close); return true }
        }
        addView(page, LayoutParams(MATCH_PARENT, 0, 1f))
        page.loadUrl("https://darebee.com/workouts/$name.html")
    }

    fun inset(top: Int, bottom: Int) = setPadding(0, top, 0, bottom)
    fun back(): Boolean = page.canGoBack().also { if (it) page.goBack() }
    fun pause() = page.onPause()
    fun resume() = page.onResume()
    fun end() { removeView(page); page.destroy() }
}
