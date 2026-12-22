import { chromium, firefox, webkit } from "playwright-core";
import {
  readFileSync as read,
  mkdirSync,
  writeFileSync as write,
} from "node:fs";
import assert from "node:assert/strict";
const base = process.env.URL || "http://127.0.0.1:8014/beta/",
  folder = process.env.OUT || "../evidence";
mkdirSync(folder, { recursive: true });
const sizes = [
  [320, 568],
  [360, 800],
  [375, 812],
  [390, 844],
  [412, 915],
  [599, 800],
  [600, 960],
  [768, 1024],
  [820, 1180],
  [1024, 768],
  [1199, 800],
  [1200, 800],
  [1280, 720],
  [1366, 768],
  [1440, 900],
  [1536, 864],
  [1920, 1080],
  [2560, 1440],
  [844, 390],
];
for (const engine of [chromium, firefox, webkit]) {
  const name = engine.name(),
    exe =
      engine === chromium
        ? process.env.CHROME || "/usr/bin/chromium"
        : engine === webkit
          ? process.env.WEBKIT
          : undefined;
  const b = await engine.launch({ executablePath: exe });
  try {
    const p = await b.newPage({
      viewport: { width: 1440, height: 900 },
      colorScheme: "light",
    });
    const issues = [];
    p.setDefaultTimeout(5200);
    p.on("pageerror", (e) => issues.push(e.name));
    await p.goto(base);
    await p.waitForSelector("#begin");
    await p.evaluate(() => document.fonts.ready);
    const shot = async (suffix) =>
      p.screenshot({
        path: folder + "/" + name + "-" + suffix + ".png",
        animations: "disabled",
      });
    if (name === "chromium") await shot("first");
    assert.equal(await p.locator("dialog[open]").count(), 0);
    await p.reload();
    await p.waitForSelector("#topic-mobile");
    assert.equal(await p.locator("dialog[open]").count(), 0);
    for (const [width, height] of sizes) {
      await p.setViewportSize({ width, height });
      await p.evaluate(
        () =>
          new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(r)),
          ),
      );
      const state = await p.evaluate(() => [
        document.documentElement.scrollWidth,
        document.documentElement.clientWidth,
        getComputedStyle(document.querySelector(".dock")).display,
        getComputedStyle(document.querySelector(".rail .label")).display,
      ]);
      if (
        state[0] > state[1] + 1 ||
        state[2] !== (width < 600 ? "flex" : "none") ||
        (width >= 600 && width < 1200 && state[3] !== "none")
      )
        issues.push([width, state]);
      if (
        [390, 1440].includes(width) ||
        (name === "chromium" && [320, 600, 1199, 1200].includes(width))
      )
        await shot(width);
    }
    console.log(
      name,
      b.version(),
      sizes.length,
      "sizes",
      JSON.stringify(issues),
    );
    assert.deepEqual(issues, []);
    await p.setViewportSize({ width: 390, height: 844 });
    await p.click("#topic-mobile");
    await p.locator("dialog #start-topic").click();
    await p.waitForSelector("#lesson-next");
    await p.goto(base + "#/quiz?id=basics");
    await p.waitForSelector("#question");
    await p.locator("main input").first().check();
    await p.waitForFunction(() =>
      document
        .querySelector("footer [role=status]")
        .textContent.includes("Сохранено"),
    );
    await p.reload();
    await p.waitForSelector("#question");
    assert.equal(await p.locator("main input:checked").count(), 1);
    console.log(name, "mobile panel / direct quiz / resume OK");
  } catch (e) {
    console.log(name, String(e).slice(0, 500));
    process.exitCode = 1;
  } finally {
    await b.close();
  }
}
