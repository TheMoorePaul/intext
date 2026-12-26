# InText Screentyper

> **macOS, Windows, Linux and Android**, plus a web app you can host yourself. Grab the installer (or the Android APK) from
> [Releases](../../releases). iPhone and iPad are on hold for now: the web app works there in the meantime.
>
> **Android users on 0.45.1 or earlier:** this project moved from `TheMoorePaul/intext` to `TheMoorePaul/intext-screentyper`.
> GitHub redirects the old address, so desktop updates carry on as usual. On Android, though, older versions only accept downloads
> from the old address, so their one-tap update to 0.46.0 is refused. When it says the download couldn’t start, choose **Copy the link** and paste it into
> your browser, or download the APK from [Releases](../../releases). Obtainium users: if updates stop, change the app's source to
> `https://github.com/TheMoorePaul/intext-screentyper`. From 0.46.0 on, both addresses work.

Writing software designed by humans for humans, written by robots.

Look, I have a job, I have a life, and I have a stack of half-finished scripts. The sum total of my nightly free time after I've done everything that needs doing is probably somewhere between thirty and ninety minutes, and I probably only have about ten to thirty minutes of energy left before I collapse and turn on The Office or something. So, when the choice is use that time fighting my screenwriting software because something is out of sync or misformatted or whatever, and I love Obsidian, but it's way too easy to get distracted with all the little bits and pieces. Also, I really don't want wake up tomorrow and find out whatever I'm using has decided to switch to a monthly service, and suddenly I'm mass-exporting my screenplays to PDFs and figuring out if it's going to be easier to use some other software's import tool or just retype it myself.

So I followed in the footsteps of every Hollywood great, abandoned every ethical fiber I had and told Claude to make InText. It's a
Fountain screenwriting editor. Your screenplays and notes are plain text files on your own computer. If InText vanishes tomorrow, your work doesn't.
That's the whole pitch, honestly. Everything below is detail.

## Installing

Go to [Releases](../../releases), download the installer for your system, run it. That's it. That's the section.

- **macOS**: there are builds for Apple silicon and Intel Macs.
- **Windows** and **Linux**: one installer each.
- **Android**: the APK (`InText_<version>_droid_aarch64.apk`). Open it on the phone to install. [Obtainium](https://github.com/ImranR98/Obtainium)
  can install and update it straight from this repository, and InText adds itself to Obtainium from Settings › Updates. See
  [ANDROID.md](ANDROID.md).
- **In a browser**: InText also runs as a web app you can host yourself, for you or a whole writers' room. It installs to
  your dock or home screen, works offline, and keeps Binders in the browser. See [Hosting InText yourself](docs/SELF-HOSTING.md).
- **On your server**: run InText in Docker or Podman, with your Binders kept on the server and the same on every device you sign
  in from. See [The InText server](docs/SERVER.md).

Once it's installed, InText keeps itself up to date. Out of the box it checks for a newer version when it starts and once a
day, and *asks* before doing anything; Settings › Updates can make it update by itself while you're away, or never look at all
(see [Releases and updates](#releases-and-updates)). Every update is signed, and the app won't install anything whose signature
doesn't match. (On Android, the new APK downloads to your phone and you tap to install it; see [ANDROID.md](ANDROID.md).) macOS
and Windows will warn you the first time you open it, though. That's next.

## "Apple could not verify…" and "Windows protected your PC"

The first time you open InText, your Mac or PC is going to tell you, in fairly alarming language, that it doesn't trust it. Here's
why, and how to get past it.

**Why it happens.** Apple and Microsoft only fully trust apps from developers who pay for a code-signing identity: Apple's
Developer Program (a yearly fee, plus sending every build to Apple to be "notarized"), and on Windows a certificate from one of the
companies Microsoft trusts (also yearly, also not cheap). InText is free and made by one person, so the Mac and Windows builds aren't
signed that way. Your computer can't tell who made the app, so it warns you. That's all the warning means: *unknown developer*, not
*something bad was found*. It says nothing about what's inside.

What InText *does* sign is every update, with a key only the project has. Once it's installed, the app checks each update's
signature and refuses anything that doesn't match, so the trust you give it on day one isn't handed to whoever comes along later.

**Only do this for a copy you got from this project's [Releases](../../releases) page.** If you downloaded InText anywhere else, don't
override the warning; get it from Releases instead. The warnings below exist for a good reason, and "click past this" is exactly what
malware tells people to do.

### On a Mac

macOS Sequoia (15) and later, including Tahoe (26) and Golden Gate (27), no longer let you Control-click an app and choose Open to
skip the check. You approve it once in System Settings instead:

1. Drag InText from the downloaded disk image into **Applications**, then open it. macOS says it can't verify the developer and
   offers only **Done** or **Move to Trash**. Choose **Done**.
2. Open **System Settings › Privacy & Security** and scroll down to **Security**. You'll see a line saying InText was blocked. Click
   **Open Anyway**. (The button is there for about an hour after you tried to open the app. If it's gone, open InText again first.)
3. Confirm with **Open Anyway**, then enter your Mac's password.

That's it. From then on it opens like any other app. Updates InText installs itself come straight from the app, not a browser,
so they normally don't bring the warning back.

**If macOS says "InText is damaged and can't be opened"** (and there's no Open Anyway anywhere), nothing is actually damaged. It's
the same check, worded worse, and it's most common on Apple silicon Macs. Clear the "downloaded from the internet" flag the
browser put on the app: open **Terminal** (Applications › Utilities) and run

    xattr -dr com.apple.quarantine /Applications/InText.app

Then open InText normally. (If you put it somewhere other than Applications, use that path instead. The easy way: type
`xattr -dr com.apple.quarantine ` with a space at the end, drag InText's icon into the Terminal window, and press Return.)

### On Windows

1. Run the installer. A blue window says **Windows protected your PC**, with only a **Don't run** button.
2. Click **More info**. You'll see "Publisher: Unknown publisher", and a **Run anyway** button appears. Click it.
3. Install as usual.

**If there's no Run anyway button:** right-click the installer, choose **Properties**, tick **Unblock** at the bottom of the General
tab, click **OK**, and run it again. (On a work or school PC, an administrator may have turned the override off; ask them.)

**If Windows blocks it outright with no options at all,** that's **Smart App Control**, which is on for some fresh installs of
Windows 11. It doesn't allow exceptions for unsigned apps. The only way past it is to turn it off in **Windows Security › App &
browser control › Smart App Control settings**, which turns it off for every app, not just InText. That's your call; if you'd rather
keep it on, the [web app](docs/SELF-HOSTING.md) works in any browser with no installer at all.

Linux doesn't do any of this. If the AppImage won't start, it just needs permission to run: right-click it, **Properties ›
Permissions**, tick "Allow executing file as program" (or run `chmod +x InText_*.AppImage`).

## Building it yourself

Honestly, you probably don't want this. If you just want to write, use the installer from [Releases](../../releases). It's
faster, and it updates itself. Building from source is for people who are changing InText themselves, or running a system customized
enough that the regular installers won't do. If that's you, welcome, and good luck. Here's how it's put together.

Under the hood: Vite + CodeMirror 6, no framework, wrapped as a desktop app with Tauri 2.

First time only: install Rust (https://rustup.rs) and your platform's Tauri prerequisites (Xcode command line tools on macOS,
WebView2 + Visual Studio Build Tools on Windows, `webkit2gtk` on Linux). Yes, it's a lot. You only do it once. Go make coffee.

    npm install
    npm run tauri dev       # native window with hot reload (instead of a browser tab)
    npm run tauri build     # installer/bundle for your OS, in src-tauri/target/release/bundle

The same web app also runs in a plain browser, without the native window:

    npm run dev       # local dev server
    npm run build     # static site in dist/

Where things live (each file starts with a comment saying what it's for, and why):

- `src/boot.js`  the first script: draws the start page and your Shelf at once, then loads the rest
- `src/main.js`  the app itself: Binders and files, autosave and backups, the Infodrawer, menus, Settings and the other panels
- `src/editor.js`  CodeMirror setup: per-line styling, hidden force flags and Markdown symbols, history; `src/parser.js` the
  Fountain line parser; `src/tools.js` force flags and Tab / Shift+Tab element cycling
- `src/import.js`, `src/convert.js`  opens Fountain, FDX, Fade In, Highland, Celtx and plain text, because your old screenplays deserve to come with you
- `src/pdf.js`, `src/pdffont.js`  screenplay PDF export, no library, just math and stubbornness (and embedded fonts); `src/fdx.js` Final Draft export
- `src/audit.js`  the structure audit's rules, and backup thinning; `src/cards.js` Character and Scene Cards; `src/titlepage.js` title pages
- `src/colors.js`  the eight colors offered everywhere (cards, scenes, comment signers), and how scene and comment colors are kept
- `src/keys.js`  every keyboard shortcut and its default; `src/spell.js` spelling (other languages each in a `src/spellworker.js` worker); `src/fonts.js` custom fonts; `src/imgopt.js` the picture optimizer; `src/diff.js` Compare With a Backup
- `src/pack.js`  Yeet Binders; `src/limits.js` the safety limits (files and folders too big to open)
- `src/native.js`  files on disk in the installed app (`src/webfs.js` in the browser's storage, `src/serverfs.js` on an InText server)
- `src/style.css`  all the styles, with the corner radius and the motion timings at the top
- `src-tauri/src/lib.rs`  the native side: moving files to the Trash (and, for Move to Binder, a loose screenplay you opened
  yourself), emptying a Binder's Trash, finding Binders, Email PDF, installing an update, and opening InText's own pages
  (the guide, a problem report, the release page)
- `src-tauri/tauri.conf.json`  app name/id, window size, which dev server to load, bundle icons, the content security policy.
  It also sets `requireLiteralLeadingDot: false` for the fs plugin; without it, macOS and Linux refuse to touch `.binder`. Ask me
  how I found out.
- `src-tauri/capabilities/`  the short list of what the window may do: the dialogs, and files only in the folders you choose (plus
  `Documents/InText` and the app's own configuration folder)
- `src-tauri/icons/`  the app icon (drawn by `src/icon.js`: a clapperboard with teal stripes, and an ink I/E with a teal slash on the board). Regenerate with
  `npx tauri icon <1024px png>` if you change it. While the app runs, the browser tab, window and Dock icons follow your accent color,
  which is a small thing that makes me unreasonably happy
- `scripts/android-patch.mjs`  what the Android project needs on top of Tauri's own (storage access, system bars, links,
  update downloads, handing updates to Obtainium, and the Back button)

The Android app uses the same wrapper (`npx tauri android init`, then `node scripts/android-patch.mjs`); building and signing it
is in [ANDROID.md](ANDROID.md). iOS is on hold.

## A word about the Tab key

I don't use it. I never have. I'd rather just *type* `INT. KITCHEN - NIGHT` and have the software figure out it's a scene heading,
which is the entire point of Fountain. But I know a lot of you grew up on Final Draft and your fingers go to Tab on their own, and who
am I to fight muscle memory at 11pm. So it's in there: **Tab / Shift+Tab** cycles a line between Scene Heading, Action, Character,
Parenthetical and Dialogue, by giving it that element's force flag (`.` `!` `@` and parentheses; Dialogue has none) in place of
the one it had. After Dialogue, Tab comes round to Scene Heading again (Shift+Tab goes the other way). A line that reads
INT./EXT. on its own skips Dialogue, where it would look the same as a scene heading. An empty line starts at Scene Heading and
steps over Action and Dialogue, which would leave nothing to see on an empty line.
(A character flag shows as a character once there's dialogue under it, as Fountain has it.) Use it, ignore it, it won't
judge you either way.

And if Tab, or any other shortcut, isn't where your fingers want it: **⋯ › Settings… › Shortcuts** lists every one of them (save,
open, undo, redo, find, full screen, Focus mode, element cycling, Enter and Shift+Enter, Back, Forward, Reload and the rest) and
lets you change or clear any of them. Click one, press the keys, done. If two actions end up on the same keys, both are marked in
red until you change one. Redo is Ctrl+Shift+Z (⇧⌘Z on a Mac), not Ctrl+Y.

## Saving

You don't have to. Everything is saved about a second after you stop typing (next section). Save (Ctrl/Cmd+S) just does it right
now. In a plain browser with no storage of its own, Save downloads a copy instead. A file in another format (FDX, Fade In,
Highland…) is opened as a new `.fountain` next to it, so the original is never written over.

## Binders, autosave and backups

When you launch it you get a start page asking for a **Binder**. A Binder is just a folder, like an Obsidian vault or a VS Code
workspace. Nothing magic, nothing proprietary:

    My Binder/
      Pilot.fountain                screenplays are ordinary .fountain files, in whatever folder structure you like
      Old Drafts/Pilot v1.fountain  older drafts, if you let InText tidy them (below)
      Notes/Ideas.md                notes: .md and .txt files, which open on the Writing Desk with Markdown styling, kept in Notes
      Characters/Maya.md            cards (Create Character Cards / Create Scene Cards)
      .binder/                      everything InText adds, kept off to the side, away from your screenplays and notes
        backups/                    timecoded copies while a file changes, every 30 minutes unless Settings › Saving says otherwise
          styles/                   each screenplay backup's fonts, text sizes and picture widths
          files/                    one copy of each picture and font file those backups use
        fonts/ + fonts.json         custom fonts installed for this Binder
        styles/                     which words/lines use which font and text size, one small file per screenplay or note
        images/ + images.json       pictures used in screenplays, and how wide each one is shown
        dictionary.json             this Binder's spelling dictionary
        binder.json                 format version, what the Binder is for, its backup schedule
        binder.md                   a short note explaining what this folder is (written once, never overwritten)
        cards/                      the lists of Character Cards and Scene Cards that the card folders open

Delete `.binder` and you still have every screenplay and note, untouched. That's on purpose. Every file InText writes, what's in it,
what InText promises about it from 1.0 on, and how to get work back after a crash or a full disk are in
[docs/FILE-FORMAT.md](docs/FILE-FORMAT.md).

- **Settings** (⋯ › Settings…, or Settings… on the start page, under the Shelf) is one panel with nine tabs: **Theme** (theme, accent color, the Colors switches below, background picture, location for Daylight), **Page**
  (fonts, title page, scene numbers), **View** (Show Force Flags, full screen, collapse/expand), **Shortcuts** (every shortcut,
  each one changeable), **Saving** (how often a backup copy is kept: every 5, 10, 15, 30, 45 minutes or an hour; 30 unless
  you choose; your writing itself is always saved a second after you stop typing; and Optimize Pictures as They’re Added, on
  unless you turn it off), **Spelling** (checking on or off, and three
  tabs: **Your Dictionary**, which counts in every Binder; **This Binder’s Dictionary**; and the **Global Dictionary**, for other languages), **Export** (what every PDF starts with: CONT'D, scene numbers, breaking lines across pages,
  printing text colors, a watermark; Export to PDF can change them for one PDF), **Profile** (who's writing: your name and initials, pen names, comment
  colors, and the profiles on this device; see Profiles below) and **Updates** (the installed app: the update schedule, Update Manually,
  Scan for Updates or Automatic Updates; a skipped version or one you went back to; Check for Updates…; on Android, handing
  updates to Obtainium, see [ANDROID.md](ANDROID.md)). Settings that belong to one Binder are in Binder Settings (below). Help (⋯ ›
  Help…, or F1) explains how InText works, and has Report a problem and the full guide.
- **Getting around** (desktop and web): **Alt+←** goes back to the screen you had before (a screenplay, a note, a card grid,
  the start page), **Alt+→** forward again, as in a browser (on a Mac, **⌘[** and **⌘]**, so Option+←/→ still move by word).
  Jumping to a scene from the Infodrawer is a step too, so Back returns to the spot you jumped from. On Android, the phone's
  Back button does the same, after first closing whatever menu or panel is open; in the web app, so does the browser's Back
  button (it leaves InText only when there's nothing left to go back to). Each screenplay and note opens where you left it:
  the cursor and the part you were looking at, remembered on this device.
  In a screenplay, **Alt+↑** collapses every scene to its heading and **Alt+↓** expands them all again (in notes, which have no
  scenes, they still move a line up or down). In a text box (Find, the title page, a comment) the keys do what they normally do
  there. **Reload** (read the document you're on again from disk, and rescan the Binder's files; if nothing changed, nothing is
  replaced, so undo and the cursor stay) and **On Your Shelf** (opens it in the Infodrawer) had Alt+↑ and Alt+↓ before 0.40.2; they
  have no keys now unless you give them some. Everything here can be changed in Settings › Shortcuts, which marks two actions
  given the same keys. (In notes, Tab and Shift+Tab indent and outdent, so ⌘[ and ⌘] are only Back and Forward.)
- The Binder tab in the Infodrawer is a file manager: folders, new screenplay/note/folder, rename, duplicate, move (dragging works too), delete.
- **A new screenplay starts with its title page.** New screenplay (the ⋯ menu, + Screenplay, the start page) asks for the title
  page first: Title (required), Subtitle (Episode and Episode Title in a Series Binder), Credit, Author, Source, Contact, Copyright, Notes. Author starts as your default pen name
  (Settings › Profile › Pen Names; your other pen names are offered as you click or type in the box), Credit and Contact as
  they were for your last new screenplay, and Copyright fills itself in from Author ("© 2026 Paul Moore") until you type one
  of your own. Under the fields: where the file goes and its name. The file is named "Title - Subtitle.fountain", with the
  characters a file name can't have (`< > : " / \ | ? *`) taken out of the name only; the title page keeps them. Change the title
  or subtitle later and the file follows, until you rename it yourself. The screenplays InText starts on its own (the first one
  in an empty Binder, a new one when the last is moved to the Trash) start as Untitled and then offer the same panel; Cancel
  keeps them Untitled. **+ Note** asks for the note's name, showing where it goes and the cleaned name as you type.
- **Outlines.** New Note's **Start from** can make the note an outline of a story structure to fill in, the ones that fit
  what the Binder is for, with a line under the choice saying what it's good for:
  - **Feature:** Three-Act Structure, Freytag's Pyramid, Kishōtenketsu, the Fichtean Curve, the Hero's Journey (Vogler's
    screenwriting version, or Campbell's original), Dan Harmon's Story Circle, Dan Wells's Seven-Point Structure, and a Beat
    Sheet after the one in Blake Snyder's *Save the Cat!*.
  - **Series:** Sitcom, One-Hour Drama, Pilot and Season Arc first, then the Story Circle and the Seven-Point Structure.
  - **Short:** Short Film and Sketch first, then Three-Act Structure, Kishōtenketsu, the Fichtean Curve and the Story Circle.
  - A Binder marked **Undefined**, or a loose screenplay, gets them all. (Sitcom, One-Hour Drama, Pilot, Season Arc, Short
    Film and Sketch are common industry shapes; Sketch follows improv's "game of the scene".)
 It's
  named after the structure and the open screenplay ("Night Shift - Story Circle") unless you type a name, and goes in the
  Binder's Notes folder. Inside: a line saying where the structure comes from, then a heading for every beat with a one-line
  prompt and a bullet to write in. The prompts are InText's own words; rename, merge or skip beats as you like.
  Stuck for a title? **Give me a dumb idea**, beside the Title box (here, and in the title page panel of a screenplay with no
  title yet), puts two words picked at random from your spelling
  dictionaries there (English, any Global Dictionary languages you've added, and your own word lists), and can be asked again
  until you type a title of your own. English slurs and strong profanity are never picked; the other languages have no such list.
  A rename or move never replaces another file, and a file's backups and styling go with it.
  A folder's marker sits beside it: a small round dot while it's open, a short line while it's closed.
- **Setting up a new Binder.** When InText creates a Binder it opens **Set Up <name>** with the usual choices already picked:
  what it's for (**Feature**, **Series**, **Short** or **Undefined**; Feature picked), shown as a label beside its name under
  On Your Shelf (a Binder that was never labeled shows **Undefined**, tinted a quiet red as a nudge; right-click any Binder's
  label there to change it),
  and the backup schedule (by age, 30 days). **Use these settings** chooses them; **Later** leaves them unchosen, and
  Binder Settings can choose them any time.
- **The bottom of the Binder tab** (This Binder), four buttons, evenly spaced, from left to right:
  - **Backups**: every backup of the Binder's screenplays and notes, one group per file (the open one first), newest
    first; a file's ten newest show, and **Show all** lists the rest. Choosing one opens that file in **Compare With a Backup**
    on that backup: what changed since, and **Restore this backup…**, which keeps what's there now as a backup first.
    **‹ All backups** goes back to the list.
  - **Refresh**: reads the Binder's folder again and updates the tree, for files added, moved or removed outside InText (in
    Finder or Explorer, or by a sync service). Unsaved typing is saved first. (Reload, a shortcut you can set in Settings › Shortcuts, also reads the open document again from disk.)
  - **Empty Trash** (red): the one thing in InText that deletes for good. It removes only what InText trashed from
    inside this Binder, and always asks first, saying how many items and that it can't be undone. (A Mac's Trash can't be
    emptied item by item by an app, so on a Mac it tells you to empty it from the Finder.)
  - The **gear**, **Binder Settings**:
    - **What it's for:** Feature, Series, Short or Undefined.
    - **Offer to move older drafts**: the Old Drafts offer (below), on unless you chose "Keep them here".
    - **Backup schedule.** **By age** keeps every backup from the last day, one a day for the last 30 days (or as many as you
      set), one a week before that, and each file's newest 10; **by number** keeps each file's newest 50 (or as many as you
      set). Saving a schedule is your go-ahead: from then on, as the Binder opens, backups beyond it go to the Trash on their
      own, together as one folder ("Older backups …"), once there are a few to spare (30 by age; a tenth of your number, at
      least 5, by number). Until you choose one, the structure audit asks first. Keeping by number says how many hours of
      writing that covers at your backup interval (up to that much: opening a file also makes a backup).
    - The fonts installed in the Binder (remove one, or Install fonts…), its pictures (with how many screenplays use each;
      remove one), and what of it is in the Trash (with Restore… in the browser and on a server). Removing a font or picture
      moves its file to the Trash.
- **One panel at a time.** Panels and questions that come up on their own (a title page to fix, the Old Drafts offer, an
  update) wait their turn and open one after another, never on top of what you're reading; one you open from inside a panel
  still opens over it.
- **Tidying as a Binder opens.** Notes (`.md`, `.markdown`, `.txt`) live in the Binder's **Notes** folder: + Note makes them
  there, and the structure audit (below) offers to move any others into it, from the top or from other folders
  (`Research/ideas.md` becomes `Notes/Research/ideas.md`, so your grouping stays). Cards stay in Characters and Scenes, and a
  folder holding a code project (a `.git` folder) is left alone. Nothing is overwritten (a clash gets " 2"). If several screenplays sit at the top of the Binder, InText offers, once as it
  opens, to keep the most recently changed one there and move the rest into **Old Drafts**: "Not now" asks next time, "Keep
  them here" stops asking for that Binder (Binder Settings › "Offer to move older drafts" turns it back on). It's never
  offered in a Series Binder, where episodes sit side by side, and a new Untitled screenplay doesn't count as a newer draft.
- **Structure audit.** Every time a Binder opens, InText also looks over how it's put together and, if it finds anything,
  lists it in a panel, by group, fixing only what you leave ticked:
  - **Cards:** a list linking to a card that's gone, a card listed twice, a card no list has.
  - **Leftovers:** backups and remembered folds of files no longer in the Binder, pictures listed but missing, pictures no
    screenplay uses, and, while no backup schedule has been chosen, backups to thin out (30 or more to spare by the usual
    schedule). They go to the Trash together, as one folder ("Older backups …"), so they come back in one step. Once you choose
    a schedule in **Binder Settings** (the gear at the bottom of the Binder tab), InText thins on it by itself and the audit
    stops asking.
  - **Folders and names:** notes outside the Notes folder, empty folders, names Windows can't hold (`:` `?` `*` and so on), a sync service's conflict copy.
  - **In the screenplays:** `[[image: …]]` for a picture that isn't there, a title page further down that needs the title
    page repair.

  Some only need your eyes (a conflict copy, a missing picture) and have no checkbox. Fixes rename or move; anything taken
  away goes to the Trash. "Leave it" keeps the panel away until something new turns up.
- **A card beside the screenplay**: right-click (or long-press) a scene heading or a character's cue › **Open Scene Card** or
  **Open Character Card** shows that card in a small panel floating over the page (drag it by its title, resize it from its
  corner; on a phone it takes the bottom half of the screen). The screenplay stays editable underneath, and the card saves a
  moment after you stop typing. Where there's no card yet, **Create and open** makes it the way Create Character Cards or
  Create Scene Cards would (and adds it to the card list). **Open on Writing Desk** moves the card onto the Writing Desk; Escape or × closes it.
- **Character Cards and Scene Cards** (every version, the Android app too): ⋯ beside the Binder's name (or right-click it) › Create Character
  Cards… makes a note for each character of a screenplay in the Binder's `Characters` folder (`Maya.md`): the screenplay, the
  first scene and the scenes they're in (`1ˢ, 4, 7ˢ`: a scene whose action names them counts, and ˢ marks the ones where
  they speak), then four questions to answer whenever you like: Who are they? What do
  they want? What's keeping them from getting it? What must they do to get what they want (or do they)? The grid shows each
  card's questions with your answers. An open Character Card has a **More questions** button that adds nine more (how they see
  themselves, the world, and how the world sees them; what they like and dislike; best friend, worst enemy, happy place,
  biggest fear) without touching what you've written. A character's role (and Lead) shows beside their name on the grid, and
  follows changes in the Characters tab. Create Scene Cards… does the same for each scene
  in `Scenes` (`Night Shift Scene 12.md`), with who speaks and the synopsis lines. "Only characters with proper names" leaves out
  WAITRESS, OLD MAN and COP #2 (it asks the spelling dictionary, so tick or untick anyone it gets wrong), and a card that's
  already there is never written over.
  Each run also keeps a list of the cards in the Binder's `.binder/cards` folder (`Pilot-charcards.md`, named after the Binder,
  or `Night Shift-scncards.md`, after the screenplay; a list from an earlier version, still in Characters or Scenes, moves
  there by itself): a Markdown list of
  links with a `#cards` tag. InText opens any note with that tag as a grid of index cards (title, facts and the first lines of
  each card; click one to open it; where the cards stand in one column, as on a phone, tapping a card's header folds it), and **Edit list** shows it as text, to reorder or remove cards. A new run adds the new cards
  to the end and leaves your changes alone. A card whose note has gone (moved, renamed or removed outside the list) says
  so on the grid; click it (or right-click › Remove from List) to take it off the list, which Undo puts back. On a wide
  window the cards stand three across.
  **Card color**: right-click a card in the grid (long-press on a phone) to give it a background color: red, yellow, blue,
  green, orange, purple, grey or brown, as a pastel in the light theme and a dark shade in the dark one. It's only a color, not
  a role, tag or category. It's kept on the card's line of the list (`<!-- color: blue -->`, which other Markdown apps don't
  show), so it moves with the card when you reorder the list.
  In the Binder tab, **Characters** and **Scenes** show as card folders, each with its own icon (a stack of cards, a person or
  a film frame on the front). Click one (Enter, or a tap) to open its grid; Scenes with several screenplays' cards opens the
  one you're working on, or asks. Click the dot beside it, or double-click it (or ⋯ › Show cards), to unfold the cards its list links to, in the list's
  order, under it; anything else in the folder stays out of the way.
- **Autosave**: your changes are saved about a second after you stop typing. You will never again lose a scene because your laptop
  decided to update itself. I've been there. Never again. A timecoded backup copy is kept too (Settings › Saving says how often).
- **The title page** is edited from the title box in the header. Click it and you get a panel with Title, Subtitle, Credit, Author,
  Source, Contact, Copyright and Notes (plus any other fields the file already has). Empty fields are left out; multi-line values keep
  Fountain's indented form. The title page is written back to the top of the file on every save, with `Draft date` set to today,
  exactly where Fountain expects it. (A screenplay with no title page is left without one.) Keys can be in any capitals: `TITLE:`, `title:` and `Title:` are the same.
- **Episodes, in a Series Binder.** In a Binder labeled Series, each screenplay is an episode: the title page panel and New
  Screenplay ask for its **Episode** number and **Episode Title** in place of a Subtitle. They're saved as `Episode: 102` and
  `Episode Title: Pilot` on the title page, and print under the title the way TV scripts have them: "Pilot", then Episode 102 on
  the line below (a number written another way, like `S1 E3`, prints as written). The header and the file name use the episode
  title where a subtitle would go ("Night Owl - Pilot"). Changing the Binder's label from Series asks once about all its
  screenplays: keep each episode title as the Subtitle, or remove it (the episode number goes either way). Changing it to Series
  offers to make each Subtitle the episode title. Each screenplay is backed up before it's changed; Cancel leaves them as they are.
- **Title pages that need a hand.** If a screenplay opens with a title page InText can't sort into the header (spaces before the
  first line, `Tittle:` or `Email:`, "Written by" and a name typed under the title, blank lines in the middle, the script starting
  with no blank line after it), a panel shows it as it is and as it would be, and asks before fixing it. A `Title:` on its own in
  the script gets a ⚠ asking whether it's the title page; "No" and it stops asking. Notes above the title page get a ⚠ offering
  to fold them away: they stay at the top of the file, folded to one line on the Writing Desk, and don't print. A whole title page
  further down the script (a second episode, say) stays where it is, hidden behind a small marker; the PDF prints it as a
  title page of its own, and Final Draft export moves it to the title page.
- **Watermark** (Export to PDF): your text (CONFIDENTIAL, a reader's name) repeated across every page at 50°, on top of the
  script, at 10-15% opacity: faint enough to read through, impossible to crop out. The preview shows it as it will print.
- Your dictionary lives in the app's configuration folder (one per user) and counts in every Binder; each Binder's dictionary
  lives in `.binder/dictionary.json`. Settings… › Spelling has each in a tab of its own (add or remove words there) and turns
  checking on or off.
- **Other languages** (Settings › Spelling › **Global Dictionary**): the list comes from
  [wooorm/dictionaries](https://github.com/wooorm/dictionaries), the open-source collection of Hunspell dictionaries InText's
  English comes from (about 90 languages and regional variants). Find one and press **Get**: its two files are downloaded from
  npm through jsDelivr and kept in the app's configuration folder (`dictionaries/`), on this device. A word is spelled right if
  English or any language you've turned on knows it, and suggestions come from all of them, so a line of French or Spanish in a
  screenplay isn't covered in underlines. Each language can be turned off, or removed (it asks, and its files go to the Trash).
  Each dictionary keeps its own license, shown beside it (many are GPL, LGPL or MPL): InText doesn't ship them, it fetches the
  one you ask for. Words with accents (café, niño) are checked whole.
  Each language loads and checks words in a background worker of its own (`src/spellworker.js`), so even a huge one never holds
  up typing: while Polish (one of the big ones) loaded, the page's longest pause was 43 ms. Until a language is ready, its words
  are underlined as they would be without it, and the list says it's loading; turning one off ends its worker and gives its
  memory back. Some dictionaries are still heavy for the spellchecker InText uses (nspell): every language in the collection
  was loaded on a modest 2-core computer to find out (English: 0.1 s, 12 MB). The large ones (French, Polish, Czech,
  Ukrainian, Russian and a dozen more: 1.5 to 8 seconds and 100 to 360 MB each time InText starts) have a note under them
  saying so; Korean loads quickly but checks each word slowly. The very large ones, which didn't finish loading in 45 seconds
  (Italian, Portuguese, Catalan, Hungarian, Hebrew, Latin and others, 18 in all), have a stronger note and ask before
  downloading: they use a lot of memory and may never finish loading.
- **Enter** adds two line breaks (a blank line) and **Shift+Enter** adds one, in screenplays, on every device.
  Because in a screenplay you basically always want the blank line. (Where the next element follows directly, after a character
  cue or a parenthetical, Enter makes one; more under The Writing Desk and the Infodrawer, below.)
- **Notes**: `.md`, `.markdown` and `.txt` files open on the Writing Desk in a mode that only styles standard Markdown (headings,
  emphasis, code, quotes, lists, links). The raw text is never changed. Like force flags in a screenplay, the Markdown symbols
  (`#`, `>`, `**`, `_`, `` ` ``, a link's brackets and address) are hidden except on the line you're editing, where they show in
  gray; a list's `-` shows as a bullet. Notes have no title page, force flags or PDF; the Infodrawer's
  first tab becomes an outline of your headings. "Make a screenplay copy" (the file's ⋯ menu in the Binder tab) turns a note into a screenplay, for when
  the 2am idea turns out to be good.
- **Scene colors**: right-click anywhere in a scene (or its row in the Infodrawer's Scenes tab, long-press on a phone) ›
  **Scene color**: red, yellow, blue, green, orange, purple, grey or brown, or No color. The scene gets a bar beside it at the
  page's edge, its row in the Scenes tab a bar in the same color, its bar in the pacing strip takes the color too, and so do its
  sticky notes in the Characters tab (their fill and outline). Use it for
  whatever helps (storylines, timelines, scenes that still need work); InText reads nothing into it. It's kept in the screenplay
  as a note on the heading, `INT. DINER - NIGHT [[color: blue]]`, so it goes wherever the file goes and survives rewrites and
  reordering; InText hides the note, other Fountain apps show it as a note, and PDF and Final Draft exports leave it out.
  Find and replace (renaming a character called Grey, say) leaves scene colors alone, and Focus mode dims the bars with the text.
- **Pictures**: right-click in a screenplay › **Insert picture here…**. A picture is one line, `[[image: name.png]]`, which is just an
  ordinary Fountain note, so other apps politely ignore it. It's shown centered. The file is copied to `.binder/images` and its width
  (Small / Medium / Large / Full width, in inches) goes in `.binder/images.json`. Right-click a picture to resize, replace or remove it.
  As it's added, a picture is optimized for print (Settings › Saving › Optimize Pictures as They’re Added, on unless you turn it
  off): brought down to 1800 px across (300 dots per inch at the widest a picture prints, Full width, 6 inches), photos saved as JPEG,
  drawings, screenshots and pictures with transparency kept as PNG, a phone photo turned the right way up and its camera tags
  (location included) left out. The original stays as it was, and if the result wouldn't be smaller, or it's an animated GIF,
  the picture is copied as it is. A 15 MB photo typically ends up around 200 KB.
  PDFs embed pictures centered (JPEG data as is; other formats converted to JPEG, at most 1800 px across), and Yeet Binders
  carry them along.
- **Emphasis**: Fountain's `**bold**`, `*italic*`, `***bold italic***` and `_underline_` are styled on the Writing Desk (the markers hide
  except on the line you're editing) and printed in the PDF with Courier Prime Bold / Italic / Bold Italic and a drawn underline.
  `\*` prints a literal asterisk.
- **Show Force Flags** (Settings › View): the force flags (`.` `!` `@` `>` `~` `^` and the rest) normally hide on every line but
  the one you're editing; with this on they stay on every line, in gray. Emphasis marks (`*`, `_`) still hide. Off unless you
  turn it on, and kept on this device.
- **The PDF is set in Courier Prime**, the same font as the Writing Desk. It's built into the app (in all four styles) and embedded in
  every PDF, so a script prints exactly as it looks and reads the same on any computer. Courier Prime has Courier's measurements,
  so pages break where they would in standard Courier.

⋯ › Export… › Export to Final Draft (FDX) writes the screenplay as a `.fdx` file for Final Draft, Fade In, Highland, WriterDuet and
the other apps that read it: every screenplay element, scene numbers, dual dialogue, page breaks, bold / italic / underline and the
title page. Sections, synopses, comments, boneyard text, pictures, custom fonts and text sizes stay behind, since Final Draft has
nowhere to put them. On a phone or tablet the file is saved next to the screenplay (`Name.fdx`, or `Name 2.fdx` if that exists).

⋯ › Export… › Carbon Copy saves a one-off copy anywhere you like, named `Name date time`. The web app keeps Binders in the
browser's own storage (or on an InText server); in a browser without that storage, there are no Binders: one screenplay lives
in the browser and the start page is skipped.

## The Shelf, loose screenplays, and moving between Binders

The start page's **On Your Shelf** is a shelf of covers, side by side: your recent Binders (with a colored spine and rings),
loose screenplays (with brass brads) and loose notes. Scroll or swipe it sideways when it's full (the scrollbar runs along its top), or grab it with the mouse.
Once there are more than five, they stand spine-out, like a real shelf; point at a spine (or tap it) to see its cover. Besides Open Binder / Create
Binder, it offers:

- **New Screenplay**: a screenplay in `Documents/InText`, outside any Binder. It asks for the title page first, and names the file
  from the title and subtitle (see below)
- **Open Screenplay**: any file, opened right where it is. Fountain, `.md` and `.txt` open as they are; other formats get converted
  into a new `.fountain` in `Documents/InText`. If the file lives inside a Binder that's on your Shelf, it opens in that Binder instead.

A screenplay or note that isn't in any Binder keeps its InText extras (backups, styling, pictures, fonts, dictionary) in a **central
`.binder`** in the app's configuration folder. **Move or Copy to Binder…** (main menu, or a file's ⋯ menu in the Binder tab) puts a
screenplay or note into a Binder, or from one Binder into another. Choose **Move** or **Copy** at the top of the panel (it starts
on Move); its title, its words and every button follow the choice, so it's always clear which one happens:
- **Move**: the screenplay or note goes with its styling, pictures, picture sizes, the fonts its styling uses, and its backups.
  It copies first, and only sends the original to the Trash after the copy is safely written. A loose screenplay that lives
  outside InText's folders (on the Desktop, say) moves too, on the desktop app: InText makes a narrow exception for a file you
  opened in InText yourself, once its copy is in the Binder. If the original can't go to the Trash, InText says it was copied,
  and where the original still is.
- **Copy**: a copy goes with the same styling, pictures and fonts; the original stays where it is, with its backups, and stays open.

Neither ever overwrites a file with the same name; the new one becomes "Name 2". The capability file allows `$DOCUMENT/InText`
for this. **New Binder…** in the same panel makes the destination: choose or make a folder (as Create Binder does), answer Set
Up (what it's for, its backups), and the screenplay or note moves in, with the new Binder opened on it (or is copied in, and you
stay where you are).

## Start-up and Binder health

- `src/boot.js` is the only script the page loads at first. It draws the start page and your Shelf right away, then loads the rest
  of the app (`main.js`) in the background. If you click a start page button before that's done, it shows "Starting…" and runs the moment
  the app is ready. No staring at a spinner.
- Every launch, InText also quietly looks through your home folder (and iCloud Drive on macOS) for Binders and adds them to "On Your
  Shelf". It skips hidden folders, system and app data (Library, AppData), media folders and build output, doesn't follow symbolic
  links, and gives up after 12 levels, 250,000 folders or 20 seconds (`find_binders` in `src-tauri/src/lib.rs`). Binders it finds are
  added to the app's file access, which is remembered.
- **Safety limits** (`src/limits.js`): sizes no real writing comes near, so reaching one means a mistake, caught before
  anything is read into memory. A screenplay or note over 20 MB (about 19,000 pages; a two-hour feature is about 125 KB), a
  picture or font over 50 MB, or any other file opened over 100 MB is refused with a plain message. A folder with more than
  20,000 screenplays and notes or 5,000 folders (a home folder or a whole drive) stops and asks whether it's the folder you
  meant; "Open what was found" opens it anyway. Folders such as `node_modules`, full of text files that are never writing,
  aren't looked into.
- Every launch, the Shelf is also checked: a Binder whose `.binder` folder is gone, or a loose screenplay that no longer exists, is
  dropped from "On Your Shelf". Anything it can't check (say, access to that folder was revoked) is left alone.
- The Infodrawer's Binder tab has its own **On Your Shelf** view (every Binder, each opening in place), ending in **Create Binder…**,
  the same as the start page's.
- Every time a Binder opens, its `.binder` folder gets a checkup and any repairs it needs: unreadable JSON files are rebuilt
  (dictionary words are rescued from a broken file), a file sitting where a folder belongs (or the reverse) is fixed, invalid entries
  in `fonts.json`, `images.json` and the styling files are dropped, and styling left over from deleted screenplays and notes is cleared. **Nothing is
  deleted.** Every damaged item is moved to `.binder/repaired` with a timestamp, and a message tells you what was fixed.

## Sharing with other InText people

**Yeet Binder** (⋯ › Export… › Yeet Binder) is a single `.yeetbin` file, which is really just a zip. It carries one screenplay
with everything InText adds to it (before 0.33 this was called an InText Pack, `.intextpack`; those still open):

    Sunset Nights.fountain   the screenplay exactly as it is on disk: any app (or anyone who unzips it) still gets a plain Fountain file
    intext.json              fonts used (by source), the styled ranges (fonts and text sizes), the pictures' widths, the Binder dictionary words
    images/                  the pictures the screenplay shows (they always travel with it)
    fonts/                   font files, only if you tick "Include font files installed from files"

- Fonts travel as **references**: a Fontsource id or a Google Fonts family. The other person's InText downloads them from the
  publisher, so nobody has to email font files around. Fonts you installed by hand show up as unavailable unless you chose to include
  them.
- Opening a Yeet Binder (Open…) adds it to the Binder as a **new** screenplay next to the one you have open. Nothing is ever replaced. Styling
  attaches by font name, so if a font couldn't be fetched (you're offline), it just shows up once it's installed. Pictures come
  into the Binder's pictures, reusing one that's already there byte for byte, and never replacing a different one with the
  same name. The sender's dictionary words are offered to you, never slipped in.

**Shared Binders** (a Binder inside Dropbox, iCloud Drive, Syncthing, a network drive...) just work, because a Binder is only files.
No accounts, no servers, no "collaboration seats":

- If a screenplay or note changes on disk while you have unsaved edits, InText asks: keep mine, use theirs, or keep both (yours is saved as
  `Name (my version <date time>).fountain`). With nothing unsaved, it quietly reloads and lets you know.
- If the open screenplay or note is deleted, renamed or moved on disk (someone else, the Finder, a sync service), InText never
  writes it back on its own: it asks whether to save it again where it was, or close it (its text is kept in Backups first).
- That check runs when the window gets focus back, and every 15 seconds.
- The Binder dictionary is merged on save, so two people adding words don't wipe each other out. Your own dictionary, recent
  Binders, theme, accent color and the rest of Settings are per user and live outside the Binder.
- Backups are timecoded files in `.binder/backups`, so two people's backups never overwrite each other.

## The Writing Desk and the Infodrawer

The **Writing Desk** is the page in the middle, where you write; the **Infodrawer** is the panel that slides out on the left
(≡ at the top left) with the Scenes, Characters and Binder tabs.

The Writing Desk is drawn as one printed page: 8.5 in wide, text starting 1.5 in from the left and ending 1.0 in from the right, exactly
like the PDF. What you see is what you'll hand to someone. It scales to fit the window, up to 150% of the 16px base. Below 754px wide
(phones, small tablets) the margins go away and the text uses the full width.

The title page sits on its own page above the script, laid out the way it prints. Click it to edit it. Settings… › Page › **Title Page**
hides it if you'd rather not scroll past it, and Focus mode hides it anyway.

Enter leaves a blank line between elements (a scene heading included, as Fountain expects), except where the next element
follows directly: after a character cue and a parenthetical, Enter makes a single line break, and so it does when it splits a
line in two or is pressed on an empty line. Shift+Enter is always a single line break. Enter always starts a new line, even
while name suggestions are showing; Tab accepts a suggestion.

A blank screenplay (a title page at most) offers its usual first lines on the line the caret is on: **INT.** and **EXT.**
start a scene heading, and **OVER BLACK** writes `OVER BLACK` and a blank line, with the caret on the line after for what's
heard before the first picture (the blank line keeps that from reading as dialogue; no colon, which at the top of a script would make it a title page field). ↑ and ↓ choose, Space or Tab
takes one, or click or tap it. Escape, or typing anything else, puts the list away; Escape keeps it away until the text changes.

**New Screenplay** is ⌘N on a Mac and Ctrl+N on Windows, Linux and a keyboard plugged into Android, in the apps. The web app has
no key for it by default, since browsers keep that one for a new window; Settings › Shortcuts can give it one. (A key you've
already given to something else in Settings › Shortcuts stays yours: a new default never takes it.)

Right-click a word, a selection or a line for **Change font…**, **Text size** (75% to 200%) and **Text color** (the same
eight colors as cards and scenes, or No color; in notes too, where it's the only one of the three). Text color is drawn in
each color's ink, the tone made to read on the page in either theme, and prints in the PDF only with **Print Text Colors** on
(Export to PDF, or Settings › Export for every PDF; off unless you turn it on, since scripts usually print in black). All three are saved in the Binder's
`.binder/styles` folder, not in the screenplay or note, so the file stays plain Fountain or Markdown and reads normally anywhere else.
Both print in the PDF: custom fonts are embedded (fitted to the Courier layout, so the format's margins and indents hold), and
text sizes print at their size. The first time you change a size, InText warns that the PDF's page count won't be standard; the
Infodrawer's page count, scene lengths and running time keep counting standard pages, and show the PDF's own page count beside them. Larger Text and Smaller Text can also be given
a shortcut in Settings… › Shortcuts.

Settings… › Page › **Scene Numbers** puts each scene's number in the margins, as the PDF prints them. Point at a scene heading and a small ▾
appears beside it: click it to collapse the scene to its heading (click the ⋯ or the ▸ to open it again). Settings… › View also has
**Collapse All Scenes** and **Expand All Scenes**, for seeing the shape of the whole screenplay at once (on computers; phones and
tablets don't collapse scenes). Collapsed scenes stay collapsed
the next time you open the screenplay (on that device).

**Compare with a backup…** (in the menu, or a backup chosen from **Backups** at the bottom of the Binder tab) shows what changed between the screenplay or note and any of its backups: removed lines
in red, added lines in green, the changed words marked inside a line, and unchanged stretches folded away. It finds the real
changes however much was rewritten in between. Restore this backup puts
that version back, after saving what's there now as a backup of its own. A screenplay's backups also keep how it looked: its
fonts, text sizes and picture widths, with a copy of each picture and installed font it used (stored once however many backups
share it). Restoring brings those back too, putting a picture or font removed from the Binder since back in place. (Picture
widths belong to the Binder, so another screenplay showing the same picture follows. Backups from before 0.40 have only their
text; restoring one keeps the fonts and sizes you have now.)

In notes, a `#word` with no space after the # is a **tag** (`# Word`, with the space, is a heading). Tags are tinted in the text,
listed with their counts at the bottom of the Outline tab, and searchable: click one in the Outline tab, or Ctrl/Cmd+click it in the
text, to find it in the note.

The Characters tab lists everyone who speaks, with the scenes they're in. The chip beside a name gives a character a role: Main,
Supporting, Guest or Extra. Whoever speaks most gets a **Lead** tag by itself. Roles are kept with the screenplay (in its
`.binder/styles` file, so they move with it), and Character Cards include them. Right-click a name for Find and replace: it opens with
that name, whole words only, and **Keep capitalization** on, so Replace all renames the character everywhere (ROY becomes DREW in
cues, Roy becomes Drew in action); if the character has a Character Card, InText offers to rename it too (the file, its title
and its link in the card list). Names spelled two ways can be merged into one character, and the merged spellings work the
same way. The **Keep capitalization** checkbox is in the Find and replace panel for any other search too.

The page has visible edges, and the space around it is a shade darker (or your background picture), so your eyes stay on the text. That space is where comments
go: Fountain notes (`[[like this]]`) in screenplays and HTML comments (`<!-- like this -->`) in notes show up as small cards
beside the page, level with their line, with a thin line running to the spot in the text. The comments disappear from the page
itself (a comment on a line of its own takes the line with it) and you edit them right in the cards (Enter or Escape when you're
done; empty a card to delete its comment). Right-click › **Add comment** makes a new one. The file still holds them as ordinary
Fountain notes or HTML comments, so other apps see them as usual. Narrow windows and Focus mode have no room for cards, so there
each comment is a small flag, in the color of whoever signed it (see Comment colors, under Profiles) or the accent color if
nobody did; click it to read or edit the comment.

## Tests

    npm test        # node tests/simulate.mjs

Runs the parser, title page, Tab cycling (yes, it's tested, I take my promises seriously), spell-check word selection, PDF layout
(every option combination), the Daylight theme in 13 time zones, and the real Binder code from `src/main.js` (autosave, backups,
rename/move/delete, conflicts, packs, dictionaries) against `tests/fixtures/SunsetNights.fountain` in a temporary folder. Only the
browser and Tauri are stood in for.

    npm run build && npm run test:editor     # node tests/editor.mjs

Opens the built app in a real Chrome and uses it the way you would, with real key presses: typing and Enter, dual dialogue and the
arrow keys, Focus mode, Undo, find and replace, saving and reopening, PDF and Final Draft export, and getting around with the
keyboard alone (menus, dialogs, the Infodrawer).

    npm run build && npm run test:web        # node tests/webapp.mjs

Runs the web app in the same Chrome, with the security headers a self-hosted copy sends: making a Binder in the browser's
storage, writing, reopening after a reload, the Trash, opening again with the server switched off, and much of the rest:
Settings, the card grid and the card panel, background pictures, Android's Back button (as the page sees it).

    npm run test:server                      # node tests/server.mjs

Starts the InText server (the Docker/Podman version) and tries to get past it: signing in, wrong passwords, paths that try to
leave the data folder, requests from other sites, saving, the Trash, proxy sign-in. All four suites run on
every push (the Tests workflow) and again before every release.

## Accessibility

**Colors.** Settings › Theme › **Colors** has two switches:
- **Color-Blind Mode** gives each of the eight colors a symbol of its own (● ▲ ■ ◆ ★ ▼ ○ ✚), shown wherever a color marks
  something: beside a scene's bar, on its row in the Scenes tab and its sticky notes in the Characters tab, on cards, on signed
  comments, and in the color menus and Settings. It also moves the colors to a palette built from Okabe and Ito's, the one
  designed for color blindness, tuned for InText by simulating protanopia, deuteranopia and tritanopia: the closest pair of
  colors in bars, outlines and text went from almost indistinguishable to clearly apart, while staying 4.5:1 or better on the
  page. Card colors can only differ so much as pale tints, which is why the symbols are there. (Text colors keep the palette,
  but have no symbol.)
- **Show Colors** off sets aside every color you've given cards, scenes, comment signers and text, leaving only the accent
  color. Nothing is forgotten: switch it back on and they're all there. Color menus say colors are off while they are.

Both belong to your profile. Everything works from the keyboard: ⋯ and the right-click menu (the Menu key or Shift+F10 opens it at the caret) move with the arrow
keys, dialogs keep the focus inside until they close and then hand it back, and every scene, character and file in the Infodrawer can
be reached with Tab and opened with Enter (←/→ switch the Infodrawer's tabs). Screen readers get names for every button, real tabs and
menus, and messages read out as they appear. The light theme's text colors meet WCAG AA contrast, and "Reduce motion" in your
system settings turns off InText's animations.

## Background picture

⋯ › Settings… › Theme › **Background** puts a picture behind the page, in place of the plain backdrop around it (the page itself stays
paper-colored, so the words always sit on the page). **Find a CC0 Picture…** searches [Openverse](https://openverse.org), an open
search engine for openly licensed pictures, for wide pictures whose owners marked them CC0 (no rights reserved, so any use is
fine, credit or not); **Upload a Picture…** uses one of your own (PNG, JPEG, GIF or WebP; your file isn't touched). Either way InText
keeps a screen-sized JPEG copy on this device, in the app's configuration folder (`backgrounds/`), and Settings shows where it came
from under the preview. It belongs to your profile, so it goes along when you export one (see Profiles). A new picture replaces that copy; **No Picture** goes back to the plain backdrop. **Blur** (Off to 40 px) softens the
picture, so a busy photo can sit quietly behind the words. Openverse is asked without an account (the same way openverse.org asks),
only for CC0 pictures, and the previews and the picture both come through Openverse's own image service, so `api.openverse.org`
is the only address InText talks to for it. On a phone the page fills the screen, so a background shows mostly in landscape and
on tablets.

## Profiles

A profile is who's writing, with their settings. ⋯ › Settings… › **Profile** has its **Name** and **Initials** (which sign
your comments), your pen names, the colors of the people who sign comments, and the list of profiles on this device; the start page says **Writing as …** (click it to switch). A device can hold several: a shared
computer, or a pen name.

- **Pen Names** are the names you put on the Author line of title pages; mark one **Default**. The list is edited in place:
  type over a name, × removes one, **Add Pen Name** adds one. The default fills New Screenplay's Author, and so its Copyright; your other pen names are offered under the Author
  box as you click or type in it (↑ ↓ and Enter, or click or tap), in New Screenplay and in the title page panel in the header.
  In the title page panel, a copyright line that still names the old author follows the new one, keeping its year; a
  screenplay with no copyright line doesn't get one. Type a name that isn't one of your pen names and **Add "…" to my pen
  names** appears under the box: ticked, the name joins the list (not as the default) when you create the screenplay, or when
  the title page panel closes. The Author New Screenplay used to remember became your first pen name.
- **Co-authors.** The **+** beside Author adds a co-author line under it. Each co-author line has its own **&** or **and**
  (the word written before that name), a **+** for another line below it and a **×** to remove it. The title page's Author line
  then names everyone: `Author: Paul Moore & Jane Roe and Kit Marlowe` (in WGA credits, & means a writing team and "and"
  writers who worked separately). Copyright follows the whole line. The title page panel in the header splits an Author line
  like that back into lines, so it can be changed there. Since every name has a box of its own, a name with "and" or & in it
  stays one name: InText remembers the list for that screenplay (in its `.binder` styles file) for as long as the file's Author
  line still matches, and company names (Productions, Pictures, Inc., & Sons …) are kept whole even without it. Co-authors are
  never offered as pen names. A new line starts with the & or "and" you chose last.
- **Signed comments.** The initials of your Writing As name (Settings › Profile) sign the comments you add, whatever your pen names, `[[PM: like this]]`, so co-writers in a shared Binder can
  see whose note is whose. Right-click › Add comment, Ctrl+Alt+M (⌘⌥M on a Mac, changeable in Settings › Shortcuts), or type
  `[[` in a screenplay: each opens the comment's card with "Comment" selected to type over. In notes the comment is
  `<!-- PM: like this -->`. The initials start from your name (Paul Moore, PM) and can be anything up to six letters,
  digits, dots or hyphens. With no initials, comments aren't signed. A card left with only its signature is removed like an
  empty one, and `image: …` typed into a new card makes a picture line, which isn't signed.
- **Comment colors.** Each person who signs comments gets a color from their initials: their cards, the lines to the text and
  the flags are in it, the same in every screenplay and on every device, so in a shared Binder you can tell whose notes are whose
  at a glance. Unsigned comments stay plain. **Comment Colors** (Settings › Profile) lists you and everyone who signs a comment
  in the open screenplay; choose a different color for anyone, or Auto. Your choices are kept on this device.
- **What a profile carries:** the theme, accent color and background picture (with its blur); the title page, scene numbers,
  force flags, Show Colors and Color-Blind Mode switches; export and picture options; keyboard shortcuts; spelling on or off; how often backups are made;
  the words in Your Dictionary; your pen names; and the Credit and Contact New Screenplay fills in. Not carried: things that belong to
  the device or to what's open (the Shelf, recent files, window and panel positions, updates, Location, folds), and anything
  kept in a Binder, which travels with the Binder.
- **Switching** saves the current profile's settings, puts the other profile's in their place, and reloads InText, back
  where you were.
- **New Profile…** asks for a name and starts with the settings in use now, with no title page details of its own yet.
- **Export…** saves a profile as one `.intextprofile` file; **Import Profile…** on another device adds it (or replaces the
  profile it came from, if that's already there, when you choose to) and offers to switch to it. No account and no server:
  the file goes however you like (email, a USB stick, a synced folder).
- **Delete…** is for a profile not in use. It asks first, then moves the profile's file to the Trash, from where Import
  Profile can bring it back.

Profiles live in the app's configuration folder, `profiles/<id>.intextprofile`, one file each (the format is in
[docs/FILE-FORMAT.md](docs/FILE-FORMAT.md)).

## Location

The Daylight theme turns dark at sunset and light at sunrise, so it needs to know roughly where you are. ⋯ › Settings… › Theme › Location offers three
ways: **Time Zone** (the default: a typical spot in your time zone, worked out on your computer, nothing asked or sent), **Automatic**
(your system's location service, after asking your permission) and **Manual** (type your city, state or province, and country;
InText looks it up once with the free Open-Meteo place search, sending only the city's name). Whatever you choose stays on your
computer, rounded to about 10 km.

The InText logo in the header (the wordmark, or the I/E on a phone) takes you back to the start page, with your Shelf of Binders and screenplays.

## Report a problem

Help › Get help › Report a problem… opens a new GitHub issue in your browser with a short form and the details that help: InText's version, your
system, and the last few error messages (paths shortened so your user name isn't in them). Nothing is sent until you submit it.

## Window, full screen and Focus mode

- On Windows and Linux the window has no system frame (`decorations: false`): the header is the title bar and InText draws the window
  buttons itself. macOS keeps its traffic lights over the header (`src-tauri/tauri.macos.conf.json`: `titleBarStyle: "Overlay"`).
- Full screen: Settings… › View › **Full Screen**, F11, or Ctrl+Cmd+F on macOS.
- Focus mode is in the ⋯ menu (On or Off shows beside it), and can have a shortcut of its own in Settings › Shortcuts. It dims
  everything but the line you're writing. With a mouse or trackpad, it also keeps the line you're writing just below the middle of the window. It's the closest thing to
  a quiet room I could build.

## Planned

Stuff that's been picked for a later round. Same rules as everything else: quiet, lives in the left Infodrawer, no pop-ups.

- **Character facts:** lines, words, share of the dialogue, first appearance, and the scenes two characters share. For when you
  suspect your lead has fewer lines than the funny neighbor. (They do.)
- **Today:** a quiet count of pages and words written today, with an optional target. No streaks. I am not going to guilt you for
  having a life.
- **iPhone and iPad:** InText on iOS and iPadOS, as Android has it, with the same Binders and files. On hold for now; the web
  app works there in the meantime.
- **Pictures in notes:** pictures shown inside Markdown notes, kept and added the same way as in screenplays.
- **F-Droid:** listing the Android app in the IzzyOnDroid repository, so F-Droid apps can install and update it (see ANDROID.md).

## How InText gets made, and what it's for

**The process.** InText is built in conversation. I'm a screenwriter. I decide what the software should do and how it should feel,
and an AI (Claude) writes the code. We work in rounds. Each round starts with me asking for something. The code gets written with
comments that explain *why* it does what it does, so a person can read it and change it. Then the simulation suite (`npm test`, which
runs the real code against a real screenplay) checks the behavior, and where it matters, pages and PDFs get rendered and actually
looked at. Then I run it, I find the thing that's wrong, and that starts the next round. Every round is written down in `CHANGELOG.md`
under a version number. Libraries are only used if they're open source and their licenses allow use by AI (`THIRD_PARTY_NOTICES.md`).

Claude wrote this README too, working from my notes and from how the app actually behaves. I'll get around to rewriting it in my own
words when I have the time and energy. For now, the screenplay gets that energy.

**The intent.** InText is for human writers, and it should keep being built with them in mind. The goal is for humans to take the
project over in the end: people reading, changing and maintaining the code themselves. Claude is the first coder because it gets the
tool built while I get back to writing screenplays, which is the whole point of having the tool. The comments that explain *why*,
the tests and the changelog are there so that handing it over to people is easy when the time comes.

Its whole job is to get out of the way:

- **The page comes first.** Nothing should compete with the words. New features live in menus, the Infodrawer or the right-click menu,
  never in some toolbar that's always on screen, and Focus mode should always be able to strip everything else away.
- **No interruptions.** No pop-ups, badges, streaks, nags or notifications while someone's writing. I get enough of that from my
  phone. Anything the app needs to say waits for a pause, or for you to ask (updates are offered, never forced).
- **Fewer, better controls.** Menus stay short. A feature earns its spot by helping someone write. If it mostly adds options, it
  probably doesn't belong. (The Tab key passed this test. Barely. Kidding. Mostly.)
- **Your work stays yours.** Screenplays and notes are plain `.fountain`, `.md` and `.txt` files that any other app can open. InText's extras sit
  beside them in `.binder`, never inside them. Saving is automatic, and nothing is ever deleted without asking. If this app dies, your
  screenplay doesn't. If someone ever tries to turn it into a subscription, your screenplay is still sitting right there in a folder,
  and the code is MIT-licensed, so you can just keep running the version you have.
- **The words are yours.** The robots write the software; you write the screenplay. Help with the craft (formatting, spelling,
  structure, exporting) is welcome. Anything that would write in your place should be approached with a lot of care, if at all.
- **Quiet and fast.** It should open quickly, stay snappy in a 120-page screenplay, and work offline.

When in doubt about a change, ask: does this help someone stay in the scene they're writing?

## Releases and updates

Compiled versions are built by GitHub Actions and delivered to installed copies by InText's own updater (Tauri's updater plugin).
Every update is signed, and the app only installs files whose signature matches the public key baked into it.

**One-time setup** (tedious, but you only do it once)
1. Put the project on GitHub.
2. Make the signing key pair. Keep the private key and its password somewhere safe and never commit them (`*.key` is in `.gitignore`):
   `npm run tauri signer generate -- -w ~/.tauri/intext.key`
3. Point the updater at your repository and store the public key: `npm run updater:setup -- <owner>/<repo> ~/.tauri/intext.key.pub`
4. On GitHub, Settings › Secrets and variables › Actions, add `TAURI_SIGNING_PRIVATE_KEY` (the private key file's contents) and
   `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`.
5. Commit `package-lock.json` (then you can turn on npm caching in the workflow).

**Each release**
1. Add a `## [x.y.z] - date` entry to `CHANGELOG.md`. It becomes the release notes on GitHub and in the in-app update dialog.
   A `> **Label:** …` line at the top of the entry names the draft release.
2. `npm run release -- x.y.z` sets the version everywhere it's kept (`package.json`, `tauri.conf.json`, `Cargo.toml` and InText's
   own entry in the two lock files). Commit and push.
3. Start the Release workflow by hand (GitHub › Actions › Release › Run workflow, on main). Don't push a `vx.y.z` tag yourself:
   publishing the release makes it, and a pushed tag would build everything twice.
4. The workflow tests the code, makes one **draft** release, then builds macOS (Apple silicon and Intel), Windows, Linux, the
   Android APK (signed with the release key from the `ANDROID_RELEASE_*` secrets) and the web app side by side, each uploading
   its own files to that draft. One last step writes `latest.json` (the update feed) from the update bundles' signatures, so
   builds never trip over each other. Look it over and press Publish. The actions it uses are pinned to exact commits, so nothing
   changes under it without an edit to the workflow. (If GitHub cancels a Mac build for lack of runners, re-run the failed jobs.)

**In the app** (desktop; Android is in [ANDROID.md](ANDROID.md), and the web app updates itself): Settings › Updates › **Update Schedule**
has three choices:
- **Update Manually**: InText never looks by itself. **Check for Updates…** (in the same tab) is the only way.
- **Scan for Updates** (the default): about 8 seconds after launch, and once a day, InText checks for the latest published
  release. If there's a newer version, it *asks*. "Install and restart" saves your work, downloads, verifies, installs and
  restarts. "Later" skips that version: you're asked again when the next one comes out (Settings › Updates can offer the
  skipped one again; Check for Updates… always lists it). Android's "Not now" works the same way.
- **Automatic Updates**: it checks just as often, and once you've been away (no typing, clicking or scrolling) for 30 minutes
  it downloads the new version and installs it: your work is saved first, and InText reopens where you were and says it was
  updated. Choosing this is your permission to update without asking; choosing either of the others takes it back, and an update
  that was waiting is then not installed. (On Android, which never lets an app install itself, it downloads the new version
  after 30 idle minutes and Android asks you to install it.)

If you go back to an earlier version with Check for Updates…, InText stays on it: neither schedule updates it by itself until
you choose a version again or press **Update It Again** in Settings › Updates. Every update is verified against InText's signing
key before it's installed, whichever schedule you choose. An automatic update waits while any panel is open, and a computer
waking from sleep counts as you coming back.

Local `npm run tauri build` works fine without the private key: signed update bundles are only switched on in CI
(`src-tauri/tauri.updater.conf.json`). Operating-system code signing (Apple notarization, a Windows certificate) is separate and
optional. Without it, macOS and Windows show a scary warning on first install, but updates work either way.

## Versions

InText uses semantic versioning. The current version lives in `package.json`, `src-tauri/tauri.conf.json` and `src-tauri/Cargo.toml`,
kept the same by `npm run release` (the updater compares the app's own version with the newest release). `CHANGELOG.md` lists
every version so far.

## License

InText is released under the **MIT License** (see `LICENSE`). Which means it's yours too. Its libraries, the Courier Prime font (SIL
Open Font License 1.1) and the English spelling dictionary keep their own licenses, all of which allow this; `THIRD_PARTY_NOTICES.md`
lists them and what each one asks for. `npm run build` writes the full license texts of the bundled packages to
`public/third-party-licenses.txt` so they ship with the app; the desktop and Android builds add the Rust crates (and on Android
the AndroidX and Kotlin libraries) compiled into them. You can read it all in the app: Help › Licenses and notices…. The screenplay
the tests run against isn't in the repository and isn't covered.

Final Draft, Fade In, Highland, WriterDuet, Fontsource, Google Fonts and the other product names mentioned here are trademarks of
their owners, named only to say what InText works with. InText isn't affiliated with or endorsed by any of them.


## Credits, and how to support them

InText is a thin layer on top of other people's generous work. Everything below is free to use; where the people behind it accept
money, the last column says where. If InText is useful to you, they deserve it more than InText does.

**In the app**

| What | Used for | License | Support it |
| --- | --- | --- | --- |
| [CodeMirror 6](https://codemirror.net) (state, view, commands, language, search, autocomplete) and [Lezer](https://lezer.codemirror.net), with Marijn Haverbeke's small helpers style-mod, w3c-keyname, crelt and find-cluster-break | the Writing Desk itself (the text editor) | MIT | [marijnhaverbeke.nl/fund](https://marijnhaverbeke.nl/fund) (GitHub Sponsors, Patreon, card or PayPal) |
| [Tauri](https://tauri.app) 2, with its plugins (dialog, fs, persisted-scope, updater, process, window-state) and the [wry](https://github.com/tauri-apps/wry) and [tao](https://github.com/tauri-apps/tao) libraries under it | the desktop and phone app around the Writing Desk | MIT or Apache-2.0 | [Open Collective](https://opencollective.com/tauri) or [GitHub Sponsors](https://github.com/sponsors/tauri-apps) |
| [Courier Prime](https://quoteunquoteapps.com/courierprime), designed by Alan Dague-Greene for John August and Quote-Unquote Apps, packaged by [Fontsource](https://fontsource.org) | the screenplay typeface, on the Writing Desk and embedded in every PDF | SIL Open Font License 1.1 | free, no donation page; Fontsource: [GitHub Sponsors (Ayuhito)](https://github.com/sponsors/ayuhito) |
| [nspell](https://github.com/wooorm/nspell) and [dictionary-en](https://github.com/wooorm/dictionaries), by Titus Wormer | spell checking | MIT (the dictionary files themselves: MIT and BSD, from SCOWL) | [GitHub Sponsors (wooorm)](https://github.com/sponsors/wooorm) |
| [SCOWL](http://wordlist.aspell.net) word lists, by Kevin Atkinson and contributors (the data inside dictionary-en) | the English word list | SCOWL terms (MIT-like, keep the notice) | no donation page found |
| [fflate](https://github.com/101arrowz/fflate), by Arjun Barrett | Yeet Binders, zipped imports | MIT | no donation page found |
| [serde](https://serde.rs) and serde_json, by David Tolnay and others | reading the app's settings and passing messages, inside Tauri | MIT or Apache-2.0 | [GitHub Sponsors (dtolnay)](https://github.com/sponsors/dtolnay) |
| [trash](https://github.com/Byron/trash-rs), by Artur Kovacs and Sebastian Thiel | sending removed files to the Trash / Recycle Bin | MIT | [GitHub Sponsors (Byron)](https://github.com/sponsors/Byron) |
| [windows](https://github.com/microsoft/windows-rs) (Microsoft) and [objc](https://github.com/SSheldon/rust-objc) (Steven Sheldon) | the Windows Share panel; the macOS Dock icon | MIT or Apache-2.0; MIT | no donation page found |

**Online services InText can reach** (only when you use the feature)

| What | Used for | Terms | Support it |
| --- | --- | --- | --- |
| [Openverse](https://openverse.org), by WordPress, and the people who share their pictures as CC0 | Settings › Theme › Background: Find a CC0 Picture… (searching, previews and the picture itself) | the API's terms of use; the pictures are CC0 | — |
| [Open-Meteo](https://open-meteo.com) geocoding, by Patrick Zippenfenig | Location › Manual: finding the city you typed | free for non-commercial use | [GitHub Sponsors (open-meteo)](https://github.com/sponsors/open-meteo), or a paid API plan |
| [GeoNames](https://www.geonames.org), founded by Marc Wick (the place data behind Open-Meteo's search) | the same | CC BY 4.0 | [geonames.org/donations](https://www.geonames.org/donations.html) |
| [Fontsource](https://fontsource.org) and the [jsDelivr](https://www.jsdelivr.com) CDN | Settings › Page › Fonts: finding and installing open-licensed fonts | each font's own license | Fontsource: [GitHub Sponsors (Ayuhito)](https://github.com/sponsors/ayuhito); jsDelivr: [GitHub Sponsors](https://github.com/sponsors/jsdelivr) or [Open Collective](https://opencollective.com/jsdelivr) |
| [Google Fonts](https://fonts.google.com) | Settings › Page › Fonts: installing a Google font by name | each font's own license | no donation page |
| [wooorm/dictionaries](https://github.com/wooorm/dictionaries), by Titus Wormer and the dictionaries' authors, through npm and jsDelivr | Settings › Spelling › Global Dictionary: spelling in other languages | the collection: MIT; each dictionary its own (shown beside it) | [GitHub Sponsors (wooorm)](https://github.com/sponsors/wooorm) |
| GitHub (Releases, Issues, the API) | updates, Report a problem, the list of dictionary languages | GitHub's terms | — |

**Building it** (not shipped in the app)

| What | Used for | License | Support it |
| --- | --- | --- | --- |
| [Vite](https://vite.dev) and the [Tauri CLI](https://tauri.app) | building the app | MIT; MIT or Apache-2.0 | Vite: [Open Collective](https://opencollective.com/vite) or [GitHub Sponsors](https://github.com/sponsors/vitejs); Tauri: as above |
| [tauri-action](https://github.com/tauri-apps/tauri-action) | release builds on GitHub | MIT | Tauri, as above |
| [rust-toolchain](https://github.com/dtolnay/rust-toolchain), by David Tolnay, and [rust-cache](https://github.com/Swatinem/rust-cache), by Arpad Borsos | installing and caching Rust in the builds | MIT or Apache-2.0; LGPL-3.0 | [GitHub Sponsors (dtolnay)](https://github.com/sponsors/dtolnay); [GitHub Sponsors (Swatinem)](https://github.com/sponsors/Swatinem) |
| GitHub's own actions (setup-node, setup-java, upload-artifact) | the builds | MIT | — |

**Ideas and methods**

- [Fountain](https://fountain.io), the plain-text screenplay format, created by John August and Stu Maschwitz.
- Sunrise and sunset (the Daylight theme) use the NOAA solar-position approximation.
- Compare With a Backup uses Eugene Myers's diff algorithm (1986), in its linear-space form, written for InText.
- Backups name their copies of pictures and fonts with the FNV-1a checksum (Glenn Fowler, Landon Curt Noll and Kiem-Phong Vo),
  which is in the public domain; comment colors use it too, to give each set of initials its color. The picture optimizer is InText's own, on top of the web engine's built-in image decoding and
  encoding.

The full license texts of everything bundled into the app ship with it (`third-party-licenses.txt`, also at Help › Licenses and
notices…); `THIRD_PARTY_NOTICES.md` says what each license asks for.

Now go write something. I'm going to try to.
