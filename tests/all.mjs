import { chromium } from "playwright-core";
import {
  readFileSync as read,
  writeFileSync as write,
  mkdirSync,
} from "node:fs";
import { quiz, state } from "./helpers.mjs";
import assert from "node:assert/strict";
const base = process.env.URL || "http://127.0.0.1:8014/beta/",
  folder = process.env.OUT || "../evidence";
mkdirSync(folder, { recursive: true });
const c = JSON.parse(read("kg/generated.json"));
const b = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
});
const context = await b.newContext({
  viewport: { width: 1366, height: 768 },
  reducedMotion: "reduce",
});
const p = await context.newPage();
p.setDefaultTimeout(7000);
const errors = [];
p.on("pageerror", (e) => errors.push(e.name));
const visit = async (s) => {
  await p.goto(base + "#/" + s);
  await p.waitForURL(base + "#/" + s);
};
const click = (s) => p.locator(s).first().click();
const dl = async (s, file) => {
  const pr = p.waitForEvent("download");
  await click(s);
  const download = await pr;
  await download.saveAs(folder + "/" + file);
};
const saved = () =>
  p.waitForFunction(() =>
    document
      .querySelector("footer [role=status]")
      ?.textContent.includes("Сохранено"),
  );
try {
  await p.goto(base);
  await p.waitForSelector("#begin");
  console.log(b.version(), c.version, new URL(base).pathname);
  await visit("settings");
  await click("#download");
  await p.getByText(/Доступен без сети/).waitFor({ timeout: 30000 });
  console.log(
    "offline ready",
    await p.evaluate(async () => [
      await caches.keys(),
      (await navigator.serviceWorker.ready).scope,
    ]),
  );
  await context.setOffline(true);
  await p.reload();
  await p.getByText(/Доступен без сети/).waitFor();
  await visit("search");
  await p.fill(".finder input", "фишинг");
  assert((await p.locator("main a.box").count()) > 0);
  await visit("quiz?id=diagnostic");
  await p.waitForSelector(".trail");
  assert.equal(await p.locator(".waypoint").count(), c.topics.length);
  for (const [i, m] of [...c.topics].reverse().entries()) {
    await visit("module?id=" + m.id + "&tab=0");
    for (let j = 0; j < 3; j++) {
      await p.waitForURL("**/module?id=" + m.id + "&tab=" + j);
      if (i === 0 && j === 0) {
        await click(".notes button");
        await click(".notes button:nth-child(2)");
        await p.locator("textarea").first().fill("Учебная заметка");
        await saved();
      }
      await click("#lesson-next");
    }
    await p.waitForURL("**/lab?id=" + m.scenario.id);
    if (m.id === "passwords") {
      for (let j = 0; j < 4; j++) await p.locator(".word").nth(j).click();
      await click("[name=reuse][value=false]");
      await click("#factor");
      await click("#protect");
    } else
      for (let j = 0; j < 3; j++) {
        await click("[data-option=yes]");
        if (!j) {
          await saved();
          await p.reload();
          await p.waitForSelector(".bubble");
        }
      }
    await click("#continue");
    await p.waitForURL("**/quiz?id=" + m.id);
    if (!i) {
      await quiz(p, m.id, 3);
      assert.equal((await state(p)).attempts.at(-1).passed, false);
      await visit("quiz?id=" + m.id);
    }
    await quiz(p, m.id, 4);
    assert((await state(p)).attempts.at(-1).passed);
    console.log("PASS", m.id);
  }
  await visit("results");
  await p.waitForSelector("#stats");
  assert.match(await p.innerText("#stats"), /12 \/ 12/);
  for (const n of [17, 18]) {
    await visit("quiz?id=exam");
    await quiz(p, "exam", n);
    assert.equal((await state(p)).attempts.at(-1).passed, n === 18);
  }
  await visit("certificate");
  await p.fill(
    "#name",
    "Александра-Мария Константиновна Вымышленная-Учебная из школьной команды «Северный маяк»",
  );
  await dl("#issue", "sample.pdf");
  await saved();
  const d = await state(p);
  await visit("quiz?id=exam");
  await quiz(p, "exam", 0);
  await visit("results");
  await p.waitForSelector("#stats");
  await dl(".again", "repeat.pdf");
  await dl("#export", "backup.json");
  const copy = JSON.parse(read(folder + "/backup.json"));
  assert(!copy.data.certificates[0].name);
  assert.deepEqual((await state(p)).certificates, d.certificates);
  assert(await p.locator("#issue").isVisible());
  console.log(
    "EDU-03, thresholds 3/4 of 5 and 17/18 of 24, PDF-01, backup without name; PWA-01 offline exam and PDF",
  );
  assert.deepEqual(errors, []);
  await context.setOffline(false);
  const clean = await b.newPage();
  await clean.goto(base + "#/settings");
  for (let j = 0; j < 2; j++) {
    await clean.setInputFiles("#import", folder + "/backup.json");
    await clean.click("#merge");
    await clean.waitForSelector("dialog", { state: "detached" });
    const imported = await state(clean);
    assert.equal(imported.attempts.length, d.attempts.length + 1);
    assert.equal(imported.notes.length, 1);
  }
  console.log("import twice OK");
} catch (e) {
  console.log(
    p.url(),
    errors,
    (
      await p
        .locator("main")
        .innerText({ timeout: 1500 })
        .catch(() => "")
    ).slice(0, 340),
  );
  throw e;
} finally {
  await b.close();
}
