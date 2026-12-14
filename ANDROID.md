# InText for Android

Work in progress. Since 0.34.0 the Android app is built from `main`, the same code as the desktop app: the phone-only parts
switch on only in the Android build, and desktop releases don't include it.

## Installing it

Each release has the Android app next to the desktop installers: **InText_<version>_droid_aarch64.apk** (64-bit ARM, which is
nearly every phone from the last several years). Download it on the phone and open it. Android asks once to allow installing
apps from your browser. It's signed with InText's release key, so every later release installs over it.

**Updates:** ⋯ › Check for updates… (and a quiet check a few seconds after launch) looks for a newer release. If there is one,
it offers to download it in your browser; open the download to install it over this copy. Your Binders stay where they are.

**Coming from a test build?** Test builds are signed with a different key, so Android won't install a release over one. Uninstall
the test build first. Your Binders are in shared storage and stay; reopen them from Open Binder to put them back on the Shelf.

## Test builds

Each push to `main` that changes the app also builds a test APK (GitHub > Actions > Android > the latest run > Artifacts >
**InText-android-debug**), signed with the test key (ANDROID_TEST_KEYSTORE). It can't install over a release, and a release
can't install over it.

## The release key

The release build is signed with a key kept in the repository's secrets: ANDROID_RELEASE_KEYSTORE (the keystore file,
base64), ANDROID_RELEASE_KEYSTORE_PASSWORD and ANDROID_RELEASE_KEY_ALIAS. During a release it's written to a temporary file for
that run only, and deleted afterwards; the release checks the APK's signature before adding it. **Keep your own backup of the
keystore and its password.** If the key is lost, no update can ever be installed over the existing app again. For the Play
Store later, the same key works as the "upload key".

## What works so far

The same app as on the desktop, in the phone's screen: the editor, the infobar, the title page, PDF export and backups.

**Folders.** Binders live in the phone's shared storage (what file managers call "Internal storage"), so a file manager or a
sync app (Syncthing, FolderSync, a cloud drive's app) can see them too. New screenplays without a Binder go in
Documents/InText. On the first launch Android shows the "All files access" switch for InText: turn it on. (If you skip it, the
folder browser explains where to find it later.) Open Binder and Create Binder use InText's own folder browser: tap through
the folders, Binders are marked, New folder makes one, and "Use this folder" (or "Open this Binder") picks it. Your existing
Binders found in shared storage show up On Your Shelf.

## What's different on a phone

- Updates come as a new APK, downloaded from Check for updates… (later, the Play Store).
- No window frame or full screen; the phone handles that.
- Choosing a folder uses InText's own browser (above).
- Removing a file moves it into the Binder's own `.binder/trash` folder. Phones have no system Trash, and InText never deletes
  anything for good.

## Next

1. Folders kept by other apps' providers (Google Drive, Dropbox) through Android's own picker, which also avoids All files access
   (the Play Store only allows that permission for some kinds of app).
2. Email PDF through Android's Share sheet.
3. Touch: long-press for the right-click menu, an infobar sized for fingers, the keyboard and the toolbar.
4. The Play Store.
