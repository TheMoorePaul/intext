# Hosting InText yourself (the web app)

> Want Binders kept **on your server** instead, the same on every device you sign in from? That's the server version:
> see [SERVER.md](SERVER.md). This page is the plain web app, where Binders stay in each writer's browser.

InText also runs as a web app: the same Writing Desk, with Binders, the Shelf, backups, pictures, fonts and every export, in the
browser. You can host it on your own server for yourself, a writers' room or a class. Writers then open it from your address and
can install it like an app (dock, Start menu or home screen), and it keeps working with no connection.

It's just a folder of files: no database, no accounts and no server code. **Screenplays never reach your server.** Each writer's
Binders are kept in their own browser, on their own device.

## What writers get, and what to tell them

- **Where Binders live:** in the browser's own storage for your site, on that device. They don't sync between devices or
  browsers. To move a screenplay to another device, use Yeet Binder (Export) or the other exports.
- **Real folders:** in Chrome and Edge on a computer, a Binder can also be a real folder on that computer (Open Binder › Folder
  on this computer…). The browser asks for permission again after it restarts.
- **Deleting:** removed files go to InText's own Trash (⋯ › Restore from Trash…), because a browser can't reach the system
  Trash. They're deleted for good only if someone presses Empty Trash (the red button at the bottom of the Binder tab),
  which says so and asks first.
- **Safari (Mac, iPhone, iPad):** writers should **install it**: Share › Add to Home Screen, or File › Add to Dock. In a plain
  Safari tab, Safari may clear a site's storage after seven days of browsing without a visit, and that includes Binders. An
  installed web app isn't subject to that. InText says so on its start page when it's opened in a Safari tab.
- **Storage:** InText asks the browser to keep its storage when the device runs low on space. Installed web apps are usually
  granted that.
- **Updates:** when you put a new version on the server, each writer's copy fetches it in the background and offers to start it.
  If they don't, it starts the next time they open InText. Their Binders stay as they are.
- **Not in the web app** (the installed app only): the update schedule in Settings › Updates (the web app updates itself), choosing where a PDF is saved
  (a browser downloads it), and attaching a PDF to an email on a computer (where the browser can't share files, the PDF is
  downloaded and a new email opens, ready for it to be attached).

## 1. Get the files

**From a release:** download `intext-web-<version>.zip` from [Releases](https://github.com/TheMoorePaul/intext-screentyper/releases) and unzip it. Everything inside goes
on your web server as it is.

**Or build it:** with Node.js 22, in a copy of this repository:

    npm ci
    npm run build        # the web app is in dist/

The files use relative addresses, so the app works at the root of a site (`https://intext.example.com/`) or in a sub-folder
(`https://example.com/intext/`).

## 2. Serve them over HTTPS

Browsers only let a site install and work offline (its service worker) over **HTTPS**. The exception is `localhost`, which is
fine for trying it out. Any static web server works. Ready-made setups:

### Docker or Podman (nginx)

    docker build --target web -t intext-web .          # or: podman build --target web -t intext-web .
    docker run -d --restart unless-stopped -p 8080:8080 --name intext-web intext-web

This builds InText from source and serves it on port 8080 with the headers below. Put it behind your HTTPS proxy (Caddy,
Traefik, nginx, a tunnel…). To update: `git pull`, then build and run again.

### Caddy

Caddy gets and renews the HTTPS certificate itself. Put the unzipped files in `/srv/intext`, change the address in
[`deploy/Caddyfile`](../deploy/Caddyfile), and run `caddy run --config deploy/Caddyfile`.

### nginx

Copy the `server` block from [`deploy/nginx.conf`](../deploy/nginx.conf) and [`deploy/security-headers.conf`](../deploy/security-headers.conf)
(adjust the `root` and `include` paths, and add your certificate).

### Anywhere else

Any static host can serve the files (GitHub Pages, Netlify, Cloudflare Pages, a shared web host…). Two things matter:

1. **`sw.js` and `index.html` must not be cached for long** (`Cache-Control: no-cache`), so new versions are noticed. Files in
   `assets/` have a fingerprint in their names and can be cached forever.
2. **Send the security headers** from `deploy/security-headers.conf` if your host lets you. In short, the
   `Content-Security-Policy` lets the page load only its own files. The exceptions are a few services that features ask on
   demand: Fontsource and Google Fonts (searching for and downloading fonts), jsDelivr and the GitHub API (spelling languages for
   the Global Dictionary, and the version list), Open-Meteo (place names for the Daylight theme's location) and Openverse (CC0
   background pictures). The page can never be put in a frame. The automated tests run the web app
   with exactly these headers.

## 3. Updating

Replace the files with the new version's. That's all: open copies pick it up as described above. Keep the old files until the
new ones are fully in place (unzip to a new folder and switch to it), so nobody loads half of each.

## Privacy

Your server only sends the app's files. It never receives screenplays, notes, settings or anything typed. The features that
contact other services are the same as in the installed app, and only when used: font search and download, spelling languages,
looking up a place name for Daylight, finding a background picture, the version list, and Report a problem (which opens a GitHub
page).
