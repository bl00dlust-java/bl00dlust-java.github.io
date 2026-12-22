// Run against the built site with playwright-core available.
import { chromium, firefox, webkit } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
const base = process.env.BASE || "http://localhost:8235/";
const sizes = [
  [320, 568],
  [360, 800],
  [375, 812],
  [390, 844],
  [412, 915],
  [600, 960],
  [768, 1024],
  [820, 1180],
  [1024, 768],
  [1280, 720],
  [1366, 768],
  [1440, 900],
  [1536, 864],
  [1920, 1080],
  [2560, 1440],
];
const pages = [
  "",
  "#/course",
  "#/module?id=basics",
  "#/quiz?id=basics",
  "#/results",
  "#/certificate",
  "#/privacy",
  "#/project",
  "#/about",
  "#/faq",
  "hub.html#practice",
  "hub.html#knowledge",
  "hub.html#tools",
  "hub.html#help",
  "hub.html#news",
  "hub.html#educators",
  "bug-report.html",
  "classic.html",
  "admin/dashboard.html",
  "admin/fonts.html",
  "admin/content.html",
  "admin/simulators.html",
];
const errors = [];
for (const [name, engine] of Object.entries({ chromium, firefox, webkit })) {
  if (process.env.ENGINE && !process.env.ENGINE.includes(name)) continue;
  const b = await engine.launch({
    executablePath: process.env[name.toUpperCase()] || undefined,
  });
  try {
    const p = await b.newPage({
      reducedMotion: process.env.MOTION ? "no-preference" : "reduce",
      viewport: { width: 390, height: 844 },
    });
    p.setDefaultTimeout(6000);
    p.on("pageerror", (e) => errors.push([name, p.url(), e.message]));
    p.on("response", (r) => {
      if (r.status() >= 400) errors.push([name, r.url(), r.status()]);
    });
    const go = async (url) => {
      await p.goto(base + url);
      await p.waitForSelector("main h1");
      if (url.startsWith("hub")) await p.waitForSelector("#hub-content h1");
    };
    if (!process.env.FLOW) {
      for (const url of pages) {
        await go(url);
        await p.evaluate(() => document.fonts.ready);
        for (const [width, height] of sizes) {
          await p.setViewportSize({ width, height });
          const delta = await p.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
          );
          if (delta > 1) errors.push([name, url, width, delta]);
        }
        console.log(name, url || "home", errors.length);
      }
    }
    if (process.env.GRID) continue;
    if (!process.env.FLOW) await p.evaluate(() => localStorage.clear());
    await p.setViewportSize({ width: 390, height: 844 });
    await go("");
    await p.click(".topbar [data-ui=prefs]");
    for (const mode of ["dark", "light", "system"]) {
      await p.click("[data-mode=" + mode + "]");
      for (let i = 0; i < 6; i++) {
        await p.click('[data-color-id="' + i + '"]');
        assert.equal(await p.getAttribute("html", "data-color"), String(i));
      }
    }
    await p.keyboard.press("Escape");
    await p.reload();
    assert.equal(await p.getAttribute("html", "data-color"), "5");
    await p.click("#dock button");
    await p.waitForSelector("#more[open]");
    await p.keyboard.press("Escape");
    await p.click(".hero .button");
    await p.waitForSelector(".lesson-content");
    await p.click("[data-action=focus]");
    await p.click('[data-delta="2"]');
    await p.keyboard.press("Escape");
    for (const id of [
      "basics",
      "passwords",
      "phishing",
      "privacy",
      "devices",
      "recovery",
    ]) {
      await go("#/module?id=" + id);
      for (let i = 0; i < 3; i++) {
        await p.waitForSelector(".lesson-content");
        await p.click("[data-action=next-lesson]");
      }
      await p.waitForSelector("#quiz-submit");
      assert(await p.isDisabled("#quiz-submit"));
      for (let i = 0; i < 5; i++) {
        await p.locator("fieldset:visible label").first().click();
        if (i === 1) {
          await p.reload();
          await p.waitForSelector("fieldset:visible input:checked");
          await p.click("#prev");
          await p.click("#quiz-submit");
        }
        await p.click("#quiz-submit");
      }
      await p.click("#send");
      await p.waitForSelector(".review-item");
      await p.reload();
      await p.waitForSelector(".review-item");
      assert.equal(await p.locator(".review-item").count(), 5);
      console.log(name, id);
    }
    await go("#/results");
    assert.equal(await p.locator(".attempt-history").count(), 6);
    await go("hub.html#practice");
    const cards = p.locator(".hub-sim-card");
    assert.equal(
      await cards.count(),
      JSON.parse(fs.readFileSync("data/simulators.json")).scenarios.length,
    );
    for (const card of await cards.all()) {
      await card.locator("button").first().click();
      assert(await card.locator(".hub-feedback").textContent());
    }
    await go("hub.html#knowledge");
    await p.fill("#knowledge-search", "фишинг");
    await p.waitForSelector("#knowledge-results article");
    await p.fill("#knowledge-search", "zzzzz0000");
    assert.equal(await p.locator("#knowledge-results article").count(), 0);
    await go("hub.html#tools");
    await p.click("#generate-password");
    assert(await p.textContent("#password-output"));
    await go("admin/content.html");
    await p.click("#local-copy");
    await p.waitForSelector("#preview-list article");
    await go("admin/simulators.html");
    await p.click("#local-copy");
    await p.waitForSelector("#preview-list article");
    console.log(name, "flow OK");
  } finally {
    await b.close();
  }
}
console.log(JSON.stringify(errors));
assert.equal(errors.length, 0);
