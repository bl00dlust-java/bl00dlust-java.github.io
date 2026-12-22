import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
});
const base = process.env.URL || "http://127.0.0.1:8014/beta/";
try {
  const p = await b.newPage({
    viewport: { width: 1440, height: 900 },
    colorScheme: "light",
    reducedMotion: "no-preference",
  });
  p.setDefaultTimeout(8000);
  const errors = [];
  p.on("pageerror", (err) => errors.push(err.name));
  await p.goto(base);
  await p.waitForSelector(".trail .track");
  assert.equal(await p.locator('dialog, a[href*="diagnostic"]').count(), 0);
  assert.equal(await p.locator(".rail hr ~ a").count(), 1);
  assert.equal(
    await p.locator(".rail hr ~ a").getAttribute("href"),
    "#/settings",
  );
  assert.equal(await p.locator(".finder").count(), 1);
  assert.equal(await p.locator(".track").count(), 11);
  assert.equal(await p.locator(".waypoint").count(), 12);
  assert.equal(
    await p.locator(".waypoint svg[data-variant=light]:visible").count(),
    12,
  );
  assert.equal(
    await p.locator(".waypoint svg[data-variant=dark]:visible").count(),
    0,
  );
  const pill = async (selector) => {
    const el = p.locator(selector);
    await p.mouse.move(2, 2);
    await p.waitForTimeout(590);
    const width = (await el.boundingBox()).width;
    await el.hover();
    await p.waitForTimeout(95);
    const mid = (await el.boundingBox()).width;
    assert(
      await el.evaluate((e) => e.getAnimations({ subtree: true }).length > 0),
    );
    await p.waitForTimeout(520);
    const end = (await el.boundingBox()).width;
    console.log(selector, Math.round(width), Math.round(mid), Math.round(end));
    assert(end > width + 25 && mid > width);
    assert(
      await el.evaluate((e) => {
        const text = document.createRange();
        text.selectNodeContents(e.querySelector(".reveal span").firstChild);
        return (
          e.querySelector(".mi").getBoundingClientRect().right <
          text.getBoundingClientRect().left
        );
      }),
    );
  };
  await pill("#mode");
  await p.click("#theme");
  await p.waitForTimeout(380);
  assert.equal(
    await p.locator(".waypoint svg[data-variant=dark]:visible").count(),
    12,
  );
  assert.equal(
    await p.locator(".waypoint svg[data-variant=light]:visible").count(),
    0,
  );
  await p.locator("#topic-passwords").hover();
  await p.waitForTimeout(240);
  const spin = await p
    .locator("#topic-passwords .art")
    .evaluate((el) => [
      getComputedStyle(el.querySelector("[data-variant=dark]")).rotate,
      getComputedStyle(el.querySelector(".mi")).rotate,
    ]);
  assert(!["none", "0deg"].includes(spin[0]) && spin[1] === "none");
  await p.click("#collapse");
  await pill('.rail [href="#/practice"]');
  await p.click(".finder input");
  await p.locator(".finder input").pressSequentially("фишинг", { delay: 55 });
  await p.waitForSelector("main a.box");
  assert.equal(await p.inputValue(".finder input"), "фишинг");
  assert.equal(await p.locator("input[type=search]:visible").count(), 1);
  await p.keyboard.press("Enter");
  await p.waitForSelector("main a.box:focus");
  await p.goto(base + "#/more");
  await p.waitForSelector("main a.tile:visible");
  assert.equal(
    await p
      .locator(
        'main a[href="#/settings"]:visible,main a[href="#/search"]:visible',
      )
      .count(),
    0,
  );
  await p.click("#mode");
  await p.waitForSelector("html[data-static=true]");
  await p.waitForFunction(() =>
    document
      .querySelector("footer [role=status]")
      ?.textContent.includes("Сохранено"),
  );
  await p.reload();
  await p.waitForSelector("main h1");
  assert.equal(await p.locator("html").getAttribute("data-static"), "true");
  await p.goto(base + "#/module?id=basics&tab=0");
  await p.waitForSelector("#lesson-next");
  assert.equal(await p.locator(".notes").count(), 1);
  assert.equal(await p.locator(".read .summary").count(), 0);
  await p.locator(".notes [aria-expanded]").click();
  await p.fill(".notes textarea", "test-a");
  await p.selectOption(".notes select", { index: 1 });
  await p.fill(".notes textarea", "test-b");
  await p.selectOption(".notes select", { index: 0 });
  assert.equal(await p.inputValue(".notes textarea"), "test-a");
  assert.equal(await p.evaluate(() => document.getAnimations().length), 0);
  await p.goto(base + "#/quiz?id=diagnostic");
  for (const w of [320, 390, 599, 600, 820, 1000, 1200, 1440]) {
    await p.setViewportSize({ width: w, height: 780 });
    await p.waitForSelector(".track");
    await p.waitForTimeout(120);
    const distance = await p.evaluate(() => {
      const nodes = Array.from(
        document.querySelectorAll(".waypoint .art"),
        (el) => el.getBoundingClientRect(),
      );
      const area = document.querySelector(".trail").getBoundingClientRect();
      return Math.max(
        ...Array.from(document.querySelectorAll(".track"), (path, i) =>
          Math.max(
            ...[0, 1].map((k) => {
              const pt = path.getPointAtLength(k * path.getTotalLength()),
                r = nodes[i + k];
              return Math.hypot(
                pt.x + area.x - r.x - r.width / 2,
                pt.y + area.y - r.y - r.height / 2,
              );
            }),
          ),
        ),
      );
    });
    assert(distance < 3, "end point offset " + distance + " at " + w);
  }
  assert.deepEqual(errors, []);
  console.log(
    "12 icon pairs, motion, static, notes, search, path geometry and single actions OK",
  );
} finally {
  await b.close();
}
