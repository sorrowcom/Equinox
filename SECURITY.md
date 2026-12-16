# Security

## Reporting a vulnerability

Please use GitHub's private vulnerability reporting: **Security → Report a vulnerability** on
this repository. Don't open a public issue for security problems. Include the steps to
reproduce and the version (`/api/health` shows it).

## What Equinox protects against

The main risk for a web proxy is becoming an open relay into networks it shouldn't reach, or a
tool for abusing third parties. Each protection below has an automated test in
`tests/unit/server.test.js`:

| Threat | Protection |
| --- | --- |
| SSRF into the host's network (127.0.0.1, 10/8, 192.168/16, 169.254.169.254 cloud metadata, `::1`, `0.0.0.0`) | The Wisp relay resolves DNS once, checks the resolved IP, then connects to that IP. Private, loopback and link-local ranges are refused. |
| DNS rebinding | Same as above: the checked IP is the one connected to, so a second lookup can't change it. |
| Using the relay for SMTP, SSH or other protocols | The destination port must be in `EQUINOX_ALLOWED_PORTS` (default 80 and 443). |
| UDP tunnelling | UDP streams are disabled. |
| Other websites driving the relay from a visitor's browser | WebSocket upgrades need an `Origin` equal to the request's own host or `EQUINOX_PUBLIC_URL`. |
| Resource exhaustion | Per-IP and total socket caps, a per-socket stream cap, a per-IP HTTP rate limit, idle timeouts, and header and request timeouts. |
| Spoofed client IPs behind a reverse proxy | With `EQUINOX_TRUST_PROXY=true`, only the last `X-Forwarded-For` entry (added by your proxy) is used. |
| Admin API exposure | `/api/admin/stats` is disabled unless a token of 24+ characters is set. It takes Bearer auth only (no cookies), with constant-time comparison. |
| Serving arbitrary files from `node_modules` | Only seven named Scramjet runtime files are served, each by an explicit allow-list. |
| XSS and clickjacking of the Equinox UI | A strict Content-Security-Policy, `frame-ancestors 'self'`, `X-Content-Type-Options`, `Referrer-Policy: no-referrer`, COOP, a restrictive `Permissions-Policy`, and HSTS over HTTPS. |
| Leaking browsing history from the server | At the default `warn` log level, no request URLs or destinations are logged. Authorization and cookie headers are redacted. |

The launcher starts its server with a fresh random admin token on each run, and binds to
`127.0.0.1` unless you choose to listen on the local network.

## What Equinox does not protect against

- **It is not an anonymity tool.** Sites see the server's IP. The hosting provider can see
  connection metadata. Anyone watching the network can see that you connect to the Equinox server.
- **The server operator can see traffic.** Scramjet rewrites pages in your browser, but the relay
  carries the TLS connections to sites. A malicious operator could run modified code. Only use
  instances you trust, or run your own.
- **Proxied pages share Equinox's origin.** Scramjet isolates sites from one another as far as it
  can, but all of them run on one origin. Don't use Equinox for banking or other high-value
  accounts.
- **Private tabs** only keep history and cookies off your device. They don't hide anything from
  the server or the network.

## Dependencies

- `npm audit --omit=dev` runs in CI and fails on high-severity advisories. On 2026-12-16 it
  reported 0 vulnerabilities.
- Dependabot opens weekly update PRs for npm (app and launcher), GitHub Actions and the Docker base
  image.
- Runtime dependencies are limited to Fastify, @fastify/static, and Mercury Workshop's Scramjet,
  libcurl-transport and wisp-js.

## Supported versions

Only the latest release gets security fixes.
