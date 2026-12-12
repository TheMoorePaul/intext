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
        .invoke_handler(tauri::generate_handler![set_dock_icon])
        .run(tauri::generate_context!())
        .expect("error while running InText");
}
