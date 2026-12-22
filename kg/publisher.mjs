import { validate, schema } from "./schema.ts";
export const branch = "work/audit-fixes-2026-11-05";
export const repo = "bl00dlust-java/bl00dlust-java.github.io";
export const diff = (before, after) => {
  const changes = [];
  for (const [i, m] of after.topics.entries()) {
    const original = before.topics.find((x) => x.id === m.id);
    if (!original) changes.push("+ " + m.id);
    else if (
      JSON.stringify(original) !== JSON.stringify(m) ||
      before.topics.indexOf(original) !== i
    )
      changes.push("~ " + m.id + " · " + m.title[0]);
  }
  if (JSON.stringify(before.media) !== JSON.stringify(after.media))
    changes.push("media");
  if (JSON.stringify(before.extras) !== JSON.stringify(after.extras))
    changes.push("extras");
  return changes;
};
export async function preflight(pkg, base, api) {
  if (pkg.branch !== branch || pkg.repo !== repo) throw Error("destination");
  const errors = validate(pkg.course);
  if (errors.length) throw Error(errors.join("\n"));
  if (pkg.base !== base.version) throw Error("revision");
  const changes = diff(base, pkg.course);
  for (const prev of base.topics) {
    const next = pkg.course.topics.find((t) => t.id === prev.id);
    if (
      !next ||
      prev.lessons.some((l) => !next.lessons.some((n) => l.id === n.id)) ||
      prev.items.some((q) => !next.items.some((n) => q.id === n.id))
    )
      throw Error("missing stable ID");
  }
  const head = await api.head(branch);
  if (!head.canWrite) throw Error("permission");
  if (head.sha !== api.expected) throw Error("conflict");
  return { branch, head: head.sha, changes, course: schema.parse(pkg.course) };
}
export async function applyPackage(pkg, base, api, confirm) {
  const plan = await preflight(pkg, base, api);
  if (!(await confirm(plan))) return false;
  if ((await api.head(branch)).sha !== plan.head) throw Error("conflict");
  await api.stage(plan);
  return true;
}
