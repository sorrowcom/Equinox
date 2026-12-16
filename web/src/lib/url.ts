// Turning address-bar input into a URL, and URLs into display strings.

export const HOME = "equinox://home";
export const INTERNAL = ["home", "settings", "history", "bookmarks", "help", "directory", "downloads"] as const;
export type InternalPage = (typeof INTERNAL)[number];

export const SEARCH_ENGINES = {
	duckduckgo: { name: "DuckDuckGo", url: "https://duckduckgo.com/?q=%s", suggest: true },
	brave: { name: "Brave Search", url: "https://search.brave.com/search?q=%s", suggest: true },
	bing: { name: "Bing", url: "https://www.bing.com/search?q=%s", suggest: true },
	startpage: { name: "Startpage", url: "https://www.startpage.com/do/search?q=%s", suggest: false },
	google: { name: "Google", url: "https://www.google.com/search?q=%s", suggest: true },
	wikipedia: { name: "Wikipedia", url: "https://en.wikipedia.org/w/index.php?search=%s", suggest: false },
} as const;
export type SearchEngineId = keyof typeof SEARCH_ENGINES;

const TLD_LIKE = /^[^\s/]+\.[a-z]{2,}(:\d+)?([/?#].*)?$/i;

export function internalPage(url: string): InternalPage | null {
	const m = /^equinox:\/\/([a-z]+)/i.exec(url);
	return m && (INTERNAL as readonly string[]).includes(m[1]) ? (m[1] as InternalPage) : null;
}

/** Resolves typed input to a navigable URL. Only http(s) and equinox:// are allowed. */
export function resolveInput(raw: string, engine: SearchEngineId): string {
	const input = raw.trim();
	if (!input) return HOME;
	if (internalPage(input)) return input.toLowerCase();
	if (/^https?:\/\//i.test(input)) {
		try {
			return new URL(input).href;
		} catch {
			/* fall through to search */
		}
	}
	// Bang-style engine shortcuts: "!w equinox" searches Wikipedia.
	const bang = /^!(\w+)\s+(.+)$/.exec(input);
	if (bang) {
		const map: Record<string, SearchEngineId> = { w: "wikipedia", g: "google", b: "bing", d: "duckduckgo", br: "brave", s: "startpage" };
		if (map[bang[1]]) return searchUrl(bang[2], map[bang[1]]);
	}
	if (!/\s/.test(input) && (TLD_LIKE.test(input) || /^localhost(:\d+)?/.test(input))) {
		try {
			return new URL(`https://${input}`).href;
		} catch {
			/* search */
		}
	}
	return searchUrl(input, engine);
}

export function searchUrl(q: string, engine: SearchEngineId) {
	return SEARCH_ENGINES[engine].url.replace("%s", encodeURIComponent(q));
}

export function displayUrl(url: string) {
	if (internalPage(url)) return url;
	try {
		const u = new URL(url);
		return (u.host.replace(/^www\./, "") + u.pathname.replace(/\/$/, "") + u.search + u.hash) || url;
	} catch {
		return url;
	}
}

export function hostOf(url: string) {
	try {
		return new URL(url).hostname.replace(/^www\./, "");
	} catch {
		return "";
	}
}

/** Scramjet frame URLs look like /~/sj/<ctrl>/<frame>/<encoded-url>; recover the real URL. */
export function unproxy(href: string): string {
	const m = /\/~\/[a-z]+\/[^/]+\/[^/]+\/(.+)$/.exec(href);
	if (!m) return href;
	try {
		return decodeURIComponent(m[1]);
	} catch {
		return href;
	}
}
