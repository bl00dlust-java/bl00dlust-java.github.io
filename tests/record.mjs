import { chromium } from "playwright-core";
const b = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
});
const p = await b.newPage({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir: "../videos", size: { width: 1280, height: 720 } },
});
try {
  await p.goto(process.env.URL || "http://127.0.0.1:8014/beta/");
  await p.waitForSelector("#begin");
  await p.click("#collapse");
  for (let i = 0; i < 20; i++) {
    const a = p.locator(".rail nav a").nth(i % 5);
    const r = await a.boundingBox();
    await p.mouse.click(
      r.x + (i % 2 ? r.width - 4 : r.width / 2),
      r.y + r.height / 2,
    );
    await p.waitForTimeout(100);
  }
  await p.locator(".rail nav a").first().click();
  await p.click("#appearance");
  await p.check("[value=lite]");
  await p.click("[data-theme-choice=dark]");
  await p.keyboard.press("Escape");
  await p.waitForTimeout(700);
  await p.close();
  await p.video().saveAs("../evidence/menu.webm");
} finally {
  await b.close();
}
