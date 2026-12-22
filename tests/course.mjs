import { chromium } from "playwright-core";
import { readFileSync as read, mkdirSync } from "node:fs";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
const base = process.env.URL || "http://127.0.0.1:8014/beta/";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
});
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
p.setDefaultTimeout(4200);
const issues = [];
p.on("pageerror", (e) => issues.push(e.name));
const marker = randomUUID(),
  hits = [];
p.on("request", (r) => {
  if (
    [r.url(), r.postData(), JSON.stringify(r.headers())]
      .join("")
      .includes(marker)
  )
    hits.push("request");
});
p.on("console", (m) => {
  if (m.text().includes(marker)) hits.push("console");
});
import { quiz, state } from "./helpers.mjs";
const click = (s) => p.locator(s).first().click();
try {
  await p.goto(base);
  await p.waitForSelector("#begin");
  await click("#topic-passwords");
  await click("#start-topic");
  for (let i = 0; i < 3; i++) {
    await p.waitForURL("**/module?id=passwords&tab=" + i);
    await click("#lesson-next");
  }
  await p.fill("#phrase", marker);
  await click("[name=reuse][value=false]");
  await click("#factor");
  await click("#protect");
  assert.equal(await p.inputValue("#phrase"), "");
  assert.match(await p.locator("#modal-title").innerText(), /защитил/);
  await click("#continue");
  await quiz(p, "passwords");
  const d = await state(p);
  assert.equal(d.attempts.length, 1);
  assert.equal(d.attempts[0].score, 100);
  assert.equal(d.runs[0].ok, true);
  assert.equal(d.lessons.length, 3);
  await p.goto(base + "#/results");
  await p.waitForSelector("#stats");
  assert.match(await p.innerText("#stats"), /1\s*\/\s*\d+/);
  const dl = p.waitForEvent("download");
  await click("#export");
  const backup = read(await (await dl).path(), "utf8");
  const local = await p.evaluate(async () => {
    const db = await new Promise((r) => {
      const a = indexedDB.open("kg2-beta");
      a.onsuccess = () => r(a.result);
    });
    const records = await new Promise((r) => {
      const q = db.transaction("records").objectStore("records").getAll();
      q.onsuccess = () => r(q.result);
    });
    return JSON.stringify([
      location.href,
      localStorage,
      sessionStorage,
      records,
      document.cookie,
    ]);
  });
  assert(!local.includes(marker) && !backup.includes(marker) && !hits.length);
  assert.deepEqual(issues, []);
  console.log(
    "EDU-01 EDU-02",
    browser.version(),
    d.version,
    "3 lessons; final task; 5/5, one attempt. No marker in requests/logs/IDB/local/session/URL/cookie/export.",
  );
} catch (e) {
  console.log(
    await p
      .locator("body")
      .innerText()
      .then((t) => t.replaceAll(marker, "").slice(-650)),
    issues,
  );
  throw e;
} finally {
  await browser.close();
}
