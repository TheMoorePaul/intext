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

// ---- Email a file (Export > Email PDF) ----
// Opens a new message in the computer's default email app with the file attached. A mailto: link can't carry attachments, so
// each system's own way is used: the macOS sharing service, Simple MAPI on Windows (Outlook, Thunderbird and other desktop mail
// apps register it), xdg-email on Linux. An error comes back when there is no email app that can do it; the app then offers to
// save the PDF instead.
#[tauri::command]
async fn email_file(app: tauri::AppHandle, path: String, subject: String, body: String) -> Result<(), String> {
    compose(app, path, subject, body)
}

#[cfg(target_os = "macos")]
fn compose(app: tauri::AppHandle, path: String, subject: String, body: String) -> Result<(), String> {
    let (tx, rx) = std::sync::mpsc::channel::<Result<(), String>>();
    // AppKit only from the main thread; this command itself runs on a worker thread, so waiting here is safe
    app.run_on_main_thread(move || unsafe {
        use objc::runtime::{Object, BOOL, NO};
        use objc::{class, msg_send, sel, sel_impl};
        let ns = |s: &str| -> *mut Object {
            let c = std::ffi::CString::new(s.replace('\0', "")).unwrap_or_default();
            msg_send![class!(NSString), stringWithUTF8String: c.as_ptr()]
        };
        // "Compose email" goes to whichever app is set as the default email reader (Mail, Outlook, Spark ...)
        let svc: *mut Object = msg_send![class!(NSSharingService), sharingServiceNamed: ns("com.apple.share.Mail.compose")];
        if svc.is_null() {
            let _ = tx.send(Err("No email app is set up on this Mac.".into()));
            return;
        }
        let url: *mut Object = msg_send![class!(NSURL), fileURLWithPath: ns(&path)];
        let objs = [ns(&body), url];
        let items: *mut Object = msg_send![class!(NSArray), arrayWithObjects: objs.as_ptr() count: objs.len()];
        let _: () = msg_send![svc, setSubject: ns(&subject)];
        let can: BOOL = msg_send![svc, canPerformWithItems: items];
        if can == NO {
            let _ = tx.send(Err("The default email app can't take attachments from other apps.".into()));
            return;
        }
        let _: () = msg_send![svc, performWithItems: items];
        let _ = tx.send(Ok(()));
    })
    .map_err(|e| e.to_string())?;
    rx.recv().map_err(|e| e.to_string())?
}

#[cfg(target_os = "windows")]
fn compose(_app: tauri::AppHandle, path: String, subject: String, body: String) -> Result<(), String> {
    use std::ffi::c_void;
    #[repr(C)]
    struct MapiFileDescW { reserved: u32, flags: u32, position: u32, path_name: *const u16, file_name: *const u16, file_type: *mut c_void }
    #[repr(C)]
    struct MapiMessageW {
        reserved: u32, subject: *const u16, note_text: *const u16, message_type: *const u16, date_received: *const u16,
        conversation_id: *const u16, flags: u32, originator: *mut c_void, recip_count: u32, recips: *mut c_void,
        file_count: u32, files: *mut MapiFileDescW,
    }
    type SendMailW = unsafe extern "system" fn(usize, usize, *mut MapiMessageW, u32, u32) -> u32;
    #[link(name = "kernel32")]
    extern "system" {
        fn LoadLibraryW(name: *const u16) -> *mut c_void;
        fn GetProcAddress(module: *mut c_void, name: *const u8) -> *mut c_void;
    }
    let wide = |s: &str| -> Vec<u16> { s.encode_utf16().chain(std::iter::once(0)).collect() };
    let (tx, rx) = std::sync::mpsc::channel::<u32>();
    // The compose window can stay open as long as the writer likes, and MAPISendMail waits for it; so it runs on its own thread,
    // and a quick failure (no email app) is reported while a slow answer means the window opened.
    std::thread::spawn(move || unsafe {
        let dll = LoadLibraryW(wide("mapi32.dll").as_ptr());
        if dll.is_null() { let _ = tx.send(u32::MAX); return; }
        let f = GetProcAddress(dll, b"MAPISendMailW\0".as_ptr());
        if f.is_null() { let _ = tx.send(u32::MAX); return; }
        let send: SendMailW = std::mem::transmute(f);
        let (p, n, s, b) = (wide(&path), wide(std::path::Path::new(&path).file_name().and_then(|x| x.to_str()).unwrap_or("script.pdf")), wide(&subject), wide(&body));
        let mut file = MapiFileDescW { reserved: 0, flags: 0, position: u32::MAX, path_name: p.as_ptr(), file_name: n.as_ptr(), file_type: std::ptr::null_mut() };
        let mut msg = MapiMessageW {
            reserved: 0, subject: s.as_ptr(), note_text: b.as_ptr(), message_type: std::ptr::null(), date_received: std::ptr::null(),
            conversation_id: std::ptr::null(), flags: 0, originator: std::ptr::null_mut(), recip_count: 0, recips: std::ptr::null_mut(),
            file_count: 1, files: &mut file,
        };
        // MAPI_LOGON_UI | MAPI_DIALOG: let the mail app sign in if it needs to, and show the message for editing
        let _ = tx.send(send(0, 0, &mut msg, 0x1 | 0x8, 0));
    });
    match rx.recv_timeout(std::time::Duration::from_secs(4)) {
        Ok(0) | Ok(1) => Ok(()),                       // sent / closed by the writer (MAPI_USER_ABORT)
        Ok(u32::MAX) => Err("Windows has no email app that accepts attachments from other apps.".into()),
        Ok(code) => Err(format!("The email app couldn't open a new message (MAPI error {code}).")),
        Err(_) => Ok(()),                              // still open: the compose window is up
    }
}

#[cfg(target_os = "linux")]
fn compose(_app: tauri::AppHandle, path: String, subject: String, body: String) -> Result<(), String> {
    match std::process::Command::new("xdg-email").args(["--subject", &subject, "--body", &body, "--attach", &path]).status() {
        Ok(s) if s.success() => Ok(()),
        Ok(_) => Err("The default email app couldn't open a new message.".into()),
        Err(_) => Err("xdg-email isn't installed, so InText can't reach the email app.".into()),
    }
}

#[cfg(not(any(target_os = "macos", target_os = "windows", target_os = "linux")))]
fn compose(_app: tauri::AppHandle, _path: String, _subject: String, _body: String) -> Result<(), String> {
    Err("Emailing files isn't supported here.".into())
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
        .invoke_handler(tauri::generate_handler![set_dock_icon, find_binders, email_file])
        .run(tauri::generate_context!())
        .expect("error while running InText");
}
