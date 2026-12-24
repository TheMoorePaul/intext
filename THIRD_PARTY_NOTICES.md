# Third-party notices

InText itself is MIT-licensed (see `LICENSE`). It is built from, and ships with, the open-source components below. Every one of
them allows use, modification and redistribution in an MIT-licensed app, as long as its copyright and license text travel with
the app. `npm run build` does that automatically: `scripts/licenses.mjs` collects the full license text of every JavaScript
package that ends up in the app into `public/third-party-licenses.txt`, which is bundled with it.

## Bundled into the app (JavaScript)

| Component | Used for | License | Copyright |
| --- | --- | --- | --- |
| @codemirror/state, view, commands, language, search, autocomplete, and @lezer/common, @lezer/highlight (and their small helpers style-mod, w3c-keyname, crelt, @marijn/find-cluster-break) | the Writing Desk (the text editor) | MIT | Marijn Haverbeke and others |
| fflate | Yeet Binders, importing zipped formats | MIT | Arjun Barrett |
| nspell | spell checking | MIT | Titus Wormer |
| dictionary-en | English word list for the spell checker | MIT (package) + SCOWL word-list terms (data) | package: Titus Wormer; word lists: Kevin Atkinson, Geoff Kuenning, Princeton University (WordNet), J Ross Beresford (UKACD) and others |
| @tauri-apps/api, plugin-dialog, plugin-fs, plugin-process, plugin-updater, plugin-window-state | talking to the desktop and phone app around it | MIT OR Apache-2.0 | Tauri Programme within The Commons Conservancy |
| @fontsource/courier-prime (Courier Prime font files) | the screenplay typeface | SIL Open Font License 1.1 | Copyright 2015 The Courier Prime Project Authors |

Notes on the two that aren't plain MIT:

- **Courier Prime (OFL 1.1).** Fonts under the OFL may be bundled with software under any license. Conditions: keep the OFL text with
  the font, don't sell the font on its own, and if you modify the font, don't release it under the name "Courier Prime". InText
  doesn't modify it.
- **dictionary-en word lists (SCOWL).** Free to use, copy, modify and sell for any purpose, provided the copyright notices are kept
  with every copy. They are reproduced in full from the package's `license` file in `third-party-licenses.txt`.

## Compiled into the desktop and Android apps (Rust)

tauri and its plugins, serde, serde_json, trash (moving files to the Trash), windows (the Windows Share panel) and objc (the macOS
Dock icon) pull in a few hundred crates. Most are MIT, Apache-2.0 or both; a few are not:

- **MPL-2.0:** cssparser, cssparser-macros, selectors, dtoa-short and option-ext (used by Tauri for its HTML handling and folder
  lookup). MPL-2.0 allows shipping them in an MIT app unmodified; it asks that recipients can find their source, so the notices
  give each one's crates.io address. InText doesn't modify them.
- **Unicode-3.0:** unicode-ident's data tables. Free to use with the notice kept.
- **ring** (Apache-2.0 and ISC, both permissive) and **r-efi** (MIT, Apache-2.0 or LGPL-2.1; used under MIT or Apache-2.0).

Nothing is copied by hand: when Tauri builds an app it runs `npm run build`, and `scripts/licenses.mjs` then also runs
`cargo metadata` for that target and adds every crate, with its license text, to the app's `third-party-licenses.txt`. A crate
that ships no license file gets the standard text of the license it declares (kept in `scripts/license-texts/`).

## Android app only (Java and Kotlin)

The Android app also contains AndroidX, the Kotlin standard library and a few Google libraries, all Apache-2.0. The same script
asks Gradle for the release build's libraries and lists them, with the Apache License text, in the Android app's notices.

You can read the full notices in the app: Help › Licenses and notices….

## Development tools only (not shipped)

Vite (MIT) and @tauri-apps/cli (MIT OR Apache-2.0) build the app but are not part of it.

## Fonts installed by users

Fonts a user installs from Fontsource or Google Fonts are downloaded on their machine, under each font's own license, and are
never part of InText's distribution. A Yeet Binder refers to them by name instead of copying them, unless the user ticks the
option to include font files they installed by hand (the dialog asks them to check that the font's license allows it).

## Online services

Each is reached only when you use the feature, and none needs an account or key. Nothing from them is bundled with the app.

- **Open-Meteo geocoding** (https://open-meteo.com), used only when you choose Location › Manual: the city name you type is looked
  up once to find its coordinates. Place data from GeoNames (https://www.geonames.org), CC BY 4.0.
- **Openverse** (https://openverse.org), used only by Settings › Theme › Background › Find a CC0 Picture…: a search for CC0
  pictures and the one you choose, both through api.openverse.org. The pictures are CC0 (marked so by the people who shared them).
- **wooorm/dictionaries** (https://github.com/wooorm/dictionaries) through npm and jsDelivr, used only by Settings › Spelling ›
  Global Dictionary: the dictionary you ask for is downloaded under its own license (shown beside it), never shipped with InText.
- **Fontsource** and **Google Fonts**: see Fonts installed by users, above.
- **GitHub**: updates, Report a problem, and the list of dictionary languages.

## Trademarks

Final Draft, Fade In, Highland, WriterDuet, Fontsource, Google Fonts and other product names mentioned in InText and its
documentation are trademarks of their owners. They're named only to say which formats and services InText works with; InText
isn't affiliated with, sponsored by or endorsed by any of them. Save the Cat! is a registered trademark of Blake Snyder
Enterprises, LLC; InText's Beat Sheet outline credits it and isn't endorsed by it.

## Not covered by any license here

The screenplay the test suite runs against (`tests/fixtures/SunsetNights.fountain`, by Paul Moore) is kept out of the repository
and is not licensed under InText's MIT license. Without it, `npm test` reports that it skipped the simulation.
