# Third-party notices

InText itself is MIT-licensed (see `LICENSE`). It is built from, and ships with, the open-source components below. Every one of
them allows use, modification and redistribution in an MIT-licensed app, as long as its copyright and license text travel with
the app. `npm run build` does that automatically: `scripts/licenses.mjs` collects the full license text of every JavaScript
package that ends up in the app into `public/third-party-licenses.txt`, which is bundled with it.

## Bundled into the app (JavaScript)

| Component | Used for | License | Copyright |
| --- | --- | --- | --- |
| @codemirror/state, view, commands, search, autocomplete (and their small helpers style-mod, w3c-keyname, crelt, @marijn/find-cluster-break) | the editor | MIT | Marijn Haverbeke and others |
| fflate | InText Packs, importing zipped formats | MIT | Arjun Barrett |
| nspell | spell checking | MIT | Titus Wormer |
| dictionary-en | English word list for the spell checker | MIT (package) + SCOWL word-list terms (data) | package: Titus Wormer; word lists: Kevin Atkinson, Geoff Kuenning, Princeton University (WordNet), J Ross Beresford (UKACD) and others |
| @tauri-apps/api, plugin-dialog, plugin-fs | talking to the desktop shell | MIT OR Apache-2.0 | Tauri Programme within The Commons Conservancy |
| @fontsource/courier-prime (Courier Prime font files) | the screenplay typeface | SIL Open Font License 1.1 | Copyright 2015 The Courier Prime Project Authors |

Notes on the two that aren't plain MIT:

- **Courier Prime (OFL 1.1).** Fonts under the OFL may be bundled with software under any license. Conditions: keep the OFL text with
  the font, don't sell the font on its own, and if you modify the font, don't release it under the name "Courier Prime". InText
  doesn't modify it.
- **dictionary-en word lists (SCOWL).** Free to use, copy, modify and sell for any purpose, provided the copyright notices are kept
  with every copy. They are reproduced in full from the package's `license` file in `third-party-licenses.txt`.

## Compiled into the desktop app (Rust)

tauri, tauri-build, tauri-plugin-dialog, tauri-plugin-fs, tauri-plugin-persisted-scope, tauri-plugin-updater, tauri-plugin-process,
tauri-plugin-window-state, serde, serde_json, trash (moving files to the Trash) and windows (the Windows Share panel) are all
**MIT OR Apache-2.0**, as are nearly all of the crates they pull in. To produce a full list for a release build, run
[cargo-about](https://github.com/EmbarkStudios/cargo-about) in `src-tauri` (`cargo install cargo-about`, then
`cargo about generate about.hbs > ../public/rust-licenses.html`), and ship the result next to `third-party-licenses.txt`.

## Development tools only (not shipped)

Vite (MIT) and @tauri-apps/cli (MIT OR Apache-2.0) build the app but are not part of it.

## Fonts installed by users

Fonts a user installs from Fontsource or Google Fonts are downloaded on their machine, under each font's own license, and are
never part of InText's distribution. An InText Pack refers to them by name instead of copying them, unless the user ticks the
option to include font files they installed by hand (the dialog asks them to check that the font's license allows it).

## Online services

- **Open-Meteo geocoding** (https://open-meteo.com), used only when you choose Location → Manual: the city name you type is looked
  up once to find its coordinates. Free, no account or key. Place data from GeoNames (https://www.geonames.org), CC BY 4.0.

## Not covered by any license here

The screenplay the test suite runs against (`tests/fixtures/SunsetNights.fountain`, by Paul Moore) is kept out of the repository
and is not licensed under InText's MIT license. Without it, `npm test` reports that it skipped the simulation.
