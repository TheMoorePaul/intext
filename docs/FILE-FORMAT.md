# InText's files

This page says exactly what InText writes to your computer, and what it promises about those files from version 1.0 on. Anything
written by an InText 1.x opens in every later 1.x. If that ever has to change, the change and how to carry your files across will be
listed here first.

## The short version

- **Your screenplays and notes are ordinary text files.** A screenplay is a `.fountain` file, a note is `.md`, `.markdown` or
  `.txt`. Any text editor or Fountain app can open them, today and in thirty years. The only things InText puts inside a
  screenplay are standard Fountain notes, which other apps show as notes and never print: a picture's place and a scene's color
  (below). Everything else it keeps lives beside your files, in `.binder`.
- **A Binder is just a folder** of those files, in any sub-folders you like. InText keeps its extras in a hidden `.binder` folder
  inside it. Delete `.binder` and you lose only the extras (fonts, text sizes, backups ...), never a word of your writing.
- **Nothing is deleted behind your back.** Anything InText removes goes to your computer's Trash / Recycle Bin, after asking you.
  The only permanent deletion is **Empty Trash**, the red button at the bottom of the Binder tab: it removes only what InText
  trashed from inside that Binder, says it can't be undone and asks first. On Windows and Linux that's the Binder's
  items in the Recycle Bin / Trash; on Android and iOS, `.binder/trash`; in the browser or on a server, InText's own Trash. A
  Mac's Trash can't be emptied item by item by an app, so there the panel says to empty it from the Finder.
  Files InText finds damaged are moved aside into `.binder/repaired`, not deleted.
- **Where InText moves files on its own.** Nowhere without asking. The structure audit that runs as a Binder opens offers to move
  notes into its `Notes` folder (keeping any folder they were in: `Research/ideas.md` becomes `Notes/Research/ideas.md`; cards
  stay in `Characters` and `Scenes`; a folder with a `.git` folder in it is left alone), and changes nothing until you choose
  what to fix. Older screenplays at the top of a Binder go into `Old Drafts` only if you say yes when it offers. A screenplay
  given a title is renamed after it (until you name it yourself). Every rename or move is never over another file, and takes
  the file's backups and styling along.

## Screenplays (`.fountain`)

- Plain [Fountain](https://fountain.io/syntax) text, UTF-8. Line endings are kept as the file has them (Windows `CRLF` stays `CRLF`).
- The title page is the standard Fountain block at the top (`Title:`, `Credit:`, `Author:`, `Contact:` ...). InText keeps the layout
  you wrote it in: the order of the keys, indented multi-line values, `**bold**` around the title. A field you didn't change is
  written back exactly as it was (tabs, spacing); only fields that changed are rewritten.
- What counts as a title page: the first line is a `Key: value` line, not indented, and the block (up to the first blank line, or
  the first line that's plainly screenplay, like a scene heading) has at least one real title page key: Title, Credit, Author,
  Source, Draft date, Contact, Copyright, Notes, in any capitalization, by another common name (Writer, Written by, E-mail,
  Phone …) or slightly misspelled. So a screenplay that starts with `FADE IN:`, `SUPER: LOS ANGELES, 1947` or `MAYA: Hello.`
  starts with that line; it isn't hidden as a title page. Other keys beside the known ones (`Revision: Blue`) are kept. A
  byte-order mark at the very start of the file is ignored. Fields under other names show and print as what they mean, and the
  repair panel offers to rename them.
- Authors one per line under `Authors:` (Fountain's other way to list them) are read as the writer and co-authors, and written
  back one per line. `Author: Paul Moore & Jane Roe and Kit Marlowe` is the one-line way, which the co-author lines write (each name after the word chosen
  on its line). When a name has "and" or & in it, the list as typed is kept in the screenplay's `.binder/styles` file
  (`"authors": {"line", "names"}`), and used while the Author line is still that line.
- InText adds one key you may not have written yourself: `Subtitle:`, if you fill in a subtitle.
- **The one thing InText changes on its own:** each save sets `Draft date:` to today, written the way the file already writes dates
  (`12/13/2026` stays in that style, `December 13, 2026` in that one). A screenplay without a title page doesn't get one.
- A title page can be custom fields only (`Episode: 3`, `Production: Night Owl`). InText reads two or more such lines at the
  top as a title page when their keys are in ordinary case and a blank line follows; `MAYA: Hello.` on top stays script.
- In a Series Binder, an episode's number and title are two title page fields, `Episode: 102` and `Episode Title: Pilot`, written
  after `Title:` (and any `Subtitle:`). InText prints them under the title ("Pilot", then Episode 102); other apps keep them as
  fields of their own. When a Binder stops being a Series, InText can move each `Episode Title:` into `Subtitle:` (or drop it) and
  drops `Episode:`; when it becomes one, each `Subtitle:` can become `Episode Title:`. A copy of each file goes to Backups first.
- InText-only things are written as standard Fountain, so other apps simply show them as notes:
  - pictures: `[[image: name]]`, where `name` is a file in `.binder/images`;
  - scene colors: `[[color: blue]]` at the end of a scene heading (`INT. DINER - NIGHT [[color: blue]]`, after any `#12#`
    scene number): one of `red`, `yellow`, `blue`, `green`, `orange`, `purple`, `grey`, `brown`, in any capitals. InText hides it
    and draws the scene's bar; the heading's text, its number and the exports never include it. A color note anywhere else, or
    with other words in it (`[[Color: grade this warmer]]`), is an ordinary comment;
  - comments: `[[like this]]`, shown in the margin. A comment that starts with initials and a colon (`[[PM: like this]]`) is
    signed: its card is shown in that person's color.
- A new screenplay is named from its title page: **New Screenplay** asks for the title page first and names the file
  "Title - Subtitle.fountain" ("Night/Shift: Pilot?" and "Part One" → `NightShift Pilot - Part One.fountain`: the characters no
  system accepts in a file name, `< > : " / \ | ? *`, are taken out of the name only; the title page keeps them). If the title or
  subtitle changes later, the file is renamed the same way, but never over an existing file, and never a file you named yourself.
  (A screenplay InText makes on its own, in a Binder that opens with nothing in it, starts as "Untitled" and is named the same way
  once it has a title.) **New note** asks for a name, cleaned the same way.

## Notes (`.md`, `.markdown`, `.txt`)

Plain text, saved exactly as written. `#tags` in notes are just text.

## The `.binder` folder

One per Binder, at `<your Binder>/.binder`. Screenplays that aren't in any Binder ("loose" ones) share a central one in InText's
settings folder:

| System | Central `.binder` |
| --- | --- |
| macOS | `~/Library/Application Support/app.intext.writer/.binder` |
| Windows | `%APPDATA%\app.intext.writer\.binder` |
| Linux | `~/.config/app.intext.writer/.binder` |

Everything in it:

| Item | What's in it |
| --- | --- |
| `binder.json` | `{"app": "InText", "version": 1, "created": "<date>"}`. `version` is the **Binder format** (see below), not the app's version. Optional `"kind"`: what the Binder is for, `"feature"`, `"series"`, `"short"` or `"undefined"` (absent shows as Undefined; set when a Binder is created, in Binder Settings, or by right-clicking its label under On Your Shelf). Optional `"backups": {"mode": "age" or "count", "days": 30, "keep": 50}`: how backups are thinned (Binder Settings, or a new Binder's setup). Present means the writer chose it, and InText thins on it by itself; absent, the structure audit asks first. |
| `binder.md` | A short note explaining the folder, for anyone who finds it. |
| `backups/` | Timecoded copies of your screenplays and notes: one when a file opens, then every 30 minutes while it changes (Settings › Saving: 5 minutes to an hour), and one before any restore. Named `<file> <date> <time>.<ext>` (`Archive - Draft 2026-12-13 14-05-00.fountain` for `Archive/Draft.fountain`); renamed along with the file when it's renamed or moved. Listed by **Backups**, the first button at the bottom of the Binder tab (open one to compare and restore it). Since 0.40, each screenplay backup has a styling file beside it, `backups/styles/<backup name>.json` (and a note's backup, when the note has text colors): `{"version": 1, "fonts": [...], "sizes": [...], "colors": [...], "images": {"<name>": {"width", "px", "file"}}, "fontFiles": {"<family>": {"entry", "file", "pdf"?}}}` (the marks as in `styles/` below, each picture's width, and the installed fonts it uses). `file` and `pdf` point into `backups/files/`, which holds one copy of each picture and font file those backups use, named `<checksum>-<bytes>-<name>` so a file shared by many backups is stored once. Restoring a backup puts its fonts, sizes and picture widths back, and any picture or font since removed from the Binder. Styling files are renamed with their backups, and go to the Trash with them; a copy no backup uses goes too. Thinned on the Binder's schedule (**Binder Settings**, the gear at the bottom right; a new Binder's setup picks the usual one). Once a schedule is chosen, InText thins on it by itself as the Binder opens; until then the structure audit asks first. The schedules: **by age** keeps every backup from the last day, one a day for the last 30 days (2–365, your choice), one a week before that, and each file's newest 10; **by number** keeps each file's newest 50 (5–1000, your choice). The rest go to the Trash together, in one folder. |
| `styles/` | One JSON file per screenplay or note, named after its path in the Binder (`Archive__Draft.fountain.json`): `{"fonts": [{"from", "to", "font", "text"}], "sizes": [{"from", "to", "size", "text"}], "colors": [{"from", "to", "color", "text"}]}` (a note has only `colors`). `color` is one of the eight colors (`red`, `yellow`, `blue`, `green`, `orange`, `purple`, `grey`, `brown`); any other is dropped by the health check. `from`/`to` are character positions in the script; `text` is the text they covered, so InText can find it again if the file was edited elsewhere. `size` is a multiple of the page's text size (0.25 to 4). Since 0.36.0 it may also hold `"roles": {"MAYA": "main"}`, the roles chosen in the Characters tab (`main`, `supporting`, `guest` or `extra`), and the answers about its title page: `"above": "fold"` or `"no"` (notes above the title page folded away, or left), `"notTitle": ["Title: …"]` (lines on their own that aren't the title page) and `"tpFixSkip"` (a title page to leave as it is). |
| `fonts/`, `fonts.json` | Font files installed for this Binder, and the list: `[{"family", "file", "source", "pdfFile"?}]`. `source` is `{"type": "fontsource", "id"}`, `{"type": "google", "family"}` or `{"type": "file"}`. `pdfFile` is a TTF copy of a WOFF2 font, for the PDF. |
| `cards/` | The lists Create Character Cards and Create Scene Cards keep (`<Binder>-charcards.md`, `<Title>-scncards.md`): Markdown lists of links to the cards (`../../Characters/Maya.md`) with a `#cards` tag. The Characters and Scenes folders in the Binder tab open them. A card's color in the grid is an HTML comment at the end of its line, `- [Maya](<../../Characters/Maya.md>) <!-- color: blue -->` (the same eight colors), so it moves with the line. |
| `images/`, `images.json` | Pictures used with `[[image: name]]`, and `{"<name>": {"width": <inches, 0.5–6.5>, "px": [w, h]}}`. |
| `dictionary.json` | Words the spell checker accepts in this Binder: `["word", ...]`. |
| `repaired/` | Damaged items the health check set aside (see below). Only there if something was ever repaired. |
| `migrated <date>/` | Copies of the old files, made before a format upgrade. Only there after an upgrade. |
| `trash/` | Phones and tablets only, where there's no system Trash: files you removed, renamed `<time> <name>`. |

Older InText versions called this folder `.intext`; it is renamed to `.binder` the first time a newer version opens the Binder.

### The health check

Every time a Binder opens, InText checks `.binder` for the damage that sync conflicts, crashes or hand edits cause: unreadable JSON, a
file where a folder belongs (or the reverse), entries of the wrong shape, fonts whose file is gone, styling for screenplays that no
longer exist. Anything damaged is moved into `.binder/repaired` (never deleted) and replaced with a clean version, keeping whatever
could be salvaged. You get a message saying what was fixed.

## The Binder format, and the promise

`binder.json`'s `version` numbers the layout of the `.binder` folder. It is **1** today.

- **Adding** something (a new file, a new field) keeps the number. Older InText versions leave things they don't understand alone:
  they don't delete unknown files, and when they rewrite a file they keep fields they don't use.
- **Changing or removing** something bumps the number. A newer InText opening an older Binder upgrades it on the spot, after copying
  the old files into `.binder/migrated <date>/`.
- **An older InText opening a newer Binder** says so and asks before opening it. If you go ahead, your screenplays and notes work as
  usual, and InText doesn't run its health check on the newer `.binder` (it can't tell new from damaged), so nothing is lost.

## What stays on this computer only

A few things are settings of the app on one computer, not part of a Binder, so they don't travel with it:

- the Shelf (recent and found Binders), which screenplay was open last, which folders are open in the Binder tab, whether a
  Binder should offer to move older drafts (Binder Settings);
- merged character names (Characters tab), collapsed scenes, the PDF settings and where the last PDF went;
- theme, accent color, scene numbers on or off, the title page on or off, Show Force Flags, keyboard shortcuts, where the card
  panel was left;
- the background picture (Settings › Theme › Background), in the app's configuration folder: `backgrounds/background.jpg` (a
  screen-sized JPEG copy) and `backgrounds/background.json`, where it came from (`{"source": "openverse", "id", "title",
  "creator", "page", "openverse", "license": "cc0"}`, or `{"source": "own", "name"}`); whether it shows, and its blur, are
  settings of their own;
- Settings › Saving (how often backups are made, whether pictures are optimized as they're added), spelling on or off, the
  export defaults, and Settings › Updates (the update schedule, a skipped version, a version you went back to, and on Android
  whether Obtainium has the updates);
- the colors you've chosen for people who sign comments (Settings › Profile › Comment Colors; everyone else's comes from
  their initials, the same on every device), and which cards are folded in a one-column grid;
- your Location setting (⋯ › Settings… › Theme), with the place it found, rounded to about 10 km;
- spelling languages from Settings › Spelling › Global Dictionary, in the app's configuration folder: `dictionaries/<code>.aff`
  and `.dic` (Hunspell files, as downloaded) and `dictionaries/languages.json`, `[{"code", "name", "version", "license", "on"}]`;
- the safety copy of unsaved changes (below).

The theme, background, switches, shortcuts, export options, your own dictionary words and the New Screenplay title page details
above belong to the active **profile** (Settings › Profile). Each profile is also kept as one file in the configuration folder,
`profiles/<id>.intextprofile`, written when InText switches away from it; Export saves the same file anywhere, and Import reads
one. It's JSON:

```
{"format": "intext-profile", "version": 1, "exported": "2026-12-22T10:00:00.000Z",
 "profile": {"id": "k3m9x2p7qa", "name": "Paul Moore", "initials": "PM"},
 "settings": {"fountain:theme": "dark", "fountain:keys": "{…}", …},
 "dictionary": ["Elsinore", …],
 "background": {"info": {"source": "own", "name": "sky.png"}, "jpeg": "<base64>"} or null}
```

Among them, `fountain:pennames` is the profile's pen names as JSON, `[{"name": "Paul Moore", "initials": "PM", "def": true}, …]`
(exactly one default). `settings` holds only the profile's own keys (src/profile.js `PROFILE_KEYS`); anything else in a file is ignored on import, as
is an id that isn't plain letters and digits. The list of profiles (ids, names, initials) and which one is active is kept in
the app's settings, not in the files. A signed comment is an ordinary Fountain note, `[[PM: like this]]` (or
`<!-- PM: like this -->` in a note), so other apps just see a note.

## In the web app

The web app (docs/SELF-HOSTING.md) uses the same files in the same layout: a Binder in the browser's storage holds the same
`.fountain`, `.md` and `.txt` files and the same `.binder` folder as one on a computer, and Yeet Binder moves it between the two.
Two things are added:

- `.intext-trash/`: what InText removed, each item in a folder of its own with a small `.json` note of where it was and when.
  It sits at the top of the browser's storage, or at the top of a folder chosen on the computer (Chrome and Edge). It is
  InText's own Trash, because a browser can't reach the system's; ⋯ › Restore from Trash… puts things back.
- The browser's storage also holds `.config` (the central `.binder` for screenplays opened on their own) and `Documents/InText`
  (where new loose screenplays go), as the app does in its configuration folder and Documents.

## Getting your work back

InText saves about a second after you stop typing. Things that can still go wrong, and what happens:

| What happened | What InText does | What you do |
| --- | --- | --- |
| The app crashed, the computer lost power, or you quit in the second before a save | Unsaved changes are also kept in InText's own storage until the file is saved. Next time you open that file, InText offers them back. | Choose **Restore my unsaved changes**, or **Keep the file as it is** (the unsaved text then goes to Backups). |
| A save was interrupted halfway | Saves are written to a hidden `.<name>.saving` file first, which then replaces the real file in one step. The real file is never half-written. | Nothing. |
| The disk is full, the folder went away (an unplugged drive), or there's no permission | InText says it couldn't save, keeps a copy of the text, and tries again every 15 seconds. Closing the window asks first. | Free some space or reconnect the drive; InText says **Saved** when it works again. |
| Someone else (or a sync service) changed the file while you had unsaved edits | InText asks: keep yours, use theirs, or keep both (yours is saved as a separate copy). | Choose. |
| Someone else changed it while you had nothing unsaved | InText loads their version and says so. | Nothing; Backups has the earlier one. |
| A sync service made a "conflicted copy" | It's marked **!** in the Binder tab, and InText mentions it when the Binder opens. | Open both, take what you need, remove the copy. |
| You want an earlier version | | ⋯ › **Compare with a backup…**, or **Backups** at the bottom of the Binder tab: pick a time, see what changed, **Restore** (the current text is backed up first; a screenplay's fonts, text sizes and pictures come back with it). Or open `.binder/backups` in your file manager. |
| A file was removed | It went to the Trash / Recycle Bin. | Put it back from there. |

## Sizes InText won't open

To keep a mistake from freezing the app, InText refuses, before reading any of it: a screenplay or note over 20 MB (about 19,000
pages), a picture or a font over 50 MB, and any other file opened or imported over 100 MB. A folder with more than 20,000
screenplays and notes, or more than 5,000 folders, isn't listed in full: InText asks whether it's really the folder you meant.
None of this changes any file.
