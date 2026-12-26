// The whole native side: open a window that shows the web app, enable the plugins the app uses (system file dialogs, file
// reading/writing, remembered folder access), and one small command of its own for the macOS Dock icon. Everything else lives in
// the web code.

// Show the accent-colored app icon in the macOS Dock while InText runs. png: the icon as PNG bytes, drawn by the web code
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
// each system's own way is used: the macOS sharing service, Simple MAPI on Windows when a desktop mail app that supports it is the
// default (otherwise a new email plus the PDF selected in Explorer, to drag in), xdg-email on Linux. Answers "attached" or "manual". An error comes back when there is no email app that can do it; the app then offers to
// save the PDF instead.
#[tauri::command]
async fn email_file(app: tauri::AppHandle, path: String, subject: String, body: String) -> Result<String, String> {
    // Only a file of InText's own may be attached (the PDF it just saved): never anything else on the computer
    let p = ours(&app, &path).ok_or_else(|| "InText only attaches its own files.".to_string())?;
    compose(app, p.to_string_lossy().to_string(), subject, body)
}

// macOS: the system sharing service for Mail, which attaches the file the way the Share menu does
#[cfg(target_os = "macos")]
fn compose(app: tauri::AppHandle, path: String, subject: String, body: String) -> Result<String, String> {
    let (tx, rx) = std::sync::mpsc::channel::<Result<String, String>>();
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
        let _ = tx.send(Ok("attached".into()));
    })
    .map_err(|e| e.to_string())?;
    rx.recv().map_err(|e| e.to_string())?
}

// Windows: Simple MAPI (Outlook, Thunderbird and other desktop mail apps), loaded at run time so InText starts even where
// there is none; otherwise a new email, plus the PDF selected in Explorer to drag in ("manual")
#[cfg(target_os = "windows")]
fn compose(app: tauri::AppHandle, path: String, subject: String, body: String) -> Result<String, String> {
    use std::ffi::c_void;
    use std::os::windows::process::CommandExt;
    use tauri::Manager;
    const NO_WINDOW: u32 = 0x0800_0000; // CREATE_NO_WINDOW: no console flashes for the helper commands

    // Which app opens email links for this user (the choice in Settings > Default apps), e.g. "Outlook.URL.mailto.15" for classic
    // Outlook, "Thunderbird.Url.mailto", or the new Outlook's / Mail app's own id.
    let prog = std::process::Command::new("reg")
        .args(["query", "HKCU\\Software\\Microsoft\\Windows\\Shell\\Associations\\UrlAssociations\\mailto\\UserChoice", "/v", "ProgId"])
        .creation_flags(NO_WINDOW).output().ok()
        .map(|o| String::from_utf8_lossy(&o.stdout).to_string()).unwrap_or_default()
        .lines().find(|l| l.contains("REG_SZ")).map(|l| l.split("REG_SZ").nth(1).unwrap_or("").trim().to_lowercase()).unwrap_or_default();
    let parent = app.get_webview_window("main").and_then(|w| w.hwnd().ok()).map(|h| h.0 as usize).unwrap_or(0);

    // 1. Desktop mail apps that take attachments through Simple MAPI: hand the PDF straight to a new message.
    let mapi_app = ["outlook.url", "thunderbird", "em client", "emclient", "mailbird", "postbox", "seamonkey"].iter().any(|k| prog.contains(k));
    if mapi_app {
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
        // The compose window belongs in front of InText, so it is given InText's window as its parent (see `parent` above)
        let (tx, rx) = std::sync::mpsc::channel::<u32>();
        let (p2, s2, b2) = (path.clone(), subject.clone(), body.clone());
        // MAPISendMail waits until the compose window is closed, so it runs on its own thread: a quick failure is reported,
        // a slow answer means the window is up.
        std::thread::spawn(move || unsafe {
            let dll = LoadLibraryW(wide("mapi32.dll").as_ptr());
            if dll.is_null() { let _ = tx.send(u32::MAX); return; }
            let f = GetProcAddress(dll, b"MAPISendMailW\0".as_ptr());
            if f.is_null() { let _ = tx.send(u32::MAX); return; }
            let send: SendMailW = std::mem::transmute(f);
            let name = std::path::Path::new(&p2).file_name().and_then(|x| x.to_str()).unwrap_or("script.pdf").to_string();
            let (p, n, s, b) = (wide(&p2), wide(&name), wide(&s2), wide(&b2));
            let mut file = MapiFileDescW { reserved: 0, flags: 0, position: u32::MAX, path_name: p.as_ptr(), file_name: n.as_ptr(), file_type: std::ptr::null_mut() };
            let mut msg = MapiMessageW {
                reserved: 0, subject: s.as_ptr(), note_text: b.as_ptr(), message_type: std::ptr::null(), date_received: std::ptr::null(),
                conversation_id: std::ptr::null(), flags: 0, originator: std::ptr::null_mut(), recip_count: 0, recips: std::ptr::null_mut(),
                file_count: 1, files: &mut file,
            };
            // MAPI_LOGON_UI | MAPI_DIALOG: let the mail app sign in if it needs to, and show the message for editing
            let _ = tx.send(send(parent, 0, &mut msg, 0x1 | 0x8, 0));
        });
        match rx.recv_timeout(std::time::Duration::from_secs(5)) {
            Ok(0) | Ok(1) => return Ok("attached".into()),       // sent / closed by the writer (MAPI_USER_ABORT)
            Err(_) => return Ok("attached".into()),              // still open: the compose window is up
            Ok(_) => {}                                           // MAPI refused: try the Share panel
        }
    }

    // 2. Everything else (the new Outlook, the Mail app, Gmail in a browser ...): the Windows Share panel with the PDF in it. Picking
    //    Outlook or Mail there opens a new message with the file attached.
    if share_file(&app, parent, &path, &subject).is_ok() {
        return Ok("shared".into());
    }

    // 3. Last resort: a new email in the default mail app (mailto: carries the subject and the note, not the file), and an Explorer
    //    window with the PDF selected, ready to drag into it.
    let enc = |s: &str| -> String {
        s.bytes().map(|b| match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => (b as char).to_string(),
            _ => format!("%{:02X}", b),
        }).collect()
    };
    let note = format!("{body}\n\n(Attach the PDF from the folder that just opened.)");
    let url = format!("mailto:?subject={}&body={}", enc(&subject), enc(&note));
    // url.dll's FileProtocolHandler opens a link with its default app, with no command line parsing in between
    let mail = std::process::Command::new("rundll32").args(["url.dll,FileProtocolHandler", &url]).creation_flags(NO_WINDOW).spawn();
    let _ = std::process::Command::new("explorer").raw_arg(format!("/select,\"{path}\"")).spawn();
    match mail {
        Ok(_) => Ok("manual".into()),
        Err(e) => Err(format!("Couldn't open the email app: {e}")),
    }
}

// The Windows Share panel (the same one File Explorer's Share button opens), holding one file. It must be shown from the window's own
// thread, so it is set up there; the file is looked up first, on this worker thread, because that is an async Windows call.
#[cfg(target_os = "windows")]
fn share_file(app: &tauri::AppHandle, parent: usize, path: &str, title: &str) -> Result<(), String> {
    use windows::core::{factory, Interface, HSTRING};
    use windows::ApplicationModel::DataTransfer::{DataRequestedEventArgs, DataTransferManager};
    use windows::Foundation::Collections::IIterable;
    use windows::Foundation::TypedEventHandler;
    use windows::Storage::{IStorageItem, StorageFile};
    use windows::Win32::Foundation::HWND;
    use windows::Win32::UI::Shell::IDataTransferManagerInterop;
    if parent == 0 {
        return Err("no window".into());
    }
    // A Windows file object can be used from any thread (StorageFile is "agile"), but the Rust bindings don't mark it as such, so
    // it is carried to the window's thread and into the handler in this small wrapper.
    struct Agile(IStorageItem);
    unsafe impl Send for Agile {}
    // A method call, not `item.0`: closures capture only the fields they touch (Rust 2021), so `item.0` would capture the
    // bare IStorageItem and lose the Send wrapper. Calling a method makes the closure take the whole Agile.
    impl Agile { fn get(&self) -> IStorageItem { self.0.clone() } }
    let item = Agile(
        StorageFile::GetFileFromPathAsync(&HSTRING::from(path))
            .and_then(|op| op.get())
            .and_then(|f| f.cast::<IStorageItem>())
            .map_err(|e| e.to_string())?,
    );
    let (title, path) = (title.to_string(), path.to_string());
    let (tx, rx) = std::sync::mpsc::channel::<Result<(), String>>();
    app.run_on_main_thread(move || {
        let run = || -> windows::core::Result<()> {
            let hwnd = HWND(parent as *mut std::ffi::c_void);
            let interop = factory::<DataTransferManager, IDataTransferManagerInterop>()?;
            let manager: DataTransferManager = unsafe { interop.GetForWindow(hwnd)? };
            let name = std::path::Path::new(&path).file_name().and_then(|n| n.to_str()).unwrap_or("Screenplay.pdf").to_string();
            // One handler at a time: the one from the previous share would otherwise hand over the earlier PDF as well
            static LAST: std::sync::Mutex<Option<windows::Foundation::EventRegistrationToken>> = std::sync::Mutex::new(None);
            if let Some(old) = LAST.lock().ok().and_then(|mut l| l.take()) {
                let _ = manager.RemoveDataRequested(old);
            }
            // Windows asks for the content when the panel opens; the handler gives it the title and the file
            let token = manager.DataRequested(&TypedEventHandler::new(
                move |_: &Option<DataTransferManager>, args: &Option<DataRequestedEventArgs>| {
                    if let Some(args) = args {
                        let data = args.Request()?.Data()?;
                        data.Properties()?.SetTitle(&HSTRING::from(title.as_str()))?;
                        data.Properties()?.SetDescription(&HSTRING::from(name.as_str()))?;
                        let items = IIterable::<IStorageItem>::try_from(vec![Some(item.get())])?;
                        data.SetStorageItemsReadOnly(&items)?;
                    }
                    Ok(())
                },
            ))?;
            if let Ok(mut l) = LAST.lock() {
                *l = Some(token);
            }
            unsafe { interop.ShowShareUIForWindow(hwnd) }
        };
        let _ = tx.send(run().map_err(|e| e.to_string()));
    })
    .map_err(|e| e.to_string())?;
    rx.recv().map_err(|e| e.to_string())?
}

// Linux: xdg-email, which hands the attachment to the default mail app
#[cfg(target_os = "linux")]
fn compose(_app: tauri::AppHandle, path: String, subject: String, body: String) -> Result<String, String> {
    match std::process::Command::new("xdg-email").args(["--subject", &subject, "--body", &body, "--attach", &path]).status() {
        Ok(s) if s.success() => Ok("attached".into()),
        Ok(_) => Err("The default email app couldn't open a new message.".into()),
        Err(_) => Err("xdg-email isn't installed, so InText can't reach the email app.".into()),
    }
}

// Phones: there's no way to hand a file to an email app from here yet, so this says so and the app offers to save the PDF
// instead (main.js emailPdf)
#[cfg(not(any(target_os = "macos", target_os = "windows", target_os = "linux")))]
fn compose(_app: tauri::AppHandle, _path: String, _subject: String, _body: String) -> Result<String, String> {
    Err("Emailing files isn't supported here.".into())
}

// Is this path one of InText's to manage? Something inside a binder (a folder above it holds .binder, or the .intext of an earlier
// version) but not the binder folder itself, or inside Documents/InText or the app's own folders. Returns the real path (links
// resolved, so a shortcut can't point it elsewhere), or None. Native commands that act on a path the page gives them check it.
fn ours(app: &tauri::AppHandle, path: &str) -> Option<std::path::PathBuf> {
    use tauri::Manager;
    let p = std::fs::canonicalize(path).ok()?;
    let under = |root: Option<std::path::PathBuf>| root.and_then(|r| std::fs::canonicalize(r).ok()).map_or(false, |r| p.starts_with(&r) && p != r);
    let paths = app.path();
    // (and the spelling languages from Settings › Spelling › Global dictionary, in the configuration folder's dictionaries/,
    // and the profiles from Settings › Profile, in its profiles/)
    let in_app_folders = under(paths.document_dir().ok().map(|d| d.join("InText")))
        || under(paths.app_config_dir().ok().map(|d| d.join(".binder")))
        || under(paths.app_config_dir().ok().map(|d| d.join("dictionaries")))
        || under(paths.app_config_dir().ok().map(|d| d.join("profiles")));
    // Android: loose screenplays live in the shared Documents/InText folder (see ANDROID_STORAGE in src/native.js)
    #[cfg(target_os = "android")]
    let in_app_folders = in_app_folders || under(Some(std::path::PathBuf::from("/storage/emulated/0/Documents/InText")));
    let in_binder = p.ancestors().skip(1).any(|a| a.join(".binder").is_dir() || a.join(".intext").is_dir());
    (in_app_folders || in_binder).then_some(p)
}

// ---- Moving files to the Trash / Recycle Bin ----
// The only way InText removes a file or folder: it is never deleted for good, only moved to the system's Trash (macOS, Linux) or
// Recycle Bin (Windows), where it can be restored. As a safeguard the command only accepts paths that are InText's to manage:
// something inside a binder (a folder holding a .binder folder) but not the binder itself, or inside Documents/InText or the
// app's own data folders. Anything else is refused, whatever the page asks for.
#[cfg(desktop)]
#[tauri::command]
async fn move_to_trash(app: tauri::AppHandle, path: String) -> Result<(), String> {
    let p = ours(&app, &path).ok_or_else(|| "InText only moves its own files to the Trash.".to_string())?;
    to_system_trash(p).await
}

// Move or Copy to Binder › Move, for a loose screenplay or note that lives outside InText's folders (on the Desktop, say): once
// its copy is safely written into a Binder, the original goes to the Trash / Recycle Bin too, so a move is a move. The one
// exception to "only InText's own files", and a narrow one. All three must hold, whatever the page asks for:
// - it's a file you opened in InText yourself: the Open dialog added it to InText's file scope (kept between sessions by the
//   persisted-scope plugin), so the page can't name some other file
// - it's a screenplay or note by its extension (.fountain, .md, .markdown, .txt), not a folder or anything else
// - its copy exists inside a Binder (ours), and isn't the same file
// Even then it goes to the Trash, never deleted, so it can be put back.
#[cfg(desktop)]
#[tauri::command]
async fn trash_moved_loose(app: tauri::AppHandle, path: String, copy: String) -> Result<(), String> {
    use tauri_plugin_fs::FsExt;
    let refused = || "InText only moves its own files to the Trash.".to_string();
    let p = std::fs::canonicalize(&path).map_err(|_| refused())?;
    let script = p.is_file()
        && p.extension().and_then(|e| e.to_str()).map_or(false, |e| matches!(e.to_ascii_lowercase().as_str(), "fountain" | "md" | "markdown" | "txt"));
    let opened = app.try_fs_scope().map_or(false, |s| s.is_allowed(&p));
    let copied = ours(&app, &copy).map_or(false, |c| c.is_file() && c != p);
    if !(script && opened && copied) {
        return Err(refused());
    }
    to_system_trash(p).await
}

// Phones keep loose screenplays in Documents/InText, which move_to_trash already accepts; anything else stays where it is
#[cfg(not(desktop))]
#[tauri::command]
async fn trash_moved_loose(_path: String, _copy: String) -> Result<(), String> {
    Err("InText only moves its own files to the Trash.".into())
}

// The system's Trash (macOS, Linux) or Recycle Bin (Windows), for a path already checked by the command that asks
#[cfg(desktop)]
async fn to_system_trash(p: std::path::PathBuf) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        #[allow(unused_mut)]
        let mut ctx = trash::TrashContext::default();
        // macOS: the system file manager API, so no "InText wants to control Finder" permission prompt
        #[cfg(target_os = "macos")]
        {
            use trash::macos::{DeleteMethod, TrashContextExtMacos};
            ctx.set_delete_method(DeleteMethod::NsFileManager);
        }
        ctx.delete(&p).map_err(|e| format!("Couldn't move it to the Trash: {e}. Nothing was deleted."))
    })
    .await
    .map_err(|e| e.to_string())?
}

// Phones (Android, iOS) have no system-wide Trash an app can use, so InText keeps its own: the file or folder is moved, never
// deleted, into a "trash" folder inside the Binder's .binder folder (or the central .binder for loose files), under a name that
// starts with the time it was moved, so nothing there is ever overwritten. Restoring is moving it back out.
#[cfg(mobile)]
#[tauri::command]
async fn move_to_trash(app: tauri::AppHandle, path: String) -> Result<(), String> {
    use tauri::Manager;
    let p = ours(&app, &path).ok_or_else(|| "InText only moves its own files to the Trash.".to_string())?;
    let central = app.path().app_config_dir().map_err(|e| e.to_string())?.join(".binder");
    tauri::async_runtime::spawn_blocking(move || {
        let binder = p.ancestors().skip(1).find(|a| a.join(".binder").is_dir()).map(|a| a.join(".binder")).unwrap_or(central);
        let dir = binder.join("trash");
        std::fs::create_dir_all(&dir).map_err(|e| format!("Couldn't make the trash folder: {e}. Nothing was deleted."))?;
        let secs = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0);
        let name = p.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_else(|| "item".into());
        let mut dest = dir.join(format!("{secs} {name}"));
        let mut k = 1;
        while dest.exists() {
            k += 1;
            dest = dir.join(format!("{secs}-{k} {name}"));
        }
        std::fs::rename(&p, &dest).map_err(|e| format!("Couldn't move it to the trash: {e}. Nothing was deleted."))
    })
    .await
    .map_err(|e| e.to_string())?
}

// ---- A Binder's Trash: how much of it is there, and emptying it (Binder settings) ----
// The one place InText deletes anything for good: only when the writer asks for it in Binder settings and confirms there (a
// question that says it can't be undone), and only what InText's own Trash holds from inside that Binder. The folder has to be
// a Binder (hold a .binder folder). What happens depends on the system:
// - Windows and Linux: the items in the Recycle Bin / Trash whose original folder is inside the Binder (trash::os_limited);
// - macOS: the Finder's Trash can't be read or emptied item by item by an app, so the count is "not supported" and the panel
//   says to empty it from the Finder;
// - Android, iOS: InText's own trash folder, <binder>/.binder/trash (see move_to_trash).
// binder_trash returns (supported, count); empty_binder_trash returns how many items it removed.
fn binder_root(binder: &str) -> Result<std::path::PathBuf, String> {
    let p = std::fs::canonicalize(binder).map_err(|e| format!("Can't find that Binder: {e}"))?;
    if p.join(".binder").is_dir() { Ok(p) } else { Err("That folder isn't a Binder.".into()) }
}

// A path as plain text to compare with: forward slashes, no trailing slash, and on Windows without the \\?\ prefix that
// canonicalize adds (the Recycle Bin records C:\...) and in lower case (Windows paths ignore case)
#[cfg(any(target_os = "windows", target_os = "linux"))]
fn plain(p: &std::path::Path) -> String {
    let s = p.to_string_lossy().replace('\\', "/");
    let s = match s.strip_prefix("//?/UNC/") {
        Some(r) => format!("//{r}"),
        None => match s.strip_prefix("//?/") { Some(r) => r.to_string(), None => s.clone() },
    };
    #[cfg(target_os = "windows")]
    let s = s.to_lowercase();
    s.trim_end_matches('/').to_string()
}
#[cfg(any(target_os = "windows", target_os = "linux"))]
fn from_binder(root: &std::path::Path) -> Result<Vec<trash::TrashItem>, String> {
    let r = plain(root);
    let inside = format!("{r}/");
    let items = trash::os_limited::list().map_err(|e| format!("Couldn't read the Trash: {e}"))?;
    Ok(items.into_iter().filter(|i| { let o = plain(&i.original_parent); o == r || o.starts_with(&inside) }).collect())
}
#[cfg(any(target_os = "windows", target_os = "linux"))]
fn trash_count(root: &std::path::Path) -> Result<(bool, usize), String> { Ok((true, from_binder(root)?.len())) }
#[cfg(any(target_os = "windows", target_os = "linux"))]
fn trash_empty(root: &std::path::Path) -> Result<usize, String> {
    let items = from_binder(root)?;
    let n = items.len();
    trash::os_limited::purge_all(items).map_err(|e| format!("Couldn't empty the Trash: {e}"))?;
    Ok(n)
}

#[cfg(any(target_os = "android", target_os = "ios"))]
fn trash_count(root: &std::path::Path) -> Result<(bool, usize), String> {
    Ok((true, std::fs::read_dir(root.join(".binder").join("trash")).map(|d| d.count()).unwrap_or(0)))
}
#[cfg(any(target_os = "android", target_os = "ios"))]
fn trash_empty(root: &std::path::Path) -> Result<usize, String> {
    let dir = root.join(".binder").join("trash");
    let mut n = 0;
    if let Ok(entries) = std::fs::read_dir(&dir) {
        for e in entries.flatten() {
            let p = e.path();
            // symlink_metadata: a link is removed itself, never followed out of the trash folder
            let is_dir = std::fs::symlink_metadata(&p).map(|m| m.is_dir()).unwrap_or(false);
            let r = if is_dir { std::fs::remove_dir_all(&p) } else { std::fs::remove_file(&p) };
            r.map_err(|e| format!("Couldn't empty the trash: {e}"))?;
            n += 1;
        }
    }
    Ok(n)
}

#[cfg(not(any(target_os = "windows", target_os = "linux", target_os = "android", target_os = "ios")))]
fn trash_count(_root: &std::path::Path) -> Result<(bool, usize), String> { Ok((false, 0)) }
#[cfg(not(any(target_os = "windows", target_os = "linux", target_os = "android", target_os = "ios")))]
fn trash_empty(_root: &std::path::Path) -> Result<usize, String> { Err("Empty the Trash from the Finder.".into()) }

#[tauri::command]
async fn binder_trash(binder: String) -> Result<(bool, usize), String> {
    tauri::async_runtime::spawn_blocking(move || trash_count(&binder_root(&binder)?)).await.map_err(|e| e.to_string())?
}
#[tauri::command]
async fn empty_binder_trash(binder: String) -> Result<usize, String> {
    tauri::async_runtime::spawn_blocking(move || trash_empty(&binder_root(&binder)?)).await.map_err(|e| e.to_string())?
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
    // On a phone there is no home folder in the desktop sense; the app's Documents folder is where its Binders are
    let home = app.path().home_dir().or_else(|_| app.path().document_dir()).map_err(|e| e.to_string())?;
    tauri::async_runtime::spawn_blocking(move || {
        use std::time::{Duration, Instant};
        const SKIP: &[&str] = &[
            "node_modules", "Library", "AppData", "Application Data", "$Recycle.Bin", "System Volume Information",
            "target", "dist", "build", "__pycache__", "venv", "Pictures", "Music", "Movies", "Videos", "snap",
            // Android's shared storage: other apps' data, and the camera roll
            "Android", "DCIM",
        ];
        let mut roots = vec![home.clone()];
        // Android: Binders live in the phone's shared storage (readable once All files access is on), not in the app's own folder
        #[cfg(target_os = "android")]
        {
            let shared = std::path::PathBuf::from("/storage/emulated/0");
            if shared.is_dir() {
                roots.push(shared);
            }
        }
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

// After an update on macOS, make Finder and the Dock show the new icon. The updater swaps the whole InText.app, icon included,
// but macOS caches app icons: touching the bundle tells Finder it changed, and re-registering it with Launch Services refreshes
// the cached icon (Dock, Launchpad, Spotlight). Runs once per new version, in the background, and any failure is harmless:
// the worst case is the old icon until macOS refreshes it on its own.
#[cfg(target_os = "macos")]
fn refresh_icon_after_update(app: &tauri::App) {
    use tauri::Manager;
    let version = app.package_info().version.to_string();
    let Ok(dir) = app.path().app_config_dir() else { return };
    let mark = dir.join(".icon-version");
    if std::fs::read_to_string(&mark).map(|v| v.trim() == version).unwrap_or(false) {
        return;
    }
    let _ = std::fs::create_dir_all(&dir);
    let _ = std::fs::write(&mark, &version);
    // .../InText.app/Contents/MacOS/InText -> .../InText.app
    let Some(bundle) = std::env::current_exe().ok().and_then(|e| e.ancestors().nth(3).map(|p| p.to_path_buf())) else { return };
    if bundle.extension().map(|x| x != "app").unwrap_or(true) {
        return; // not running from an app bundle (a development build)
    }
    std::thread::spawn(move || {
        let _ = std::process::Command::new("/usr/bin/touch").arg(&bundle).status();
        let _ = std::process::Command::new(
            "/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister",
        )
        .arg("-f")
        .arg(&bundle)
        .status();
    });
}

// Install a chosen version (Check for updates… lists every published release; the newest is the default). The updater normally
// only reads the newest release's feed and only moves forward; here it reads the chosen release's own latest.json and accepts
// any version other than the one running, so older versions can be chosen too. Every update is still checked against InText's
// signing key (tauri.conf.json), so only InText's own signed builds can be installed. The address is built here from the
// version number alone, which must look like 1.2.3, so the page can't point the updater anywhere else.
#[tauri::command]
async fn install_version(app: tauri::AppHandle, version: String) -> Result<(), String> {
    let ok = version.split('.').count() == 3 && version.split('.').all(|p| !p.is_empty() && p.len() <= 4 && p.chars().all(|c| c.is_ascii_digit()));
    if !ok {
        return Err("that isn't a version number".into());
    }
    #[cfg(desktop)]
    {
        use tauri_plugin_updater::UpdaterExt;
        let url: tauri::Url = format!("https://github.com/TheMoorePaul/intext-screentyper/releases/download/v{version}/latest.json")
            .parse()
            .map_err(|e| format!("{e}"))?;
        let updater = app
            .updater_builder()
            .endpoints(vec![url])
            .map_err(|e| e.to_string())?
            .version_comparator(|current, release| release.version != current)
            .build()
            .map_err(|e| e.to_string())?;
        match updater.check().await.map_err(|e| e.to_string())? {
            Some(update) => update.download_and_install(|_, _| {}, || {}).await.map_err(|e| e.to_string()),
            None => Err("that's the version you have".into()),
        }
    }
    #[cfg(mobile)]
    {
        let _ = app;
        Err("on phones and tablets, updates come with the app".into())
    }
}

// Report a problem: opens a new GitHub issue for InText in the default web browser, with the title and text filled in. The address
// is built here, from a fixed start, so the page can only ever open InText's own "new issue" form, never another address.
#[tauri::command]
fn report_problem(title: String, body: String) -> Result<(), String> {
    // percent-encoding by hand (letters, digits and - _ . ~ stay as they are), so no extra library is needed
    let enc = |s: &str| -> String {
        s.bytes()
            .map(|b| match b {
                b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => (b as char).to_string(),
                _ => format!("%{:02X}", b),
            })
            .collect()
    };
    // GitHub refuses very long addresses; the text is a short form plus a few lines of details, far below this
    let body: String = body.chars().take(6000).collect();
    let url = format!(
        "https://github.com/TheMoorePaul/intext-screentyper/issues/new?title={}&body={}",
        enc(&title.chars().take(200).collect::<String>()),
        enc(&body)
    );
    open_in_browser(&url)
}

// Help › The full guide: InText's README on GitHub, in the web browser. The address is fixed here, so the page can't ask the
// app to open anything else.
#[tauri::command]
fn open_guide() -> Result<(), String> {
    open_in_browser("https://github.com/TheMoorePaul/intext-screentyper#readme")
}

// A desktop update that couldn't be installed: InText's releases on GitHub, to download the installer by hand (main.js
// updateFailed). Fixed here like the guide, so the page can't ask the app to open anything else.
#[tauri::command]
fn open_releases() -> Result<(), String> {
    open_in_browser("https://github.com/TheMoorePaul/intext-screentyper/releases")
}

// Opens an address in the system's web browser (desktop only; the phone apps have no browser to hand it to from here)
fn open_in_browser(url: &str) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    let r = std::process::Command::new("open").arg(url).spawn();
    // rundll32's URL handler, rather than "cmd /c start", so the & in the address isn't read as a command separator
    #[cfg(target_os = "windows")]
    let r = std::process::Command::new("rundll32").args(["url.dll,FileProtocolHandler", url]).spawn();
    #[cfg(target_os = "linux")]
    let r = std::process::Command::new("xdg-open").arg(url).spawn();
    #[cfg(mobile)]
    let r: std::io::Result<()> = { let _ = url; Err(std::io::Error::new(std::io::ErrorKind::Unsupported, "not on phones")) };
    r.map(|_| ()).map_err(|e| format!("Couldn't open the web browser: {e}"))
}

// The app: its plugins (the desktop-only ones only on desktops), the commands the page may call, and the window
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        // must come after the fs plugin: it saves and restores the fs access scope
        .plugin(tauri_plugin_persisted_scope::init());
    // The window opens where it was last closed: same screen, position and size, maximized or full screen (desktop only).
    // This plugin has to be in place BEFORE the window exists: it puts the window back, and starts keeping track of it, at the
    // moment the window is created. Tauri creates the window just before running .setup below, so registered in there (as it was
    // up to 0.31.0) it never saw the window at all, and the window's place was never saved, after an update or otherwise.
    #[cfg(desktop)]
    let builder = builder.plugin(tauri_plugin_window_state::Builder::default().build());
    builder
        // Updates (desktop only): the updater checks the release feed and installs a signed update; process restarts the app after
        .setup(|_app| {
            #[cfg(desktop)]
            {
                _app.handle().plugin(tauri_plugin_updater::Builder::new().build())?;
                _app.handle().plugin(tauri_plugin_process::init())?;
            }
            #[cfg(target_os = "macos")]
            refresh_icon_after_update(_app);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![set_dock_icon, find_binders, email_file, move_to_trash, trash_moved_loose, binder_trash, empty_binder_trash, report_problem, open_guide, open_releases, install_version])
        .run(tauri::generate_context!())
        .expect("error while running InText");
}
