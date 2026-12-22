import { chromium } from "playwright-core";
import { state } from "./helpers.mjs";
import assert from "node:assert/strict";
import { readFileSync as read } from "node:fs";
const base = process.env.URL || "http://127.0.0.1:8014/beta/",
  out = process.env.OUT || "../evidence";
const c = JSON.parse(read("kg/generated.json"));
const b = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
});
const p = await b.newPage({
  viewport: { width: 1280, height: 720 },
  reducedMotion: "reduce",
});
p.setDefaultTimeout(5000);
try {
  await p.goto(base + "#/lab?id=final-passwords");
  const click = (s) => p.locator(s).first().click();
  for (const [index, [n, repeat, mfa, match]] of [
    [2, 1, 0, "посторонний"],
    [1, 0, 0, "угрозой"],
    [4, 1, 1, "остановлен"],
    [3, 0, 1, "улучшить"],
    [4, 0, 0, "Подключи"],
    [4, 0, 1, "защитил"],
  ].entries()) {
    for (let i = 0; i < n; i++) await p.locator(".word").nth(i).click();
    await click("[name=reuse][value=" + !!repeat + "]");
    if (mfa) await click("#factor");
    await click("#protect");
    assert((await p.locator("dialog h2").innerText()).includes(match));
    assert.equal(await p.inputValue("#phrase"), "");
    await p.keyboard.press("Escape");
    await p.waitForFunction(() => document.activeElement.id === "exercise");
  }
  console.log("password six outcomes cleared and focus restored");
  for (const m of c.topics.filter((m) => m.id !== "passwords")) {
    await p.goto(base + "#/lab?id=" + m.scenario.id);
    for (let k = 0; k < 3; k++) {
      for (let j = 0; j < k; j++) await click("[data-option=yes]");
      await click("[data-option=no]");
      await p.waitForSelector("dialog");
      await p.keyboard.press("Escape");
    }
  }
  console.log(
    "failure outcomes",
    (await state(p)).runs.filter((r) => !r.ok).length,
  );
  for (const s of c.extras) {
    await p.goto(base + "#/lab?id=" + s.id);
    for (const o of s.nodes[0].options) {
      await click("[data-option=" + o.id + "]");
      await p.waitForSelector("dialog");
      assert.equal(
        (await p.locator("dialog h2").innerText()).includes("выполнено"),
        o.next === "pass",
      );
      await p.keyboard.press("Escape");
    }
  }
  console.log("15 legacy simulations x 3 outcomes OK");
  await p.goto(base + "#/quiz?id=diagnostic");
  await p.waitForSelector("#question");
  await p.locator("main [value=unknown]").check();
  await click("#next");
  await p.waitForFunction(() =>
    document
      .querySelector("footer [role=status]")
      .textContent.includes("Сохранено"),
  );
  await p.reload();
  await p.waitForSelector("#question");
  assert.equal((await state(p)).draft.diagnostic.step, 1);
  await click("header button");
  await p.waitForFunction(() => document.documentElement.lang === "en");
  assert.match(await p.innerText("#question"), /Question 2/);
  await click("header button");
  await p.goto(base + "#/module?id=mobile&tab=2");
  await p.waitForSelector("#lesson-next");
  await p.emulateMedia({ colorScheme: "dark" });
  await p.waitForFunction(
    () => document.documentElement.dataset.theme === "dark",
  );
  await p.goBack();
  await p.waitForSelector("#question");
  await p.goForward();
  await p.waitForSelector("#lesson-next");
  console.log("diagnostic resume, locale, system theme, back/forward OK");
  for (const url of [
    "classic.html#/module?id=basics",
    "hub.html#practice",
    "bug-report.html",
    "admin/",
    "admin/content.html",
    "admin/fonts.html",
    "admin/simulators.html",
    "admin/dashboard.html",
    "admin-dashboard.html",
    "#/certificate",
    "#/privacy",
    "#/about",
    "#/project",
    "#/faq",
    "#/news",
    "#/educators",
    "#/notes",
    "#/tools",
    "#/unknown",
  ]) {
    await p.goto(base + url);
    await p.waitForSelector("main h1, main .box");
    await p.evaluate(() => document.fonts.ready);
    assert(!(await p.innerText("main")).includes("Не удалось открыть"));
  }
  console.log("legacy routes and unknown route OK");
  await p.goto(base);
  await p
    .waitForSelector("#skip")
    .then(() => click("#skip"))
    .catch(() => {});
  await p.setViewportSize({ width: 640, height: 360 });
  await p.evaluate(() => (document.documentElement.style.zoom = "2"));
  await p.screenshot({ path: out + "/zoom.png" });
  assert(
    await p.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth + 1,
    ),
  );
  console.log(
    "CSS zoom 200% at 640px scroll/client",
    await p.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.clientWidth,
    ]),
  );
} finally {
  await b.close();
}
