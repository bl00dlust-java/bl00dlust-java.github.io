import { z } from "zod";
const str = z.string().trim().min(1).max(20000);
export const id = z
  .string()
  .regex(/^[a-z0-9][a-z0-9_-]{0,99}$/i)
  .refine((v) => !(v in Object.prototype));
const pair = z.tuple([str, str]);
const link = z
  .string()
  .url()
  .refine((u) => {
    try {
      const url = new URL(u);
      return u.startsWith("https://") && !url.username && !url.password;
    } catch {
      return false;
    }
  });
const option = z.object({ id, text: pair }).strict();
export const question = z
  .object({
    id,
    level: z.number().int().min(1).max(3),
    lesson: id,
    prompt: pair,
    options: z.array(option).min(2).max(12),
    correct: z.array(id).min(1, "Нужен верный ответ"),
    explanation: pair,
  })
  .strict();
const node = z
  .object({
    id,
    text: pair,
    options: z.array(option.extend({ next: id, reason: pair })).min(2),
  })
  .strict();
const scenario = z
  .object({
    id,
    title: pair,
    type: id,
    start: id,
    nodes: z.array(node).min(1).max(100),
  })
  .strict();
const block = z
  .object({
    id,
    type: z.enum([
      "text",
      "rule",
      "question",
      "summary",
      "example",
      "archive",
      "warning",
      "table",
      "image",
      "video",
      "link",
    ]),
    text: pair,
    url: z.union([link, id]).optional(),
  })
  .strict();
const lesson = z
  .object({
    id,
    title: pair,
    duration: z.number().int().min(3).max(7),
    source: link,
    checked: str,
    blocks: z.array(block).min(1),
  })
  .strict();
const topic = z
  .object({
    id,
    icon: id,
    title: pair,
    goal: pair,
    lessons: z.array(lesson).min(1),
    items: z.array(question),
    scenario,
    sources: z.array(z.tuple([str, link])),
    archived: z.boolean().optional(),
  })
  .strict();
export const schema = z
  .object({
    schema: z.literal(2),
    version: id.optional(),
    locales: z.tuple([z.literal("ru"), z.literal("en")]),
    topics: z.array(topic).min(1).max(60),
    extras: z.array(scenario),
    threshold: z.number().positive().max(1),
    distribution: z.array(z.number().int().nonnegative()).length(3),
    exam: z.array(z.number().int().nonnegative()).length(3),
    diagnostic: z.array(id),
    media: z.array(
      z
        .object({
          id,
          data: z
            .string()
            .max(8000000)
            .regex(
              /^data:(image\/(webp|png|jpeg)|video\/(mp4|webm));base64,[\w+/]+=*$/,
            ),
        })
        .strict(),
    ),
  })
  .strict();
export type Course = z.infer<typeof schema>;
export type Topic = z.infer<typeof topic>;
export type Lesson = z.infer<typeof lesson>;
export type Block = z.infer<typeof block>;
export type Question = z.infer<typeof question>;
export type Scenario = z.infer<typeof scenario>;
export type Pair = z.infer<typeof pair>;
export function validate(data: unknown): string[] {
  const check = schema.safeParse(data);
  if (!check.success)
    return check.error.issues.map((e) => e.path.join(".") + " — " + e.message);
  const c = check.data,
    errors: string[] = [],
    ids = new Set<string>();
  function unique(list: { id: string }[], pool = new Set<string>()) {
    for (const { id } of list) {
      if (pool.has(id)) errors.push("Повтор ID " + id);
      pool.add(id);
    }
  }
  function graph(s: Scenario) {
    unique([s], ids);
    unique(s.nodes);
    const seen = new Set<string>(),
      stack = new Set<string>();
    const visit = (n: string): void => {
      if (stack.has(n)) {
        errors.push(s.id + " — цикл " + n);
        return;
      }
      if (seen.has(n)) return;
      seen.add(n);
      if (n === "pass" || n === "fail") return;
      const current = s.nodes.find((x) => x.id === n);
      if (!current) {
        errors.push(s.id + " — нет шага " + n);
        return;
      }
      unique(current.options);
      stack.add(n);
      current.options.forEach((o) => visit(o.next));
      stack.delete(n);
    };
    visit(s.start);
    for (const n of [...s.nodes.map((n) => n.id), "pass", "fail"])
      if (!seen.has(n)) errors.push(s.id + " — недоступный исход или шаг " + n);
  }
  unique(c.media, ids);
  unique(c.topics, ids);
  if (!c.distribution.some(Boolean) || !c.exam.some(Boolean))
    errors.push("Пустой план теста");
  if (
    c.diagnostic.length !== 8 ||
    new Set(c.diagnostic).size !== 8 ||
    c.diagnostic.some((k) => !c.topics.find((x) => x.id === k && !x.archived))
  )
    errors.push("Для диагностики нужны 8 разных активных тем");

  if (!c.topics.some((t) => !t.archived)) errors.push("Нужна активная тема");
  for (const t of c.topics) {
    unique(t.lessons, ids);
    unique(t.items, ids);
    for (const l of t.lessons) {
      unique(l.blocks, ids);
      for (const b of l.blocks) {
        if (b.type === "link" && !link.safeParse(b.url).success)
          errors.push(b.id + " — нужна ссылка HTTPS");
        if (
          ["image", "video"].includes(b.type) &&
          !c.media.some(
            (m) => m.id === b.url && m.data.startsWith("data:" + b.type + "/"),
          )
        )
          errors.push(b.id + " — нет медиа");
      }
    }
    for (const q of t.items) {
      unique(q.options);
      if (!t.lessons.some((l) => l.id === q.lesson))
        errors.push(q.id + " — нет урока");
      if (
        new Set(q.correct).size !== q.correct.length ||
        q.correct.some((i) => !q.options.some((o) => o.id === i)) ||
        q.correct.length === q.options.length
      )
        errors.push(q.id + " — проверь верные ответы");
    }
    if (t.items.length < 9) errors.push(t.id + " — требуется от 9 вопросов");
    c.distribution.forEach((n, i) => {
      if (
        t.items.filter((q) => q.level === i + 1).length < Math.max(n, c.exam[i])
      )
        errors.push(t.id + " — не хватает вопросов уровня " + (i + 1));
    });
    graph(t.scenario);
  }
  c.extras.forEach(graph);
  return errors;
}
