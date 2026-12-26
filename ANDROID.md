# InText for Android

Work in progress. Since 0.34.0 the Android app is built from `main`, the same code as the desktop app: the phone-only parts
switch on only in the Android build, and desktop releases don't include it.

## Installing it

Each release has the Android app next to the desktop installers: **InText_<version>_droid_aarch64.apk** (64-bit ARM, which is
nearly every phone from the last several years). Download it on the phone and open it. Android asks once to allow installing
apps from your browser. It's signed with InText's release key, so every later release installs over it.

**Updates:** Settings › Updates › **Update Schedule** decides when InText looks: **Scan for Updates** (the default) looks a few
seconds after launch and once a day and asks; **Automatic Updates** downloads a new release by itself once you've been away for
30 minutes (Android then asks you to install it: it never lets an app install itself); **Update Manually** never looks, and
**Check for Updates…** (in the same tab) is the only way. "Not now" skips that version until the next one. When there's an
update to get, it downloads like this: Android's own download manager puts it in Downloads, and its notification installs it
over this copy when you tap it (the first time, Android asks to allow installing apps from Downloads or Files). Your Binders stay
where they are. If the download can't start, InText says why and offers the link to copy, or the release page. (Before 0.39,
the download went through your browser.)

**Updating with Obtainium instead:** [Obtainium](https://github.com/ImranR98/Obtainium) installs and updates apps straight from
their GitHub releases. When it's on the phone, InText hands its updates over to it:
1. In InText, Settings › Updates › **Update With Obtainium…** (or **Update with Obtainium** when InText offers a new version).
   Obtainium opens with InText already set up: this repository, only the phone's file of each release, no pre-releases.
2. In Obtainium, confirm the import. It recognizes the InText you have (same app, same signing key) and takes over from there.
3. That's all. InText stops looking for updates itself, so you aren't asked twice; **Check for Updates…** (Settings, or the
   start page) asks Obtainium to look now. **Stop Using Obtainium** gives the updates back to InText, on the schedule you had.
   If Obtainium leaves the phone, InText goes back to looking for its own updates. If you cancelled the import in Obtainium,
   or InText isn't in its list for any other reason, **Add It Again** (under Stop Using Obtainium) opens the import again.

An InText without **Update With Obtainium…** in Settings › Updates is older than this: add it to Obtainium by hand. In Obtainium, Add app, and paste
`https://github.com/TheMoorePaul/intext-screentyper` (or open `obtainium://add/https://github.com/TheMoorePaul/intext-screentyper`
on the phone), leave the source as GitHub, and add it; then, in InText, set Settings › Updates › **Update Schedule** to **Update
Manually**. Each release has one APK (`InText_<version>_droid_aarch64.apk`), so no filter is needed; if you'd like one anyway,
use `_droid_aarch64\.apk$`.

**F-Droid:** InText isn't in an F-Droid repository yet. The likeliest route is the IzzyOnDroid repository, which serves the
APKs from InText's own GitHub releases, signed with InText's own key, so it can update a copy installed from a release (see
CHANGELOG or the README for where that stands).

**Coming from a test build?** Test builds are signed with a different key, so Android won't install a release over one. Uninstall
the test build first. Your Binders are in shared storage and stay; reopen them from Open Binder to put them back on the Shelf.

## Test builds

Each push to `main` that changes the app also builds a test APK (GitHub › Actions › Android › the latest run › Artifacts ›
**InText-android-debug**), signed with the test key (ANDROID_TEST_KEYSTORE). It can't install over a release, and a release
can't install over it.

## The release key

The release build is signed with a key kept in the repository's secrets: ANDROID_RELEASE_KEYSTORE (the keystore file,
base64), ANDROID_RELEASE_KEYSTORE_PASSWORD and ANDROID_RELEASE_KEY_ALIAS. During a release it's written to a temporary file for
that run only, and deleted afterwards; the release checks the APK's signature before adding it. **Keep your own backup of the
keystore and its password.** If the key is lost, no update can ever be installed over the existing app again. For the Play
Store later, the same key works as the "upload key".

## What works so far

The same app as on the desktop, in the phone's screen: the Writing Desk, the Infodrawer, the title page, PDF export and backups.

**Folders.** Binders live in the phone's shared storage (what file managers call "Internal storage"), so a file manager or a
sync app (Syncthing, FolderSync, a cloud drive's app) can see them too. New screenplays without a Binder go in
Documents/InText. On the first launch Android shows the "All files access" switch for InText: turn it on. Without it, Android shows
InText only the files InText made itself, so a folder another app keeps in sync (a vault, say) looks empty. If you skipped it,
the folder browser shows a Turn On All Files Access button that opens the switch again, and a Binder that opens looking empty
offers the same; come back to InText and the folder fills in. Open Binder and Create Binder use InText's own folder browser: tap through
the folders, Binders are marked, New folder makes one, and **Use this folder** (or **Open this Binder**) picks it. Your existing
Binders found in shared storage show up On Your Shelf.

## What's different on a phone

- Updates come as a new APK, downloaded by InText (Settings › Updates), or through Obtainium, which InText can hand them to
  (above; later, the Play Store).
- Android's Back button (or gesture) is InText's Back: it closes what's open (a menu, a panel, the Infodrawer; in the folder
  browser it goes up a folder first), then goes back through the screenplays you've been on, then to the start page. From the
  start page, with nothing further back, it puts InText in the background (still open), as Home does.
- No collapsing scenes (the arrows that do it only show under a mouse pointer, so Collapse All Scenes and Expand All Scenes
  aren't in Settings › View there), and no Forward key.
- Tap the InText logo in the header for the start page.
- No window frame or full screen; the phone handles that.
- Choosing a folder uses InText's own browser (above).
- Removing a file moves it into the Binder's own `.binder/trash` folder. Phones have no system Trash; nothing is deleted for good unless
  you choose **Empty Trash** (it asks first).

## Next

1. Folders kept by other apps' providers (Google Drive, Dropbox) through Android's own picker, which also avoids All files access
   (the Play Store only allows that permission for some kinds of app).
2. Email PDF through Android's Share sheet.
3. Touch: an Infodrawer sized for fingers, the keyboard and the toolbar. (Long-press already opens the right-click menu.)
4. The Play Store.
