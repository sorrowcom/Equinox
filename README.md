<p align="center">
  <img src="web/public/favicon.svg" width="72" height="72" alt="" />
</p>

<h1 align="center">Equinox</h1>

<p align="center">A web proxy browser built on <a href="https://github.com/MercuryWorkshop/scramjet">Scramjet</a>. You get tabs, history and bookmarks, and every page loads through a server you run.</p>

<p align="center">
  <a href="https://github.com/sorrowcom/Equinox/actions/workflows/ci.yml"><img src="https://github.com/sorrowcom/Equinox/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="https://github.com/sorrowcom/Equinox/releases/latest"><img src="https://img.shields.io/github/v/release/sorrowcom/Equinox?color=b9bdc7&labelColor=0e0f13" alt="Latest release" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0-b9bdc7?labelColor=0e0f13" alt="License: AGPL-3.0" /></a>
</p>

![Equinox home page](docs/screenshots/home.png)

Equinox runs as a small Node server. Websites load inside the Equinox interface. Their requests
are rewritten by Scramjet in a service worker, then tunnelled over a WebSocket (Wisp) to your
server, which fetches them. This is a real proxy, not an iframe of the original site.

> **What Equinox isn't:** it does not make you anonymous. Sites see the server's IP address. The
> server's host can see connection metadata. Network administrators can see that you connect to
> the Equinox server. Private tabs only stop Equinox from saving history and cookies on your device.

## Get it

### Desktop launcher

Download from the [latest release](https://github.com/sorrowcom/Equinox/releases/latest) and
check the file against `SHA256SUMS.txt`. The launcher includes everything it needs: no Node.js
required. It starts the server, shows health, logs, CPU and memory, and opens Equinox in your
browser.

| Platform | File | Tested |
| --- | --- | --- |
| Windows x64 | `…-portable-x64.exe` (no install) or `…-setup-x64.exe` | On Windows 11: run as shipped, full end-to-end suite, install and uninstall |
| macOS (Apple silicon) | `…-macos-arm64.dmg` | Built and smoke-tested on GitHub's macOS runner; not yet run on a real Mac |
| Linux x64 | `…-linux-x86_64.AppImage` | Built and smoke-tested on GitHub's Ubuntu runner; not yet run on a desktop |

None of the builds are code-signed. On Windows, SmartScreen warns on first run (More info → Run
anyway). On macOS, right-click the app and choose Open the first time. On Linux, run
`chmod +x` on the AppImage first.

![Equinox Launcher](docs/screenshots/launcher.png)

### Docker (for hosting)

```sh
cp .env.example .env   # set EQUINOX_DOMAIN
docker compose up -d --build
```

Caddy gets an HTTPS certificate for your domain. Read [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)
first: several hosting providers forbid running proxies.

### From source

Needs Node.js 24 or newer.

```sh
npm ci
npm run build
npm start              # http://localhost:8080
```

For development, `npm run dev` runs Vite with hot reload on port 5173, plus the backend.

## Features

- **Browser shell:** tabs with drag reordering, pinning, groups, duplicate, reopen closed, tab
  search, vertical tabs and session restore. Also back/forward/reload, an address bar with
  suggestions (sites, bookmarks, history, search) and bangs (`!w`, `!g`, `!b`, `!d`, `!br`, `!s`),
  find in page, mute, zoom, fullscreen, and a collapsible toolbar.
- **Home page:** an interactive WebGL globe with the equinox terminator, quick-access shortcuts
  (folders, favourites, custom names and icons, drag to rearrange), recent and most-visited sites,
  and a site directory with compatibility labels.
- **Private tabs:** a separate proxy controller whose cookies and history are never saved.
- **Command palette** (`Ctrl K` / `⌘K`), searchable settings with import and export,
  rebindable shortcuts, bookmarks import and export (browser HTML format), history,
  onboarding, a help centre and built-in diagnostics.
- **Graphics presets:** Performance, Balanced, Quality and Custom. A recommendation is based on
  your device, and quality adapts if the frame rate drops. Reduced motion is respected throughout,
  and the cursor trail is off on touch devices.
- **Installable PWA** that works alongside Scramjet's service worker, plus a standalone window
  mode.

![Browsing Wikipedia through Equinox](docs/screenshots/browsing.png)

### Keyboard shortcuts

Browsers reserve `Ctrl T`, `Ctrl W` and `Ctrl N` for themselves, so Equinox defaults to `Alt`.
Every shortcut can be changed in Settings → Browsing.

| Action | Keys | Action | Keys |
| --- | --- | --- | --- |
| Command palette | `Ctrl K` | New tab | `Alt T` |
| Close tab | `Alt W` | Reopen closed tab | `Alt Shift T` |
| Private tab | `Alt Shift P` | Next / previous tab | `Alt →` / `Alt ←` |
| Address bar | `Alt L` | Reload | `Alt R` |
| Find in page | `Alt F` | Bookmark page | `Alt D` |
| History | `Alt Y` | Bookmarks | `Alt B` |
| Settings | `Alt ,` | Fullscreen | `Alt Enter` |

## Compatibility

All 61 directory sites were loaded through the proxy in an automated run, and every screenshot
was reviewed: **46 load, 7 load partially and 8 don't work**. YouTube search and playback, Twitch
live video, Reddit, Wikipedia and Startpage search were checked in more depth. Google, DuckDuckGo
and Brave searches hit bot checks or errors, so **Startpage is the default search engine**.
X, Threads and Instagram rendered blank.

The tests ran in a headless browser, and some sites block those specifically. Results in an
ordinary browser and from datacenter IPs have not been measured. The full table, the method and
its limits are in [COMPATIBILITY.md](COMPATIBILITY.md).

## Performance

These numbers come from Playwright and the browser's Performance APIs, not Lighthouse (Lighthouse
failed to run in the test environment). Measured on 2026-12-16 against a local production build,
with the median of three runs, home page, 1440×900, globe on Balanced:

| | First contentful paint | Search box ready | Layout shift | Globe frame rate | Transferred |
| --- | --- | --- | --- | --- | --- |
| Desktop (no throttling) | 140 ms | 161 ms | 0 | 60 fps | 1.4 MB |
| 4× CPU slowdown | 404 ms | 571 ms | 0 | 58 fps | 1.4 MB |

The 1.4 MB includes the Scramjet engine (WASM) and the libcurl transport, which are needed before
any page can load. The 3D globe is a separate lazy chunk. Every file is served pre-compressed
(Brotli and gzip). Network latency was not simulated.

## Security

The relay only connects to ports 80 and 443. It refuses private, loopback, link-local and cloud
metadata addresses *after* DNS resolution, which defeats DNS rebinding. WebSocket upgrades must
come from the app's own origin. Connections, streams and request rates are limited per IP. There
is a strict CSP, and the admin API needs a token and is off without one. At the default log level,
no browsing URLs are logged. These protections are covered by tests in `tests/unit/`. See
[SECURITY.md](SECURITY.md) for the threat model and how to report a vulnerability.

## Documentation

- [COMPATIBILITY.md](COMPATIBILITY.md): per-site results and how they were measured
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): hosting, HTTPS, configuration, provider policies
- [SECURITY.md](SECURITY.md): protections, limits, reporting
- [CHANGELOG.md](CHANGELOG.md), [ROADMAP.md](ROADMAP.md), [PROGRESS.md](PROGRESS.md), [HANDOFF.md](HANDOFF.md)

## Known limitations

- Service workers need HTTPS or `localhost`, so a plain `http://` LAN address can show the page but
  can't proxy anything.
- Site-initiated downloads, DRM video (Netflix playback), WebRTC calls and pop-up sign-in flows are
  not supported or not tested.
- The about:blank "cloaking" some proxies offer is deliberately not included. Equinox always
  identifies itself as Equinox.
- The tab audio indicator updates when a page loads, not live.

## Credits and license

Built on [Scramjet](https://github.com/MercuryWorkshop/scramjet),
[libcurl-transport](https://github.com/MercuryWorkshop/libcurl-transport) and
[wisp-js](https://github.com/MercuryWorkshop/wisp-js) by Mercury Workshop. Brand icons come from
[Simple Icons](https://simpleicons.org) (CC0), and the typeface is
[Geist](https://vercel.com/font) (OFL).

Equinox is licensed under the [GNU AGPL-3.0](LICENSE). If you run a modified version as a public
service, you must offer its source to the people who use it.
