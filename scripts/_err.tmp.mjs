import { chromium } from "@playwright/test";
const b = await chromium.launch();
for (const [name, block, url] of [["ws blocked", true, "https://example.com"], ["private target", false, "http://10.255.255.1/"], ["healthy", false, "https://example.com"]]) {
  const p = await b.newPage();
  await p.addInitScript(() => localStorage.setItem("equinox:v1", JSON.stringify({ version: 1, state: { settings: { intro: "never", onboarded: true, introSeen: true, lastVersion: "1.0.0" } } })));
  await p.goto("http://127.0.0.1:8095"); await p.waitForTimeout(1500);
  if (block) await p.routeWebSocket(/\/wisp\//, (ws) => ws.close({ code: 1006 }));
  await p.getByPlaceholder(/Search the web/).fill(url); await p.keyboard.press("Enter");
  await p.waitForTimeout(12000);
  const alert = await p.getByRole("alert").innerText().catch(() => "(no error shown)");
  console.log(`[${name}]`, alert.replace(/\s+/g, " ").slice(0, 260));
  await p.close();
}
await b.close();
