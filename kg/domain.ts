import { z } from "zod";
import {
  id,
  question,
  schema,
  type Question,
  type Topic,
  type Pair,
} from "./schema";
import generated from "./generated.json";
export const course = schema.parse(generated),
  version = generated.version;
export const topics = course.topics.filter((t) => !t.archived);
export const find = (id: string) => course.topics.find((m) => m.id === id);
export const exercises = [...topics.map((t) => t.scenario), ...course.extras];
export const now = () => new Date().toISOString();
export const uid = () => crypto.randomUUID();
export const prefs = z
  .object({
    lang: z.enum(["ru", "en"]),
    theme: z.enum(["system", "light", "dark"]),
    color: z.number().int().min(0).max(5),
    motion: z.enum(["auto", "standard", "lite"]),
    seen: z.boolean(),
    compact: z.boolean(),
    hover: z.boolean(),
    list: z.boolean(),
    size: z.number().min(16).max(26),
  })
  .strict();
const percent = z.number().min(0).max(100);
const date = z
  .string()
  .max(50)
  .refine((s) => Number.isFinite(Date.parse(s)));
const quiz = z
  .object({
    id,
    key: id,
    version: id,
    items: z.array(question).min(1).max(200),
    answers: z.record(id, z.array(id)),
    step: z.number().int().nonnegative(),
    threshold: z.number().positive().max(1),
    created: date,
    finished: date.optional(),
    score: percent.optional(),
    passed: z.boolean().optional(),
    legacy: z.boolean().optional(),
  })
  .strict();
const note = z
  .object({
    id,
    lesson: id,
    block: id,
    text: z.string().max(8000),
    updated: date,
  })
  .strict();
const cert = z
  .object({
    id: z.string().regex(/^KG-\d{4}-[0-9a-f-]{36}$/),
    issued: date,
    version: id,
    name: z.string().max(150).optional(),
    exam: percent,
    practice: percent,
    results: z
      .array(
        z
          .object({
            title: z.tuple([z.string().max(120), z.string().max(120)]),
            score: percent,
          })
          .strict(),
      )
      .max(60),
  })
  .strict();
const record = z
  .object({
    schema: z.literal(2),
    version: id,
    updated: date,
    prefs,
    passedAt: z.record(id, date).default({}),
    lessons: z.array(id),
    legacy: z.record(id, z.object({ date, score: percent }).strict()),
    perfect: z.array(id),
    attempts: z.array(quiz),
    draft: z.record(id, quiz),
    runs: z.array(
      z
        .object({ id, lab: id, ok: z.boolean(), date, actions: z.array(id) })
        .strict(),
    ),
    training: z.record(id, z.array(id)),
    reading: z.record(
      id,
      z
        .object({ offset: z.number().nonnegative(), block: id, updated: date })
        .strict(),
    ),
    notes: z.array(note),
    marks: z.array(id),
    check: z.array(id),
    certificates: z.array(cert),
    last: z.string().max(200),
    started: date.optional(),
  })
  .strict();
export type Data = z.infer<typeof record>;
export type Pref = Data["prefs"];
export type Attempt = z.infer<typeof quiz>;
export type Cert = z.infer<typeof cert>;
export const empty = (): Data => ({
  schema: 2,
  version,
  updated: now(),
  passedAt: {},
  prefs: {
    lang: course.locales[0],
    theme: "system",
    color: 2,
    motion: "auto",
    seen: false,
    compact: false,
    hover: false,
    list: false,
    size: 18,
  },
  lessons: [],
  legacy: {},
  perfect: [],
  attempts: [],
  draft: {},
  runs: [],
  training: {},
  reading: {},
  notes: [],
  marks: [],
  check: [],
  certificates: [],
  last: "",
});
export const union = <T>(a: T[], b: T[]) => [...new Set([...a, ...b])];
export const same = (a: string[] = [], b: string[]) =>
  a.length === b.length &&
  new Set(a).size === a.length &&
  b.every((x) => a.includes(x));
export const correct = (a: Attempt, q: Question) =>
  same(a.answers[q.id], q.correct);
export function grade(a: Attempt) {
  const count = a.items.filter((q) => correct(a, q)).length;
  return {
    score: Math.round((100 * count) / a.items.length),
    passed: count / a.items.length >= a.threshold,
  };
}
export function shuffle<T>(values: T[]) {
  const ar = values.slice();
  for (let i = ar.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ar[i], ar[j]] = [ar[j], ar[i]];
  }
  return ar;
}
export function start(key: string): Attempt {
  const diagnostic = key === "diagnostic";
  const pool = diagnostic
    ? course.diagnostic.map(find).filter((m): m is Topic => !!m && !m.archived)
    : key === "exam"
      ? topics
      : [find(key)!];
  const items = pool.flatMap((t) =>
    diagnostic
      ? [t.items.find((q) => q.level === 2)!]
      : (key === "exam" ? course.exam : course.distribution).flatMap((n, i) =>
          shuffle(t.items.filter((q) => q.level === i + 1)).slice(0, n),
        ),
  );
  return {
    id: uid(),
    key,
    version,
    items: shuffle(items).map((q) => ({ ...q, options: shuffle(q.options) })),
    answers: {},
    step: 0,
    threshold: course.threshold,
    created: now(),
  };
}
export const historyFor = (d: Data, key: string) =>
  d.attempts.filter((a) => a.key === key);
export function best(d: Data, key: string) {
  const values = historyFor(d, key).map((a) => a.score!);
  if (d.legacy[key]) values.push(d.legacy[key].score);
  return values.length ? Math.max(...values) : undefined;
}
export const passed = (d: Data, key: string) =>
  !!d.legacy[key] || historyFor(d, key).some((a) => a.passed);
export const practiced = (d: Data, t: Topic) =>
  d.runs.some((r) => r.lab === t.scenario.id && r.ok);
export const credit = (d: Data, t: Topic) =>
  !!d.legacy[t.id] ||
  !!d.passedAt[t.id] ||
  (t.lessons.every((l) => d.lessons.includes(l.id)) &&
    practiced(d, t) &&
    passed(d, t.id));
export const count = (d: Data) => topics.filter((t) => credit(d, t)).length;
export const eligible = (d: Data) =>
  count(d) === topics.length && passed(d, "exam");
export function certificate(d: Data, name: string): Cert {
  if (!eligible(d)) throw Error("incomplete");
  return {
    id: "KG-" + new Date().getFullYear() + "-" + uid(),
    issued: now(),
    version,
    name,
    exam: best(d, "exam")!,
    practice: Math.floor(
      (100 * topics.filter((t) => practiced(d, t)).length) / topics.length,
    ),
    results: topics.map((t) => ({ title: t.title, score: best(d, t.id)! })),
  };
}
export function suggest(d: Data, a?: Attempt) {
  if (a?.key === "diagnostic") {
    const errors = topics.filter((t) =>
      a.items.some(
        (q) =>
          t.items.some((v) => v.id === q.id) &&
          a.answers[q.id]?.length &&
          !correct(a, q),
      ),
    );
    return [...errors, ...topics.filter((t) => !errors.includes(t))]
      .slice(0, 3)
      .map((t) => ({ t, reason: errors.includes(t) ? 1 : 2 }));
  }
  const rank = (t: Topic) =>
    d.draft[t.id] ||
    d.training[t.scenario.id] ||
    (t.lessons.some((l) => d.reading[l.id] || d.lessons.includes(l.id)) &&
      !historyFor(d, t.id).length)
      ? 0
      : d.attempts.some((a) =>
            a.items.some(
              (q) => t.items.some((v) => v.id === q.id) && !correct(a, q),
            ),
          )
        ? 1
        : 2;
  return topics
    .filter((t) => !credit(d, t))
    .map((t) => ({ t, reason: rank(t) }))
    .sort((a, b) => a.reason - b.reason)
    .slice(0, 3);
}
export function assess(value: string, unique: boolean) {
  const s = value.normalize().trim().toLowerCase(),
    n = [...s].length;
  if (n < 12) return 0;
  const flat = s.replace(/\s/g, "");
  if (
    /^(.+)\1+$/u.test(flat) ||
    /^(password|qwerty|пароль|admin|letmein|йцукен)[\d!._-]*$/.test(flat)
  )
    return 1;
  if (/0123|1234|2345|3456|4567|5678|6789|9876|abcd|абвг|qwer|йцук/.test(flat))
    return 2;
  return n < 16 ? 3 : unique ? 5 : 4;
}
export function outcome(grade: number, reuse: boolean, mfa: boolean) {
  return reuse ? (mfa ? 2 : 0) : grade < 2 ? 1 : grade < 5 ? 3 : mfa ? 5 : 4;
}
export function parseBackup(raw: string) {
  if (raw.length > 12000000) throw Error("size");
  const { data: d } = z
    .object({ schema: z.literal(2), exported: date, data: record })
    .strict()
    .parse(JSON.parse(raw));
  const ls = course.topics.flatMap((t) => t.lessons);
  const lid = (v: string) => ls.find((l) => l.id === v);
  const bid = (v: string) => ls.some((l) => l.blocks.some((b) => b.id === v));
  const valid = (b: unknown) => {
    if (!b) throw Error("invalid");
  };
  valid(
    !d.last || /^(module|quiz|lab|review)\?id=[\w-]+(&tab=\d+)?$/.test(d.last),
  );
  valid(
    d.lessons.every(lid) &&
      Object.keys(d.reading).every(lid) &&
      d.marks.every(bid) &&
      d.notes.every((n) => lid(n.lesson)?.blocks.some((b) => b.id === n.block)),
  );
  valid(
    Object.keys(d.legacy).every(
      (k) =>
        find(k)?.items.some((q) => q.id.startsWith("old-")) &&
        d.legacy[k].score >= 75,
    ),
  );
  valid(d.perfect.every((v) => find(v)));
  valid(
    Object.keys(d.passedAt).every((k) => {
      const m = find(k);
      return (
        m &&
        passed(d, k) &&
        (d.legacy[k] ||
          (practiced(d, m) && m.lessons.every((l) => d.lessons.includes(l.id))))
      );
    }),
  );
  valid(
    d.check.every((k) =>
      ["mail", "unique", "updates", "sessions", "recovery", "privacy"].includes(
        k,
      ),
    ),
  );
  valid(new Set(d.runs.map((r) => r.id)).size === d.runs.length);
  for (const r of d.runs) {
    const s = exercises.find((x) => x.id === r.lab);
    if (!s || d.version !== version) continue;
    if (s.type === "password") {
      valid(r.actions.every((v) => ["unique", "reuse", "mfa"].includes(v)));
      if (r.ok) valid(same(r.actions, ["unique", "mfa"]));
    } else {
      let step = s.start;
      for (const v of r.actions) {
        const next = s.nodes
          .find((n) => n.id === step)
          ?.options.find((o) => o.id === v)?.next;
        valid(next);
        step = next!;
      }
      valid(step === (r.ok ? "pass" : "fail"));
    }
  }
  valid(
    [...Object.keys(d.training), ...d.runs.map((r) => r.lab)].every((x) =>
      exercises.some((s) => s.id === x),
    ),
  );
  const seen = new Set<string>();
  for (const a of [...d.attempts, ...Object.values(d.draft)]) {
    valid(
      !seen.has(a.id) &&
        a.step < a.items.length &&
        (find(a.key) || ["diagnostic", "exam"].includes(a.key)),
    );
    seen.add(a.id);
    valid(a.threshold === (a.legacy ? 0.75 : course.threshold));
    if (a.legacy)
      valid(
        a.version === "legacy" &&
          a.items.length === 5 &&
          a.items.every((q) => q.id.startsWith("old-" + a.key + "-")),
      );
    if (a.version === version && a.key !== "diagnostic") {
      const exam = a.key === "exam",
        group = exam ? topics : [find(a.key)!],
        dist = exam ? course.exam : course.distribution;
      valid(a.items.length === group.length * dist.reduce((x, y) => x + y, 0));
      for (const m of group)
        dist.forEach((n, i) =>
          valid(
            a.items.filter(
              (q) => q.level === i + 1 && m.items.some((v) => v.id === q.id),
            ).length === n,
          ),
        );
    }
    valid(new Set(a.items.map((q) => q.id)).size === a.items.length);
    valid(Object.keys(a.answers).every((k) => a.items.some((q) => q.id === k)));
    for (const q of a.items) {
      const t = course.topics.find((m) => m.items.some((x) => x.id === q.id));
      valid(t && (!find(a.key) || t.id === a.key) && lid(q.lesson));
      valid(
        q.correct.every((x) => q.options.some((o) => o.id === x)) &&
          (a.answers[q.id] || []).every(
            (x) =>
              (x === "unknown" && a.key === "diagnostic") ||
              q.options.some((o) => o.id === x),
          ),
      );
      if (a.version === version)
        valid(same(q.correct, t!.items.find((x) => x.id === q.id)!.correct));
    }
    if (d.attempts.includes(a)) {
      const g = grade(a);
      valid(
        a.finished &&
          a.score !== undefined &&
          (a.legacy || (a.score === g.score && a.passed === g.passed)),
      );
    } else valid(!a.finished && d.draft[a.key] === a);
  }
  return d;
}
export function merge(a: Data, b: Data): Data {
  function combine<T extends { id: string }>(x: T[], y: T[]) {
    return [...new Map([...y, ...x].map((v) => [v.id, v])).values()];
  }
  const d = structuredClone(a);
  for (const k of ["lessons", "marks", "check", "perfect"] as const)
    d[k] = union(a[k], b[k]);
  d.attempts = combine(a.attempts, b.attempts).sort((a, b) =>
    a.finished!.localeCompare(b.finished!),
  );
  d.runs = combine(a.runs, b.runs);
  d.certificates = combine(a.certificates, b.certificates);
  for (const n of b.notes) {
    if (
      !d.notes.some(
        (x) => x.id === n.id || (x.block === n.block && x.text === n.text),
      )
    )
      d.notes.push(n);
    else if (!d.notes.some((x) => x.block === n.block && x.text === n.text))
      d.notes.push({ ...n, id: uid() });
  }
  for (const [k, l] of Object.entries(b.legacy))
    if (!d.legacy[k] || l.score > d.legacy[k].score) d.legacy[k] = l;
  d.passedAt = { ...b.passedAt, ...a.passedAt };
  d.reading = { ...b.reading, ...a.reading };
  d.training = { ...b.training, ...a.training };
  d.draft = { ...b.draft, ...a.draft };
  for (const [k, v] of Object.entries(d.draft))
    if (d.attempts.some((x) => x.id === v.id)) delete d.draft[k];
  d.last ||= b.last;
  return d;
}
export function pack(d: Data, names = false) {
  return JSON.stringify({
    schema: 2,
    exported: now(),
    data: {
      ...d,
      certificates: d.certificates.map((c) => ({
        ...c,
        name: names ? c.name : undefined,
      })),
    },
  });
}
export function download(file: string, value: string | Blob) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    typeof value === "string"
      ? new Blob([value], { type: "application/json" })
      : value,
  );
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export function migrate(get: (k: string) => unknown) {
  const d = empty();
  const old = z
    .object({
      theme: prefs.shape.theme.optional().catch(undefined),
      started: date.optional().catch(undefined),
      completed: z.record(z.unknown()).catch({}),
      lesson: z.record(z.unknown()).catch({}),
      attempts: z.record(z.unknown()).catch({}),
      last: z
        .object({ id, stage: z.string().optional() })
        .optional()
        .catch(undefined),
    })
    .catch({ completed: {}, lesson: {}, attempts: {} })
    .parse(get("cyberhygiene-course-v2") || {});
  if (old.started) d.started = old.started;
  const appearance = z
    .object({
      mode: prefs.shape.theme.optional().catch(undefined),
      color: prefs.shape.color.optional().catch(undefined),
      motion: z.unknown(),
      animations: z.unknown(),
    })
    .catch({})
    .parse(get("cyber-appearance-v1"));
  d.prefs.theme = appearance.mode ?? old.theme ?? "system";
  d.prefs.color = appearance.color ?? d.prefs.color;
  if (
    appearance.motion === "off" ||
    appearance.animations === false ||
    get("cyber-motion") === "off"
  ) {
    d.prefs.motion = "lite";
    d.prefs.seen = true;
  }
  d.prefs.compact = get("cyber-compact") === true;
  d.check = Object.entries(
    z
      .record(z.boolean())
      .catch({})
      .parse(get("cyberhygiene-security-checklist")),
  )
    .filter(
      ([k, v]) =>
        v &&
        [
          "mail",
          "unique",
          "updates",
          "sessions",
          "recovery",
          "privacy",
        ].includes(k),
    )
    .map(([k]) => k);
  for (const t of topics) {
    const k = t.id,
      items = t.items.filter((q) => q.id.startsWith("old-"));
    if (!items.length) continue;
    const c = record.shape.legacy.valueSchema.safeParse(old.completed[k]);
    if (c.success && c.data.score >= 75) d.legacy[k] = c.data;
    if (get("perfect-" + k) === true) d.perfect.push(k);
    const last = z.number().int().min(0).max(2).catch(0).parse(old.lesson[k]);
    const seen = Math.max(
      last,
      z
        .number()
        .int()
        .min(0)
        .max(2)
        .catch(0)
        .parse(get("seen-" + k)),
    );
    t.lessons.forEach((l, i) => {
      if (i < seen || d.legacy[k]) d.lessons.push(l.id);
      const y = get("reading-" + k + "-" + i);
      if (
        (typeof y === "number" && Number.isFinite(y) && y >= 0) ||
        (last === i && k in old.lesson)
      )
        d.reading[l.id] = {
          offset: typeof y === "number" && y > 0 ? y : 0,
          updated: now(),
          block: l.blocks[0].id,
        };
    });
    const convert = (arr: unknown[], index: string): Attempt => {
      const answers: Attempt["answers"] = {};
      items.forEach((q, i) => {
        const v = arr[i];
        if (typeof v === "number" && q.options[v])
          answers[q.id] = [q.options[v].id];
      });
      return {
        key: k,
        id: "v1-" + k + "-" + index,
        step: 0,
        threshold: 0.75,
        version: "legacy",
        created: now(),
        items,
        answers,
        legacy: true,
      };
    };
    const history = old.attempts[k];
    if (Array.isArray(history))
      history.forEach((h, i) => {
        const a = z
          .object({
            answers: z.array(z.unknown()).catch([]),
            date,
            score: percent,
            passed: z.boolean(),
          })
          .safeParse(h);
        if (a.success)
          d.attempts.push({
            ...convert(a.data.answers, String(i)),
            created: a.data.date,
            finished: a.data.date,
            score: a.data.score,
            passed: a.data.passed,
          });
      });
    const draft = z
      .object({
        step: z
          .number()
          .int()
          .min(0)
          .max(items.length - 1),
        answers: z.array(z.unknown()),
      })
      .safeParse(get("cyber-quiz-v1-" + k));
    if (draft.success)
      d.draft[k] = {
        ...convert(draft.data.answers, "draft"),
        step: draft.data.step,
      };
    if (old.last?.id === k)
      d.last = d.draft[k] ? "quiz?id=" + k : "module?id=" + k + "&tab=" + last;
  }
  return d;
}
