import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
});
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto(process.argv[2] || "http://127.0.0.1:8012/old/");
if (!(await p.locator("html.compact").count()))
  await p.locator("#rail [data-ui=collapse]").click();
await p.waitForTimeout(500);
const btn = p.locator("#rail nav a").nth(1);
const rect = await btn.boundingBox();
await p.mouse.move(rect.x + rect.width - 6, rect.y + 20);
const shot = async (label) => {
  const state = await btn.evaluate((b) =>
    [...b.children].map((x) => [
      x.className,
      getComputedStyle(x).display,
      x.offsetWidth,
    ]),
  );
  console.log(label, state);
  await p.screenshot({
    path: "../evidence/before-" + label + ".png",
    clip: { x: 0, y: 0, width: 300, height: 440 },
  });
  return state;
};
await shot("idle");
await p.mouse.down();
const t = Date.now();
for (const ms of [0, 80, 160, 350, 520]) {
  await p.waitForTimeout(Math.max(0, t + ms - Date.now()));
  let state = await shot(ms);
  if (ms === 80) assert(state.some((x) => x[0] === "wave") && state[1][2] > 0);
}
await browser.close();
