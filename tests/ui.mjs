import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
const b = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
});
const base = process.env.URL || "http://127.0.0.1:8014/beta/",
  out = process.env.OUT || "../evidence";
mkdirSync(out + "/themes", { recursive: true });
const p = await b.newPage({
  viewport: { width: 1440, height: 900 },
  hasTouch: true,
});
p.setDefaultTimeout(5500);
const shot = (f) =>
  p.screenshot({ path: out + "/" + f + ".png", animations: "disabled" });
const saved = () =>
  p.waitForFunction(() =>
    document
      .querySelector("footer [role=status]")
      ?.textContent.includes("Сохранено"),
  );
try {
  await p.goto(base + "#/quiz?id=devices");
  await p.waitForSelector("#question");
  assert(!(await p.locator("dialog").count()));
  console.log("UI-04 direct test clean");
  await p.locator("main input").first().check();
  await saved();
  await p.goto(base);
  await p.waitForSelector("#begin");
  await saved();
  await p.waitForTimeout(150);
  assert.equal(await p.locator("dialog").count(), 0);
  await p.reload();
  await p.waitForSelector(".map");
  assert(!(await p.locator("dialog").count()));
  console.log("UI-03 no prompt on home or reload OK");
  await p.goto(base + "#/quiz?id=devices");
  await p.waitForSelector("#question");
  await p.locator("main input:checked").focus();
  await p.emulateMedia({ colorScheme: "dark" });
  await p.waitForFunction(
    () => document.documentElement.dataset.theme === "dark",
  );
  assert(
    await p
      .locator("main input:checked")
      .evaluate((el) => document.activeElement === el),
  );
  await p.click("#appearance");
  await p.check("input[value=lite]");
  await p.keyboard.press("Escape");
  assert.equal(await p.locator("main input:checked").count(), 1);
  assert.equal(await p.evaluate(() => document.getAnimations().length), 0);
  console.log("UI-02/05 checked, focus on OS theme, lite mode no animations");
  await p.goto(base);
  await p.click("#collapse");
  await saved();
  const labels = () =>
    p
      .locator(".rail .nav .label")
      .evaluateAll((els) =>
        els.every(
          (x) =>
            x.getClientRects().length === 0 &&
            getComputedStyle(x).display === "none",
        ),
      );
  const links = p.locator(".rail nav a");
  const left = await p
    .locator("main")
    .evaluate((m) => m.getBoundingClientRect().x);
  for (const mode of ["mouse", "touch", "keyboard"]) {
    for (let i = 0; i < 20; i++) {
      const a = links.nth(i % 5),
        box = await a.boundingBox();
      const x = box.x + (i % 2 ? box.width - 3 : box.width / 2),
        y = box.y + box.height / 2;
      if (mode === "mouse") await p.mouse.click(x, y);
      if (mode === "touch") await p.touchscreen.tap(x, y);
      if (mode === "keyboard") {
        await a.focus();
        await p.keyboard.press("Enter");
      }
      assert(await labels());
      assert.equal(
        await p.locator("main").evaluate((m) => m.getBoundingClientRect().x),
        left,
      );
    }
    console.log(
      "UI-01",
      mode,
      "20 icon/edge/activation labels hidden, layout stable",
    );
  }
  await p.goto(base);
  await p.click("#appearance");
  await p.check("input[value=standard]");
  await p.keyboard.press("Escape");
  await p.emulateMedia({ colorScheme: "light" });
  const box = await links.nth(1).boundingBox();
  await p.mouse.move(box.x + box.width - 5, box.y + 24);
  await p.mouse.down();
  const since = Date.now();
  for (const ms of [0, 80, 160, 350]) {
    await p.waitForTimeout(Math.max(0, since + ms - Date.now()));
    const actual = Date.now() - since;
    await p.screenshot({
      path: out + "/after-" + ms + ".png",
      clip: { x: 0, y: 0, width: 300, height: 440 },
    });
    assert(await labels());
    console.log("UI-01 frame", ms, actual);
  }
  await p.mouse.up();
  await p.goto(base);
  await p.click("#collapse");
  for (let color = 0; color < 6; color++)
    for (const theme of ["light", "dark"])
      for (const motion of ["standard", "lite"]) {
        await p.click("#appearance");
        await p.click('button[data-color="' + color + '"]');
        await p.click("[data-theme-choice=" + theme + "]");
        await p.check("[name=motion][value=" + motion + "]");
        await p.keyboard.press("Escape");
        await saved();
        assert.equal(
          await p.locator("html").getAttribute("data-static"),
          String(motion === "lite"),
        );
        await shot("themes/" + color + "-" + theme + "-" + motion);
        if (color === 2 && motion === "lite") await shot(theme);
      }
  console.log("24 theme pairs; static preference reflected");
  await p.setViewportSize({ width: 390, height: 844 });
  await shot("phone-dark");
  await p.click("#theme");
  await shot("phone-light");
  await p.goto(base + "#/lab?id=final-passwords");
  await p.waitForSelector("#phrase");
  await shot("password");
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.click("#appearance");
  await p.check("[value=standard]");
  await p.keyboard.press("Escape");
  assert.equal(await p.locator("html").getAttribute("data-static"), "true");
  const fresh = await b.newPage({ reducedMotion: "reduce" });
  await fresh.goto(base);
  await fresh.waitForSelector("#begin");
  assert.equal(await fresh.locator("html").getAttribute("data-static"), "true");
  assert.equal(await fresh.evaluate(() => document.getAnimations().length), 0);
  await fresh.click("#begin");
  await fresh.waitForSelector("#lesson-next");
  await fresh.goBack();
  await fresh.reload();
  await fresh.waitForSelector(".map");
  assert(!(await fresh.locator("dialog").count()));
  console.log("OS reduced motion / browser back OK");
} finally {
  await b.close();
}
