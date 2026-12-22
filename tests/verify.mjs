import { readFileSync as read, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
const index = read("dist/index.html", "utf8");
assert(index.includes("noindex"));
for (const [, link] of index.matchAll(/(?:src|href)="([^"]+)"/g))
  assert(link.startsWith("/beta/") && existsSync("dist/" + link.slice(6)));
const { files, build } = JSON.parse(read("dist/offline.json"));
for (const f of files) {
  const buf = read("dist/" + f.url);
  assert.equal(createHash("sha256").update(buf).digest("hex"), f.hash);
  assert.equal(buf.length, f.size);
}
assert.equal(JSON.parse(read("dist/course.webmanifest")).scope, "/beta/");
assert(read("dist/sw.js", "utf8").includes(build));
console.log("Integrity OK", build, files.length);
