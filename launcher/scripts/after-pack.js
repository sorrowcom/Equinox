// electron-builder always drops node_modules from extraResources, but the bundled server needs its
// production dependencies, so copy them in after packing (before the installer/portable targets run).
const { cpSync, existsSync } = require("node:fs");
const path = require("node:path");

exports.default = async (ctx) => {
	const resources = ctx.electronPlatformName === "darwin"
		? path.join(ctx.appOutDir, `${ctx.packager.appInfo.productFilename}.app`, "Contents", "Resources")
		: path.join(ctx.appOutDir, "resources");
	const from = path.join(__dirname, "..", "resources", "server", "node_modules");
	if (!existsSync(from)) throw new Error("resources/server/node_modules missing: run npm run prepare-server first");
	cpSync(from, path.join(resources, "server", "node_modules"), { recursive: true });
};
