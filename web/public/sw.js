// Equinox service worker. One worker does both jobs so they never compete for scope:
//  1. Scramjet: proxied requests (under the controller's prefix) are routed through the proxy.
//  2. PWA: the Equinox shell is cached so the app opens instantly and offline.
importScripts("/controller/controller.sw.js");

const SHELL_CACHE = "equinox-shell-v1";
const SHELL = ["/", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png", "/favicon.svg"];

self.addEventListener("install", (event) => {
	event.waitUntil(
		caches
			.open(SHELL_CACHE)
			.then((c) => c.addAll(SHELL))
			.catch(() => {})
			.then(() => self.skipWaiting()),
	);
});

self.addEventListener("activate", (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) => Promise.all(keys.filter((k) => k.startsWith("equinox-shell-") && k !== SHELL_CACHE).map((k) => caches.delete(k))))
			.then(() => self.clients.claim()),
	);
});

const NEVER_CACHE = /^\/(api|wisp)\//;

async function shell(event) {
	const req = event.request;
	const url = new URL(req.url);
	// Hashed build assets: cache-first (they are immutable).
	if (url.pathname.startsWith("/assets/")) {
		const hit = await caches.match(req);
		if (hit) return hit;
		const res = await fetch(req);
		if (res.ok) caches.open(SHELL_CACHE).then((c) => c.put(req, res.clone()));
		return res;
	}
	// App navigations: network-first, fall back to the cached shell when offline.
	if (req.mode === "navigate") {
		try {
			const res = await fetch(req);
			if (res.ok) caches.open(SHELL_CACHE).then((c) => c.put("/", res.clone()));
			return res;
		} catch {
			return (await caches.match("/")) || Response.error();
		}
	}
	return fetch(req);
}

self.addEventListener("fetch", (event) => {
	if ($scramjetController.shouldRoute(event)) {
		event.respondWith($scramjetController.route(event));
		return;
	}
	const url = new URL(event.request.url);
	if (event.request.method !== "GET" || url.origin !== self.location.origin || NEVER_CACHE.test(url.pathname)) return;
	event.respondWith(shell(event));
});

self.addEventListener("message", (event) => {
	if (event.data && event.data.type === "equinox:skip-waiting") self.skipWaiting();
});
