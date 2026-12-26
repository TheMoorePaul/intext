# Changelog

InText follows [Semantic Versioning](https://semver.org/). While it is below 1.0, a **minor** bump (0.x.0) marks new features or a
change in how files are stored, and a **patch** bump (0.x.y) marks fixes, polish, assets or documentation. 1.0.0 will be the first
public release.

Versions before 0.15.0 were assigned afterwards, by retracing the project's revisions; each one is a round of changes as it was
delivered. Dates are local (Pacific time). Separate from the app version, two file formats carry their own version numbers:
the InText Pack (`intext.json`, format 1) and the binder (`.binder/binder.json`, format 1).

## [0.47.1] - 2026-12-26

### Changed
- Settings… on the start page, under the Shelf: Settings without opening a screenplay first.
- In a Series Binder, the title page panel and New Screenplay ask for the Episode number and Episode Title instead of a Subtitle. They're saved as `Episode:` and `Episode Title:` title page fields, print under the title ("Pilot", then Episode 102) in the PDF and the Final Draft export, and name the file and the header the way a subtitle does. Changing a Binder's label from Series asks once whether to keep its screenplays' episode titles as subtitles or remove them (the numbers go either way); changing it to Series offers to make their subtitles episode titles. Each screenplay is backed up first.

## [0.47.0] - 2026-12-26
> **The Kinemacolor Update:** text in color, a Color-Blind Mode, and a switch for every color but the accent.

### Added
- Text color: right-click a word, a selection or a line › Text color, in screenplays and notes: the same eight colors, drawn in a tone that reads on the page in either theme. Kept in the Binder's styles file like fonts and text sizes, so the file stays plain Fountain or Markdown, and carried along by backups, Move or Copy to Binder, Duplicate and Yeet Binder. It prints in the PDF only with the new Print Text Colors option (Export to PDF, or Settings › Export), off unless you turn it on.
- Color-Blind Mode (Settings › Theme › Colors): every color gets a symbol of its own wherever it marks something (scene bars, the Scenes tab, sticky notes, cards, comments, color menus), and the colors move to a palette built from Okabe and Ito's, tuned by simulating the three common kinds of color blindness, while staying easy to read.
- Show Colors (Settings › Theme › Colors): off sets aside every color given to cards, scenes, comment signers and text, leaving only the accent color; switch it back on and they're all there.
- Card colors in the grid of cards: right-click a card (long-press on a phone) › Card color › red, yellow, blue, green, orange, purple, grey or brown, or No color. A pastel in the light theme, a dark shade in the dark one, with the card's text kept easy to read on every color. It's only a color, not tied to roles or any other label, and it's saved on the card's line of the list note, so it stays with the card when you reorder the list.
- The grid of cards, redesigned around card colors: a colored card's border, the ruled line under its title, its role chips and the Lead badge take tones of its own color (plain cards keep the accent), so each color reads as one piece and a chosen theme color no longer lands on cards of other colors. On a wide window the cards stand three across, still 5×3, so each is filled instead of mostly empty. The card a Card color menu is open for is ringed. In the dark theme a card you hover over or tab to gets a faint light edge, since a shadow doesn't show there. "Not answered yet" is no longer too faint to read.
- Scene colors: right-click anywhere in a scene (or its row in the Scenes tab) › Scene color. The scene gets a bar beside it at the page's edge, a bar on its row in the Scenes tab, its bar in the pacing strip takes the color, and its sticky notes in the Characters tab are tinted with it. It's saved in the screenplay as a note on the heading (`[[color: blue]]`), so it travels with the file and survives rewrites; InText hides it, and PDF and Final Draft exports leave it out. Find and replace (renaming a character called Grey, say) leaves scene colors alone, and Focus mode dims the bars with the text.
- Comment colors: each person who signs comments gets a color from their initials, on their comment cards, the lines to the text and the flags, the same in every screenplay. Settings › Profile › Comment Colors lets you choose a different color for anyone (kept on this device). Unsigned comments stay plain.
- Move or Copy to Binder (was Move to Binder) can copy as well as move: choose Move or Copy at the top of the panel. Its title, its words and every button say which one will happen. A copy takes the screenplay's styling, pictures and fonts along; the original stays where it is, with its backups, and stays open.
- On Android, InText can hand its updates to [Obtainium](https://github.com/ImranR98/Obtainium) when it's on the phone: Settings › Updates › Update With Obtainium…, or Update with Obtainium when a new version is offered. Obtainium opens with InText already set up (this repository, only the phone's file, no pre-releases), and asks before adding it. From then on InText stops looking for updates itself, so you aren't asked twice, and Check for Updates asks Obtainium to look instead. Stop Using Obtainium gives the updates back to InText; if Obtainium is removed from the phone, InText looks for its own updates again.


### Changed
- The folded corner on the scene-number sticky notes in the Characters tab is quieter: a softer gray crease, drawn inside the note so its outline stays whole over it.
### Fixed
- Several lines arriving at once as typing (dictation, or a keyboard that commits more than one line) just after a dual-dialogue pair, a picture or a title page marker no longer delete the blank line before them, which could turn a scene heading into an ordinary line.
- The dialog that says an update is already downloaded now shows its OK button.
- Escape closes the folder browser, as it does every other dialog.
- When a desktop update can't be installed, InText now says why in a dialog with Try Again and Open the Release Page (to download the installer yourself), instead of a message that faded away.
- If the browser won't let InText copy the Fountain text (Export), it offers to save it as a .fountain file instead.
- A card in the grid whose note is gone can now be taken off the list: click it (or right-click › Remove from List). Undo puts it back.
- Moving a loose screenplay that lives outside InText's folders (on the Desktop, say) into a Binder now really moves it on the desktop app: once the copy is in the Binder, the original goes to the Trash. Before, it was only copied, while the message said "Moved". Where the original still can't go to the Trash, the message now says it was copied, and where the original still is.

## [0.46.6] - 2026-12-25

### Fixed
- On Android, after tapping Download on an update, the same update is no longer offered again a few seconds later (the start-up check could ask right after a Download from the start page) or at the daily check. Checking for updates by hand says the version is already in Downloads, and can download it again.

## [0.46.5] - 2026-12-25

### Fixed
- Back (Alt+←, ⌘[ on a Mac, Android's Back button) returns to the spot you jumped from after jumping to a scene from the Infodrawer, instead of skipping to the previous screenplay.
- In the web app, the browser's Back button (and a mouse's back button, and the back gesture for the installed web app) no longer leaves InText: it closes the open menu or panel, or goes back to the previous screen or spot, and leaves only when there's nothing left.
- Each screenplay and note opens where you left it (the cursor and the part on screen), after switching or restarting. Before, the cursor went to the top while the page stayed scrolled wherever the previous file had been.
- The closed Infodrawer is no longer in the keyboard's Tab order: its tabs and every scene in its list took invisible stops.
- A screenplay or note deleted, renamed or moved outside InText while open (in the Finder, Explorer or by a sync service) is no longer quietly written back at its old place on the next save. InText asks: save it again where it was, or close it (its text is kept in Backups first).
- Duplicate copies a screenplay's styling too (custom fonts and sizes, remembered co-authors), and its folded scenes.
- Renaming or moving a file, including the automatic rename from its title, keeps its folded scenes and where its PDF was last saved. Moving to another Binder now carries custom sizes and remembered co-authors even without custom fonts.
- The Binder check finds a save that was cut off and left its newest text in a hidden file, and offers it back: as the file if that's gone, otherwise beside it as "(recovered)".

## [0.46.4] - 2026-12-24

### Fixed
- Switching tabs in Settings, Help or the Infodrawer no longer shifts the content sideways where scrollbars always show (Windows, Linux, Macs set to show them): the room for a scrollbar is kept on every tab.
- New Screenplay no longer scrolls inside itself (hiding Notes) when the window has room: it grows to the window's height.
- On a phone, the Settings and Help tabs fade out clearly on the side where more tabs are, the line under them stays straight to the edges, and choosing the last tab shows it fully.

## [0.46.3] - 2026-12-24

### Fixed
- A screenplay, note or folder named with a leading dot (".hidden") no longer becomes a hidden file that vanishes from the Binder (and whose backups the Binder check then took for leftovers): leading dots are left out of the file name.
- A screenplay with only a title page no longer gains a blank line every time it's saved.
- Switching screenplays no longer raises an error in the comment cards beside the page ("Field is not present in this state").
- Final Draft export leaves out characters XML forbids (control characters, half of a broken emoji), which made Final Draft reject the whole file.

## [0.46.2] - 2026-12-24

### Added
- Move to Binder has **New Binder…**: choose or make a folder, answer Set Up (what it's for, its backups), and the screenplay or note moves in, with the new Binder opened on it.

### Fixed
- The INT. / EXT. / OVER BLACK suggestions no longer show over the open Infodrawer.

## [0.46.1] - 2026-12-24

### Changed
- Start page covers say what each Binder is for (Feature, Series, Short), as the Binder tab's On Your Shelf does; "Binder" until it's known.
- Empty Trash is outlined in red, filled only under the pointer, and dimmed while this Binder has nothing in the Trash.
- The Find and replace bar's words are in sentence case (Next, Previous, Match case, Whole words, Replace all …).
- New Screenplay is the same width as the other small panels.
- SCREENTYPER under the start page's wordmark is drawn as a clean monoline sans matched to the wordmark's strokes, instead of set in the system font, so the two read as one lockup and look the same on every system.
- The stats box shows "<1 min" for a script under half a page, which fits on one line.

### Fixed
- The INT. / EXT. / OVER BLACK suggestions no longer show on top of a dialog (Set Up, on a new Binder).
- With a dialog open, messages show at the top of the screen instead of over the dialog's buttons; on a phone they use the screen's width.
- A dialog opened with a click or tap no longer outlines its first tab (Help did).
- The divider lines in Licenses and Notices no longer wrap on a phone.
- The Android app's notices list its AndroidX and Kotlin libraries (the release build lists them after a first pass).

## [0.46.0] - 2026-12-23
> **The Treatment Update**

**Android users on 0.45.1 or earlier:** one-tap updating to this version won't work, because the project moved to github.com/TheMoorePaul/intext-screentyper. Use Copy the link when the download doesn't start, or get the APK from the release page.

### Added
- Outlines: New Note's Start from can make the note an outline of a story structure to fill in, a heading for every beat with a one-line prompt. It offers the ones that fit what the Binder is for (Feature, Series, Short; all of them for Undefined), each with a line saying what it's good for: Three-Act Structure, Freytag's Pyramid, Kishōtenketsu, the Fichtean Curve, the Hero's Journey (Vogler's or Campbell's), the Story Circle, the Seven-Point Structure, a Beat Sheet (after the one in Blake Snyder's Save the Cat!), and for series and shorts Sitcom, One-Hour Drama, Pilot, Season Arc, Short Film and Sketch. Each says where it comes from; the prompts are InText's own words. Named after the structure and the open screenplay unless a name is typed.
- The full name is now InText Screentyper: SCREENTYPER sits under the wordmark on the start page, and the project lives at github.com/TheMoorePaul/intext-screentyper (the old address still redirects there; links in the app use the new one). The app is still called InText everywhere else, and its settings and files stay where they are.
- Help › Licenses and notices… shows the open-source licenses InText is built from, in full, with a trademark notice for the product names it mentions.
- A title page can be custom fields only (`Episode: 3`, `Production: Night Owl`): two or more such lines at the top, in ordinary case and followed by a blank line, are read as a title page instead of printed as script.
- Co-authors have a line each, in place of I'm Collaborating: + beside Author adds one below it, and each co-author line has its own & or "and", a + and a ×. A name with "and" or & in it stays one name: the list is remembered for the screenplay while its Author line matches.

### Changed
- Comments are signed with the initials of your Writing As name (Settings › Profile), not your default pen name. Pen names are now only for the Author line, so they no longer have initials of their own.
- Saving no longer adds a title page to a screenplay that has none. Draft date is brought up to today only on a screenplay that already has a title page.
- Section running times in the Infodrawer add up their scenes' exact lengths and round once, so a run of short scenes no longer looks longer than it is. A script under half a page runs "under 1 min", not "0 min".
- The desktop and Android apps' notices now list every Rust crate compiled into them (and on Android, the AndroidX and Kotlin libraries), each with its license text and, for the MPL-2.0 ones, where their source is.

### Fixed
- Clearing the Author in the title page panel to retype it no longer empties the Copyright line for good; it follows the new name.
- A company name in an Author line ("Tom and Jerry Productions", "Smith & Sons") is no longer split into two co-authors.
- The Draft date box is hidden on a screenplay with no title page, and a Draft date left alone after every other title page field was emptied is dropped.

## [0.45.1] - 2026-12-23
### Fixed
- The title page repair panel no longer offers to "fix" a screenplay that starts with "FADE IN:" (or "SUPER: …") right above a scene heading: its fix deleted that line. The repair panel, the parser and the title page reader now share one rule for what's a title page.
- "FADE IN:", "SUPER: LOS ANGELES, 1947" and other first lines with a colon are styled and printed as script, not left off the PDF as a title page.
- A title page with the authors one per line under "Authors:" no longer runs the names together ("Paul MooreJane Roe") when the Author box is edited: it opens as Author and Co-Authors, saves one name per line, and the header shows "Paul Moore & Jane Roe".
- A name with & or "and" in it isn't offered as one pen name (it would read as two writers).
- A shortcut you set yourself keeps its key when a new version adds a default on the same one (Add Comment's Ctrl+Alt+M, New Screenplay's Ctrl+N): the new one has no key until you give it one.
- On a Mac, Option shortcuts set before 0.44 work again: they were kept as the symbol the key types (⌥K as ˚) and are turned back into the letter once.
- Web app: an update can no longer leave a blank page on a host that lets pages be cached (GitHub Pages): the new version fetches each of its files fresh when it installs.
- Web app: a screenplay that an InText before 0.36 kept in the browser (and that nothing has shown since) becomes a screenplay, "Kept in this browser", on the Shelf the first time the web app opens. The stored text is left where it was.

## [0.45.0] - 2026-12-22
> **The Fade In Update**

### Fixed
- A screenplay that starts with "FADE IN:" (or "COLD OPEN:", "TEASER:" …) no longer loses that line: it was read as an empty title page field, hidden, and left out when saving. A first line like "SUPER: LOS ANGELES, 1947" or "MAYA: Hello." is no longer hidden from the Writing Desk (and left off the PDF) either. The lines at the top count as a title page only when they include a real title page key (Title, Author, Credit …, by any of their usual names).
- The backup made when a screenplay opens is the file exactly as it was read, so anything InText misread can be brought back from Backups.
- A title page with no blank line before the script ends at the scene heading (or transition, section …) instead of swallowing it into the title; saving adds the blank line.
- Title page keys with digits, # or punctuation ("WGA Reg #2:", "E-mail:", "Author(s):") are keys of their own instead of lines glued to the field above (where "WGA Reg 2" even became the Subtitle). A web address under a key stays part of it.
- A file that starts with an invisible byte-order mark (Notepad, Word) has its title page read.
- Fields written under other names ("Writer:", "Written by:", "E-mail:", "Phone:") show in the header and the title page panel, and print on the PDF and Final Draft title pages, as what they mean, before (or without) the repair panel's rewrite. Editing one there changes that line instead of adding a second.
- Saving no longer re-lays-out a title page: fields that didn't change are written back exactly as they were (tabs, spacing), and only changed ones are rewritten.
### Added
- I'm Collaborating, under the Author box (New Screenplay and the title page panel): ticked, a Co-Authors line (names with commas) and a choice of & or "and". The Author line names everyone with that word between each, "Paul Moore & Jane Roe", and Copyright follows it. Co-authors are never offered as pen names; the & or "and" last chosen is remembered.

## [0.44.0] - 2026-12-22
> **The Alan Smithee Update**

### Fixed
- On a Mac, keyboard shortcuts with Option and a letter (⌘⌥M, or any you set) work: Option changes the letter a key types (⌥M types µ), so those are now read by the key's place. Elsewhere they're still read by the letter typed, so AltGr+M on a German keyboard keeps typing µ.
### Added
- Profiles (Settings › Profile, and "Writing as …" on the start page): who's writing on this device, with their settings. Several per device (a shared computer, a pen name); switching saves one profile's settings and brings the other's back. A profile carries the theme, accent color, background picture and blur, the page and view switches, export and picture options, keyboard shortcuts, spelling on or off, the backup interval, Your Dictionary's words, and the Credit, Author and Contact New Screenplay fills in.
- Export… saves a profile as one .intextprofile file, and Import Profile… adds it on another device (offering to replace the profile it came from if that's there, and to switch to it). Delete… asks first and moves the profile's file to the Trash.
- Pen Names (Settings › Profile): the names you put on title pages, each with its own initials, edited in place; one is the default. It fills New Screenplay's Author (and Copyright) and its initials sign your comments; the others are offered under the Author box as you click or type, in New Screenplay and in the header's title page panel, where a copyright line naming the old author follows the new one. The Author New Screenplay used to remember becomes the first pen name.
- "Add … to my pen names" under the Author box, when it holds a name that isn't a pen name: ticked, the name joins the list when the screenplay is created (or the title page panel closes).
- Signed comments: the default pen name's initials (or the profile's) sign the comments you add, [[PM: like this]] (<!-- PM: like this --> in notes), so co-writers can see whose note is whose.
- Add Comment has a shortcut, Ctrl+Alt+M (⌘⌥M on a Mac), and typing [[ in a screenplay starts a comment the same way (with initials set): its card opens with "Comment" selected.

## [0.43.0] - 2026-12-22
> **The Pitch Meeting Update**

### Added
- New Screenplay has a shortcut: ⌘N on a Mac, Ctrl+N elsewhere, in the desktop and Android apps. The web app has none by default (browsers keep Ctrl+N for a new window); Settings › Shortcuts lists it everywhere, so one can be set there.
- A blank screenplay (a title page at most) offers INT., EXT. and OVER BLACK on the line the caret is on. ↑ ↓ choose, Space (or Tab) takes one, a click or a tap does too; Escape or typing anything else puts it away, and Escape keeps it away until the text changes. INT. and EXT. start a scene heading; OVER BLACK writes "OVER BLACK" and a blank line (no colon: at the top of a script that reads as a title page field), with the caret on the line after, so what's heard there reads as action, not dialogue.
- Enter with the caret between a character's name and its extension ("MAYA| (V.O.)") finishes the cue instead of splitting the line.
- Give me a dumb idea, beside New Screenplay's Title and in the title page panel of a screenplay with no title yet: two words picked at random from the spelling dictionaries there are (English, the Global Dictionary languages downloaded, your own word lists), each from a dictionary picked at random, as the title. It fills a blank title and can be asked again while the title is still its idea; a title you typed is left alone. Only real words (letters only, 3 to 14 of them, no abbreviations); English slurs and strong profanity are never picked (kept as hashes, so the words aren't in the code). The other languages' dictionaries have no such list.
### Changed
- New screenplay (the ⋯ menu, + Screenplay, right-click › New screenplay here, the start page's New Screenplay) asks for the title page first: Title (required), Subtitle, Credit, Author, Source, Contact, Copyright, Notes, with Credit, Author and Contact as they were last time on this device. The file is named "Title - Subtitle.fountain", shown as you type, with the characters a file name can't have taken out of the name only (the title page keeps them; Windows device names like CON get an underscore). Cancel makes nothing. Renaming from the title later follows the same rule, so the subtitle stays in the name.
- New note (+ Note, right-click › New note here) asks for the note's name first (a name ending in .txt keeps it), showing under the box where it goes and the name it gets once the characters a file name can't have are taken out.
- New Screenplay says where the file goes as well as its name ("Saved in Night Shift › Drafts as Pilot.fountain"), and lays out its fields like the title page panel in the header (labels above the boxes). Copyright fills itself in from Author ("© 2026 Paul Moore") until you type one of your own.
- The screenplays InText starts on its own (the first in an empty Binder, a new one when the last is moved to the Trash) offer New Screenplay's title page panel too, after a new Binder's Set Up. Cancel keeps them Untitled; the title page fills in and the file is named from it only if the screenplay is still empty.
- Panel titles are Title Case, like the buttons that open them: Set Up, Binder Settings, A Look Over This Binder, This Title Page Needs a Hand, Compare With a Backup, Choose a Folder, New Note, New Folder, Name This Font. Questions and messages stay sentences.
- Settings › Theme › Background: Use Gray is now No Picture, and with no picture the row says None (the backdrop is near-black in Dark, and in Daylight after sunset).
### Fixed
- Name and location suggestions didn't show in a short screenplay: the list was hidden whenever its line was within 40 px of the top or bottom of the text, which in a few lines of script is every line. It also follows the page now as it scrolls.
- A new screenplay scrolls to the caret, under its title page, instead of opening at the top with the caret out of sight.

## [0.42.1] - 2026-12-20
### Changed
- On Your Shelf: the sideways scrollbar runs along the top of the shelf instead of under the covers, and its room is always kept, so the shelf no longer grows taller when enough covers arrive to scroll (on systems with scrollbars that take space: Windows, Linux). It's InText's own slim scrollbar, without the ◂ ▸ arrows.

## [0.42.0] - 2026-12-20
> **The Matte Painting Update**

### Added
- Settings › Theme › Background: a picture behind the page in place of the gray around it. Find a CC0 Picture… searches Openverse for wide pictures marked CC0 (no account; previews and the picture both through api.openverse.org); Upload a Picture… uses your own. Kept on this device as a screen-sized JPEG (backgrounds/ in the configuration folder), with where it came from shown under the preview. Blur from Off to 40 px; Use Gray goes back.
### Changed
- New names: the page where you write is the **Writing Desk**, and the panel on the left (Scenes, Characters, Binder) is the **Infodrawer** (it was the infobar). The card panel's button is now Open on Writing Desk.
- Documentation pass: the README, ANDROID.md, docs/, THIRD_PARTY_NOTICES.md and Help checked against the app. Corrected: when Reload and On Your Shelf lost Alt+↑/↓ (0.40.2, not 0.41); Tab on an empty line steps over Action and Dialogue; phones and tablets don't collapse scenes (ANDROID.md said Settings › View had it); Empty Trash is the one permanent delete on Android too; the names of Settings rows and buttons as they now read (Title Page, Scene Numbers, Full Screen, Global Dictionary, Check for Updates…, Time Zone); the outside services a self-hosted copy may reach (jsDelivr, Openverse) and what stays on one device (the background picture, Show Force Flags). Menu paths written one way (⋯ › Export… › …), US spelling throughout, and the Help's right-click and Getting around sections now mention the cards and Android's Back button.

## [0.41.1] - 2026-12-20
### Changed
- Typing in a long screenplay is lighter, which shows most on phones (at a phone's speed, a 112-page script went from about 48–61 ms a key to 32–45 ms): the title-page check skips lines without a colon (same results), and the list of names that spelling never flags is gathered when typing pauses (0.4 s) instead of on every key, so a brand-new name in a line of action may be underlined for a moment.
### Fixed
- The card beside the screenplay: Alt+↑ / Alt+↓ typed in the card move a line in the card (it's a note) instead of collapsing or expanding the screenplay's scenes, and Alt+← / Alt+→ do nothing there instead of switching the screenplay away. Text size keys are the screenplay's too.
- A card that changed on disk while open (a sync service, another device) asks once, however much is typed meanwhile, and the screenplay goes on saving while the question waits; Keep my version saves everything typed in the card.
- Right-click (or long-press) in the card opens InText's menu: spelling suggestions, Ignore, Add to a dictionary, Undo, Redo, Cut, Copy, Paste.
- The card panel moves back inside the window when the window gets smaller.

## [0.41.0] - 2026-12-20
> **The Handheld Update**

### Changed (UI audit)
- Phones and tablets: a tapped button, row or tab no longer keeps its hover highlight; hover looks are for a mouse or trackpad only.
- On a touch screen, the title page's empty-state hint says Tap (not Click), and Settings › Spelling says Long-press (not Right-click).
- Settings and Help: when the tabs run past the panel's edge (phones), the cut-off side fades, and the chosen tab scrolls into view. The Spelling tabs fit on one line on a phone.
- Settings: Fonts, Collapse All Scenes and Expand All Scenes show what they do at the right (Open…, Collapse, Expand), as the On/Off rows show their state. Shortcuts are in Title Case like every other Settings row. Use This Location, Reset All Shortcuts, Check for Updates… and Add are the same small outlined button.
- Text boxes look alike: the custom color, Add a word, Location and the title page fields are bordered boxes in the interface font (16px on touch screens, so iPhone Safari doesn't zoom).
- Right-click menus: a submenu's › lines up at the right edge with the shortcuts; Create and open Character Card / Scene Card in sentence case like the rest of the menu.
- The card panel's title bar says what kind of card it is (Character Card, Scene Card); the card's own heading says whose.
- US spelling in code comments too (color, gray, behavior).
### Added
- Open a scene's or a character's card beside the screenplay: right-click (or long-press) a scene heading or a character's cue › Open Scene Card / Open Character Card. The card opens in a small floating panel (drag it by its title, resize it from its corner; the bottom half of the screen on a phone) while the screenplay stays editable, and saves as you type. Where there's no card yet, Create and open makes it, as Create Cards would, and adds it to the card list. Open in Editor gives it the whole page.

## [0.40.8] - 2026-12-20
### Fixed
- Phones: a long press in the editor no longer loses its menu when the keyboard comes back. The keyboard made the page shorter and the editor scroll to the caret, and either closed the menu as it opened; now the menu moves to stay on screen.
- Android: tapping the InText logo in the header goes to the start page. Only the empty space to its left did before (the small-screen logo sat outside its button); the tap area is now finger-sized.
- Android: the Back button (or gesture) steps back inside InText instead of leaving it: it closes the open menu, panel or infobar (the folder browser goes up a folder first), then goes back through the screenplays you've been on, then to the start page. Only from the start page, with nothing further back, does InText step aside, into the background, still open.
### Changed
- Enter after a scene heading leaves a blank line, as Fountain expects (other Fountain apps read action right under a heading as more action).
- Enter on an empty line adds one line, not two, so extra space builds up a line at a time.
- Enter always starts a new line, even while name suggestions are showing; Tab accepts a suggestion. Typing DEV when there's a DEVON no longer turns into DEVON.
- The splash screen is now called the start page, everywhere it's named.

## [0.40.7] - 2026-12-16
### Fixed
- Android: folders another app keeps in sync (a vault under Internal storage, say) looked empty if All files access wasn't turned on at the first launch, and there was no way to ask again. The folder browser now shows a Turn On All Files Access button that opens Android's setting, a Binder that opens looking empty offers it too, and the folder fills in when you come back.

## [0.40.6] - 2026-12-15
### Added
- Settings › View › Show Force Flags: the force flags stay on every line (in gray), not just the one you're editing.
### Changed
- Settings, made consistent:
  - every button's words are capitalized (Title Page, Check for Updates…, Use This Location, 30 Minutes…), and the
    Spelling tabs read Your Dictionary, This Binder's Dictionary and Global Dictionary;
  - every tab starts the same distance below the tab bar, and every row's title lines up with the headings and hints;
  - Export's On/Off settings are rows with On/Off on the right, like the rest (they were checkboxes);
  - Theme › Location is a row of choices like Theme and the update schedule (it was radio buttons), with what the chosen
    one does said under it;
  - the keyboard focus follows the chosen tab, so its outline never stays on a tab that isn't chosen;
  - curly apostrophes and US spelling throughout.

## [0.40.5] - 2026-12-15
### Fixed
- Settings › Spelling › Global dictionary failed in the installed app with "forbidden path": the folder its languages are kept
  in (dictionaries/, in InText's configuration folder) wasn't in the app's file access, and a removed language couldn't go to
  the Trash. Both are allowed now, and a test checks that everything InText keeps in that folder is.

## [0.40.4] - 2026-12-15
### Added
- Settings › Spelling has three tabs: Your dictionary, This Binder's, and a new Global dictionary, where you can get spelling
  for other languages from wooorm/dictionaries, the open-source collection of Hunspell dictionaries InText's English comes
  from. A word is spelled right if any of your languages knows it; each language can be turned off or removed (asks first,
  files to the Trash), and each shows its own license. Kept on this device.
- Each language loads and checks words in a background worker of its own, so even a huge dictionary never holds up typing
  (loading Polish, the page's longest pause was 43 ms); the list says which are still loading, and turning one off gives its
  memory back. Right-click suggestions include the other languages'.
- Languages that are heavy for InText's spellchecker say so: a note under the large ones (how long they take to load and how
  much memory, measured), and a stronger one under the very large ones, which also ask before downloading.
### Changed
- Spelling checks words with accents whole (café, niño), instead of cutting them at the accent.
### Fixed
- Tab and Shift+Tab could stick on a line, giving it the same force flag again and again instead of moving on: a line flagged
  as a character with no dialogue under it yet, or one flagged as a scene heading inside a speech, still read as what it was
  before, so Tab started from there each time. Tab now goes by the line's own flag, and goes round all five elements (Scene
  Heading, Action, Character, Parenthetical, Dialogue) and back to the first. A line that reads INT./EXT. on its own skips
  Dialogue (it would look unchanged), and an empty line skips the steps that would leave it empty.
- (Tests) The browser tests click like a person: they wait for what they click to stop moving (menus and panels slide in), and
  stop with its name if something covers it, instead of clicking whatever was passing under the pointer. Waiting for something
  that never happens now fails at that step instead of quietly moving on. This found steps that had been passing without doing
  what they said (opening Export from a sliding menu, pressing ≡ with the infobar already open, clicking behind a new Binder's
  setup), all in the tests, not the app; each now does what a person would.

## [0.40.3] - 2026-12-15
### Changed
- Focus mode is back in the ⋯ menu, with On or Off beside it, instead of Settings › View.

## [0.40.2] - 2026-12-15
### Changed
- Alt+↑ collapses all scenes and Alt+↓ expands them all again (in screenplays; in notes they still move a line). Reload and
  On Your Shelf, which had those keys, have none now unless you give them some in Settings › Shortcuts.
- Right-click a Binder's label (Feature, Series, Short, Undefined) under On Your Shelf in the Binder tab to change what it's
  for. Undefined is tinted a quiet red, as a nudge to choose.
- Help: the Binder tab has a section of its own, and Character and Scene Cards another.
- docs/ and ANDROID.md brought up to date: what binder.json's "kind" is, the backup styling files and copies, settings kept on
  each device, the sizes InText won't open, Empty Trash on the server, and the update schedule on Android.
- Help brought up to date: the Settings panel and the update schedule, a new Binder's setup, Getting around (Back, Forward,
  Reload, On Your Shelf), the Binder tab's bottom buttons, the Old Drafts offer, backups keeping fonts and pictures, pictures
  sized for print, a renamed character's card, and Shortcuts marking clashes.
- README brought up to date: the update schedule, Settings › Saving and Updates, the Binder tab's buttons left to right,
  Binder settings' "Offer to move older drafts" and backup hours note, what a Yeet Binder holds (its pictures), PDF picture
  copies, Compare with heavily rewritten versions, the new source files, and credits for the methods used.
### Fixed
- In the web app on a Mac, ⌘[ and ⌘] in a text box or with a panel open no longer leave InText for the browser's previous page.
  (This was meant to be in 0.40.0 but didn't make it in.)
- Restoring a backup kept picture widths between 1 and 6 inches; it now keeps any width the Binder allows (0.5 to 6.5).

## [0.40.1] - 2026-12-15
### Fixed
- Compare with a backup finds the real changes between two very different versions. Past 2500 differences it used to give up
  and show the whole text as replaced; it now uses Myers' linear-space method, whose memory follows the length of the text, not
  the number of changes (5000 lines with two thirds rewritten compare in well under a second).
- Pictures added before 0.40 (or with Optimize pictures off) are brought down to 1800 px across when the PDF makes its JPEG
  copy: a large photo needed a canvas of hundreds of MB, which phones and Safari's engine can refuse.
- Files and folders too big to be what they seem are refused before they're read, so a mistake can't freeze InText: a
  screenplay or note over 20 MB (about 19,000 pages), a picture or font over 50 MB, any other file opened over 100 MB. A
  Binder that's too big to open this way is passed over for its next screenplay, with a word about it.
- Opening a folder with more than 20,000 screenplays and notes, or 5,000 folders (a home folder or a whole drive, by mistake),
  stops and asks whether it's the right folder; "Open what was found" opens it anyway. Folders like node_modules, which hold
  thousands of text files that are never writing, aren't looked into.
- Picture previews let go of their memory when a picture is replaced, removed, restored or brought in by a pack (each one held
  a copy of the picture until InText closed), and PDF previews no longer leak one per picture.
- Automatic updates download only when they're about to install (after 30 idle minutes), instead of holding the download in
  memory for the hours they may wait.
- A backup no longer re-reads every picture and font the screenplay uses: one unchanged since the last backup is skipped.
- In a browser too old for Binders, where the screenplay is kept in the browser's small settings storage: when it's full,
  InText lets go of settings for files and Binders it no longer knows and tries again, and says plainly if it still can't
  save. Those leftover settings are also cleared whenever the start screen shows.
- Big photos are decoded straight to a smaller size where the system's web engine can, instead of whole (a 48-megapixel photo
  is about 190 MB decoded), when they're optimized or copied for the PDF. A picture's size is read from its file's header
  rather than by decoding it.

## [0.40.0] - 2026-12-15
> **The Restoration Update**

### Added
- Backups keep a screenplay's look as well as its words: fonts, text sizes and picture widths, in a small styling file beside
  each backup, plus one copy of every picture and installed font it uses (stored once, however many backups share it).
  Restoring a backup brings them back, including a picture or font removed from the Binder since. Changing only a font or a
  text size is now worth a backup too. Styling files follow renames and moves, and go to the Trash with their backups.
- Pictures are optimized as they're added (Settings › Saving › Optimize pictures as they're added, on by default): sized for
  print (1800 px across, 300 dpi even at Full width, 6 inches), photos as JPEG, drawings and transparent pictures as PNG, turned the right way up,
  camera tags left out. The original file is never changed, and a picture that wouldn't get smaller is copied as it is.
- Settings › Updates › Update schedule, in place of "Look for updates by itself": Update manually (no automatic checks),
  Scan for updates (the default: looks when InText opens and once a day, and asks before installing) or Automatic updates
  (looks as often, and installs by itself after 30 idle minutes, saving first and reopening where you were). Choosing Automatic
  updates is permission to update without asking; choosing another schedule takes it back. On Android, Automatic updates
  downloads the new version and Android asks to install it. "Look for updates by itself: off" carries over as Update manually.
### Changed
- The automatic update check runs once a day instead of every 6 hours.
- "Later" on a desktop update now skips that version until the next one comes out, as "Not now" does on Android (it used to
  ask again at the next launch). Settings › Updates can offer a skipped version again.
- Going back to an earlier version with Check for updates… now holds there: neither update schedule replaces it by itself.
  Settings › Updates › "Update it again" ends the hold.
- Picking the very same picture again (Insert picture) reuses the one already in the Binder instead of storing a copy.
- In notes, ⌘[ / ⌘] (Ctrl+[ / Ctrl+]) no longer indent or outdent; Tab and Shift+Tab do.
- On a Mac, Back and Forward are ⌘[ and ⌘] (as in Safari and Finder), so Option+←/→ move by word again.
- "Keep them here" for older drafts now means never ask again for that Binder; Binder settings has "Offer to move older drafts"
  to switch it back on.
- Alt+↑ is called Reload (it reads the open document again from disk); Refresh, at the bottom of the Binder tab, rescans the
  Binder's folder. Their tooltips say which is which.
### Fixed
- Alt+arrows no longer do InText's Back, Forward and Reload while typing in a text box (Find, the title page, a comment), where
  they move the cursor as usual. In the web app, Alt+← and Alt+→ never leave InText for the browser's previous page.
- Reload (Alt+↑) with nothing changed outside InText no longer clears undo or sends the cursor to the top; when the file did
  change, the cursor stays where it was.
- Restoring a backup keeps the screenplay's fonts and text sizes.
- Older drafts are never offered for moving in a Series Binder (its episodes are meant to be side by side), and a new Untitled
  screenplay no longer counts as a newer draft of the one you were writing.
- Back and Forward into another Binder no longer run its setup, backup thinning and structure audit again.
- Binder settings: keeping backups by number shows how many hours of writing that covers at the backup interval.
- Renaming a character with Replace all (from the Characters tab) offers to rename their Character Card too: the file, its title
  and its link in the card list. A card already there under the new name is never replaced.
- An automatic update waited only for a question to be answered; it now waits while any panel is open, and a computer that
  just woke from sleep no longer counts as having been away.
- The Backups list said backups are made every 30 minutes whatever Settings › Saving said; it now says the chosen interval.
  An existing Binder's .binder/binder.md gets a note about the new backup folders added at its end (nothing in it changes).
- Binder settings: the hours a number of backups covers is given as "up to", since opening a file also makes a backup.
- Settings › Shortcuts marks two actions given the same keys (a shortcut set before 0.39 could match a new default).

## [0.39.0] - 2026-12-15
> **The Feature Presentation Update**

### Added
- Settings (⋯ › Settings…), one panel in place of Appearance and Keyboard shortcuts, with seven tabs: Theme, Page, View,
  Shortcuts, and three new ones:
  - Spelling: checking on or off; your dictionary (every Binder) and this Binder's, with words to add or remove. (Before, a
    word could only be removed by finding it in a screenplay and right-clicking it.)
  - Export: what every PDF starts with (CONT'D, scene numbers, breaking lines across pages, a watermark).
  - Updates (installed app): look for updates by itself or not, a skipped version to be offered again, Check for updates….
    The web app says it updates itself.
- Settings › Saving: how often a backup copy is kept, every 5, 10, 15, 30, 45 minutes or an hour. 30 minutes by default (it was
  a fixed 15). Your writing itself is still saved about a second after you stop typing.
- Getting around (desktop and web): Alt+← back to the screen before, Alt+→ forward, Alt+↑ reloads the document from disk,
  Alt+↓ opens On Your Shelf in the infobar. All four are in Settings › Shortcuts and can be changed.
- What a Binder is for: Feature, Series, Short or Undefined (a Binder never labelled shows Undefined), asked when a Binder is created (Feature picked) and changeable in Binder
  settings. For now it's a label beside the Binder's name under On Your Shelf.
### Fixed
- Android: downloading an update no longer depends on the browser. Android's own download manager fetches the new APK into
  Downloads, and tapping its notification installs it. If the download can't start, InText says why and offers the link to
  copy or the release page, instead of a message that led nowhere. (The copy you have now still updates the old way, through
  the browser, once more.)
### Changed
- Android: Settings › Updates mentions Obtainium, and ANDROID.md says how to update InText through it.
- The PDF panel starts from Settings › Export each time, and a change there is for that PDF only. (Before, it remembered the
  last choices silently.)
- "Central dictionary" is now called your dictionary.
- The buttons at the bottom of the Binder tab are evenly spaced.
- Motion, made uniform: every transition and animation now uses one of three durations (0.12 s for hover and small fades,
  0.18 s for anything that appears, 0.26 s for what slides or grows) and one easing. Before there were eleven different
  timings and three easings.
  - The right-click menu now drops in like the ⋯ menu, and the title page panel does too (it used to appear at once).
  - The toast rises a little as it fades in.
  - Buttons, rows and tabs change colour smoothly on hover and when chosen; a Settings or Help tab fades in.
  - The Feature / Series / Short / Undefined choice and the backup interval slide their highlight like the theme picker.
  - A card grid fades in as it opens.
  - The On/Off switches in Settings have square corners like everything else (they were pills).
  - Reduce motion (system setting) still turns all of it off, and now also stops the Shelf's smooth scrolling.

## [0.38.0] - 2026-12-15
> **The Spec Script Update**

### Added
- Structure audit every time a Binder opens: card lists (cards gone, listed twice, or on no list), leftovers (backups and folds
  of files that are gone, pictures missing or unused), folders and names (empty folders, names Windows can't hold, sync
  conflict copies) and the screenplays ([[image: ...]] with no picture, title pages further down that need repair). It shows
  a panel and fixes only what's left ticked; anything taken away goes to the Trash; "Leave it" holds the panel back until
  something new turns up.
### Changed
- PDFs are set in Courier Prime, the editor's font, built into the app and embedded in every PDF (before, PDFs used the standard
  Courier every reader has, so a script printed in a different face than it was written in). Same measurements, same page breaks.
- Bold italic text in the editor now uses Courier Prime's own bold italic, instead of the browser slanting the bold.
- The separate notice about sync conflict copies is now part of the audit's panel.
- README: a section on why macOS and Windows warn about InText the first time it opens, and how to get past each warning.
- Notes outside the Notes folder are no longer moved on their own as a Binder opens: the structure audit lists them and moves
  them only if you leave them ticked. Folders holding a code project (a .git folder) are left alone, so opening a broad folder
  such as Documents as a Binder can't scatter its READMEs.
- Backups no longer pile up forever: the structure audit offers to thin them once there are 30 or more to spare, keeping every
  backup from the last day, one a day for the last month, one a week before that and each file's newest 10. The rest go to the
  Trash together as one folder ("Older backups …"), so restoring them is one step; backups of files that are gone go the same way.
- The bottom of the Binder tab has four buttons: Backups and Refresh (left), Empty Trash (middle, red) and the Binder settings
  gear (right). Refresh reads the Binder's folder again and updates the tree, for changes made outside InText.
- Backups lists every backup of the Binder's screenplays and notes, by file, newest first. Choosing one opens it in Compare with
  a backup (what changed since, and Restore this backup…), with ‹ All backups to go back to the list.
- Binder settings (the gear): the backup schedule, by age (one a day for 30 days, or as many days as you set, then one a week)
  or by number (each file's newest 50, or as many as you set), saved in the Binder's .binder/binder.json. Saving one is the
  go-ahead: from then on, spare backups go to the Trash on their own as the Binder opens, together as one folder; until a
  schedule is chosen, the structure audit asks first. Also the fonts installed in the Binder (remove, or install more), its
  pictures with how many screenplays use each (remove), and what of it is in the Trash (Restore… in the browser and on a server).
- A new Binder opens "Set up <name>" with the usual choices picked (the backup schedule); "Use these settings" or "Later".
- Empty Trash deletes for good what InText trashed from inside the Binder, after saying it can't be undone and asking: the
  Recycle Bin / Trash on Windows and Linux, .binder/trash on Android, InText's own Trash in the browser and on a server. On a
  Mac it points to the Finder, since an app can't empty the Trash item by item there.
### Fixed
- UI alignment pass, at desktop and phone sizes, dark and light:
  - the folder chooser's four buttons spilled out of it on a wide screen; it's wider now, and they wrap if they must;
  - the Binder tab squeezed the Binder's name to "Su…"; the name and its ⋯ now have a line of their own, above + Screenplay,
    + Note and + Folder, and that ⋯ looks like the others;
  - folders now carry an icon like files do, so every name at the same depth starts at the same place (This Binder and
    On Your Shelf);
  - the Fonts panel's search field ran off a phone's screen; its source picker and search now wrap, and its messages line up
    with the list;
  - Compare with a backup on a phone broke "‹ All backups" and "Restore this backup…" over two lines each;
  - Help's tabs on a phone wrapped "Getting started" and "Get help" over two lines;
  - focus rings on the first row of a scrolling list (Export) and on tabs were cut off at the edge;
  - Find and replace's option boxes sat above their words;
  - the start screen's line under the logo left one word on a line of its own.
- The Fonts panel said PDFs always use standard Courier; PDFs use the fonts you apply, and Courier Prime for everything else.
- A file's backups now go with it when it's renamed or moved (including the rename from the title and moves into Old Drafts or
  another Binder). Before, Compare with a backup lost the earlier versions, and the audit offered them to the Trash as backups
  of a file that was gone.
- "Keep the file as it is" after unsaved changes were found saved the text under a name Compare with a backup couldn't read,
  and the audit took it for a leftover. It's now named like any backup; older ones are recognized too.
- Renaming or moving never replaces another file, on every kind of storage. Each feature used to check for itself first, and the
  web version permanently removed a file at the new name before moving. A rename that only changes capitals ("draft" to
  "Draft") now works on macOS and Windows instead of saying the name is taken.

## [0.37.1] - 2026-12-14
### Added
- Opening a Binder moves its notes (.md, .markdown, .txt) into a Notes folder, from the top or from other folders (keeping
  their folder inside Notes); cards stay in Characters and Scenes. + Note at the top makes new notes there too.
- Opening a Binder with several screenplays at its top offers to keep the most recently changed one there and move the rest
  into Old Drafts (Move / Not now / Keep them here, which stops asking until those screenplays change).
### Changed
- A folder's marker in the Binder tab no longer turns: it stays put, a small round dot while the folder is open and a short
  line while it's closed.
- Panels and questions that open at the same time (a title page to fix, the Old Drafts offer, an update) now open one after
  another instead of on top of each other. One opened from inside a panel still opens over it.
### Fixed
- Two questions asked at once shared one dialog: the second rewrote the first, which then never got its answer. They take
  turns now, and a question waiting its turn no longer reacts to Escape or Enter meant for the panel in front of it.
- Characters and Scenes in the Binder tab: a single click opens the grid (Enter and taps too); a click on the dot beside it, a
  double-click or ⋯ › Show cards unfolds the cards the list links to, in the list's order, under the folder. Several screenplays' Scene Cards are
  grouped under each screenplay's name.

## [0.37.0] - 2026-12-14
> **The Screener Update**

### Added
- PDF watermark (Export to PDF › Watermark): custom text repeated across every page at 50°, over the script, at 10-15% opacity
  (12% to start). The preview shows it exactly as it prints.
- Create Binder… at the end of On Your Shelf in the infobar's Binder tab, the same as the start screen's Create Binder.
### Changed
- Card lists live in the Binder's .binder/cards folder (lists made before move there by themselves, links rewritten, your
  changes kept). In the Binder tab, Characters and Scenes are card folders: one row each with its own icon and no files under
  it; double-click one (Enter, or a tap on a touch screen) to open its grid.
- Notes hide their Markdown the way screenplays hide force flags: # > ** _ ` and a link's brackets and address are hidden on
  lines you're not editing (grey on the line you are), and a list's - shows as a bullet. Numbered lists keep their numbers.

## [0.36.1] - 2026-12-13
### Fixed
- Email PDF failed ("InText only attaches its own files") when Export to PDF had been pointed at a folder outside the Binder.
  The PDF for the email now goes next to the screenplay in that case.
- Opening a Binder whose styling file for a screenplay had a damaged font or size entry repaired it by rewriting the file
  with fonts and sizes only, losing that screenplay's character roles and title page answers. Now only the bad entries go.
- After "Install and restart" on an update, a failed download or install left "Downloading update…" on screen with no
  explanation. It now says the update couldn't be installed and that InText is still the version you had.
- Create Cards: choosing another screenplay in the panel twice quickly could fill the list with the wrong one's characters.
### Changed
- Code tidy-up, with nothing to see: one shared HTML-escaping helper instead of five copies, unused code removed (an old cache
  folder lookup, an unused storage check, leftover variables), 30 style declarations that later rules always overrode, and
  the 21 harmless macOS build warnings from the Objective-C library.
- Comments brought up to date with the code (notes on what each part does and why, added where they were missing and
  corrected where they no longer matched), and an obsolete iPhone-only style setting removed.

## [0.36.0] - 2026-12-13
> **The Sneak Preview Update:** Beta 1, the first feature-filled beta. Everything planned for InText's first public version is in: Binders and the
> Shelf, the desktop apps, Android, the web app and the self-hosted server, title pages that fix themselves, Character Cards
> and Scene Cards, and Help. From here until 1.0 the work is testing, fixes and polish. Please report anything that goes
> wrong (⋯ › Help… › Report a problem).

### Added
- Character Cards and Scene Cards (in every version, the Android app too): ⋯ beside a Binder's name in the infobar's Binder tab, or a right-click
  on it, › Create Character Cards… or Create Scene Cards…. Each makes a note for every character, or every scene, of one of
  the Binder's screenplays, in its Characters or Scenes folder. Character cards (Maya.md) list the screenplay, the first
  scene and the scenes they're in (1ˢ, 4, 7ˢ: scenes whose action names them count too, and a small S marks the ones
  where they speak), then four questions to answer (Who are they? What do they want? What's
  keeping them from getting it? What must they do to get what they want, or do they?), shown with their answers on the grid.
  More questions, on an open Character Card, adds nine more (how they see themselves and the world, how they think the world
  sees them, likes, dislikes, best friend, worst enemy, happy place, biggest fear). Scene cards (Night Shift Scene 12.md) list the heading,
  who speaks and any synopsis lines. "Only characters with proper names" leaves out descriptions like WAITRESS or COP #2,
  and every name has its own checkbox. Cards that already exist are never written over.
  Each run also keeps a list of the cards in the folder (Pilot-charcards.md, named after the Binder, or Night Shift-scncards.md, after the screenplay), which InText opens
  in the main window as a grid of index cards (landscape on wider screens, the facts beside the questions; one column on phones, where tapping a card's header folds it down to its header): each card's title, its facts and the start of what's written in it. Click a card
  to open it. Edit list shows the list as text, to reorder or remove cards. Elsewhere it's a plain Markdown list of links.
- The Android app comes with each release, signed with InText's release key (InText_<version>_droid_aarch64.apk). Check for
  updates… on Android finds a newer one and downloads it in your browser, to install over this copy. Help's full guide and
  Report a problem now open in the phone's browser.
- Character roles in the Characters tab: Main, Supporting, Guest or Extra, from the chip beside a name (or right-click › Role).
  Lead is added by itself to whoever speaks most. Roles are kept with the screenplay in its Binder, follow merges and renames,
  and appear on Character Cards, beside the name on the grid. Changing a role in the Characters tab updates the character's
  card too.
- Title page repair: a screenplay whose title page InText can't sort out (spaces before the first line, misspelled or other
  names for keys like Tittle: or Email:, "Written by" and a name under the title, blank lines in it, the script straight after it)
  opens with a panel showing the title page as it is and as it would be fixed, and what's wrong, to fix or leave.
- A "Title:" on its own in the script gets a ⚠ flag: is it the title page? Yes moves it (and the lines under it) to the title
  page; No stops asking. Notes above the title page get a ⚠ offering to fold them away: they stay at the top of the file,
  folded to one line, and don't print or export.
- A title page in the middle of the screenplay (a second episode) stays where it is, hidden behind a small marker. PDF export
  prints it as a title page of its own between page breaks; Final Draft export moves it into the title page.
### Changed
- The Binder tab lists screenplays first, in every folder, then folders, then notes (Episode 2 before Episode 10).
- Title page keys can be in any capitals: TITLE:, title: and Title: are the same.
- The left sidebar is now called the infobar.
- A Help panel (⋯ › Help…, or F1): how InText works, in four tabs: Getting started (Binders, the Shelf, saving), Writing
  (the Fountain elements, Enter and Tab, the title page, comments and notes), Tools (the infobar, right-click, find, Focus mode,
  backups, exporting) and Get help (Keyboard shortcuts, Report a problem, the full guide). It describes the version you're
  using, and shows your shortcuts as you've set them. Report a problem has moved into it.
- The start screen shows a line from a screenwriter (Billy Wilder, William Goldman, Nora Ephron, Charlie Kaufman, Andrew
  Stanton), or Ernest Hemingway on first drafts, a different one each time InText opens, in place of the explanation of Binders, which is in Help now.
- The downloads on each release say which system they're for: mac, win or linux in the file name
  (InText_0.36.0_mac_aarch64.dmg, InText_0.36.0_win_x64-setup.exe, InText_0.36.0_linux_amd64.AppImage).
### Fixed
- Android: the start screen's Check for updates button did nothing. It now looks for a new version (above).

## [0.35.0] - 2026-12-13
> **The Nickelodeon Update**

### Added
- InText as a web app you can host yourself (docs/SELF-HOSTING.md): the same editor with Binders, the Shelf, backups, pictures,
  fonts and every export, in the browser. It installs to the dock or home screen and works offline. Binders are kept in the
  browser's own storage on that device, or, in Chrome and Edge on a computer, in a real folder. Screenplays never reach the server.
- The web app's own Trash: what's removed there can be put back from ⋯ > Restore from Trash…. Nothing is deleted for good.
- Each release includes intext-web-<version>.zip, plus a Dockerfile and nginx and Caddy setups with strict security headers.
- The InText server (docs/SERVER.md): one writer's InText in Docker or Podman, with Binders kept as ordinary folders on the server
  and the same on every device. It has a password sign-in, or can leave sign-in to a reverse proxy. When the connection drops,
  writing goes on and is saved when the server is back. Comes with compose.yaml and a Podman Quadlet. It uses only Node.js's own
  standard library, runs unprivileged, keeps every path inside its data folder, and saves and removes the same safe way as the app.
- In a Safari tab, the start screen recommends installing InText, because Safari may clear a site's storage after a week without
  a visit.
### Changed
- The folder chooser (Android and the web app) keeps its buttons on one line on a phone.
### Fixed
- Clicking the InText wordmark in the header goes back to the start screen again. Since 0.32.0 it had been switched off by mistake.
- The spelling dictionary is always loaded as a file of its own. The build had been putting part of it inside the code, where
  the app's security policy can refuse to load it.

## [0.34.1] - 2026-12-13
### Changed
- Export to PDF and Email PDF are laid out like the other panels: the options down the left, the preview beside them, big
  enough to show a whole page at once. On narrow screens the options sit above the preview.
- Move to Binder… shows the other Binders on your Shelf the way the start screen does, as covers (or spines, when there are
  more than five). Choose one, then Move; double-clicking a cover is the shortcut. Choose a folder… is still there for any other folder.
  On a phone, Move takes a full row above Choose a folder… and Cancel, and a long Binder name ends in “…” rather than wrapping.
- Panels stay clear of camera cutouts and the system bars, in landscape too.
- Check for updates… lists versions from 0.33.0 on. Earlier ones can't choose a version themselves, so going back to one would
  leave you with only "update to the newest".
### Fixed
- Publishing a release no longer starts a second build of the same version (which left an extra, empty draft behind).

## [0.34.0] - 2026-12-13
> **The Super 8 Update**

### Added
- Check for updates… lists every published version, newest first and chosen by default. Pick any of them, older ones too (to go
  back if a new version misbehaves). Each one is still checked against InText's signing key before it installs.
- Phones and tablets: the Android app now builds from the same code as the desktop app (it was on its own branch). Test builds
  come from every change to the app; see ANDROID.md.
### Changed
- Narrow windows (under about 750 px wide), as on phones: the text runs edge to edge with no page edges, the draft date moves
  under the sidebar stats, scene numbers sit in front of the heading, and the title page takes half a screen instead of a whole one.
- On touch screens Enter follows the same screenplay rules as with a keyboard and mouse.
- Behind the scenes: the app's permissions are split into a desktop part and a phone part (desktop permissions are unchanged).

## [0.33.0] - 2026-12-13
> **The Multiplex Update**

### Changed
- Appearance and Export are panels now, instead of submenus inside ⋯. **Appearance** has three tabs: Theme (theme, accent color,
  and Location, which moves here from its own dialog), Page (fonts, title page, scene numbers) and View (Focus mode, full screen,
  collapse and expand all scenes). Its switches show On or Off and take effect at once, with the panel still open. **Export**
  lists every way out (PDF, email, Final Draft, Yeet Binder, Carbon Copy, copy as text), each with a line saying what it does.
- The ⋯ menu is shorter: Export… and Appearance… sit with the other screenplay actions.
- Share as InText Pack is now **Yeet Binder**, and its files end in `.yeetbin`. The inside is unchanged, and `.intextpack` files
  from earlier versions still open.
### Fixed
- Release builds: the draft release is made once, before the four platform builds start, and they all upload to it. Before,
  two builds finishing at the same moment could each make one, splitting the files between two drafts of the same name.

## [0.32.0] - 2026-12-13
> **The Safety Film Update**

### Added
- Your work survives a crash: unsaved changes are kept until the file is saved, and if InText closes before it can save, the next
  time you open that file it offers them back (or keeps them in Backups).
- Saves can't leave a half-written file: each save goes to a hidden copy first, which then replaces the file in one step.
- A save that fails (a full disk, an unplugged drive) says so once, keeps your text safe and tries again every 15 seconds. Closing
  the window while changes can't be saved asks first.
- Sync services' "conflicted copy" files are marked ! in the Binder tab and mentioned when the Binder opens.
- docs/FILE-FORMAT.md: every file InText writes, what's in it, the promise about them from 1.0 on, and how to get work back.
- Binders carry a format number. A newer InText upgrades older Binders (copying the old files aside first); an older InText asks
  before opening a newer Binder and then leaves its settings alone. Fields a newer version added are kept when styling is saved.
- Keyboard and screen-reader support: arrow keys in menus, the right-click menu from the keyboard (Menu key or Shift+F10), focus
  kept inside dialogs and handed back when they close, a keyboard-friendly sidebar (Tab to every scene, character and file;
  ←/→ between tabs; Escape closes), real tabs and menus for screen readers, messages read out as they appear, and "Reduce motion"
  turns off animations.
- ⋯ → Location…: where you are, for the Daylight theme's sunset and sunrise. Time zone (the default, as before), Automatic (your
  system's location, after asking) or Manual (type your city, state or province, and country; looked up once with Open-Meteo).
- The InText wordmark in the header goes back to the start screen.
- ⋯ → Report a problem…: a new GitHub issue with a short form, InText's version, your system and recent error messages.
- Tests of the real editor in Chrome (typing, Enter, dual dialogue, Focus mode, find and replace, exports, keyboard use) on every push.
### Changed
- The ⋯ menu is shorter: New screenplay, New note and Change Binder are gone from the app (the Binder tab has + Screenplay
  and + Note, and the wordmark goes back to the start screen). The browser version keeps New screenplay.
- Light theme: grey text and the accent colour are a little darker, to meet WCAG AA contrast (4.5:1). Custom accent colours are
  kept just as dark.

## [0.31.3] - 2026-12-13
### Changed
- Turning on Focus mode before you've clicked or typed anywhere in the file puts the caret at the end of the script's last
  line, instead of the very top.
### Fixed
- Focus mode dims dual dialogue (and pictures) like the rest of the script; they stayed fully lit before.
- The up and down arrow keys step into a dual-dialogue pair (its first line going down, its last going up) instead of jumping
  over it, and the same for a picture line.

## [0.31.2] - 2026-12-13
### Changed
- The page has no top or bottom edge any more: it runs the full height of the window, with edges only at the sides.
- Notes sit on the same page as screenplays: the same width and the same left and right margins, so switching between the two
  doesn't shift anything. When comments are showing, both shrink the same way; in narrow windows both run edge to edge.

## [0.31.1] - 2026-12-12
### Fixed
- The window opens where you left it again (same screen, position and size, maximized or full screen), after an update too. The
  part of InText that remembers it was switched on a moment after the window was made, so it never saw the window and never saved
  its place. The first launch of this version still opens in the default spot; from then on it's remembered.

## [0.31.0] - 2026-12-12
> **The Academy Ratio Update**

### Added
- Export > Export to Final Draft (FDX)…: the screenplay as a `.fdx` file for Final Draft and the apps that read it (Fade In,
  Highland, WriterDuet ...). Every screenplay element carries over, with scene numbers, dual dialogue, forced page breaks, bold /
  italic / underline and the title page. Sections, synopses, comments, boneyard text, pictures, custom fonts and text sizes stay
  behind, since Final Draft has nowhere to put them.
### Fixed
- Opening a Final Draft file: dual dialogue is read the way Final Draft stores it (it was missed before), and scene numbers and
  forced page breaks are kept.

## [0.30.0] - 2026-12-12
> **The Director's Cut Update**

### Added
- Compare with a backup… (menu): what changed between the open screenplay or note and any of its backups. Removed lines in red,
  added lines in green, the changed words marked inside an edited line, unchanged stretches folded away, and a count of lines
  added and removed. Restore this backup puts that version back (title page included), after saving what's there now as a
  backup first, so you can always come back.
- Tags in notes: `#word` with no space after the # is a tag (with the space it's still a heading). Tags are tinted in the text,
  listed with their counts at the bottom of the Outline tab, and searchable: click one there, or Ctrl/Cmd+click it in the text,
  to find it in the note. Numbers (#12), words with a # inside them, and URLs aren't tags.
### Changed
- Collapsed scenes are remembered per screenplay on this device, so a screenplay opens the way you left it.
- Releases: the four platform builds upload only their own files, and one step after them writes the update feed (latest.json),
  so builds no longer clash over it. The GitHub Actions are updated (setup-node 7, tauri-action 1, rust-cache 2.9) and pinned to
  exact commits; this also clears the "Node.js 20 is deprecated" warning.

## [0.29.0] - 2026-12-12
> **The Jump Cut Update**

### Added
- Scene numbers in the editor: Appearance > Scene numbers shows each scene heading's number in both margins, as the PDF prints
  them (a number fixed with #12A# at the end of a heading is used as is). Remembered on this device.
- Collapse and expand scenes: a ▾ beside each scene heading (it appears when you point at the heading) folds the scene down to its
  heading, with a ⋯ to click to open it again; a collapsed scene shows ▸. Also: right-click > Collapse or expand scene,
  Appearance > Collapse all scenes / Expand all scenes, and three actions in Keyboard shortcuts (no keys by default). Folding only
  hides lines on screen; the file, the PDF and the sidebar are unchanged. Comments inside a collapsed scene get no margin card
  until it's expanded. The ▾/▸ are hidden in Focus mode.

## [0.28.1] - 2026-12-12
### Added
- Custom fonts print in the PDF: each font used is embedded (TrueType, OpenType and WOFF files), and a line in a custom font is
  fitted to the space the Courier text would take, so margins, indents and page breaks stay where the format puts them. Like text
  sizes, a font counts for a line when it covers at least half of the line's text. WOFF2 fonts (what Fontsource and Google Fonts
  send) can't be embedded as they are, so InText keeps a TTF copy of them next to the font for the PDF, downloaded when the font
  is installed or, for fonts installed earlier, at the first export. A font that still can't be embedded prints in Courier, and
  the PDF dialog says which and why.
### Changed
- Text sizes print in the PDF export (and its preview): a resized line prints at its size, wraps to fit the same margins and
  takes the room it needs. A size counts for a line when it covers at least half of the line's text. The first time you change a
  size, InText warns that the PDF's page count won't be standard.
- Page count, scene lengths and running time in the sidebar always count standard pages (every line at 12 pt), whatever text
  sizes the screenplay uses, so they stay comparable with any other screenplay. When text sizes change the PDF's length, the
  stats box says "standard pages" and shows the PDF's own page count under it.
- Pictures in the PDF: checked again; JPEG goes in as it is, and PNG, GIF and WebP are converted (transparent areas become white).
### Fixed
- README: Paul's rewritten introduction is back (the 0.28.0 commit had put the old one back by mistake).

## [0.28.0] - 2026-12-12
> **The Close-Up Update**

### Added
- Text size for selected text: right-click > Text size (Smaller 75%, Small 90%, Default, Large 125%, Larger 150%, Largest 200%),
  for the selection or, with nothing selected, the line. Sizes are relative to the page, so they scale with it, and they are
  saved with the fonts in the Binder's `.binder/styles` file for the screenplay; the `.fountain` file is untouched. On screen
  only: the PDF stays standard 12 pt Courier. Larger text and Smaller text are in Keyboard shortcuts (no shortcut by default).
  Shared packs carry the sizes too, and the Binder health check validates them.

## [0.27.0] - 2026-12-12
> **The Recasting Update**

### Added
- Right-click a character's name in the Characters tab (or one of its merged spellings) for Find and replace: the search panel
  opens with the name, whole words only and any capitalization, with the replace box ready to type in. Replace all renames the
  character everywhere in the screenplay (cues, dialogue, action), and merged names follow the new spelling.
- Find and replace has a "keep capitalization" option: Replace and Replace all write the new text the way each match was
  written (ROY becomes DREW, Roy becomes Drew, roy becomes drew). It's on when you come from the Characters tab, and a checkbox
  in the panel turns it on or off for any search.

## [0.26.1] - 2026-12-12
### Changed
- With more than five things On Your Shelf, they stand spine-out: narrow spines with the name running up them, Binders in the
  accent colour. Pointing at a spine opens it out into its full cover; on a touch screen the first tap opens it out and a second
  tap opens it.
- The splash screen buttons read New Screenplay and Open Screenplay, matching Open Binder and Create Binder.
- The Outline tab (for notes) follows the note's Markdown headings as you type, sized and indented by level, without the
  emphasis markers.

## [0.26.0] - 2026-12-12
> **The One-Sheet Update**

### Added
- The title page, formatted as it prints, on a page of its own above the script: title, subtitle, credit, author and source in
  the upper middle, contact and copyright bottom left, notes and the draft date bottom right. Click it to edit the title page.
  Appearance > Title page turns it off; Focus mode hides it, and notes don't have one.
- Icons in the Binder tab: a clapperboard for screenplays, a page for notes.
### Changed
- On Your Shelf on the splash screen is a real shelf now: covers standing side by side on a grey shelf, left to right, instead of
  a list. Binders have a coloured spine with rings, loose screenplays brass brads, notes a folded corner; the full path is the
  tooltip. It scrolls sideways with a trackpad swipe, a touch swipe, the mouse wheel, or by dragging it with the mouse, and the
  empty part of the shelf is grey.
- The Binder tab's "All Binders" view is called "On Your Shelf".
- Enter makes one line break instead of two after a scene heading, a character cue (also while it's still being typed) and a
  parenthetical, and when it splits a line in two. Everywhere else it still leaves a blank line between elements.

## [0.25.0] - 2026-12-12
> **The Cue Sheet Update**

### Added
- Keyboard shortcuts… in the menu: every shortcut in one list (save, open, undo, redo, find, find next/previous, full screen,
  Focus mode, next/previous element, Enter and Shift+Enter), each one changeable. Click a shortcut and press the new keys;
  Backspace leaves it without one; a key already in use moves to the new action and the old one shows "None". Per-shortcut and
  Reset all buttons bring the defaults back. Focus mode has no shortcut by default but can be given one. Shortcuts are saved on
  this device.
- Change font… in the right-click menu ends with Fonts…, which opens the Fonts dialog.
### Changed
- Redo is Ctrl+Shift+Z (⇧⌘Z on a Mac) everywhere; Ctrl+Y no longer redoes. The right-click menu shows the current shortcuts.
### Fixed
- Updated apps show the new icon right away: the Windows installer tells Explorer that icons changed (Start menu, desktop and
  taskbar shortcuts), and on macOS the first launch of a new version refreshes Finder's and the Dock's cached icon.
- Fonts > Install from file… opens a file browser that shows only font files (TTF, OTF, WOFF, WOFF2).

## [0.24.3] - 2026-12-12
### Changed
- A comment on a line of its own no longer leaves an empty line behind when it's hidden: the line folds away with one of the
  blank lines around it, so the page reads as if the comment weren't there.
- Without room for cards (narrow windows, Focus mode), comments no longer show as text in the page: each is a small flag in the
  accent colour, and clicking it opens the comment in a card just below, to read or edit. "Add comment" opens it the same way.
- Add comment is now the first editing action in the right-click menu, on every window size, so it's never scrolled out of
  sight on a short or narrow window.
- "Binder" is capitalized throughout the app and README wherever it means InText's Binders (Open Binder, Move to Binder…, This
  Binder / All Binders ...). The `.binder` folder keeps its name.
- "Shelf" is capitalized too, as the name for all the Binders on a device: the splash screen's list is "On Your Shelf" again,
  and messages say "your Shelf".

## [0.24.2] - 2026-12-12
### Added
- Comments in the margins: Fountain notes (`[[ ]]`, not pictures) in screenplays and `<!-- -->` comments in notes appear as
  cards beside the page, level with their line, with a hairline running just under the text to the comment's spot. A comment in
  the left half of the page goes to the left margin, otherwise to the right; cards stack without overlapping. While the cards
  show, the comments are hidden in the page and edited in the cards instead (Enter or Escape to finish, Shift+Enter for a line
  break, empty a card to delete the comment); the file keeps them as ordinary notes and comments. Right-click > Add comment.
  When a screenplay has comments the page makes room for the cards on narrower windows (the text gets a little smaller, never
  under 14px). In Focus mode, or without room, there are no cards and the comments show in the text.
### Changed
- Consistent names: Fountain files are called screenplays everywhere in the app ("New screenplay", "+ Screenplay", "Remove from
  screenplay" ...), and .md and .txt files are called notes. Messages that can be about either now name the one that's open
  ("This note changed outside InText"); a loose note is labelled "Loose note", and the shelf marks loose notes as Note. The README
  follows the same naming.
- Capitalization in the interface follows one rule: sentence case for buttons, menus, headings and labels ("Open binder", "Check
  for updates", "On your shelf"), with capitals kept for names (InText, Fountain, Carbon Copy, InText Pack, Google Fonts).
  "Binder" and "Central" dictionaries are now "this binder's dictionary" and "the central dictionary".
- New app icon: a clapperboard with teal stripes, and I/E on the board with a teal slash. The installed icons (macOS, Windows,
  Linux) and the browser tab icon use it, and it still takes on your accent colour while InText runs. The small-screen header
  mark is now the icon's I/E.
- The default colour is the icon's teal (#2AA996) instead of blue: the wordmark's slash is that exact teal in both themes, and
  the accent used for text and highlights is the same teal, darker in the light theme and lighter in the dark theme so it stays
  readable. A colour picked under Accent color still overrides it everywhere, the wordmark included.
- The app icon has a dark version (ink board, white letters), used for the window, Dock and browser tab icons while InText is in
  dark mode, and it switches when the theme does.
- The page has visible edges, and the space around it is darker (10% in the light theme, 25% in the dark theme, where 10% barely
  shows), so attention narrows to the text.
- README: says that Claude wrote the README as well, and that the goal is for people to take the project over eventually.

## [0.24.1] - 2026-12-12
### Changed
- A title written over several lines (more lines under "Title:" before "Credit:") now keeps only its first line as the title;
  the other lines move to the Subtitle field, ahead of any subtitle already there. The next save writes them as "Title:" and
  "Subtitle:". On the PDF title page the subtitle prints under the title after one blank line.
- The header's title box shows the subtitle after the title, with a hyphen between: "SUNSET NIGHTS - A Comedy".
- In the title page panel, Title is now one line and Subtitle can hold several.

## [0.24.0] - 2026-12-12
> **The Script Supervisor Update**

### Added
- Scene lengths in eighths of a page in the Scenes tab ("2 3/8"), measured with the same page layout as the PDF, so they match
  the exported script. A pacing strip above the list shows every scene as a bar as tall as the scene is long; hovering a bar
  names the scene and its length, clicking it goes there.
- Estimated running time (a page a minute) in the stats box, and per `#` section in the Scenes tab: sections now appear in the
  list between their scenes, with roughly how long each one runs. A `##` part counts toward its act as well.
- Find and replace: Ctrl/Cmd+F, or Find and replace… in the menu. Match case, regular expressions and whole words; Replace and
  Replace all are one Undo step each.
- Name and place suggestions: typing a character cue suggests the names already in the script, and a scene heading suggests its
  locations, then the times of day after " - ". Tab or Enter takes a suggestion; Escape or just typing on ignores it.
  Not in notes.
- Reorder scenes by dragging them in the Scenes tab. Drop on the top half of a scene to place it before, the bottom half for
  after. The scene moves with its synopses and notes; `#` sections stay where they are. One Undo puts it back.
### Changed
- The page count in the stats box is the exact PDF page count once the Scenes tab has measured the script.

## [0.23.3] - 2026-12-12
### Security
- A font file name taken from a shared InText Pack could carry a path ("ttf/../../…") and be written outside the binder's fonts
  folder. Font file extensions are now limited to woff, woff2, ttf and otf.
- The page could write to the folder where the app keeps its own permission list and window state (on macOS and Windows that is
  the same folder as the app's settings). File access there is now limited to the central `.binder` and dictionary, and those
  two state files are explicitly off limits.
- The permission to delete files permanently is removed from the app; only the guarded move-to-Trash command remains.
- Email PDF only attaches InText's own files (the native command checks), never an arbitrary path.
- A Content Security Policy for release builds: only InText's own scripts run, and network access is limited to the font services.
### Changed
- Nothing is ever deleted for good: deleting a script or folder, removing a font, and the originals left behind by a move between
  binders all go to the Trash (macOS, Linux) or Recycle Bin (Windows), where they can be restored. Deleting asks first ("Move to
  Trash"), and so does removing a font. If the system can't take a file, it stays where it is. An emptied styling file is now
  written empty instead of removed. The native command that does this only accepts files inside a binder or InText's own folders.
- Export to PDF and Email PDF save the PDF next to the script in its binder by default ("Save to" in the dialog shows where);
  Change… picks another place, remembered for that script. Exporting again replaces that PDF. Email PDF attaches the saved file.
### Fixed
- Email PDF on Windows attaches the PDF with the new Outlook and the Mail app too: when the default email app isn't one that takes
  attachments directly (classic Outlook, Thunderbird, eM Client ...), the Windows Share panel opens with the PDF, and choosing the
  email app there starts a message with it attached. A new email plus the file shown in Explorer remains the last resort.

## [0.23.2] - 2026-12-12
### Added
- The window opens where it was last closed: same position on screen, same size, maximized or full screen (Tauri's
  window-state plugin). The place is also saved just before an update.
### Fixed
- InText reopens after an update on every platform, straight into the binder or screenplay that was open, and says which version
  it updated to. Windows now ships one installer (`-setup.exe`), which is also what updates use: the update installed the `.msi`
  before, which could leave a second copy instead of replacing and reopening the app you had.
### Changed
- Dragging to the top level of a binder is easier: while dragging in This binder, a "Drop here to move to the top level" strip
  appears under the list, and the empty space below the list counts as the top level too. Dropping on a script (in either view)
  puts the dragged item in that script's folder, which is what lights up.

## [0.23.1] - 2026-12-12
### Fixed
- Error messages and questions now always appear on top, including over the PDF dialog they come from (an Email PDF error
  was hidden behind it).
- Email PDF did nothing visible on Windows when the default email app doesn't support attachments from other apps (see below).
### Added
- The version number on the splash screen, under the binder explanation.
### Changed
- Email PDF on Windows: Simple MAPI is used only when a desktop mail app that supports it is the default, and its compose window
  is placed in front of InText. With the Mail app or the new Outlook (which don't accept attachments from other apps), a new
  email opens with the subject and note, and the PDF is shown selected in File Explorer to drag in.
- Check for Updates explains "No published release found on GitHub yet" instead of the updater's raw error when there is no
  published release to read.

## [0.23.0] - 2026-12-12
> **The Dailies Update**

### Added
- Export › Email PDF…: the Export to PDF dialog with the same options and preview, then a new message in the default email app
  with the PDF attached, the title as the subject and a one-line note. macOS uses the system's compose-email service, Windows
  Simple MAPI (Outlook, Thunderbird and other desktop mail apps), Linux `xdg-email`. If no email app can take the attachment, InText
  offers to save the PDF instead. In a browser it uses the share sheet where available, otherwise downloads the PDF and opens an
  email to attach it to.

## [0.22.0] - 2026-12-12
> **The Edge Code Update**

### Added
- A small Check for Updates button on the splash screen, under the shelf.
- An empty shelf says "Looking a little dusty... Start writing to add some binders to your shelf!" instead of showing nothing.
- The updater points at github.com/TheMoorePaul/intext, and release builds are signed.
### Fixed
- Messages and dialogs (including an update offer) now show above the splash screen instead of behind it.

## [0.21.1] - 2026-12-12
### Changed
- The license names Paul Moore as the copyright holder.
- The test screenplay is no longer part of the repository; `npm test` skips the simulation (and says so) where it isn't present.

## [0.21.0] - 2026-12-12
> **The Moviola Update**

### Added
- Drag and drop in both Binder tab views. In This binder, drag scripts and folders onto a folder or onto the binder's name (top
  level). In All binders, drag them onto any binder or any folder of any binder: between binders, scripts travel with their
  styling, pictures and fonts, folders keep their layout and the other files in them, and dropping a folder in another binder asks
  first. The drop target is outlined in the accent colour.
### Fixed
- Dragging inside the app could do nothing in the Windows desktop app, because the window claimed drag and drop for files dropped
  from outside (`dragDropEnabled` is now off).

## [0.20.0] - 2026-12-12
> **The Location Scout Update**

### Added
- At every launch InText looks for binders on this computer (every folder with a `.binder`, or an older `.intext`, in the home folder
  and iCloud Drive) in the background, and puts them on the shelf after the recently opened ones. Binders it finds become accessible
  to the app without picking them again.
- The Binder tab has a switch between **This binder** and **All binders**. All binders lists every binder on the shelf; each opens
  to show its scripts, and clicking one switches to that binder with the script open.
### Changed
- The splash screen's shelf scrolls when it is long.

## [0.19.1] - 2026-12-11
### Changed
- The sidebar's Scripts tab is now called Binder.
- README: a section on how InText is made and what it is for — built with human writers in mind, for focused, undistracted writing.

## [0.19.0] - 2026-12-11
> **The Release Print Update**

### Added
- Updates for compiled versions: a GitHub Actions release pipeline (`.github/workflows/release.yml`) that tests, builds macOS
  (Apple silicon and Intel), Windows and Linux, signs the update bundles and publishes them as a draft release with an update feed;
  and an in-app updater that checks it, shows the release notes, and installs a signed update after saving your work.
- Menu > Check for updates….
- `npm run release -- <version>` (sets the version everywhere, checks the changelog entry) and `npm run updater:setup` (feed address
  and public key).

## [0.18.0] - 2026-12-11
> **The Studio Logo Update**

### Added
- The app icon follows the accent colour while InText runs: in the browser tab, as the window icon on Windows and Linux (taskbar
  and title bar), and in the macOS Dock (a small native command, `set_dock_icon`). The accent is darkened or lightened where needed
  to stay readable on the tile. The installed icon is never changed; macOS restores its Dock icon when the app quits.
### Changed
- The icon's tile is now white, with ink letters, the slash in the brand blue and a faint edge so it stays visible on white
  backgrounds. All installed sizes and the favicon regenerated from the same drawing (`src/icon.js`).

## [0.17.2] - 2026-12-11
### Changed
- On screens 600 px wide or less, the header shows the icon's T/E instead of the full wordmark, in the theme's ink with the slash in
  the accent colour, so the centred title has room.

## [0.17.1] - 2026-12-11
### Changed
- The title box is centred in the header (on the window itself, whatever the platform's window buttons), with its text centred; the
  title page panel opens centred under it.

## [0.17.0] - 2026-12-11
> **The Invisible Cut Update**

### Changed
- The header toolbar (INT/EXT, NAME, ( ), TO:, Force, Undo) is gone. The title box now sits next to the wordmark; the menu stays on
  the right.
- The force flags moved into the editor's right-click menu: **Force element ›** lists all eleven, each with its character shown, a
  ✓ on the ones the clicked line already has, and choosing one again removes it. It acts on the line that was clicked.
### Added
- Undo and Redo in the editor's right-click menu, with their shortcuts shown.

## [0.16.0] - 2026-12-11
> **The CinemaScope Update**

### Added
- Full screen (Appearance > Full screen, F11, or Ctrl+Cmd+F on macOS; Escape leaves it). Real operating-system full screen in the
  desktop app, the Fullscreen API in a browser.
- Focus mode on desktop keeps the line being written just below the middle of the window (typewriter scrolling).
- InText's own window frame: on Windows and Linux the header is the title bar (drag to move, double-click to maximize) with square
  minimize / maximize / close buttons; on macOS the traffic lights sit over the header. A hairline frame in the theme's colours.
- Scrollbars drawn in the app's style: thin, on a clear track, the accent colour while dragging.
- Whichever way the window is closed, unsaved typing is written first.
### Changed
- The header toolbar is centred in the window.

## [0.15.2] - 2026-12-11
### Changed (performance and size; no change in behaviour)
- The screenplay and Markdown editors style only the lines on screen, so typing and moving the caret cost the same in a long script as
  in a short one. Dual-dialogue and picture positions are worked out once per edit instead of on every caret move, and the parser
  reads CodeMirror's line list directly instead of rebuilding the whole text.
- The spell checker keeps its cache while you type (it used to be cleared on every keystroke) and only caches the dictionary's
  answers.
- Page and scene counts update after a short pause in typing rather than on every key.
- The PDF writer, the importers and InText Packs (with the zip library) load on first use, keeping them out of start-up. CodeMirror
  gets its own cacheable file.
- Release builds target the actual web views (WebView2, Safari 15+), with a size-optimised Rust profile (LTO, one codegen unit,
  `opt-level = "s"`, `panic = "abort"`, stripped symbols).
### Fixed
- Underline detection no longer uses a regex lookbehind, which older macOS web views cannot parse (that would have stopped the app
  from starting there).
- Removed an unused file-listing helper.

## [0.15.1] - 2026-12-11
### Changed
- Splash buttons without ellipses: Open Binder, Create Binder, New Screenplay, Open Screenplay.
- "Font for word" / "Font for selection" / "Font for line" in the editor's right-click menu are now one entry, **Change font…**:
  it changes the highlighted selection, or the whole line when nothing is highlighted.

## [0.15.0] - 2026-12-11
> **The Overture Update**

### Added
- The splash screen loads first (`src/boot.js`) and the rest of the app loads behind it. A splash button pressed early runs once the
  app is ready, showing "Starting…" meanwhile.
- At launch, binders whose `.binder` folder is gone and screenplays that no longer exist are removed from "On Your Shelf".
- A health check of `.binder` every time a binder opens: unreadable JSON is rebuilt (dictionary words recovered), files and folders in
  the wrong form are fixed, invalid font, picture and styling entries are dropped, styling of deleted scripts is cleared. Damaged
  items are kept in `.binder/repaired`.

## [0.14.1] - 2026-12-11
### Added
- MIT license (`LICENSE`), `THIRD_PARTY_NOTICES.md`, and `scripts/licenses.mjs`, which bundles the license texts of every shipped
  JavaScript package with each build.

## [0.14.0] - 2026-12-11
> **The Saul Bass Update**

### Changed
- The header title is now a box that opens a title page panel: Title, Subtitle, Credit, Author, Source, Contact, Copyright, Notes,
  plus any other fields the file has. The Draft date stays automatic.
- Multi-line titles are kept as written (the " - " folding from 0.13.3 is undone).
- Splash buttons capitalized consistently: Open Binder…, Create Binder…, New Screenplay, Open Screenplay….
### Added
- The PDF title page prints the subtitle, every line of multi-line fields, Copyright (bottom left) and Notes (bottom right).

## [0.13.3] - 2026-12-11
### Fixed
- A title line that wasn't indented ended the title page early and showed Credit, Author and the rest in the editor.
- Combined emphasis wrappers such as `_**TITLE**_` are recognized in the header.

## [0.13.2] - 2026-12-11
### Changed
- New app icon: the T/E and slash of the wordmark on an ink tile, at every size (PNG, ICO, ICNS, favicon). `public/logo.svg` updated
  to the current wordmark.

## [0.13.1] - 2026-12-11
### Changed
- Splash buttons form a 2×2 grid aligned with the shelf list. "Shelf" renamed "On Your Shelf".

## [0.13.0] - 2026-12-11
> **The Film Can Update**

### Added
- "On Your Shelf" (formerly "Recent binders") lists binders and single screenplays.
- New Screenplay (in `Documents/InText`) and Open Screenplay… on the splash screen, for screenplays outside any binder. Their InText
  files go in a central `.binder` in the app's configuration folder.
- Move to binder…: moves a script into or between binders with its styling, pictures and fonts.

## [0.12.0] - 2026-12-11
> **The Title Card Update**

### Added
- `**bold**`, `*italic*`, `***bold italic***` and `_underline_` print in the PDF (Courier Bold / Oblique / Bold Oblique, drawn
  underline) and its preview, and are styled in the editor with the markers hidden like force flags.

## [0.11.0] - 2026-12-11
> **The Storyboard Update**

### Added
- Enter inserts two line breaks in screenplays, Shift+Enter one (keyboard and mouse devices).
- Markdown notes: `.md` and `.txt` files open in a Markdown-only variant of the editor, with a heading outline.
- Pictures in screenplays (`[[image: name]]`), centred, stored in `.binder/images`, embedded in PDFs and carried by InText Packs.
### Changed
- **Storage:** the `.intext` folder is now `.binder` (renamed automatically on open) and contains a `binder.md` explaining it.

## [0.10.1] - 2026-12-09
### Fixed
- Rust build: added `serde` and `serde_json`, which `tauri::generate_context!` needs.
- Loading of the English dictionary under Vite.
- Slow splash screen (pre-bundled dependencies, spell checker loads after start-up).
- Theme buttons wired up, with a sliding highlight; credit and author read as one sentence; Draft date box clear of the scrollbar;
  wordmark letter spacing.

## [0.10.0] - 2026-12-08
> **The Film Exchange Update**

### Added
- InText Pack (`.intextpack`) for sharing a script with its fonts, styling and dictionary words.
- Shared binders: conflict detection (keep mine / theirs / both), dictionary merging, pick-up of outside changes.
- Daylight theme and a four-button theme selector (System, Light, Dark, Daylight).
- Simulation test suite (`tests/simulate.mjs`) run against a real screenplay.
### Changed
- Editor text scales to the window like a printed page (up to 150%), full width on phones. Smoother menus and alignment fixes.
### Fixed
- Issues found by the simulation: cues with a space before `^`, title page layout and date style on save, Windows line endings, a
  slugline stranded at a page bottom, Daylight in southern time zones.

## [0.9.0] - 2026-12-08
> **The Film Library Update**

### Added
- Binders (formerly notebooks) with an `.intext` folder for InText's own files.
- Scripts tab as a file manager: folders, rename, duplicate, move (drag too), delete.
- Spell checker with Binder and Central dictionaries.
- Title and credit edited in the header; a hidden Draft date stamped on every save.
- Tab / Shift+Tab cycle a line through Scene Heading, Action, Character, Parenthetical, Dialogue.
- Custom fonts for words and lines (Fontsource, Google Fonts, or a file).
### Changed
- Wordmark rebalanced so the slash covers the T and E evenly.

## [0.8.0] - 2026-12-07
> **The Paper Print Update**

### Added
- Splash screen and folder-based notebooks, autosave, timecoded backups every 15 minutes.
- Export submenu: Carbon Copy, Export to PDF dialog with live preview and options ((CONT'D), scene numbers, breaking lines across
  pages), Copy Fountain text. Appearance submenu. A theme that follows sunrise and sunset.
### Changed
- Toolbar moved between the wordmark and the title, greyed; upright wordmark with the slash cutting the T and E; New script first
  in the menu.

## [0.7.0] - 2026-12-07
> **The Pathé Baby Update**

### Added
- Desktop app (Tauri) with native open and save.
- Credit under the title in the header; stats box (pages, scenes, writing time); Focus mode.
### Changed
- Toolbar moved from the bottom of the screen into the header; outline-only sticky notes.

## [0.6.0] - 2026-12-07
> **The Continuity Script Update**

### Added
- PDF export to standard screenplay format (US Letter, Courier 12, 1.5 in / 1 in margins, 54 lines per page); (CONT'D) toggle, off
  by default.
### Changed
- Squarer UI; scene chips styled as sticky notes; code annotated with comments.

## [0.5.0] - 2026-12-06
> **The Split Screen Update**

### Added
- Dual dialogue in two aligned columns, several pairs in a row.
- Open Final Draft, Fade In, Highland, Celtx and text files; export Fountain and PDF.
- Wordmark drawn as SVG.

## [0.4.0] - 2026-12-06
> **The Hollywoodland Update**

### Changed
- Moved to its own build (Vite) on CodeMirror 6, using only open-source libraries whose licenses permit use by AI.

## [0.3.0] - 2026-12-06
> **The Biograph Girl Update**

### Added
- Characters tab: the scenes each character appears in, and merging of differently named characters.
- Accent color with swatches and a custom hex value.
### Changed
- Renamed InText, with the INT/EXT wordmark and an I/E browser icon.

## [0.2.0] - 2026-12-06
> **The Cinématographe Update**

### Changed
- One live editor instead of separate edit and preview views, with every Fountain force flag. Force flags are hidden away from the
  current line and grey on it; no border around the page.

## [0.1.0] - 2026-12-06
> **The Roundhay Garden Update**

### Added
- First editor: Fountain screenplay editing in the browser, with a scene list, themes and minimal menus.

