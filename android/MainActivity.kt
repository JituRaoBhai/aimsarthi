package com.aimsarthi.tasky

import android.os.Bundle
import android.webkit.WebSettings
import com.getcapacitor.BridgeActivity

/**
 * Native Android entry point for Tasky (true standalone Android app, NOT a PWA/TWA).
 * - Loads bundled assets locally inside the APK for instant startup and full offline support.
 * - Registers FocusBridge as window.TaskyNative so Study > Focus mode gets real DND,
 *   Usage Stats distraction guard, Foreground Service timer, haptics, and status bar control.
 */
class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        bridge?.webView?.let { wv ->
            wv.settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                databaseEnabled = true
                cacheMode = WebSettings.LOAD_DEFAULT
                mediaPlaybackRequiresUserGesture = false
            }
            wv.addJavascriptInterface(FocusBridge(this), "TaskyNative")
        }
    }
}
