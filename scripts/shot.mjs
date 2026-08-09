/**
 * Screenshot helper used to verify the real running app rather than assert it.
 *   node scripts/shot.mjs <url> <outfile> [width] [height] [full] [waitMs]
 * Prints any console/page errors so silent runtime failures cannot hide behind
 * a picture that happens to look fine.
 */
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";

const [url, out, w = "1440", h = "1400", full = "", wait = "1200"] = process.argv.slice(2);
if (!url || !out) {
  console.error("usage: node scripts/shot.mjs <url> <out.png> [w] [h] [full] [waitMs]");
  process.exit(1);
}

await mkdir(dirname(out), { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: Number(w), height: Number(h) },
  deviceScaleFactor: 1
});

const errors = [];
page.on("pageerror", (e) => errors.push("PAGEERROR  " + e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push("CONSOLE    " + m.text().slice(0, 300));
});
page.on("requestfailed", (r) => {
  const u = r.url();
  if (!u.startsWith("data:") && !u.includes("fonts.g")) errors.push("REQFAIL    " + u);
});

await page.goto(url, { waitUntil: "networkidle", timeout: 60000 });
await page.waitForTimeout(Number(wait));
if (full === "full") {
  // Scroll the page so IntersectionObserver-deferred art actually renders.
  await page.evaluate(async () => {
    const step = window.innerHeight * 0.8;
    for (let y = 0; y < document.body.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 90));
    }
    window.scrollTo(0, 0);
    await new Promise((r) => setTimeout(r, 400));
  });
}
await page.screenshot({ path: out, fullPage: full === "full" });
console.log(errors.length ? errors.slice(0, 25).join("\n") : "clean: no console/page errors");
await browser.close();
