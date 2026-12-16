// After `vite build`: copy the Scramjet runtime files the server is allowed to serve into
// dist/runtime/, then write .br and .gz copies of every compressible file so the server can send
// them pre-compressed (the libcurl transport alone is ~2 MB raw, ~0.5 MB brotli).
import { brotliCompressSync, gzipSync, constants } from "node:zlib";
import { cpSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const distOf = (name) => dirname(fileURLToPath(import.meta.resolve(name)));

// Must match the allow-lists in server/index.js.
export const RUNTIME = {
	scram: ["@mercuryworkshop/scramjet", ["scramjet.js", "scramjet.wasm"]],
	controller: ["@mercuryworkshop/scramjet-controller", ["controller.api.js", "controller.inject.js", "controller.sw.js"]],
	scramutils: ["@mercuryworkshop/scramjet-utils", ["scramjet-utils.js"]],
	libcurl: ["@mercuryworkshop/libcurl-transport", ["index.js"]],
};
for (const [dir, [pkg, files]] of Object.entries(RUNTIME)) {
	mkdirSync(join(dist, "runtime", dir), { recursive: true });
	for (const f of files) cpSync(join(distOf(pkg), f), join(dist, "runtime", dir, f));
}

const COMPRESSIBLE = /\.(js|mjs|css|html|svg|json|wasm|webmanifest|txt)$/;
let raw = 0, br = 0;
const walk = (d) => {
	for (const name of readdirSync(d)) {
		const p = join(d, name);
		if (statSync(p).isDirectory()) walk(p);
		else if (COMPRESSIBLE.test(name) && statSync(p).size > 1024) {
			const buf = readFileSync(p);
			const b = brotliCompressSync(buf, { params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_SIZE_HINT]: buf.length } });
			writeFileSync(p + ".br", b);
			writeFileSync(p + ".gz", gzipSync(buf, { level: 9 }));
			raw += buf.length;
			br += b.length;
		}
	}
};
walk(dist);
console.log(`postbuild: runtime copied; precompressed ${(raw / 1048576).toFixed(1)} MB -> ${(br / 1048576).toFixed(1)} MB brotli`);
