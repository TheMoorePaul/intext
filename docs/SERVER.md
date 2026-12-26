# The InText server (Docker or Podman)

One writer's InText, hosted on your own server, with **Binders kept on the server**. It's the same app as the desktop version.
Sign in from any browser (computer, phone, tablet) and you see the same Binders, screenplays and notes. They're ordinary
folders and `.fountain`, `.md` and `.txt` files in a volume you can back up, open or sync like any other.

(For a web app where each writer's Binders stay in their own browser, with nothing kept on the server, see
[SELF-HOSTING.md](SELF-HOSTING.md).)

## What you get

- **The whole app**: Binders, the Shelf, backups every 30 minutes (or as set in Settings › Saving), pictures, fonts, every export, Yeet Binder.
- **The same Binders everywhere** you sign in.
- **Keep writing when the connection drops.** InText holds on to your changes in the browser and saves them as soon as the
  server answers again. This works even if you reload the page or the server restarts meanwhile: when you open the screenplay,
  InText offers the unsaved changes back. If the file changed elsewhere in the meantime (another device), it asks which to
  keep, and keeping both is one of the choices.
- **Install it** from the browser's menu to have it in your dock or on your home screen.
- **Safe saving, nothing lost**: every save is written to a hidden `.Name.saving` file and then swapped in, so a crash never
  leaves a half-written screenplay. Removing a file moves it to the Trash (`.intext-trash` in the volume). ⋯ › Restore from
  Trash… puts it back. Nothing is deleted for good unless you press Empty Trash (the red button at the bottom of the Binder
  tab), which asks first.

## Run it

You need Docker (with Compose) or Podman, and a copy of this repository.

### Docker Compose or Podman Compose

1. Next to `compose.yaml`, make a file named `.env` with a long password:

       INTEXT_PASSWORD=a long password nobody will guess

2. Start it:

       docker compose up -d          # or: podman compose up -d   (or podman-compose up -d)

3. Put it behind HTTPS (below), open it and sign in.

### Podman as a systemd service (Quadlet)

[`deploy/intext.container`](../deploy/intext.container) runs it as a systemd service, rootless or rootful, with the password
kept in a Podman secret. The steps are at the top of that file.

### Plain `docker run` / `podman run`

    docker build -t intext .                         # podman build --format docker -t intext .
    docker run -d --name intext --restart unless-stopped \
      -p 127.0.0.1:8080:8080 -e INTEXT_PASSWORD='a long password' -v intext-data:/data intext

### Without a container

The server is a single Node script that uses only Node's standard library, so you can also run it straight from a copy of this
repository with Node 22 (what the container uses):

    npm ci && npm run build                          # builds the web app into dist/
    INTEXT_PASSWORD='a long password' INTEXT_DATA=./intext-data npm run server

It listens on port 8080 (`PORT` changes it) and serves the web app from `dist/` (`INTEXT_APP` points it somewhere else). Keep
`INTEXT_DATA` somewhere you back up: without it the server uses `/data`. Everything else on this page applies the same way.

## HTTPS

Serve it over HTTPS. The password and your screenplays travel between the browser and the server, and browsers only let a
site install and work offline over HTTPS. The container listens on plain HTTP on port 8080 (published only to the machine
itself in the examples), for your reverse proxy to reach. With Caddy, for example:

    intext.example.com {
        reverse_proxy 127.0.0.1:8080
    }

Run it at the root of its own address (`https://intext.example.com/`), not in a sub-folder.

## Settings

| Setting | What it does |
| --- | --- |
| `INTEXT_PASSWORD` | The password for InText's own sign-in page (at least 8 characters). Changing it signs out every browser. |
| `INTEXT_PASSWORD_FILE` | Read the password from a file instead (Docker or Podman secrets). |
| `INTEXT_AUTH=proxy` | Let your reverse proxy sign you in (Authelia, Authentik, Cloudflare Access, Tailscale, an nginx password…). InText then has no sign-in page of its own. Make sure **only the proxy** can reach port 8080: anyone who reaches it directly gets in. |
| `INTEXT_PROXY_HEADER` | With `INTEXT_AUTH=proxy`: refuse any request that doesn't carry this header (for example `Remote-User`), which your proxy sets for people it has signed in. A request that skips the proxy then doesn't get in. |
| `PORT` | The port inside the container (8080). |
| `INTEXT_DATA` | Where Binders are kept inside the container (`/data`, the volume). |
| `INTEXT_APP` | Without a container only: where the built web app is (`dist/` in this repository, the default). |

## Your files

Binders are folders at the top of the volume (`/data` in the container), and new loose screenplays go in `Documents/InText`.
Two folders there are InText's own: `.intext-trash` (the Trash) and `.intext-server` (the key that signs sign-in cookies; it
is never served). To see the files: `docker run --rm -v intext-data:/data alpine ls -la /data`, or use a bind mount instead of the
volume (below).

A folder with more than 20,000 screenplays and notes, or 5,000 folders, is listed only that far (InText asks whether it's the
folder you meant), and folders like `node_modules` aren't looked into.

**Back up the volume** like any other. Because the files are plain text, a copy of the folder is a complete backup.

**A folder on the host instead of a volume**: replace `intext-data:/data` with a path, for example `./binders:/data`. The server
runs as the image's unprivileged `node` user (uid 1000), so that folder must be writable by uid 1000:

- Docker: `mkdir binders && sudo chown 1000:1000 binders`
- rootless Podman: `podman unshare chown 1000:1000 binders`
- SELinux hosts (Fedora, RHEL…): add `:Z` to the mount (`./binders:/data:Z`).

## Updating

    git pull
    docker compose up -d --build          # or: podman compose up -d --build

Your Binders are in the volume, so they stay as they are. Open browsers notice the new version and offer to start it.

## Security, in short

- **Sign-in**: one password, compared in constant time. Every wrong attempt waits a second, and after 10 wrong attempts in 10
  minutes all sign-ins pause for a while. Sessions are signed cookies (HttpOnly, SameSite=Strict, Secure over HTTPS) that last 30
  days and renew while you use InText. Changing the password ends every session.
- **Files**: the file API only reaches the data folder. `..`, absolute paths and symbolic links that lead out are refused, and
  so is the server's own key folder. Each request must carry a header only InText's own page sends, so a link or form on
  another site can't change your files.
- **The page**: the same strict security headers as the static web app (`deploy/security-headers.conf`). It loads only its own
  files, plus the services features ask on demand (fonts, spelling languages, place names, CC0 background
  pictures and the version list). It never runs in a frame.
- **The container** runs as an unprivileged user and uses nothing beyond Node.js's own standard library. It makes no outgoing
  connections of its own. The services above are contacted by the browser, and only when a feature uses them.
