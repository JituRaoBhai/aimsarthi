package com.aimsarthi.tasky

import android.Manifest
import android.app.Activity
import android.app.AppOpsManager
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Process
import android.os.VibrationEffect
import android.os.Vibrator
import android.provider.Settings
import android.webkit.JavascriptInterface
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.core.view.WindowInsetsControllerCompat
import org.json.JSONObject

/**
 * Native Android JS Bridge exposed as window.TaskyNative inside MainActivity.
 * Gives Tasky true native app powers: Notifications, DND, Focus Foreground Service,
 * Usage Access distraction guard, Haptics, and dynamic StatusBar theming.
 */
class FocusBridge(private val a: Activity) {

    @JavascriptInterface
    fun isNativeApp(): Boolean = true

    @JavascriptInterface
    fun getPermissions(): String = JSONObject().apply {
        put("notif", Build.VERSION.SDK_INT < 33 || ContextCompat.checkSelfPermission(a, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED)
        put("dnd", (a.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).isNotificationPolicyAccessGranted)
        put("usage", usageGranted())
        put("overlay", Settings.canDrawOverlays(a))
    }.toString()

    /** k = notif | dnd | usage | overlay. Opens the right Android settings screen; nothing is granted silently. */
    @JavascriptInterface
    fun requestPermission(k: String) = a.runOnUiThread {
        when (k) {
            "notif" -> if (Build.VERSION.SDK_INT >= 33) ActivityCompat.requestPermissions(a, arrayOf(Manifest.permission.POST_NOTIFICATIONS), 11)
            "dnd" -> a.startActivity(Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS))
            "usage" -> a.startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS, Uri.parse("package:" + a.packageName)))
            "overlay" -> a.startActivity(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + a.packageName)))
        }
    }

    @JavascriptInterface
    fun startFocus(minutes: Int) {
        val nm = a.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (nm.isNotificationPolicyAccessGranted) {
            nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_PRIORITY)
        }
        ContextCompat.startForegroundService(a, Intent(a, FocusService::class.java).putExtra("min", minutes.coerceIn(1, 240)))
    }

    @JavascriptInterface
    fun stopFocus() {
        a.stopService(Intent(a, FocusService::class.java))
        val nm = a.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (nm.isNotificationPolicyAccessGranted) {
            nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_ALL)
        }
    }

    @JavascriptInterface
    fun haptic(ms: Int) {
        try {
            val v = a.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator ?: return
            val dur = ms.coerceIn(5, 100).toLong()
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                v.vibrate(VibrationEffect.createOneShot(dur, VibrationEffect.DEFAULT_AMPLITUDE))
            } else {
                @Suppress("DEPRECATION")
                v.vibrate(dur)
            }
        } catch (_: Exception) {}
    }

    @JavascriptInterface
    fun setStatusBarColor(hexColor: String, lightIcons: Boolean) = a.runOnUiThread {
        try {
            a.window.statusBarColor = Color.parseColor(hexColor)
            WindowInsetsControllerCompat(a.window, a.window.decorView).isAppearanceLightStatusBars = !lightIcons
        } catch (_: Exception) {}
    }

    /** Optional AdMob hook: wire your AdMob InterstitialAd here when publishing on Play Store. */
    @JavascriptInterface
    fun showInterstitial(where: String) {
        // Wire Google Mobile Ads SDK InterstitialAd here
    }

    private fun usageGranted(): Boolean {
        val ops = a.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
        val mode = ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), a.packageName)
        return mode == AppOpsManager.MODE_ALLOWED
    }
}
