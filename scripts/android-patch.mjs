// Adjusts the Android project that `tauri android init` generates (src-tauri/gen/android), run by .github/workflows/android.yml
// right after it. Storage access, and no cloud or USB backups of the app's private data:
//
// 1. The manifest asks for storage access: "All files access" (MANAGE_EXTERNAL_STORAGE, Android 11 and later) so Binders can live
//    anywhere in the phone's shared storage, like folders on a computer, and the older read/write permissions for Android 10 and
//    earlier.
// 2. The main activity asks for it once, on the first launch: it opens the system screen where All files access is switched on
//    (Android 11+), or shows the usual permission prompt (Android 10 and earlier). If you say no, InText still runs; the folder
//    browser explains how to turn it on later.
import fs from 'node:fs';
import path from 'node:path';

const gen='src-tauri/gen/android/app/src/main';
const man=path.join(gen,'AndroidManifest.xml');
let m=fs.readFileSync(man,'utf8');
const perms=[
  '<uses-permission android:name="android.permission.MANAGE_EXTERNAL_STORAGE" />',
  '<uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />',
  '<uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="29" />',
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
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.Settings

// InText's main screen. On the first launch it asks for storage access (see scripts/android-patch.mjs); after that, never again.
class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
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
console.log('Android project patched: storage permissions, first-launch request ('+path.relative('.',act)+')');
