; InText's additions to the Windows installer (Tauri runs these macros at the matching points; see tauri.conf.json).

; After installing or updating: tell Explorer that app icons changed (SHCNE_ASSOCCHANGED), so the Start menu, desktop shortcut and
; taskbar show the new icon right away instead of a cached copy of the old one.
!macro NSIS_HOOK_POSTINSTALL
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
!macroend
