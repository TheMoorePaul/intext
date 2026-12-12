# InText

> **Desktop only for now.** InText is available for **macOS, Windows and Linux** (download the installer from
> [Releases](../../releases)). Versions for phones and tablets are planned for the future; the editor is already built to work on
> small touch screens, but there is no mobile app yet.

Writing software designed by humans for humans, written by robots.

A Fountain screenwriting editor for desktop (and, later, phones and tablets). Vite + CodeMirror 6, no framework, wrapped as a
desktop app with Tauri.

    npm install
    npm run dev       # local dev server
    npm run build     # static site in dist/

- `src/parser.js`  Fountain line parser and force-flag marker lengths
- `src/editor.js`  CodeMirror setup: per-line styling, hidden force flags, history
- `src/import.js`, `src/convert.js`  open Fountain, FDX, Fade In, Highland, Celtx, text
- `src/pdf.js`     screenplay PDF export (no library)
- `src/tools.js`   line edits: force flags (editor right-click menu > Force element) and Tab / Shift+Tab element cycling
- `src/main.js`    drawer (scenes, characters), menu, themes, accent color, boot
- `src/style.css`  all styles

## Desktop app (Tauri 2)

The same web app runs inside a native window, with real open/save dialogs.

    npm install
    npm run tauri dev       # native window with hot reload (replaces opening a browser)
    npm run tauri build     # installer/bundle for your OS, in src-tauri/target/release/bundle

First time only: install Rust (https://rustup.rs) and your platform's Tauri prerequisites
(Xcode command line tools on macOS, WebView2 + Visual Studio Build Tools on Windows, `webkit2gtk` on Linux).

- `src-tauri/src/lib.rs`  the whole native side: a window plus the dialog and file plugins
- `src-tauri/tauri.conf.json`  app name/id, window size, which dev server to load, bundle icons
- `src-tauri/capabilities/default.json`  the only things the window may do (pick files, read/write the picked file)
- `src/native.js`  open/save through the OS dialogs; falls back to download/upload in a normal browser
- `src-tauri/icons/`  the app icon (drawn by `src/icon.js`: white tile, ink T/E, brand-blue slash); regenerate with `npx tauri icon <1024px png>` if you change it. While the app runs, the browser tab, window and Dock icons follow the accent colour

Save (Ctrl/Cmd+S) writes back to the Fountain file you opened or saved last; other formats (FDX etc.) always ask for a new file.
Phones and tablets use the same wrapper (`npm run tauri android init` / `ios init`); file access there needs separate setup.

## Binders, autosave and backups (native app)

On launch the app shows a splash screen and asks for a **binder**: a folder, like an Obsidian vault or a VS Code workspace.

    My Binder/
      Act 1/Opening.fountain        scripts are ordinary .fountain files, in any folder structure you like
      Notes.fountain
      Ideas.md                      notes: .md and .txt files open in a Markdown-only editor
      .binder/                      everything InText adds, kept apart from your scripts
        backups/                    timecoded copies, every 15 minutes if the script changed
        fonts/ + fonts.json         custom fonts installed for this binder
        styles/                     which words/lines use which font, one small file per script
        images/ + images.json       pictures used in screenplays, and the width each is shown at
        dictionary.json             this binder's spelling dictionary
        binder.json                 format version
        binder.md                   a short note explaining this folder (created once, never overwritten)

- the Binder tab in the sidebar is a file manager: folders, new script/folder, rename, duplicate, move (also by dragging), delete
- changes are saved automatically about a second after you stop typing
- the title page is edited from the title box in the header: clicking it opens a panel with Title, Subtitle, Credit, Author, Source, Contact, Copyright and Notes (plus any other fields the file has). Empty fields are left out; multi-line values keep Fountain's indented form. The title page and written back to the top of the file on every save,
  with `Draft date` set to the current date, exactly where Fountain keeps it
- the Central Dictionary lives in the app's configuration folder (per user), the Binder dictionary in `.binder/dictionary.json`
- **Enter** adds two line breaks (a blank line) and **Shift+Enter** one, in screenplays, on devices with a mouse or trackpad. Touch screens keep the normal single Enter for now
- **Notes**: `.md`, `.markdown` and `.txt` files open in a variant of the editor that styles only standard Markdown (headings, emphasis, code, quotes, lists, links). The raw text is never changed. Notes have no title page, force flags or PDF; the first drawer tab becomes an outline of headings. "Make a screenplay copy" (file menu in Scripts) turns a note into a script
- **Pictures**: right-click in a screenplay > Insert picture here. A picture is one line, `[[image: name.png]]` (an ordinary Fountain note, so other apps ignore it), shown centred. The file is copied to `.binder/images`, its width (Small / Medium / Large / Full width, in inches) is in `.binder/images.json`; right-click a picture to change the width, replace or remove it. PDFs embed pictures centred (JPEG data as is, other formats converted), and InText Packs carry them
- **Emphasis**: Fountain's `**bold**`, `*italic*`, `***bold italic***` and `_underline_` are styled in the editor (markers hidden except on the line you're editing) and printed in the PDF with Courier Bold / Oblique / Bold Oblique and a drawn underline. `\*` prints a literal asterisk
- Tab / Shift+Tab change a line between Scene Heading, Action, Character, Parenthetical and Dialogue
- `tauri.conf.json` sets `requireLiteralLeadingDot: false` for the fs plugin; without it macOS/Linux would refuse access to `.binder`

Export > Carbon Copy saves a one-off copy anywhere, named `Name date time`. In a plain browser there are no binders: the script
lives in the browser's storage and the splash is skipped.

## The Shelf, loose screenplays and moving between binders

The splash screen's **On Your Shelf** list shows recent binders and recent single screenplays. Besides Open binder / Create binder it offers:

- **New Screenplay**: an empty script in `Documents/InText`, outside any binder (named from its title once you write one)
- **Open Screenplay**: any file, opened where it is. Fountain, `.md` and `.txt` open as they are; other formats are converted into a new
  `.fountain` in `Documents/InText`. A file that lives inside a binder on the Shelf opens in that binder instead

A screenplay outside any binder keeps its InText files (backups, styling, pictures, fonts, dictionary) in a **central `.binder`** in the
app's configuration folder. **Move to binder…** (main menu, or a script's ⋯ menu in the Binder tab) moves a script into a binder or from
one binder to another, along with its styling, pictures, picture sizes and the fonts its styling uses. It copies first and removes the
original only after the copy is written, and never overwrites a script of the same name (it becomes "Name 2"). The capability file allows
`$DOCUMENT/InText` for this.

## Start-up and binder health

- `src/boot.js` is the only script the page loads at first. It draws the splash screen and its shelf immediately, then loads the
  rest of the app (`main.js`) in the background. A splash button pressed before that finishes shows "Starting…" and runs as soon as
  the app is ready.
- At every launch InText also searches the home folder (and iCloud Drive on macOS) for binders, in the background, and adds them to
  "On Your Shelf". It skips hidden folders, system and app data (Library, AppData), media folders and build output, doesn't follow
  symbolic links, and stops after 12 levels, 250,000 folders or 20 seconds (`find_binders` in `src-tauri/src/lib.rs`). Binders
  it finds are added to the app's file access, which is remembered.
- At every launch the shelf is checked: a binder whose `.binder` folder is gone, or a loose screenplay that no longer exists, is
  removed from "On Your Shelf". Entries that can't be checked (for example, access to that folder was revoked) are kept.
- Every time a binder opens, its `.binder` folder is checked and repaired: unreadable JSON files are rebuilt (dictionary words are
  recovered from a broken file), a file where a folder belongs (or the reverse) is fixed, invalid entries in `fonts.json`,
  `images.json` and the styling files are dropped, and styling left over from deleted scripts is cleared. Nothing is deleted: every
  damaged item is moved to `.binder/repaired` with a timestamp, and a message says what was fixed.

## Sharing between InText users

**InText Pack** (Export > Share as InText Pack…) is one `.intextpack` file, an ordinary zip:

    Sunset Nights.fountain   the script exactly as it is on disk: any app (or a person unzipping it) still gets a plain Fountain file
    intext.json              fonts used (by source), the styled ranges, the Binder dictionary words
    fonts/                   font files, only if you tick "Include font files installed from files"

- Fonts travel as **references**: a Fontsource id or Google Fonts family. The other person's InText downloads them from the
  publisher, so nobody passes font files around. Fonts installed by hand are listed as unavailable unless you chose to include them.
- Opening a pack (Open…) adds it to the Binder as a **new** script next to the one you have open; nothing is ever replaced. Styling
  attaches by font name, so a font that couldn't be fetched (offline) simply appears once installed. The sender's dictionary words are
  offered, never added silently.

**Shared Binders** (a Binder inside Dropbox, iCloud Drive, Syncthing, a network drive ...) work because a Binder is only files:

- if a script changes on disk while you have unsaved edits, InText asks: keep mine, use theirs, or keep both (mine is saved as
  `Name (my version <date time>).fountain`); with nothing unsaved it quietly reloads and tells you
- the check runs when the window regains focus and every 15 seconds
- the Binder dictionary is merged on save, so two people adding words don't erase each other; the Central Dictionary, recent Binders,
  theme and accent colour are per user and live outside the Binder
- backups are timecoded files in `.binder/backups`, so two people's backups never overwrite each other

## Editor layout

The editor is drawn as one printed page: 8.5 in wide with the text starting 1.5 in from the left and ending 1.0 in from the right,
exactly like the PDF. It scales to fit the window up to 150% of the 16px base. Below 754px wide (phones, small tablets) the margins are
dropped and the text uses the full width.

## Tests

    npm test        # node tests/simulate.mjs

Runs the parser, title page, Tab cycling, spell-check word selection, PDF layout (every option combination), the Daylight theme in
13 time zones, and the real Binder code from `src/main.js` (autosave, backups, rename/move/delete, conflicts, packs, dictionaries)
against `tests/fixtures/SunsetNights.fountain` in a temporary folder. Only the browser and Tauri are stood in for.

## Window, full screen and Focus mode

- On Windows and Linux the window has no system frame (`decorations: false`): the header is the title bar and InText draws the window
  buttons. macOS keeps its traffic lights over the header (`src-tauri/tauri.macos.conf.json`: `titleBarStyle: "Overlay"`).
- Full screen: Appearance > Full screen, F11, or Ctrl+Cmd+F on macOS.
- Focus mode with a mouse or trackpad keeps the writing line just below the middle of the window.

## Planned

Chosen for a later round, in the same spirit (quiet, in the left sidebar, no pop-ups):
- **Character facts:** lines, words, share of the dialogue, first appearance and the scenes two characters share.
- **Today:** a quiet count of pages and words written today, with an optional target. No streaks.
- **Compare with a backup:** see what changed between the script and one of its backups.
- **Phones and tablets:** InText on iOS, iPadOS and Android, with the same binders and files as the desktop app.

## How InText is made, and what it is for

**The process.** InText is built in conversation: a screenwriter decides what the software should do and how it should feel, and an
AI (Claude) writes the code. Work happens in rounds. Each round starts from the writer's request; the code is written with comments
that explain *why* it does what it does, so a person can read and change it; the behaviour is then checked by the simulation suite
(`npm test`, which drives the real code against a real screenplay) and, where it matters, by rendering pages and PDFs and looking at
them; the writer runs the result, and what they find starts the next round. Every round is recorded in `CHANGELOG.md` under a
version number. Libraries are used only when they are open source and their licences permit use by AI (`THIRD_PARTY_NOTICES.md`).

**The intent.** InText is for human writers, and it should keep being developed with them in mind. Its job is to get out of the way:

- **The page comes first.** Nothing should compete with the words on the page. New features live in menus, the sidebar or the
  right-click menu, never in a bar that is always on screen, and Focus mode should always be able to strip everything else away.
- **No interruptions.** No pop-ups, badges, streaks, nags or notifications while someone is writing. Anything the app must say waits
  for a pause, or for the writer to ask (updates are offered, never forced).
- **Fewer, better controls.** Menus stay short. A feature earns its place by helping someone write; if it mostly adds options, it
  probably doesn't belong.
- **The writer's work stays theirs.** Scripts are plain `.fountain`, `.md` and `.txt` files any other app can open; InText's extras
  sit beside them in `.binder`, never inside them. Saving is automatic and nothing is ever deleted without asking.
- **The words are the writer's.** The robots write the software; the writer writes the script. Help with the craft (formatting,
  spelling, structure, exporting) is welcome; anything that would write in the writer's place should be approached with great
  care, if at all.
- **Quiet and fast.** It should open quickly, stay responsive in a 120-page script, and work offline.

When in doubt about a change, ask whether it helps someone stay in the scene they are writing.

## Releases and updates

Compiled versions are built by GitHub Actions and delivered to installed copies by InText's own updater (Tauri's updater plugin).
Every update is signed; the app installs only files whose signature matches the public key built into it.

**One-time setup**
1. Put the project on GitHub.
2. Make the signing key pair (keep the private key and its password safe, never commit them; `*.key` is in `.gitignore`):
   `npm run tauri signer generate -- -w ~/.tauri/intext.key`
3. Point the updater at your repository and store the public key: `npm run updater:setup -- <owner>/<repo> ~/.tauri/intext.key.pub`
4. On GitHub, Settings > Secrets and variables > Actions, add `TAURI_SIGNING_PRIVATE_KEY` (the private key file's contents) and
   `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`.
5. Commit `package-lock.json` (then you can turn on npm caching in the workflow).

**Each release**
1. Add a `## [x.y.z] - date` entry to `CHANGELOG.md`: it becomes the release notes on GitHub and in the in-app update dialog.
2. `npm run release -- x.y.z` sets the version in all three files and prints the git commands; pushing the `vx.y.z` tag starts
   `.github/workflows/release.yml`.
3. The workflow tests the code, builds macOS (Apple silicon and Intel), Windows and Linux, signs the update bundles and creates a
   **draft** release with the installers and `latest.json`. Check it and press Publish.

**In the app**: about 8 seconds after launch (and every 6 hours) InText checks the latest published release. If there is a newer
version it asks; "Install and restart" saves your work, downloads, verifies, installs and restarts. "Later" waits until the next
launch. Menu > Check for updates… checks on demand.

Local `npm run tauri build` keeps working without the private key: the signed update bundles are only switched on in CI
(`src-tauri/tauri.updater.conf.json`). Operating-system code signing (Apple notarisation, a Windows certificate) is separate and
optional; without it macOS and Windows show a warning on the first install, but updates work either way.

## Versions

InText uses semantic versioning; the current version is set in `package.json`, `src-tauri/tauri.conf.json` and
`src-tauri/Cargo.toml` (keep the three equal). `CHANGELOG.md` lists every version so far.

## License

InText is released under the **MIT License** (see `LICENSE`). Its libraries, the Courier Prime font (SIL Open Font License 1.1) and
the English spelling dictionary keep their own licenses, all of which allow this; `THIRD_PARTY_NOTICES.md` lists them and what each
asks for. `npm run build` writes the full license texts of the bundled packages to `public/third-party-licenses.txt` so they ship with
the app. The screenplay the tests run against is not in the repository and not covered.
