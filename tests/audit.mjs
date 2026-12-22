import { chromium } from "playwright-core";
import { writeFileSync } from "node:fs";
const b = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
});
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
const base = process.env.URL || "http://127.0.0.1:8014/beta/";
try {
  await p.goto(base);
  await p.waitForSelector("#begin");
  await p.addScriptTag({
    path: process.env.AXE || "../audit/node_modules/axe-core/axe.min.js",
  });
  let report = [];
  for (const screen of [
    "",
    "module?id=basics",
    "quiz?id=phishing",
    "lab?id=final-passwords",
    "results",
    "settings",
    "editor",
  ]) {
    await p.goto(base + "#/" + screen);
    await p.waitForSelector("main h1");
    await p.waitForTimeout(380);
    const problems = await p.evaluate(async () =>
      (
        await axe.run(document, {
          runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
        })
      ).violations.map((v) => [
        v.id,
        v.nodes.slice(0, 3).map((n) => [n.target, n.failureSummary]),
      ]),
    );
    report.push({ screen, problems });
    console.log(screen || "map", JSON.stringify(problems).slice(0, 450));
  }
  writeFileSync("../evidence/axe.json", JSON.stringify(report, null, 2));
} finally {
  await b.close();
}
