// Adjusts the Android project that `tauri android init` generates (src-tauri/gen/android), run by .github/workflows/android.yml
// right after it. Storage access, and no cloud or USB backups of the app's private data:
//
// 1. The manifest asks for storage access: "All files access" (MANAGE_EXTERNAL_STORAGE, Android 11 and later) so Binders can live
//    anywhere in the phone's shared storage, like folders on a computer, and the older read/write permissions for Android 10 and
//    earlier.
// 2. The main activity asks for it once, on the first launch: it opens the system screen where All files access is switched on
//    (Android 11+), or shows the usual permission prompt (Android 10 and earlier). If you say no, InText still runs; the folder
//    browser explains how to turn it on later, with a button that opens that system screen again (InTextStorage).
// 3. InText's screen stays clear of the status bar, a camera notch or cut-out, the navigation buttons at the bottom and the
//    on-screen keyboard: the activity pads its content by exactly the space they take, and paints those strips in the page's
//    background color (MainActivity.paintBars, told the color by the page through InTextBars).
// 4. InTextLinks lets the page open a web page in the phone's browser, but only InText's own pages on GitHub (the guide, a
//    problem report, a release page), and download a new version's APK with Android's download manager (only InText's own
//    release files). Any other address is ignored.
//    Back (the button or the gesture) steps back inside InText (MainActivity.backGoesBack, main.js androidBack): it closes what's
//    open, then goes back through the screens you've been on, then to the start page. Only from there does InText step aside.
// 5. InTextObtainium hands InText's updates to Obtainium (github.com/ImranR98/Obtainium), when it's on the phone: whether it is,
//    adding InText to it (one fixed setup, built here and not by the page), and asking it to look for a new version of InText.
//    The manifest declares the obtainium: links InText looks for, as Android 11 and later require before an app may see another.
// 6. Release builds (release.yml): when the workflow has written keystore.properties from the release key's secrets, the
//    release build is signed with that key. Test builds (android.yml) don't have it and are signed with the test key as before.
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
// Android 11 and later hide other apps from InText unless it says which it looks for. InText only asks whether something on the
// phone opens obtainium: links (Obtainium, from GitHub or F-Droid, under either package name), nothing about any other app.
if(!m.includes('android:scheme="obtainium"'))m=m.replace(/<application/,`<queries>
        <intent>
            <action android:name="android.intent.action.VIEW" />
            <data android:scheme="obtainium" />
        </intent>
    </queries>
    <application`);
fs.writeFileSync(man,m);

// MainActivity.kt sits in a folder named after the app identifier (app/intext/writer)
const find=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?find(path.join(d,e.name)):e.name==='MainActivity.kt'?[path.join(d,e.name)]:[]);
const act=find(path.join(gen,'java'))[0];
if(!act)throw new Error('MainActivity.kt not found');
const pkg=(fs.readFileSync(act,'utf8').match(/^package\s+[\w.]+/m)||['package app.intext.writer'])[0];
fs.writeFileSync(act,`${pkg}

import android.Manifest
import android.app.DownloadManager
import android.content.Context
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
import org.json.JSONObject
import androidx.activity.OnBackPressedCallback
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat

// The only web addresses the page may hand to Android: InText's own repository on GitHub
// The repository is TheMoorePaul/intext-screentyper; it was TheMoorePaul/intext, and GitHub still redirects that address,
// so links written with either name are InText's own
private val OURS = listOf("https://github.com/TheMoorePaul/intext-screentyper/", "https://github.com/TheMoorePaul/intext/")
// Where Obtainium finds InText's releases: the repository's current name, so it never depends on GitHub's redirect
private const val REPO = "https://github.com/TheMoorePaul/intext-screentyper"

// InText's main screen. It keeps the app clear of the phone's own bars and cut-outs, and on the first launch it asks for storage
// access (see scripts/android-patch.mjs); after that, never again.
class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    keepClearOfSystemBars()
    askForStorageOnce()
    backGoesBack()
  }

  // Android's Back button (or the back gesture) steps back inside InText instead of leaving it: the page's intextBack
  // (main.js, androidBack) closes the top menu or panel, or goes back to the previous screenplay or the start page, and says
  // whether it did. Only when it has nothing left to go back to (the start page, nothing open, no history) does InText step
  // aside: it moves to the background, still open, as Home does, instead of being closed. The page has no web history of its
  // own, so the WebView never goes "back" by itself.
  private var page: WebView? = null
  private fun backGoesBack() {
    onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
      override fun handleOnBackPressed() {
        val w = page
        if (w == null) { moveTaskToBack(true); return }
        w.evaluateJavascript("(function(){try{return !!(window.intextBack&&window.intextBack())}catch(e){return false}})()") { used ->
          if (used != "true") moveTaskToBack(true)
        }
      }
    })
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

  // Colors the strips behind the system bars and cut-outs, with dark icons on a light color and light icons on a dark one
  private fun paintBars(color: String, dark: Boolean) {
    val c = try { Color.parseColor(color) } catch (e: Exception) { return }
    window.decorView.setBackgroundColor(c)
    val bars = WindowCompat.getInsetsController(window, window.decorView)
    bars.isAppearanceLightStatusBars = !dark
    bars.isAppearanceLightNavigationBars = !dark
  }

  // The page tells us its background color whenever the theme or tint changes (main.js, paintSystemBars). The bridge can do
  // nothing else: no files, no settings, just these two colors.
  inner class Bars {
    @JavascriptInterface
    fun set(color: String, dark: Boolean) { runOnUiThread { paintBars(color, dark) } }
  }
  // Opens one of InText's own pages on GitHub in the phone's browser (Help › The full guide, Report a problem, and the update's
  // page if its download can't start). The address must start with InText's repository; anything else is ignored, so the page
  // can't send you somewhere else.
  inner class Links {
    @JavascriptInterface
    fun open(url: String): Boolean {
      if (OURS.none { url.startsWith(it) }) return false
      return try {
        startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).addCategory(Intent.CATEGORY_BROWSABLE).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        true
      } catch (e: Exception) { false }
    }
    // A new version's APK, fetched by Android's own download manager into Downloads, not by a browser: no browser settings,
    // download prompts or storage permissions of another app can stop it. Its notification says when it's done; tapping it
    // opens Android's installer. Only InText's own release files, under a plain file name. Returns "ok", or why not.
    @JavascriptInterface
    fun download(url: String, name: String): String {
      val plain = name.endsWith(".apk") && name.all { it.isLetterOrDigit() || it == '.' || it == '_' || it == '-' }
      if (OURS.none { url.startsWith(it + "releases/download/") } || !plain) return "refused"
      return try {
        val dm = getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
        val req = DownloadManager.Request(Uri.parse(url))
          .setTitle(name)
          .setDescription("InText update")
          .setMimeType("application/vnd.android.package-archive")
          .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
          .setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name)
        dm.enqueue(req)
        "ok"
      } catch (e: Exception) { "error: " + (e.message ?: e.javaClass.simpleName) }
    }
  }
  // Obtainium keeps apps from GitHub up to date: it looks for new releases and installs them (Android asks first, as for any
  // install). When it's on the phone, InText can hand its updates over to it (main.js, "Obtainium"). This bridge does only
  // three things, and builds every link itself, so the page can't send Obtainium anything else:
  //   installed(): whether anything on the phone opens obtainium: links (Obtainium from GitHub or F-Droid, or a fork of it)
  //   add():       opens Obtainium's import for InText, set up already (below); Obtainium asks before it adds it
  //   check():     asks Obtainium to look for a new version of InText now (obtainium://refresh; older Obtainiums say they don't know it)
  // Each returns false if Obtainium couldn't be opened.
  inner class Obtainium {
    private fun go(link: String): Boolean = try {
      startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(link)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      true
    } catch (e: Exception) { false }
    @JavascriptInterface
    fun installed(): Boolean = try {
      packageManager.queryIntentActivities(Intent(Intent.ACTION_VIEW, Uri.parse("obtainium://app")), 0).isNotEmpty()
    } catch (e: Exception) { false }
    // InText as Obtainium's own "share app" links describe an app (Obtainium: lib/pages/home.dart, obtainium://app/<JSON>):
    // - id is this app's package name, so Obtainium sees which version is installed and installs over it (same signing key)
    // - only the phone's file of each release: the same test on its name as main.js (APK), written without backslashes
    // - no pre-releases (drafts are never public anyway)
    // Everything else is left to Obtainium's defaults, which it fills in on import.
    @JavascriptInterface
    fun add(): Boolean {
      val settings = JSONObject()
        .put("includePrereleases", false)
        .put("apkFilterRegEx", "_droid_[A-Za-z0-9_.-]*[.]apk$")
        .put("invertAPKFilter", false)
      val app = JSONObject()
        .put("id", packageName)
        .put("url", REPO)
        .put("author", "TheMoorePaul")
        .put("name", "InText")
        .put("preferredApkIndex", 0)
        .put("additionalSettings", settings.toString())   // Obtainium expects this one as a JSON string inside the JSON
      return go("obtainium://app/" + Uri.encode(app.toString()))
    }
    @JavascriptInterface
    fun check(): Boolean = go("obtainium://refresh?id=" + Uri.encode(packageName))
  }
  override fun onWebViewCreate(webView: WebView) {
    page = webView
    webView.addJavascriptInterface(Bars(), "InTextBars")
    webView.addJavascriptInterface(Links(), "InTextLinks")
    webView.addJavascriptInterface(Storage(), "InTextStorage")
    webView.addJavascriptInterface(Obtainium(), "InTextObtainium")
  }

  // Whether InText may see every file in shared storage, and the way to the system screen that allows it. Without it, Android
  // shows InText only the files InText made itself: a folder another app keeps in sync (a vault, say) looks empty. The page
  // asks (main.js, the folder browser) and offers to open that screen; it can't change the setting itself, only Android can.
  inner class Storage {
    @JavascriptInterface
    fun allFiles(): Boolean =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) Environment.isExternalStorageManager()
      else checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) == android.content.pm.PackageManager.PERMISSION_GRANTED
    @JavascriptInterface
    fun ask() { runOnUiThread { askForStorage() } }
  }

  private fun askForStorageOnce() {
    val prefs = getSharedPreferences("intext", MODE_PRIVATE)
    if (prefs.getBoolean("askedStorage", false)) return
    prefs.edit().putBoolean("askedStorage", true).apply()
    askForStorage()
  }
  private fun askForStorage() {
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
console.log('Android project patched: storage permissions, first-launch request, clear of system bars, InText links, Back, Obtainium ('+path.relative('.',act)+')');

// 6. The release key. keystore.properties (storeFile, password, keyAlias) is written by release.yml from the repository's secrets,
// next to the generated project, and never committed. The release build type then signs with it. (A PKCS12 keystore, as
// keytool makes by default, uses one password for the store and the key.)
const props='src-tauri/gen/android/keystore.properties',gradle='src-tauri/gen/android/app/build.gradle.kts';
if(fs.existsSync(props)){
  let g=fs.readFileSync(gradle,'utf8');
  for(const imp of ['import java.io.FileInputStream','import java.util.Properties'])if(!g.includes(imp))g=imp+'\n'+g;
  if(!g.includes('signingConfigs')){
    g=g.replace(/\n(\s*)buildTypes\s*\{/,(m,ind)=>`
${ind}signingConfigs {
${ind}    create("release") {
${ind}        val keys = Properties()
${ind}        keys.load(FileInputStream(rootProject.file("keystore.properties")))
${ind}        keyAlias = keys["keyAlias"] as String
${ind}        keyPassword = keys["password"] as String
${ind}        storeFile = file(keys["storeFile"] as String)
${ind}        storePassword = keys["password"] as String
${ind}    }
${ind}}
${ind}buildTypes {`);
    g=g.replace(/getByName\("release"\)\s*\{/,m=>m+'\n            signingConfig = signingConfigs.getByName("release")');
  }
  if(!/signingConfig = signingConfigs\.getByName\("release"\)/.test(g)||!g.includes('create("release")'))throw new Error('Could not add the release signing to '+gradle);
  fs.writeFileSync(gradle,g);
  console.log('Release builds are signed with the release key ('+gradle+')');
}
