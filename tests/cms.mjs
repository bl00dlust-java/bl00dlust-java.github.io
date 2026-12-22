import { chromium } from "playwright-core";
import { applyPackage, repo, branch } from "../kg/publisher.mjs";
import { readFileSync as read } from "node:fs";
import assert from "node:assert/strict";
const c = JSON.parse(read("kg/generated.json"));
const pkg = { repo, branch, course: c, base: c.version };
let calls = 0;
const api = {
  expected: "r1",
  head: async () => ({ canWrite: true, sha: "r1" }),
  stage: async () => calls++,
};
const confirm = async () => true;
await assert.rejects(
  applyPackage({ ...pkg, branch: "main" }, c, api, confirm),
  /destination/,
);
await assert.rejects(
  applyPackage(
    pkg,
    c,
    { ...api, head: async () => ({ canWrite: false }) },
    confirm,
  ),
  /permission/,
);
let version = 0;
await assert.rejects(
  applyPackage(
    pkg,
    c,
    { ...api, head: async () => ({ canWrite: true, sha: "r" + ++version }) },
    confirm,
  ),
  /conflict/,
);
assert.equal(calls, 0);
await applyPackage(pkg, c, api, confirm);
assert.equal(calls, 1);
console.log(
  "Mock API: main refused, denied and stale revisions do not stage, one confirmed write",
);
const b = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
});
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
const base = process.env.URL || "http://127.0.0.1:8014/beta/",
  url = base + "admin/";
p.setDefaultTimeout(4000);
p.on("pageerror", (e) => console.log("error", e.name));
try {
  await p.goto(url);
  await p.click("#copy-lesson");
  await p.click("#cms-media");
  await p.setInputFiles("#media", "dist/icon-192.png");
  await p.getByText("Добавлено").waitFor();
  await p.click("#cms-lesson");
  await p.selectOption("#block-type", "image");
  await p.click("#add-block");
  const block = p.locator(".editorGrid details").last();
  await block.locator("textarea").first().fill("Учебный щит");
  await block.locator("textarea").last().fill("Training shield");
  await block.locator("select").selectOption({ index: 1 });
  await p.click("#preview");
  await p.waitForSelector('img[alt="Учебный щит"]');
  await p.locator("#preview-area img").scrollIntoViewIfNeeded();
  await p.screenshot({ path: "../evidence/editor.png" });
  await p.getByText("Телефон", { exact: true }).click();
  assert((await p.locator("#preview-area").boundingBox()).width <= 360);
  await p.click("#cms-test");
  await p.click("#add-question");
  const inputs = p.locator(".editorGrid textarea");
  for (const [i, v] of [
    "Как проверить?",
    "How to verify?",
    "Спросить лично",
    "Ask in person",
    "Переслать",
    "Forward",
    "Уточни у автора",
    "Check with the sender",
  ].entries())
    await inputs.nth(i).fill(v);
  assert.match(
    await p.locator(".cms .error").first().innerText(),
    /верный ответ/,
  );
  await p.locator("main input[type=checkbox]").first().check();
  assert.equal(await p.locator(".cms .error").count(), 0);
  await p.click("#cms-lab");
  const detail = p.locator(".editorGrid details").first();
  await detail.locator("summary").click();
  await detail.locator(".target").first().selectOption("n0");
  await p.getByText(/цикл/).first().waitFor();
  await detail.locator(".target").first().selectOption("n1");
  await detail.locator(".target").last().selectOption("fail");
  await detail.locator("textarea").nth(4).fill("Остановиться для проверки");
  await p.click("#preview");
  await p.click("[data-option=no]");
  await p.keyboard.press("Escape");
  await p.click("#cms-release");
  const dl = p.waitForEvent("download");
  await p.click("#release");
  const f = await (await dl).path();
  const fresh = await b.newPage({ viewport: { width: 390, height: 844 } });
  fresh.on("dialog", (d) => d.accept());
  await fresh.goto(url);
  await fresh.click("#cms-release");
  await fresh.setInputFiles("#restore", f);
  await fresh.getByText("Пакет открыт локально").waitFor({ timeout: 5000 });
  await fresh.click("#cms-lesson");
  assert.equal(
    await fresh.locator(".editorGrid select").first().locator("option").count(),
    4,
  );
  await fresh.screenshot({ path: "../evidence/editor-mobile.png" });
  await fresh.click("#cms-release");
  const bad = JSON.parse(read(f));
  bad.base = "other";
  await fresh.setInputFiles("#restore", {
    name: "test.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(bad)),
  });
  await fresh.getByText(/Конфликт ревизий/).waitFor();
  assert(await fresh.isDisabled("#release"));
  console.log(
    "CMS-01 copy lesson, image, alt, question, wrong answer validation, cycle, two outcomes, preview, clean restore, base conflict OK",
  );
} finally {
  await b.close();
}
