// The whole native side: open a window that shows the web app, enable the plugins the app uses (system file dialogs, file
// reading/writing, remembered folder access), and one small command of its own for the macOS Dock icon. Everything else lives in
// the web code.

// Show the accent-coloured app icon in the macOS Dock while InText runs. png: the icon as PNG bytes, drawn by the web code
// (src/icon.js); empty bytes put the app's own icon back. macOS forgets this when the app quits, so the installed icon is never
// changed. AppKit may only be touched from the main thread, hence run_on_main_thread.
#[cfg(target_os = "macos")]
#[tauri::command]
fn set_dock_icon(app: tauri::AppHandle, png: Vec<u8>) -> Result<(), String> {
    app.run_on_main_thread(move || unsafe {
        use objc::runtime::Object;
        use objc::{class, msg_send, sel, sel_impl};
        let ns_app: *mut Object = msg_send![class!(NSApplication), sharedApplication];
        if png.is_empty() {
            let nil: *mut Object = std::ptr::null_mut();
            let _: () = msg_send![ns_app, setApplicationIconImage: nil];
            return;
        }
        let data: *mut Object = msg_send![class!(NSData), dataWithBytes: png.as_ptr() length: png.len()];
        let image: *mut Object = msg_send![class!(NSImage), alloc];
        let image: *mut Object = msg_send![image, initWithData: data];
        if !image.is_null() {
            let _: () = msg_send![ns_app, setApplicationIconImage: image];
            let _: () = msg_send![image, release]; // the application keeps its own reference
        }
    })
    .map_err(|e| e.to_string())
}

// Other platforms have no Dock; the web code changes the window icon there instead. Kept so the command always exists.
#[cfg(not(target_os = "macos"))]
#[tauri::command]
fn set_dock_icon(_png: Vec<u8>) -> Result<(), String> {
    Ok(())
}

// ---- Finding binders on this computer ----
// Called at every launch (in the background, after the splash is showing). Walks the user's home folder, plus iCloud Drive on
// macOS, and returns every folder that holds a .binder folder (or the .intext folder of an earlier version). Each one found is
// also opened to the app's file access, which the persisted-scope plugin remembers, so the binder can be listed and opened
// without picking it again.
//
// The walk is kept cheap and polite: it skips hidden folders, symbolic links (no loops, no leaving the home folder), system and
// application data (Library, AppData), and big generated folders (node_modules, .git, build output); it doesn't look inside a
// binder it has found; and it stops after 12 folder levels, 250,000 folders or 20 seconds, whichever comes first.
#[tauri::command]
async fn find_binders(app: tauri::AppHandle) -> Result<Vec<String>, String> {
    use tauri::Manager;
    let home = app.path().home_dir().map_err(|e| e.to_string())?;
    tauri::async_runtime::spawn_blocking(move || {
        use std::time::{Duration, Instant};
        const SKIP: &[&str] = &[
            "node_modules", "Library", "AppData", "Application Data", "$Recycle.Bin", "System Volume Information",
            "target", "dist", "build", "__pycache__", "venv", "Pictures", "Music", "Movies", "Videos", "snap",
        ];
        let mut roots = vec![home.clone()];
        let icloud = home.join("Library/Mobile Documents/com~apple~CloudDocs");
        if icloud.is_dir() {
            roots.push(icloud);
        }
        let start = Instant::now();
        let (mut found, mut visited) = (Vec::new(), 0usize);
        let mut stack: Vec<(std::path::PathBuf, usize)> = roots.into_iter().map(|r| (r, 0)).collect();
        while let Some((dir, depth)) = stack.pop() {
            visited += 1;
            if visited > 250_000 || start.elapsed() > Duration::from_secs(20) {
                break;
            }
            let entries = match std::fs::read_dir(&dir) {
                Ok(e) => e,
                Err(_) => continue, // no permission, gone, not a folder: skip quietly
            };
            let mut subdirs = Vec::new();
            let mut is_binder = false;
            for entry in entries.flatten() {
                let name = entry.file_name().to_string_lossy().to_string();
                let ft = match entry.file_type() {
                    Ok(t) => t,
                    Err(_) => continue,
                };
                if !ft.is_dir() || ft.is_symlink() {
                    continue;
                }
                if name == ".binder" || name == ".intext" {
                    is_binder = true;
                } else if !name.starts_with('.') && !SKIP.contains(&name.as_str()) && depth < 12 {
                    subdirs.push(entry.path());
                }
            }
            if is_binder {
                found.push(dir.to_string_lossy().to_string());
                continue; // binders don't hold other binders
            }
            stack.extend(subdirs.into_iter().map(|d| (d, depth + 1)));
        }
        found
    })
    .await
    .map_err(|e| e.to_string())
    .map(|found| {
        use tauri_plugin_fs::FsExt;
        let scope = app.fs_scope();
        for b in &found {
            let _ = scope.allow_directory(b, true);
        }
        found
    })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        // must come after the fs plugin: it saves and restores the fs access scope
        .plugin(tauri_plugin_persisted_scope::init())
        // Updates (desktop only): the updater checks the release feed and installs a signed update; process restarts the app after
        .setup(|_app| {
            #[cfg(desktop)]
            {
                _app.handle().plugin(tauri_plugin_updater::Builder::new().build())?;
                _app.handle().plugin(tauri_plugin_process::init())?;
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![set_dock_icon, find_binders])
        .run(tauri::generate_context!())
        .expect("error while running InText");
}
