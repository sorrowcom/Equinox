// Deeper checks for a few headline sites: does search return results, does video actually play.
// Results are printed and saved to test-results/compat-deep/*.json for COMPATIBILITY.md.
import { test, type Frame, type Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { skipIntro } from "./helpers";

const OUT = "compat-results/deep";
mkdirSync(OUT, { recursive: true });

async function open(page: Page, url: string): Promise<Frame> {
	await skipIntro(page);
	await page.goto("/");
	await page.getByPlaceholder("Search the web or type an address").fill(url);
	await page.keyboard.press("Enter");
	await page.waitForFunction(() => document.querySelector("iframe.eqx-frame")?.getAttribute("src")?.includes("/~/sj/"));
	const frame = (await page.locator("iframe.eqx-frame").first().elementHandle())!.contentFrame();
	const f = (await frame)!;
	await f.waitForLoadState("load", { timeout: 40_000 });
	return f;
}

function record(page: Page, id: string, ok: boolean, detail: string) {
	writeFileSync(`${OUT}/${id}.json`, JSON.stringify({ id, ok, detail, testedAt: new Date().toISOString().slice(0, 10) }));
	console.log(`${id}: ${ok ? "PASS" : "FAIL"} ${detail}`);
	return page.screenshot({ path: `${OUT}/${id}.png` });
}

const checks: [string, string, (f: Frame, p: Page) => Promise<[boolean, string]>][] = [
	["youtube-search", "https://www.youtube.com/results?search_query=nasa+earth", async (f) => {
		const n = await f.locator("ytd-video-renderer").count().catch(() => 0);
		await f.locator("ytd-video-renderer").first().waitFor({ timeout: 25_000 }).catch(() => {});
		const m = await f.locator("ytd-video-renderer").count();
		return [m > 0, `${Math.max(n, m)} video results rendered`];
	}],
	["youtube-playback", "https://www.youtube.com/watch?v=aqz-KE-bpKQ", async (f) => {
		const v = f.locator("video").first();
		await v.waitFor({ timeout: 25_000 }).catch(() => {});
		await f.evaluate(() => { const el = document.querySelector("video"); if (el) { el.muted = true; el.play().catch(() => {}); } });
		await f.waitForTimeout(12_000);
		const t = await f.evaluate(() => document.querySelector("video")?.currentTime ?? -1);
		return [t > 1, `video currentTime after 12s: ${t.toFixed(1)}s`];
	}],
	["google-search", "https://www.google.com/search?q=equinox", async (f) => {
		await f.waitForTimeout(5000);
		const text = await f.locator("body").innerText();
		if (/unusual traffic|not a robot/i.test(text)) return [false, "Google showed its 'unusual traffic' check"];
		const results = await f.locator("#search a h3").count();
		return [results > 0, `${results} result headings`];
	}],
	["duckduckgo-search", "https://duckduckgo.com/?q=equinox", async (f) => {
		await f.locator("[data-testid=result]").first().waitFor({ timeout: 20_000 }).catch(() => {});
		const n = await f.locator("[data-testid=result]").count();
		return [n > 0, `${n} results`];
	}],
	...(["https://search.brave.com/search?q=equinox+solstice", "https://www.bing.com/search?q=equinox+solstice", "https://www.startpage.com/do/search?q=equinox+solstice"].map((url) => [
		`${new URL(url).hostname.split(".").at(-2)}-search`,
		url,
		async (f: Frame): Promise<[boolean, string]> => {
			await f.waitForTimeout(8000);
			const text = await f.locator("body").innerText();
			const bot = text.match(/captcha|not a robot|unusual traffic|verify you are human|are you a bot|blocked/i);
			if (bot) return [false, `bot check ("${bot[0]}")`];
			const mentions = (text.match(/solstice/gi) || []).length;
			return [mentions >= 5, `"solstice" appears ${mentions} times in the results page`];
		},
	]) as [string, string, (f: Frame) => Promise<[boolean, string]>][]),
	["wikipedia-search", "https://en.wikipedia.org/w/index.php?search=equinox", async (f) => {
		await f.waitForTimeout(3000);
		const h = await f.locator("h1").first().innerText().catch(() => "");
		return [/equinox/i.test(h), `landed on "${h}"`];
	}],
	["twitch-playback", "https://www.twitch.tv/", async (f) => {
		await f.waitForTimeout(12_000);
		const t = await f.evaluate(() => Math.max(-1, ...[...document.querySelectorAll("video")].map((v) => v.currentTime)));
		return [t > 1, `best video currentTime: ${t.toFixed(1)}s`];
	}],
	["reddit-thread", "https://www.reddit.com/r/space/", async (f) => {
		await f.waitForTimeout(8000);
		const n = await f.locator("shreddit-post").count();
		return [n > 0, `${n} posts rendered`];
	}],
];

for (const [id, url, check] of checks) {
	test(id, async ({ page }) => {
		test.setTimeout(90_000);
		let ok = false, detail = "";
		try {
			const f = await open(page, url);
			[ok, detail] = await check(f, page);
		} catch (e) {
			detail = `error: ${String((e as Error).message).split("\n")[0].slice(0, 140)}`;
		}
		await record(page, id, ok, detail);
	});
}
