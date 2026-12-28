package com.polyworkout.app

import android.annotation.SuppressLint
import android.content.Context
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient

/** A workout's own page on darebee.com, unchanged, shown in the space the app leaves for it. It stays on that site. */
@SuppressLint("SetJavaScriptEnabled", "ViewConstructor")
class Card(context: Context, name: String, private val ready: () -> Unit, private val failed: () -> Unit) : WebView(context) {
    private var broken = false

    init {
        // Out of sight until there is something to see; the app shows a message in its place.
        alpha = 0f
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.allowFileAccess = false
        settings.allowContentAccess = false
        settings.builtInZoomControls = true
        settings.displayZoomControls = false
        webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val host = request.url.host.orEmpty()
                return request.isForMainFrame && !(request.url.scheme == "https" && (host == "darebee.com" || host.endsWith(".darebee.com")))
            }
            override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) { if (request.isForMainFrame) fail() }
            override fun onReceivedHttpError(view: WebView, request: WebResourceRequest, response: WebResourceResponse) { if (request.isForMainFrame) fail() }
            override fun onPageCommitVisible(view: WebView, url: String) { if (!broken) { alpha = 1f; ready() } }
            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean { post { fail() }; return true }
        }
        loadUrl("https://darebee.com/workouts/$name.html")
    }

    private fun fail() { if (!broken) { broken = true; alpha = 0f; failed() } }
}
