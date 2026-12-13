# InText for Android

Work in progress. Since 0.34.0 the Android app is built from `main`, the same code as the desktop app: the phone-only parts
switch on only in the Android build, and desktop releases don't include it.

## Trying it

Each push to `main` that changes the app builds a test APK (GitHub > Actions > Android > the latest run > Artifacts > **InText-android-debug**).
Unzip it, copy the `.apk` to an Android phone (64-bit ARM, which is nearly every phone from the last several years) and open it.
Android asks once to allow installing apps from wherever you opened it. It's a debug build, signed with a throwaway key: fine for
testing, not for the Play Store.

## What works so far

The same app as on the desktop, in the phone's screen: the editor, the sidebar, the title page, PDF export and backups.

**Folders.** Binders live in the phone's shared storage (what file managers call "Internal storage"), so a file manager or a
sync app (Syncthing, FolderSync, a cloud drive's app) can see them too. New screenplays without a Binder go in
Documents/InText. On the first launch Android shows the "All files access" switch for InText: turn it on. (If you skip it, the
folder browser explains where to find it later.) Open Binder and Create Binder use InText's own folder browser: tap through
the folders, Binders are marked, New folder makes one, and "Use this folder" (or "Open this Binder") picks it. Your existing
Binders found in shared storage show up On Your Shelf.

## What's different on a phone

- No in-app updates: a new version is a new APK (later, the Play Store).
- No window frame or full screen; the phone handles that.
- Choosing a folder uses InText's own browser (above).
- Removing a file moves it into the Binder's own `.binder/trash` folder. Phones have no system Trash, and InText never deletes
  anything for good.

## Next

1. Folders kept by other apps' providers (Google Drive, Dropbox) through Android's own picker, which also avoids All files access
   (the Play Store only allows that permission for some kinds of app).
2. Email PDF through Android's Share sheet.
3. Touch: long-press for the right-click menu, a sidebar sized for fingers, the keyboard and the toolbar.
4. A release build signed with a real key, then the Play Store.
