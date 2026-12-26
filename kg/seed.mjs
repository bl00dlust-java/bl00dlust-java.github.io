import { old, notes, sims, plain } from "./legacy.mjs";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { validate } from "./schema.ts";
const lines = (name) =>
  readFileSync("kg/" + name + ".txt", "utf8")
    .trim()
    .split(/\n+/)
    .map((line) =>
      line
        .trim()
        .split("|")
        .map((v) => v.trim().split("~")),
    );
const words = lines("lessons"),
  previous = lines("previous"),
  labs = lines("labs");
// A multiple-answer item must have its own four choices from the same scenario.
// Row format: id | prompt | correct | distractor | correct | distractor | explanation.
const multiple = new Map();
for (const [[id], ...pairs] of lines("multiple")) {
  if (
    multiple.has(id) ||
    pairs.length !== 6 ||
    pairs.some((pair) => pair.length !== 2)
  )
    throw Error("Invalid multiple-choice row: " + id);
  multiple.set(id, pairs);
}
const source = {
  p: "https://consumer.ftc.gov/articles/how-recognize-avoid-phishing-scams",
  a: "https://consumer.ftc.gov/articles/how-recover-your-hacked-email-or-social-media-account",
  b: "https://www.cbr.ru/faq/information_security/",
  c: "https://www.unicef.org/stories/how-to-stop-cyberbullying",
  d: "https://consumer.ftc.gov/consumer-alerts/2023/03/scammers-use-ai-enhance-their-family-emergency-schemes",
  w: "https://consumer.ftc.gov/articles/are-public-wi-fi-networks-safe-what-you-need-know",
  s: "https://consumer.ftc.gov/articles/how-protect-your-privacy-online",
};
const pair = (x, y) => [x, y];
const option = (v, i) => ({ id: "o" + i, text: v });
const question = (
  id,
  level,
  lesson,
  prompt,
  options,
  correct,
  explanation,
) => ({
  id,
  level,
  lesson,
  prompt,
  options: options.map(option),
  correct: correct.map((i) => "o" + i),
  explanation,
});
const legacyRef = [
  [0, 1, 2, 2, 1],
  [0, 1, 2, 2, 2],
  [0, 1, 2, 0, 2],
  [0, 1, 2, 0, 1],
  [0, 1, 1, 2, 2],
  [0, 2, 1, 1, 1],
];
const topics = lines("topics").map(
  ([[id], icon, title, goal, task, [src]], i) => {
    const prev = old.find((x) => x.id === id),
      index = old.indexOf(prev);
    const rows = words.slice(i * 3, i * 3 + 3);
    const lessons = rows.map(([name, story, yes, no, why, action], j) => {
      const blocks = [
        ["example", story],
        ["rule", yes],
        ["text", why],
        ["question", action],
        ["summary", yes],
      ].map(([type, text], k) => ({ type, text, id: id + "-" + j + "-b" + k }));
      if (prev)
        blocks.splice(3, 0, {
          id: id + "-" + j + "-old",
          type: "archive",
          text: [plain(prev.lessons[j][1] + notes[id][j]), "RU"],
        });
      return {
        id: id + "-" + j,
        title: name,
        duration: 3 + j,
        blocks,
        source:
          id === "passwords"
            ? "https://consumer.ftc.gov/articles/creating-strong-passwords-and-other-ways-protect-your-accounts"
            : id === "mobile" && j < 2
              ? "https://consumer.ftc.gov/articles/how-protect-your-phone-hackers"
              : source[src],
        checked: "2026-12-22",
      };
    });
    const items = prev
      ? prev.quiz.map(([q, o, r, e], j) => {
          let [p, a, b, c, why] = previous[index * 5 + j].flat();
          return question(
            "old-" + id + "-" + j,
            [1, 1, 2, 2, 3][j],
            lessons[legacyRef[index][j]].id,
            [q, p],
            o.map((x, k) => [x, [a, b, c][k]]),
            [r],
            [e, why],
          );
        })
      : [];
    const nodes = rows.map(([name, story, yes, no, why, action], j) => {
      const lid = lessons[j].id;
      const prefix = id + "-q" + j;
      if (!prev)
        items.push(
          question(
            prefix + "b",
            1,
            lid,
            [
              "Что посоветуешь по теме «" + name[0] + "»?",
              "What would you recommend for “" + name[1] + "”?",
            ],
            [yes, no],
            [0],
            why,
          ),
        );
      items.push(
        question(
          prefix + "a",
          prev ? [1, 2, 3][j] : 2,
          lid,
          story,
          [yes, no],
          [0],
          why,
        ),
      );
      if (!prev || j === 2) {
        const key = prefix + "c";
        if (!multiple.has(key)) throw Error("Missing question: " + key);
        const [prompt, a, b, c, d, explanation] = multiple.get(key);
        items.push(
          question(key, 3, lid, prompt, [a, b, c, d], [0, 2], explanation),
        );
        multiple.delete(key);
      }
      return {
        id: "n" + j,
        text: story,
        options: [
          {
            id: "yes",
            text: yes,
            next: j === 2 ? "pass" : "n" + (j + 1),
            reason: why,
          },
          { id: "no", text: no, next: "fail", reason: why },
        ],
      };
    });
    return {
      id,
      icon: icon[0],
      title,
      goal,
      lessons,
      items,
      scenario: {
        id: "final-" + id,
        title: task,
        type: id === "passwords" ? "password" : id,
        start: "n0",
        nodes,
      },
      sources: prev?.sources || [],
    };
  },
);
const extras = sims
  .filter((s, i) => labs[i]?.length === 6)
  .map((s, i) => {
    const [title, p, a, b, c, e] = labs[i].flat();
    return {
      id: s.id,
      title: [s.title, title],
      type: "extra",
      start: "n0",
      nodes: [
        {
          id: "n0",
          text: [s.prompt, p],
          options: s.options.map((x, k) => ({
            id: "o" + k,
            text: [x, [a, b, c][k]],
            next: s.correctIndex === k ? "pass" : "fail",
            reason: [s.explanation, e],
          })),
        },
      ],
    };
  });
const seed = {
  schema: 2,
  topics,
  extras,
  threshold: 0.75,
  distribution: [2, 2, 1],
  exam: [1, 1, 0],
  locales: ["ru", "en"],
  media: [],
  diagnostic: [
    "basics",
    "passwords",
    "phishing",
    "privacy",
    "devices",
    "calls",
    "money",
    "ai",
  ].filter((id) => topics.some((t) => t.id === id)),
};
const course = existsSync("kg/release.json")
  ? JSON.parse(readFileSync("kg/release.json")).course
  : seed;
const errors = validate(course);
if (
  !existsSync("kg/release.json") &&
  (multiple.size !== 0 ||
    old.length !== 6 ||
    topics.length !== 12 ||
    extras.length !== 15 ||
    topics.flatMap((t) => t.items).length !== 108 ||
    topics.flatMap((t) => t.lessons).length !== 36 ||
    previous.length !== 30)
)
  throw Error("Content inventory mismatch");
if (errors.length) throw Error(errors.join("\n"));
const version = createHash("sha256")
  .update(JSON.stringify(course))
  .digest("hex")
  .slice(0, 12);
writeFileSync("kg/generated.json", JSON.stringify({ ...course, version }));
console.log(
  version,
  course.topics.length,
  "modules",
  course.topics.reduce((n, t) => n + t.items.length, 0),
  "questions",
  course.extras.length,
  "extra labs",
);
writeFileSync(
  "kg/glyphs.ts",
  "export " +
    readFileSync("js/icons.js", "utf8")
      .split("function icon")[0]
      .replace("const glyphs", "const glyphs:Record<string,string>"),
);
