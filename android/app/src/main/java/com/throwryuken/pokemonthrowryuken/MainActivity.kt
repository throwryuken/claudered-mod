package com.throwryuken.pokemonthrowryuken

import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.ActivityInfo
import android.content.res.Configuration
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewAssetLoader.AssetsPathHandler
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature

/**
 * Offline WebView shell around the built game (dist/). Game code is not modified.
 * Hardware Back is dispatched as Escape, which src/core/input.js maps to B.
 */
class MainActivity : ComponentActivity() {

    private lateinit var webView: WebView

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        applyImmersive()

        // Stable https origin so localStorage (saves) survives process restarts.
        // https://appassets.androidplatform.net/index.html  ->  assets/index.html
        val assetLoader = WebViewAssetLoader.Builder()
            .setDomain(ASSET_DOMAIN)
            .addPathHandler("/", AssetsPathHandler(this))
            .build()

        webView = WebView(this).apply {
            overScrollMode = View.OVER_SCROLL_NEVER
            isVerticalScrollBarEnabled = false
            isHorizontalScrollBarEnabled = false
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.databaseEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.javaScriptCanOpenWindowsAutomatically = false
            settings.setSupportMultipleWindows(false)
            settings.setSupportZoom(false)
            settings.builtInZoomControls = false
            settings.displayZoomControls = false
            settings.useWideViewPort = true
            settings.loadWithOverviewMode = true
            settings.cacheMode = WebSettings.LOAD_DEFAULT
            settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView,
                    request: WebResourceRequest
                ): WebResourceResponse? = assetLoader.shouldInterceptRequest(request.url)

                override fun shouldOverrideUrlLoading(
                    view: WebView,
                    request: WebResourceRequest
                ): Boolean = handleExternalUrl(request.url)
            }
        }
        // The page reports its SCREEN LAYOUT (src/game/touchpad.js): FOLD/TABLET (also AUTO resolving to it) locks
        // portrait; PHONE rotates freely.
        webView.addJavascriptInterface(LayoutBridge(), "ThrowryukenApp")
        setContentView(webView)

        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            WebViewCompat.addDocumentStartJavaScript(
                webView,
                BOOTSTRAP_JS,
                setOf(ASSET_ORIGIN)
            )
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                webView.evaluateJavascript(BACK_JS, null)
            }
        })

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState)
        } else {
            webView.loadUrl(ASSET_INDEX)
        }
    }

    private inner class LayoutBridge {
        @JavascriptInterface
        fun setLayout(mode: String?) {
            val want = if (mode == "fold") ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT
                       else ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE // a regular phone, the Fold cover screen, and LANDSCAPE: always sideways (either way round)
            runOnUiThread { if (requestedOrientation != want) requestedOrientation = want }
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        // Fold cover <-> inner (and any size change) must not reload the WebView.
        applyImmersive()
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) applyImmersive()
    }

    override fun onResume() {
        super.onResume()
        applyImmersive()
        webView.onResume()
        // Re-assert the game's first-gesture audio unlock after the activity resumes.
        webView.evaluateJavascript(AUDIO_UNLOCK_JS, null)
    }

    override fun onPause() {
        webView.onPause()
        super.onPause()
    }

    override fun onDestroy() {
        webView.loadUrl("about:blank")
        webView.destroy()
        super.onDestroy()
    }

    private fun applyImmersive() {
        WindowCompat.setDecorFitsSystemWindows(window, false)
        val controller = WindowInsetsControllerCompat(window, window.decorView)
        controller.hide(WindowInsetsCompat.Type.systemBars())
        controller.systemBarsBehavior =
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
    }

    private fun handleExternalUrl(uri: Uri): Boolean {
        if (uri.host == ASSET_DOMAIN) return false
        val scheme = uri.scheme ?: return true
        if (scheme == "data" || scheme == "blob" || scheme == "about" || scheme == "javascript") return false
        return try {
            startActivity(Intent(Intent.ACTION_VIEW, uri))
            true
        } catch (_: Exception) {
            true
        }
    }

    companion object {
        private const val ASSET_DOMAIN = "appassets.androidplatform.net"
        private const val ASSET_ORIGIN = "https://$ASSET_DOMAIN"
        private const val ASSET_INDEX = "https://$ASSET_DOMAIN/index.html"

        // Same helper as android/back-bridge.js (packaged into assets by prepare-web.js).
        // Installed at document start so Back works even if the page script is late.
        private const val BOOTSTRAP_JS = """
(function(){
  if (window.__throwryukenBack) return;
  window.__throwryukenBack = function(){
    var keyed = false;
    function fire(type){
      var ev = new KeyboardEvent(type, {key:'Escape', code:'Escape', keyCode:27, which:27, bubbles:true, cancelable:true, composed:true});
      if (ev.code !== 'Escape'){
        try { Object.defineProperty(ev, 'code', {value:'Escape'}); } catch (e) {}
      }
      if (ev.code === 'Escape') keyed = true;
      document.dispatchEvent(ev);
    }
    fire('keydown');
    setTimeout(function(){
      fire('keyup');
      if (!keyed && window.G && G.input && G.input.touchSet){
        G.input.touchSet('b', true);
        setTimeout(function(){ G.input.touchSet('b', false); }, 50);
      }
    }, 40);
  };
})();
"""

        private const val BACK_JS = "(function(){ if (window.__throwryukenBack) window.__throwryukenBack(); })();"

        private const val AUDIO_UNLOCK_JS = """
(function(){
  try {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (window.__audioCtx && window.__audioCtx.state && window.__audioCtx.state !== 'running') {
      var p = window.__audioCtx.resume(); if (p && p.catch) p.catch(function(){});
    }
  } catch (e) {}
})();
"""
    }
}
