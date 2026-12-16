# Changelog

## 1.0.0 (2026-12-16)

First release.

### Proxy and server
- Scramjet 2.1 proxy engine with the libcurl transport over a Wisp WebSocket relay (wisp-js).
- Fastify server that serves the app, a pinned and allow-listed Scramjet runtime, and APIs for
  health, status and search suggestions, plus an admin stats API behind a token.
- Relay restricted to ports 80 and 443, with private and loopback addresses blocked after DNS
  resolution. Per-IP limits, Origin checks, a strict CSP and security headers.
- All assets pre-compressed with Brotli and gzip at build time.

### Browser
- Tabs: drag, pin, groups, duplicate, reopen closed, search, vertical layout, session restore.
- Address bar with suggestions and bangs, find in page, mute, zoom, fullscreen, bookmarks bar.
- Private tabs on a separate controller whose cookies and history are not saved.
- History, bookmarks (import and export as HTML or JSON), a site directory with tested
  compatibility labels, a help centre and diagnostics.
- Command palette, searchable settings with import and export, rebindable shortcuts.
- Startpage is the default search engine. It returned results through the proxy in testing, while
  Google, DuckDuckGo and Brave did not.

### Design
- Eclipse identity, Geist typeface, and four themes.
- An interactive WebGL globe with a terminator line, an animated wordmark, and an optional
  skippable intro.
- Graphics presets with a device-based recommendation and adaptive quality. Reduced motion is
  respected.

### Launcher
- Electron desktop app that runs the server on its bundled Node. It provides start, stop and
  restart, crash recovery, health, CPU, memory and connection stats, logs, settings, a tray icon
  and an update check.
- Windows x64 portable exe and NSIS installer; macOS arm64 dmg and Linux x64 AppImage (smoke-tested
  on CI runners).

### Deployment
- Docker image (non-root, read-only filesystem compatible) and Compose with Caddy for automatic
  HTTPS.
- CI: typecheck, build, unit and end-to-end tests on Node 24 and 26, dependency audit, and a Docker
  smoke test.
