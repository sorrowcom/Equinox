// Extracts only the simple-icons used by the directory into a small JSON file (keeps the bundle lean).
import * as si from "simple-icons";
import { readFileSync, writeFileSync } from "node:fs";
const src = readFileSync("web/src/lib/sites.ts", "utf8");
const keys = new Set([...src.matchAll(/"(si[A-Z][A-Za-z0-9]*)"/g)].map((m) => m[1]));
const out = {};
for (const k of [...keys].sort()) {
	if (!si[k]) throw new Error(`simple-icons has no ${k}`);
	out[k] = { title: si[k].title, hex: si[k].hex, path: si[k].path };
}
writeFileSync("web/src/data/brand-icons.json", JSON.stringify(out));
console.log(`wrote ${Object.keys(out).length} icons`);
