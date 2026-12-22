import { chromium } from "playwright-core";
import { state } from "./helpers.mjs";
import assert from "node:assert/strict";
import { readFileSync as read } from "node:fs";
const base = process.env.URL || "http://127.0.0.1:8014/beta/";
const c = JSON.parse(read("kg/generated.json"));
const b = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
});
const date = new Date().toISOString();
const old = {
  "cyberhygiene-course-v2": JSON.stringify({
    completed: Object.fromEntries(
      c.topics.slice(0, 6).map((m) => [m.id, { date, score: 80 }]),
    ),
    attempts: {
      basics: [{ date, passed: true, score: 80, answers: [1, 0, 2, 0, 1] }],
    },
    lesson: { devices: 1 },
    last: { id: "devices" },
  }),
  "cyber-appearance-v1": JSON.stringify({ color: 1, motion: "off" }),
  "cyber-quiz-v1-devices": JSON.stringify({ step: 2, answers: [0, 1] }),
  "reading-devices-1": "160",
  "seen-basics": "2",
  "perfect-recovery": "true",
  "cyberhygiene-security-checklist": '{"mail":true}',
  "cyber-quiz-v1-privacy": "{",
  "unrelated-app": "sentinel",
};
const p = await b.newPage();
const ready = (page) =>
  page.waitForFunction(() =>
    document
      .querySelector("footer [role=status]")
      ?.textContent.includes("Сохранено"),
  );
p.setDefaultTimeout(6000);
try {
  await p.addInitScript((old) => {
    if (!localStorage.getItem("unrelated-app"))
      for (const [k, v] of Object.entries(old)) localStorage.setItem(k, v);
  }, old);
  await p.goto(base);
  await ready(p);
  await p.reload();
  await ready(p);
  const d = await state(p);
  assert.deepEqual(await p.evaluate(() => ({ ...localStorage })), old);
  assert.equal(d.attempts.length, 1);
  assert.equal(Object.keys(d.legacy).length, 6);
  assert.equal(d.draft.devices.step, 2);
  assert.equal(d.reading["devices-1"].offset, 160);
  assert.deepEqual(d.check, ["mail"]);
  assert.equal(d.prefs.motion, "lite");
  assert(d.prefs.seen);
  await p.goto(base + "#/certificate");
  await p.waitForSelector("#legacy");
  const pr = p.waitForEvent("download");
  await p.click("#legacy");
  await pr;
  await p.goto(base + "#/settings");
  await p.click("#reset");
  await p.click("#confirm-reset");
  await p.waitForSelector("dialog", { state: "detached" });
  await p.reload();
  await ready(p);
  assert.equal(Object.keys((await state(p)).legacy).length, 0);
  assert.equal((await state(p)).prefs.motion, "lite");
  await p.click("#rollback");
  await p.click("#replace");
  await p.waitForSelector("dialog", { state: "detached" });
  assert.equal(Object.keys((await state(p)).legacy).length, 6);
  const upload = async (value) =>
    p.setInputFiles("#import", {
      name: "test.json",
      mimeType: "application/json",
      buffer: Buffer.from(value),
    });
  await upload("{");
  await p.waitForSelector("main [role=alert]");
  await upload(JSON.stringify({ schema: 3, data: d, exported: date }));
  assert.deepEqual(await state(p), d);
  await upload(JSON.stringify({ schema: 2, data: d, exported: date }));
  await p.waitForSelector("#merge");
  await p.keyboard.press("Escape");
  assert.deepEqual(await state(p), d);
  assert.deepEqual(await p.evaluate(() => ({ ...localStorage })), old);
  console.log(
    "DATA-01 6 old credits + certificate, attempt, reading, draft, checklist, motion, malformed key, reload, reset, rollback, cancel, corrupt and future version OK",
  );
  const page = await (await b.newContext()).newPage(),
    other = await page.context().newPage(),
    test = base + "#/quiz?id=phishing";
  await page.goto(test);
  await page.waitForSelector("#question");
  await page.locator("main input").first().check();
  await ready(page);
  const before = (await state(page)).draft.phishing;
  await other.goto(test);
  await other.getByText("Перенести управление сюда").waitFor({ timeout: 5000 });
  await other.getByText("Перенести управление сюда").click();
  await other.waitForSelector("#question");
  assert.equal(await other.locator("main input:checked").count(), 1);
  await other.click("#next");
  await ready(other);
  await page.getByText("Перенести управление сюда").waitFor();
  await page.click("#theme");
  await page.waitForSelector("[role=alert]");
  assert.equal((await state(other)).draft.phishing.step, 1);
  assert.equal((await state(other)).draft.phishing.id, before.id);
  console.log("DATA-02 lock owner, takeover, stale CAS rejected");
  const quota = await b.newPage();
  await quota.goto(base + "#/module?id=basics");
  await quota.waitForSelector(".notes");
  await ready(quota);
  await quota.evaluate(() => {
    const write = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (args[1] === "current")
        throw new DOMException("full", "QuotaExceededError");
      return write.apply(this, args);
    };
  });
  await quota.locator(".notes button:nth-child(2)").first().click();
  await quota.fill(".notes textarea", "Проверка сохранения");
  await quota.waitForSelector("[role=alert]");
  assert.equal(
    await quota.inputValue(".notes textarea"),
    "Проверка сохранения",
  );
  assert((await quota.locator("main [role=alert] button").count()) >= 2);
  const memory = await b.newPage();
  await memory.addInitScript(() =>
    Object.defineProperty(window, "indexedDB", { value: undefined }),
  );
  await memory.goto(test);
  await memory.waitForSelector("#question");
  assert(await memory.locator("[role=alert]").count());
  await memory.locator("main input").first().check();
  await memory.click("#next");
  assert.match(await memory.innerText("#question"), /2 \/ 5/);
  console.log(
    "DATA-02 simulated quota kept note; IDB blocked in-memory quiz OK",
  );
} finally {
  await b.close();
}
