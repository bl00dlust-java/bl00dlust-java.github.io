import assert from "node:assert/strict";
import { chromium, firefox, webkit } from "playwright-core";
import { state } from "./helpers.mjs";

const base = process.env.URL || "http://127.0.0.1:8014/beta/";
const engines = [
  [chromium, process.env.CHROME || "/usr/bin/chromium"],
  [firefox, undefined],
  [webkit, process.env.WEBKIT],
];

for (const [engine, executablePath] of engines) {
  const b = await engine.launch({ executablePath });
  try {
    const p = await b.newPage({ reducedMotion: "reduce", hasTouch: true });
    p.setDefaultTimeout(7000);
    const errors = [];
    p.on("pageerror", (err) => errors.push(err.name));
    const steps = p.locator(".quiz-steps button");
    const next = p.locator("#next");
    const skip = p.locator("#skip-question");
    const back = p.getByRole("button", { name: "Назад", exact: true });
    const saved = () =>
      p.waitForFunction(() =>
        document
          .querySelector("footer [role=status]")
          ?.textContent.includes("Сохранено"),
      );
    await p.goto(base + "#/quiz?id=exam");
    await p.waitForSelector("#question");
    await p.evaluate(() => document.fonts.ready);
    assert.equal(await steps.count(), 24);
    assert.equal(
      await p.locator(".quiz-pass b").textContent(),
      "Зачёт от 18 / 24",
    );
    assert.equal(await p.locator("#question details").count(), 0);
    assert(
      (await next.isDisabled()) &&
        (await back.isDisabled()) &&
        (await skip.isEnabled()),
    );
    await skip.tap();
    assert.equal(await steps.nth(1).getAttribute("aria-current"), "step");
    assert.match(await steps.first().getAttribute("aria-label"), /Пропущен/);
    const choice = p.locator("#question .choice").first();
    await choice.tap();
    assert((await next.isEnabled()) && (await skip.isDisabled()));
    await next.click();
    await saved();
    const attempt = (await state(p)).draft.exam;
    assert.equal(attempt.step, 2);
    await p.reload();
    await p.waitForSelector("#question");
    assert.deepEqual((await state(p)).draft.exam, attempt);
    assert.equal(await steps.nth(2).getAttribute("aria-current"), "step");
    assert.match(await steps.nth(1).getAttribute("aria-label"), /Есть ответ/);
    await back.click();
    await p.waitForFunction(() => document.activeElement.id === "question");
    assert(await choice.locator("input").isChecked());
    await steps.last().focus();
    await p.keyboard.press("Enter");
    await p.waitForFunction(() => document.activeElement.id === "question");
    assert.equal(
      await p.locator("#question progress").getAttribute("value"),
      "24",
    );
    assert(await next.isDisabled());
    for (const width of [
      320, 360, 375, 390, 412, 600, 768, 908, 959, 1024, 1199, 1200, 1280, 1366,
      1440, 1920,
    ]) {
      await p.setViewportSize({ width, height: 800 });
      const layout = await p.evaluate(() => {
        const q = document.querySelector("#question").getBoundingClientRect();
        const nav = document.querySelector(".quiz-map").getBoundingClientRect();
        const buttons = [...document.querySelectorAll(".quiz button")];
        return {
          overflows:
            document.documentElement.scrollWidth >
            document.documentElement.clientWidth + 1,
          stacked: nav.top >= q.bottom,
          side: nav.left >= q.right,
          ratio: q.width / (q.width + nav.width),
          broken: buttons
            .filter(
              (el) =>
                el.offsetHeight < 48 ||
                el.offsetWidth < 48 ||
                el.scrollWidth > el.clientWidth + 1 ||
                el.getBoundingClientRect().right >
                  el.closest(".box").getBoundingClientRect().right + 1,
            )
            .map((el) => el.outerHTML.slice(0, 100)),
        };
      });
      assert(!layout.overflows, engine.name() + " overflow at " + width);
      assert.deepEqual(
        layout.broken,
        [],
        engine.name() + " targets at " + width,
      );
      if (width <= 768) assert(layout.stacked);
      if (width >= 1024)
        assert(layout.side && layout.ratio >= 0.64 && layout.ratio <= 0.72);
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await skip.tap();
    assert.match(await p.innerText("dialog"), /За пропуски/);
    await p.getByRole("button", { name: "К пропускам" }).click();
    assert.equal(await steps.first().getAttribute("aria-current"), "step");
    assert.match(await steps.last().getAttribute("aria-label"), /Пропущен/);
    await steps.nth(1).tap();
    await p.waitForFunction(() => document.activeElement.id === "question");
    assert(await choice.locator("input").isChecked());
    assert((await p.locator("#question-count").boundingBox()).y >= 0);
    await p.goto(base + "#/quiz?id=basics");
    await p.waitForSelector("#question");
    assert.equal(await steps.count(), 5);
    assert.equal(
      await p.locator(".quiz-pass b").textContent(),
      "Зачёт от 4 / 5",
    );
    await p.click("#language");
    assert.match(await p.innerText("#question-count"), /Question 1 \/ 5/);
    assert.equal(await p.innerText(".quiz-pass b"), "Pass at 4 / 5");
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      b.version(),
      "16 widths, touch, keyboard, answers, skip, restore, finish dialog, RU/EN OK",
    );
  } finally {
    await b.close();
  }
}
