# Progress

The status of each part of the 1.0 brief. **Verified** means it was exercised by an automated
test or an observed run on 2026-12-16. **Built, not verified** means the code exists but nobody
has run it end to end.

| Area | Status | Evidence |
| --- | --- | --- |
| Scramjet proxy through Wisp relay | Verified | e2e test checks frames load via `/~/sj/`; 46 of 61 sites load (COMPATIBILITY.md) |
| Video through the proxy | Verified (YouTube, Twitch) | `compat-deep.spec.ts`: 12 s of YouTube playback, Twitch live player |
| Relay SSRF, port and origin protections | Verified | 12 unit tests against a real server |
| Tabs, private tabs, session restore, bookmarks, settings persistence, palette | Verified | `tests/e2e/app.spec.ts` (10 tests) |
| Mobile layout | Verified (Pixel 7 emulation) | `tests/e2e/mobile.spec.ts`: no horizontal overflow, proxied page loads |
| Performance | Measured | README performance table (Playwright, not Lighthouse) |
| Windows launcher: portable exe | Verified | Launched as shipped; e2e proxy tests passed against its server |
| Windows launcher: installer | Verified | Silent install, smoke test of the installed app, clean uninstall |
| Launcher controls and crash recovery | Verified | `launcher/test/smoke.mjs` on dev, unpacked, and installed builds |
| macOS (arm64) and Linux launcher | Verified in CI only | `launcher.yml`: packaged app passed `smoke.mjs` on GitHub's macOS and Ubuntu (xvfb) runners; not run on a real machine |
| Docker image | Verified in CI | CI builds it, runs it read-only with no capabilities, checks health, headers, app shell and non-root user. Not run locally (no Docker here) |
| CI | Verified | All jobs green: Node 24, Node 26, dependency audit, Docker |
| Compose + Caddy HTTPS | Built, not verified | Needs a server and domain |
| Public deployment | Not done | No hosting account or domain was provided |
| PWA install | Built, not verified | Manifest and service worker present; install prompt not exercised in tests |
| Lighthouse | Not run | Lighthouse could not launch Chrome in this environment |
| Real-browser compatibility | Not measured | All site tests used headless Chromium |
