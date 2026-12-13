// Adjusts the Android project that `tauri android init` generates (src-tauri/gen/android), run by .github/workflows/android.yml
// right after it. Storage access, and no cloud or USB backups of the app's private data:
//
// 1. The manifest asks for storage access: "All files access" (MANAGE_EXTERNAL_STORAGE, Android 11 and later) so Binders can live
//    anywhere in the phone's shared storage, like folders on a computer, and the older read/write permissions for Android 10 and
//    earlier.
// 2. The main activity asks for it once, on the first launch: it opens the system screen where All files access is switched on
//    (Android 11+), or shows the usual permission prompt (Android 10 and earlier). If you say no, InText still runs; the folder
//    browser explains how to turn it on later.
// 3. InText's screen stays clear of the status bar, a camera notch or cut-out, the navigation buttons at the bottom and the
//    on-screen keyboard: the activity pads its content by exactly the space they take, and paints those strips in the page's
//    background colour (MainActivity.paintBars, told the colour by the page through InTextBars).
import fs from 'node:fs';
import path from 'node:path';

const gen='src-tauri/gen/android/app/src/main';
const man=path.join(gen,'AndroidManifest.xml');
let m=fs.readFileSync(man,'utf8');
const perms=[
  '<uses-permission android:name="android.permission.MANAGE_EXTERNAL_STORAGE" />',
  '<uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />',
  '<uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="29" />',
  // Location → Automatic only: the rough location (city-level, never GPS-exact), asked for the first time you choose it
  '<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />',
];
for(const p of perms)if(!m.includes(p.split('"')[1]))m=m.replace(/<application/,p+'\n    <application');
// Android 10 still uses the old storage model when asked; 11+ ignores this
if(!m.includes('requestLegacyExternalStorage'))m=m.replace(/<application/,'<application android:requestLegacyExternalStorage="true"');
// The app's private data (the central .binder for loose screenplays, remembered folder access) stays on the phone: no automatic
// backup to Google's servers, and no copying it off over USB with adb backup. The screenplays themselves are in shared storage,
// where you back them up however you like.
if(/android:allowBackup="true"/.test(m))m=m.replace(/android:allowBackup="true"/,'android:allowBackup="false"');
else if(!m.includes('android:allowBackup'))m=m.replace(/<application/,'<application android:allowBackup="false"');
fs.writeFileSync(man,m);

// MainActivity.kt sits in a folder named after the app identifier (app/intext/writer)
const find=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?find(path.join(d,e.name)):e.name==='MainActivity.kt'?[path.join(d,e.name)]:[]);
const act=find(path.join(gen,'java'))[0];
if(!act)throw new Error('MainActivity.kt not found');
const pkg=(fs.readFileSync(act,'utf8').match(/^package\s+[\w.]+/m)||['package app.intext.writer'])[0];
fs.writeFileSync(act,`${pkg}

import android.Manifest
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.Settings
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat

// InText's main screen. It keeps the app clear of the phone's own bars and cut-outs, and on the first launch it asks for storage
// access (see scripts/android-patch.mjs); after that, never again.
class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    keepClearOfSystemBars()
    askForStorageOnce()
  }

  // Newer Android versions draw apps edge to edge, under the status bar, the camera notch and the navigation buttons. Instead
  // of the page guessing how big those are, the content view is padded by exactly the space they take (and by the keyboard's
  // height while it's open, so the line being typed is never hidden behind it). The strips left over show the window's
  // background, painted to match the page.
  private fun keepClearOfSystemBars() {
    WindowCompat.setDecorFitsSystemWindows(window, false)    // we do the padding ourselves, the same way on every version
    val content = findViewById<View>(android.R.id.content)
    ViewCompat.setOnApplyWindowInsetsListener(content) { v, insets ->
      val clear = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime())
      v.setPadding(clear.left, clear.top, clear.right, clear.bottom)
      WindowInsetsCompat.CONSUMED                             // the page itself has nothing left to avoid
    }
    // until the page says otherwise: InText's default background for the phone's light or dark mode
    val night = (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
    paintBars(if (night) "#101318" else "#f5f6f8", night)
  }

  // Colours the strips behind the system bars and cut-outs, with dark icons on a light colour and light icons on a dark one
  private fun paintBars(color: String, dark: Boolean) {
    val c = try { Color.parseColor(color) } catch (e: Exception) { return }
    window.decorView.setBackgroundColor(c)
    val bars = WindowCompat.getInsetsController(window, window.decorView)
    bars.isAppearanceLightStatusBars = !dark
    bars.isAppearanceLightNavigationBars = !dark
  }

  // The page tells us its background colour whenever the theme or tint changes (main.js, paintSystemBars). The bridge can do
  // nothing else: no files, no settings, just these two colours.
  inner class Bars {
    @JavascriptInterface
    fun set(color: String, dark: Boolean) { runOnUiThread { paintBars(color, dark) } }
  }
  override fun onWebViewCreate(webView: WebView) {
    webView.addJavascriptInterface(Bars(), "InTextBars")
  }

  private fun askForStorageOnce() {
    val prefs = getSharedPreferences("intext", MODE_PRIVATE)
    if (prefs.getBoolean("askedStorage", false)) return
    prefs.edit().putBoolean("askedStorage", true).apply()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      if (!Environment.isExternalStorageManager()) {
        try {
          startActivity(Intent(Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION, Uri.parse("package:" + packageName)))
        } catch (e: Exception) {
          startActivity(Intent(Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION))
        }
      }
    } else {
      requestPermissions(arrayOf(Manifest.permission.READ_EXTERNAL_STORAGE, Manifest.permission.WRITE_EXTERNAL_STORAGE), 1)
    }
  }
}
`);
console.log('Android project patched: storage permissions, first-launch request, clear of system bars ('+path.relative('.',act)+')');
