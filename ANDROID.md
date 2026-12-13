# InText for Android

Work in progress, on the `android` branch. The desktop app (on `main`) is unaffected.

## Trying it

Each push to this branch builds a test APK (GitHub > Actions > Android > the latest run > Artifacts > **InText-android-debug**).
Unzip it, copy the `.apk` to an Android phone (64-bit ARM, which is nearly every phone from the last several years) and open it.
Android asks once to allow installing apps from wherever you opened it. It's a debug build, signed with a throwaway key: fine for
testing, not for the Play Store.

## What works so far

The same app as on the desktop, in the phone's screen: the editor, the sidebar, the title page, PDF export and backups. Binders
live in the app's own Documents folder for now.

## What's different on a phone

- No in-app updates: a new version is a new APK (later, the Play Store).
- No window frame or full screen; the phone handles that.
- Removing a file moves it into the Binder's own `.binder/trash` folder. Phones have no system Trash, and InText never deletes
  anything for good.

## Next

1. Binders anywhere: Android's folder picker (shared storage, other apps' folders, cloud drives).
2. Email PDF through Android's Share sheet.
3. Touch: long-press for the right-click menu, a sidebar sized for fingers, the keyboard and the toolbar.
4. A release build signed with a real key, then the Play Store.
