// Folds compat-results/sites/*.json into web/src/data/compat.json (keeping earlier entries for sites
// not in this run), then applies tests/compat-overrides.json: corrections made after reviewing the
// screenshots and the deep checks. Prints the result.
import { readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";

const FILE = "web/src/data/compat.json";
const dir = "compat-results/sites";
const read = (p) => JSON.parse(readFileSync(p, "utf8"));
const out = read(FILE);
if (existsSync(dir)) {
	for (const f of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
		const r = read(`${dir}/${f}`);
		out[r.id] = { status: r.status, note: r.note, testedAt: r.testedAt };
	}
}
for (const [id, o] of Object.entries(read("tests/compat-overrides.json"))) out[id] = { ...out[id], ...o };
const sorted = Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
writeFileSync(FILE, JSON.stringify(sorted, null, "\t") + "\n");
for (const [id, v] of Object.entries(sorted)) console.log(`${id.padEnd(14)} ${v.status.padEnd(8)} ${v.note}`);
const count = (s) => Object.values(sorted).filter((v) => v.status === s).length;
console.log(`\n${Object.keys(sorted).length} sites: ${count("works")} works, ${count("partial")} partial, ${count("blocked")} blocked`);

// Regenerate the results table in COMPATIBILITY.md from the same data.
const LABEL = { works: "Loads", partial: "Partial", blocked: "Doesn't work" };
const ORDER = ["works", "partial", "blocked"];
const { SITES } = await import("../web/src/lib/sites.ts").catch(() => ({ SITES: null }));
const nameOf = (id) => SITES?.find((s) => s.id === id)?.name || id;
const table = ["| Site | Label | Note |", "| --- | --- | --- |",
	...Object.entries(sorted).sort(([a, x], [b, y]) => ORDER.indexOf(x.status) - ORDER.indexOf(y.status) || nameOf(a).localeCompare(nameOf(b)))
		.map(([id, v]) => `| ${nameOf(id)} | ${LABEL[v.status] || v.status} | ${v.note.replaceAll("|", "\|")} |`)].join("\n");
const doc = readFileSync("COMPATIBILITY.md", "utf8");
const marker = "<!-- compat-table -->";
writeFileSync("COMPATIBILITY.md", doc.slice(0, doc.indexOf(marker) + marker.length) + "\n\n" + table + "\n");
