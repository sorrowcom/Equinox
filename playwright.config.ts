import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.EQUINOX_TEST_PORT || 8099);

export default defineConfig({
	testDir: "tests/e2e",
	timeout: 60_000,
	retries: process.env.CI ? 1 : 0,
	reporter: [["list"]],
	use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
	webServer: {
		command: "node server/index.js",
		env: { PORT: String(PORT), HOST: "127.0.0.1", EQUINOX_LOG_LEVEL: "silent", EQUINOX_HTTP_RATE_PER_MIN: "100000" },
		url: `http://localhost:${PORT}/api/health`,
		reuseExistingServer: !process.env.CI,
	},
	projects: [
		{ name: "chromium", use: { ...devices["Desktop Chrome"] }, testIgnore: /compat|mobile/ },
		{ name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: /mobile/ },
		{ name: "compat", use: { ...devices["Desktop Chrome"] }, testMatch: /compat/ },
	],
});
