// The only real adapter stages a local package. The owner reviews and pushes with Git/GitHub.
import { readFileSync as read, writeFileSync as write } from "node:fs";
import { execFileSync } from "node:child_process";
import { applyPackage, branch, repo } from "./publisher.mjs";
import "./seed.mjs";
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
if (git("branch", "--show-current") !== branch || git("status", "--porcelain"))
  throw Error("Use a clean beta checkout");
const origin = git("remote", "get-url", "origin").replace(/\.git$/, "");
if (!["https://github.com/" + repo, "git@github.com:" + repo].includes(origin))
  throw Error("Remote mismatch");
const pkg = JSON.parse(read(process.argv[2], "utf8")),
  base = JSON.parse(read("kg/generated.json"));
const api = {
  expected: git("rev-parse", "HEAD"),
  head: async (b) => ({
    canWrite: true,
    sha: git("ls-remote", "origin", "refs/heads/" + b).split(/\s/)[0],
  }),
  stage: async ({ course }) =>
    write("kg/release.json", JSON.stringify({ course }, null, 2) + "\n", {
      flag: "w",
    }),
};
await applyPackage(pkg, base, api, async (p) => {
  console.log(repo, p.branch, p.head, p.changes);
  console.log(
    "kg/release.json · local only. Review the diff and run tests before a separate authenticated push.",
  );
  return process.argv[3] === "--stage" && process.argv[4] === p.head;
});
