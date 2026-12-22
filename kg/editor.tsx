import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { course, version, uid, download, now, count, topics } from "./domain";
import {
  schema,
  validate,
  type Pair,
  type Course,
  type Topic,
  type Lesson,
  type Question,
  type Block,
} from "./schema";
import { t, tr, put, read, data } from "./store";
import { Content, Lab, Options } from "./study";
import { Shield, Art, I } from "./ui";
import { branch, repo, diff } from "./publisher.mjs";
function Field({
  name,
  value,
  set,
}: {
  name: string;
  value: Pair;
  set: (v: Pair) => void;
}) {
  return (
    <fieldset className="twins">
      <legend>{name}</legend>
      {(["RU", "EN"] as const).map((lang, i) => (
        <label key={lang}>
          {lang}
          <textarea
            value={value[i]}
            onChange={(e) =>
              set(i ? [value[0], e.target.value] : [e.target.value, value[1]])
            }
          />
        </label>
      ))}
    </fieldset>
  );
}
function move<T>(list: T[], a: number, b: number) {
  if (b >= 0 && b < list.length) list.splice(b, 0, ...list.splice(a, 1));
}
function duplicate(l: Lesson) {
  const x = structuredClone(l);
  x.id = uid();
  x.title = x.title.map((s) => s + " +") as Pair;
  x.blocks.forEach((b) => (b.id = uid()));
  return x;
}
function clone(m: Topic, blank = false) {
  const v = structuredClone(m);
  v.id = uid();
  v.scenario.id = uid();
  v.scenario.type = "custom";
  v.archived = false;
  v.title = blank
    ? ["Новая тема", "New topic"]
    : (v.title.map((s) => s + " +") as Pair);
  v.lessons = v.lessons.map(duplicate);
  v.items.forEach((q) => {
    q.id = uid();
    q.lesson = v.lessons[m.lessons.findIndex((l) => l.id === q.lesson)].id;
  });
  if (blank) {
    v.items = [];
    v.lessons = [
      {
        ...v.lessons[0],
        title: ["Урок", "Lesson"],
        blocks: [{ id: uid(), text: ["", ""], type: "text" }],
      },
    ];
    v.goal = ["", ""];
    v.scenario.title = ["", ""];
    v.scenario.nodes = [
      {
        id: "start",
        text: ["", ""],
        options: [
          { id: uid(), text: ["", ""], reason: ["", ""], next: "pass" },
          { id: uid(), text: ["", ""], reason: ["", ""], next: "fail" },
        ],
      },
    ];
    v.scenario.start = "start";
  }
  return v;
}
const types: Block["type"][] = [
  "text",
  "example",
  "warning",
  "rule",
  "table",
  "question",
  "image",
  "video",
  "link",
  "summary",
];
function Preview({ q }: { q: Question }) {
  const [a, answer] = useState<string[]>([]);
  return (
    <div>
      <Options q={q} answers={a} choose={answer} />
      <p>{tr(q.explanation)}</p>
    </div>
  );
}
export default function Editor() {
  const [c, set] = useState<Course>(() => structuredClone(course)),
    [index, pick] = useState(0),
    [li, select] = useState(0),
    [qi, test] = useState(0),
    [ei, extra] = useState(-1);
  const [size, width] = useState(false),
    [view, tab] = useState("lesson"),
    [status, show] = useState(""),
    [message, notify] = useState(""),
    [ready, init] = useState(false),
    [summary, report] = useState(""),
    [revision, base] = useState(version);
  const [showPreview, preview] = useState(false),
    [newType, kind] = useState<Block["type"]>("text");
  const seq = useRef(0),
    pending = useRef(Promise.resolve());
  const pendingEdits = useRef(false);
  useEffect(() => {
    let active = true;
    read("draft")
      .then((d) => {
        if (!active) return;
        if (d?.course && d.base) {
          set(d.course);
          base(d.base);
        }
        init(true);
      })
      .catch(() => init(true));
    const leave = (e: BeforeUnloadEvent) => {
      if (pendingEdits.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    addEventListener("beforeunload", leave);
    return () => {
      active = false;
      removeEventListener("beforeunload", leave);
    };
  }, []);
  const errors = validate(c),
    changes: string[] = diff(course, c);
  useEffect(() => {
    if (!ready) return;
    const n = ++seq.current;
    pendingEdits.current = true;
    show(t("Сохраняем…", "Saving…"));
    pending.current = pending.current
      .then(() =>
        put("draft", {
          schema: 2,
          base: revision,
          savedAt: now(),
          course: c,
          validationErrors: errors,
        }),
      )
      .then(() => {
        if (n === seq.current) {
          pendingEdits.current = false;
          show(t("Черновик сохранён", "Draft saved"));
        }
      })
      .catch(() =>
        show(
          t(
            "Не сохранено. Скачай резервную копию.",
            "Not saved. Download a backup.",
          ),
        ),
      );
  }, [c, ready, revision]);
  if (!ready) return <p>{t("Открываем черновик…", "Loading draft…")}</p>;
  const m = c.topics[index],
    l = m.lessons[li],
    q = m.items[qi],
    s = ei < 0 ? m.scenario : c.extras[ei];
  const update = (fn: () => void) => {
    fn();
    set(structuredClone(c));
  };
  const choose = (i: number) => {
    pick(i);
    select(0);
    test(0);
    extra(-1);
    preview(false);
  };
  const pkg = { schema: 2, branch, repo, base: revision, course: c, changes };
  const conflict = revision !== version;
  const menus = [
    ["lesson", t("Урок", "Lesson")],
    ["test", t("Вопросы", "Questions")],
    ["lab", t("Сценарий", "Scenario")],
    ["media", t("Медиатека", "Media")],
    ["release", t("Выпуск", "Release")],
  ];
  async function media(f: File) {
    if (
      ![
        "image/png",
        "image/jpeg",
        "image/webp",
        "video/mp4",
        "video/webm",
      ].includes(f.type) ||
      f.size > 5500000
    ) {
      notify(
        t(
          "Нужны PNG, JPEG, WebP, MP4 или WebM до 5,5 МБ.",
          "Use PNG, JPEG, WebP, MP4 or WebM up to 5.5 MB.",
        ),
      );
      return;
    }
    if (
      f.size > 2000000 &&
      !confirm(
        t(
          "Большой файл замедлит загрузку. Продолжить?",
          "Large file. Continue?",
        ),
      )
    )
      return;
    const fr = new FileReader();
    fr.onload = () => {
      const url = String(fr.result);
      if (
        !/^data:(image\/(png;base64,iVBOR|jpeg;base64,\/9j\/|webp;base64,UklGR)|video\/(webm;base64,GkXf|mp4;base64,AAAA))/.test(
          url,
        )
      ) {
        notify(t("Неверный формат", "Wrong format"));
        return;
      }
      update(() => c.media.push({ id: uid(), data: url }));
      notify(t("Добавлено", "Added"));
    };
    fr.onerror = () => notify(t("Ошибка чтения", "Read error"));
    fr.readAsDataURL(f);
  }
  async function restore(f: File) {
    try {
      if (f.size > 30000000) throw Error();
      const v = JSON.parse(await f.text());
      if (
        v.schema !== 2 ||
        v.branch !== branch ||
        v.repo !== repo ||
        typeof v.base !== "string"
      )
        throw Error();
      const parsed = schema.safeParse(v.course);
      if (!parsed.success) {
        notify(
          t("Сначала исправь ошибки пакета. ", "Fix the package first. ") +
            parsed.error.issues[0].path.join("."),
        );
        return;
      }
      if (
        !confirm(
          t(
            "Заменить локальный черновик этой копией?",
            "Replace local draft with this copy?",
          ),
        )
      )
        return;
      choose(0);
      base(v.base);
      set(parsed.data);
      notify(t("Пакет открыт локально", "Opened locally"));
    } catch {
      notify(
        t(
          "Пакет не подходит. Проверь формат и ветку.",
          "Invalid package or destination.",
        ),
      );
    }
  }
  return (
    <div className="stack cms">
      <h1>{t("Редактор курса", "Course editor")}</h1>
      <section className="box stack">
        <div className="row">
          <b>
            {c.topics.length} {t("тем", "topics")}
          </b>
          {c.topics.flatMap((x) => x.lessons).length} {t("уроков", "lessons")} ·{" "}
          {c.extras.length + c.topics.length} {t("заданий", "tasks")} ·{" "}
          {c.topics.flatMap((x) => x.items).length} {t("вопросов", "questions")}{" "}
          · {t("Без перевода", "Missing translations")}{" "}
          {errors.filter((x) => /\.[01] —/.test(x)).length}
        </div>
        <div className="line">
          <span role="status">{status}</span>
          <button onClick={() => download("draft.json", JSON.stringify(pkg))}>
            {t("Резервная копия", "Backup")}
          </button>
        </div>
        <details open={!!errors.length}>
          <summary>
            {t("Проверка", "Validation")} · {errors.length}
          </summary>
          {errors.slice(0, 15).map((x, i) => (
            <p className="error" key={i}>
              {x}
            </p>
          ))}
        </details>
        {conflict && (
          <p role="alert">
            {t(
              "Конфликт ревизий. Выпуск остановлен, черновик сохранён.",
              "Revision conflict. Release stopped, draft retained.",
            )}{" "}
            {revision} → {version} · {changes.join(", ")}
          </p>
        )}
        {message && <p role="status">{message}</p>}
      </section>
      <div className="editorGrid">
        <section className="box stack">
          <h2>{t("Структура", "Structure")}</h2>
          <div className="row">
            <button
              onClick={() =>
                update(() => {
                  c.topics.push(clone(m, true));
                  choose(c.topics.length - 1);
                })
              }
            >
              + {t("Тема", "Topic")}
            </button>
            <button
              onClick={() =>
                update(() => {
                  c.topics.push(clone(m));
                  choose(c.topics.length - 1);
                })
              }
            >
              {t("Копия", "Copy")}
            </button>
          </div>
          <div className="tree">
            {c.topics.map((x, i) => (
              <button
                key={x.id}
                draggable
                onDragStart={(e) =>
                  e.dataTransfer.setData("text/plain", String(i))
                }
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  const j = Number(e.dataTransfer.getData("text/plain"));
                  if (Number.isInteger(j) && c.topics[j])
                    update(() => {
                      move(c.topics, j, i);
                      choose(i);
                    });
                }}
                aria-pressed={i === index}
                onClick={() => choose(i)}
              >
                {i + 1}. {tr(x.title)} {x.archived ? " · ◌" : ""}
              </button>
            ))}
          </div>
          <div className="row">
            {[-1, 1].map((d) => (
              <button
                key={d}
                aria-label={
                  d < 0 ? t("Выше", "Move up") : t("Ниже", "Move down")
                }
                disabled={!c.topics[index + d]}
                onClick={() =>
                  update(() => {
                    move(c.topics, index, index + d);
                    choose(index + d);
                  })
                }
              >
                {d < 0 ? "↑" : "↓"}
              </button>
            ))}
            <button onClick={() => update(() => (m.archived = !m.archived))}>
              {m.archived ? t("Вернуть", "Restore") : t("В архив", "Archive")}
            </button>
          </div>
        </section>
        <section className="box stack">
          <div className="row">
            {menus.map(([k, v]) => (
              <button
                key={k}
                id={"cms-" + k}
                aria-pressed={view === k}
                onClick={() => {
                  tab(k);
                  preview(false);
                }}
              >
                {v}
              </button>
            ))}
          </div>
          <h2>{tr(m.title)}</h2>
          {view === "lesson" && (
            <>
              <details>
                <summary>{t("Название и цель", "Title and goal")}</summary>
                <Field
                  name={t("Название", "Title")}
                  value={m.title}
                  set={(v) => update(() => (m.title = v))}
                />
                <Field
                  name={t("Цель", "Objective")}
                  value={m.goal}
                  set={(v) => update(() => (m.goal = v))}
                />
              </details>
              <select
                value={li}
                aria-label={t("Урок", "Lesson")}
                onChange={(e) => select(+e.target.value)}
              >
                {m.lessons.map((v, j) => (
                  <option value={j} key={v.id}>
                    {j + 1}. {tr(v.title)}
                  </option>
                ))}
              </select>
              <div className="row">
                <button
                  id="copy-lesson"
                  onClick={() =>
                    update(() => {
                      m.lessons.push(duplicate(l));
                      select(m.lessons.length - 1);
                    })
                  }
                >
                  {t("Копировать урок", "Copy lesson")}
                </button>
                <button
                  onClick={() =>
                    update(() => {
                      m.lessons.push({
                        ...duplicate(l),
                        title: ["Новый урок", "New lesson"],
                        blocks: [],
                      });
                      select(m.lessons.length - 1);
                    })
                  }
                >
                  + {t("Урок", "Lesson")}
                </button>
                {[-1, 1].map((d) => (
                  <button
                    key={d}
                    aria-label={
                      d < 0
                        ? t("Урок выше", "Earlier lesson")
                        : t("Урок ниже", "Later lesson")
                    }
                    disabled={!m.lessons[li + d]}
                    onClick={() =>
                      update(() => {
                        move(m.lessons, li, li + d);
                        select(li + d);
                      })
                    }
                  >
                    {d < 0 ? "↑" : "↓"}
                  </button>
                ))}
              </div>
              <Field
                name={t("Заголовок урока", "Lesson title")}
                value={l.title}
                set={(v) => update(() => (l.title = v))}
              />
              <label>
                {t("Источник", "Source")}
                <input
                  value={l.source}
                  onChange={(e) => update(() => (l.source = e.target.value))}
                />
              </label>
              {l.blocks.map((b, j) => (
                <details key={b.id} open={!b.text[0] || b.type === "image"}>
                  <summary>
                    {j + 1} · {b.type} · {tr(b.text).slice(0, 45)}
                  </summary>
                  <Field
                    name={
                      ["image", "video"].includes(b.type)
                        ? t("Описание", "Description")
                        : t("Текст", "Text")
                    }
                    value={b.text}
                    set={(v) => update(() => (b.text = v))}
                  />
                  {b.type === "link" && (
                    <label>
                      HTTPS
                      <input
                        value={b.url || ""}
                        onChange={(e) => update(() => (b.url = e.target.value))}
                      />
                    </label>
                  )}
                  {["image", "video"].includes(b.type) && (
                    <select
                      aria-label={t("Файл", "File")}
                      value={b.url || ""}
                      onChange={(e) => update(() => (b.url = e.target.value))}
                    >
                      <option value="">{t("Медиатека", "Media")}</option>
                      {c.media.map((v, i) => (
                        <option key={v.id} value={v.id}>
                          {i + 1} · {v.data.slice(5, 15)}
                        </option>
                      ))}
                    </select>
                  )}
                  <div className="row">
                    <button
                      disabled={!j}
                      onClick={() => update(() => move(l.blocks, j, j - 1))}
                    >
                      ↑
                    </button>
                    <button
                      disabled={j === l.blocks.length - 1}
                      onClick={() => update(() => move(l.blocks, j, j + 1))}
                    >
                      ↓
                    </button>
                    <button
                      onClick={() => {
                        if (confirm(t("Удалить блок?", "Remove block?")))
                          update(() => l.blocks.splice(j, 1));
                      }}
                    >
                      {t("Удалить", "Remove")}
                    </button>
                  </div>
                </details>
              ))}
              <div className="row">
                <select
                  id="block-type"
                  aria-label={t("Тип блока", "Block type")}
                  value={newType}
                  onChange={(e) => kind(e.target.value as Block["type"])}
                >
                  {types.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
                <button
                  id="add-block"
                  onClick={() =>
                    update(() =>
                      l.blocks.push({
                        type: newType,
                        text: ["", ""],
                        id: uid(),
                      }),
                    )
                  }
                >
                  + {t("Блок", "Block")}
                </button>
              </div>
            </>
          )}
          {view === "test" && (
            <>
              <select
                aria-label={t("Вопрос", "Question")}
                value={qi}
                onChange={(e) => test(+e.target.value)}
              >
                {m.items.map((p, i) => (
                  <option key={p.id} value={i}>
                    {i + 1} · {tr(p.prompt).slice(0, 55)}
                  </option>
                ))}
              </select>
              <button
                id="add-question"
                onClick={() =>
                  update(() => {
                    m.items.push({
                      id: uid(),
                      level: 1,
                      lesson: l.id,
                      prompt: ["", ""],
                      options: [
                        { id: uid(), text: ["", ""] },
                        { id: uid(), text: ["", ""] },
                      ],
                      correct: [],
                      explanation: ["", ""],
                    });
                    test(m.items.length - 1);
                  })
                }
              >
                + {t("Вопрос", "Question")}
              </button>
              {q && (
                <>
                  <Field
                    name={t("Вопрос", "Question")}
                    value={q.prompt}
                    set={(v) => update(() => (q.prompt = v))}
                  />
                  <label>
                    {t("Уровень", "Level")}
                    <select
                      value={q.level}
                      onChange={(e) =>
                        update(() => (q.level = +e.target.value))
                      }
                    >
                      {[1, 2, 3].map((n) => (
                        <option key={n}>{n}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {t("Урок", "Lesson")}
                    <select
                      value={q.lesson}
                      onChange={(e) =>
                        update(() => (q.lesson = e.target.value))
                      }
                    >
                      {m.lessons.map((l) => (
                        <option key={l.id} value={l.id}>
                          {tr(l.title)}
                        </option>
                      ))}
                    </select>
                  </label>
                  {q.options.map((o, i) => (
                    <div key={o.id}>
                      <Field
                        name={t("Ответ ", "Answer ") + (i + 1)}
                        value={o.text}
                        set={(v) => update(() => (o.text = v))}
                      />
                      <label className="choice">
                        <input
                          type="checkbox"
                          checked={q.correct.includes(o.id)}
                          onChange={() =>
                            update(
                              () =>
                                (q.correct = q.correct.includes(o.id)
                                  ? q.correct.filter((v) => v !== o.id)
                                  : [...q.correct, o.id]),
                            )
                          }
                        />
                        {t("Верно", "Correct")}
                      </label>
                    </div>
                  ))}
                  <button
                    onClick={() =>
                      update(() =>
                        q.options.push({ id: uid(), text: ["", ""] }),
                      )
                    }
                  >
                    + {t("Ответ", "Option")}
                  </button>
                  <Field
                    name={t("Объяснение", "Explanation")}
                    value={q.explanation}
                    set={(v) => update(() => (q.explanation = v))}
                  />
                </>
              )}
            </>
          )}
          {view === "lab" && (
            <>
              <select
                value={ei}
                aria-label={t("Тренажёр", "Practice")}
                onChange={(e) => extra(+e.target.value)}
              >
                <option value="-1">{tr(m.scenario.title)}</option>
                {c.extras.map((x, i) => (
                  <option key={x.id} value={i}>
                    {tr(x.title)}
                  </option>
                ))}
              </select>
              <Field
                name={t("Название", "Title")}
                value={s.title}
                set={(v) => update(() => (s.title = v))}
              />
              {s.type === "password" ? (
                <p>
                  {t(
                    "Условия ввода защищены кодом курса.",
                    "Input rules are fixed by the course.",
                  )}
                </p>
              ) : (
                <>
                  <label>
                    {t("Начало", "Start")}
                    <select
                      value={s.start}
                      onChange={(e) => update(() => (s.start = e.target.value))}
                    >
                      {s.nodes.map((n) => (
                        <option key={n.id}>{n.id}</option>
                      ))}
                    </select>
                  </label>
                  {s.nodes.map((n) => (
                    <details key={n.id}>
                      <summary>
                        {n.id} · {tr(n.text).slice(0, 45)}
                      </summary>
                      <Field
                        name={t("Ситуация", "Situation")}
                        value={n.text}
                        set={(v) => update(() => (n.text = v))}
                      />
                      {n.options.map((o) => (
                        <div className="stack" key={o.id}>
                          <Field
                            name={t("Выбор", "Choice")}
                            value={o.text}
                            set={(v) => update(() => (o.text = v))}
                          />
                          <Field
                            name={t("Последствие", "Outcome")}
                            value={o.reason}
                            set={(v) => update(() => (o.reason = v))}
                          />
                          <select
                            className="target"
                            aria-label={t("Переход", "Destination")}
                            value={o.next}
                            onChange={(e) =>
                              update(() => (o.next = e.target.value))
                            }
                          >
                            <option value="pass">{t("Зачёт", "Pass")}</option>
                            <option value="fail">{t("Повтор", "Retry")}</option>
                            {s.nodes.map((v) => (
                              <option key={v.id}>{v.id}</option>
                            ))}
                          </select>
                        </div>
                      ))}
                      <button
                        onClick={() =>
                          update(() =>
                            n.options.push({
                              id: uid(),
                              text: ["", ""],
                              reason: ["", ""],
                              next: "fail",
                            }),
                          )
                        }
                      >
                        + {t("Выбор", "Choice")}
                      </button>
                    </details>
                  ))}
                  <button
                    onClick={() =>
                      update(() =>
                        s.nodes.push({
                          id: "n" + s.nodes.length,
                          text: ["", ""],
                          options: ["pass", "fail"].map((next) => ({
                            id: uid(),
                            text: ["", ""],
                            next,
                            reason: ["", ""],
                          })),
                        }),
                      )
                    }
                  >
                    + {t("Шаг с двумя исходами", "Step with two outcomes")}
                  </button>
                </>
              )}
            </>
          )}
          {view === "media" && (
            <>
              <label>
                {t("Добавить файл", "Add file")}
                <input
                  type="file"
                  id="media"
                  accept="image/jpeg,image/webp,image/png,video/webm,video/mp4"
                  onChange={(e) => {
                    if (e.target.files?.[0]) media(e.target.files[0]);
                  }}
                />
              </label>
              <div className="twins">
                {["light", "dark"].map((theme) => (
                  <div data-theme={theme} className="swatch" key={theme}>
                    <Shield />
                    <Art m={m} />
                    {tr(m.title)}
                    {c.media.map((v, i) => (
                      <figure key={v.id}>
                        {v.data.startsWith("data:image") ? (
                          <img src={v.data} alt={"#" + (i + 1)} />
                        ) : (
                          <video controls src={v.data} />
                        )}
                        <figcaption>#{i + 1}</figcaption>
                      </figure>
                    ))}
                  </div>
                ))}
              </div>
            </>
          )}
          {view === "release" && (
            <>
              <b>
                {repo} · {branch}
              </b>
              <p>
                {t("Базовая ревизия материалов", "Base content revision")} ·{" "}
                {revision}
              </p>
              <p>{changes.join(" · ") || t("Изменений нет", "No changes")}</p>
              <button
                id="release"
                disabled={!!errors.length || conflict || !changes.length}
                onClick={() =>
                  download("kg2-package.json", JSON.stringify(pkg))
                }
              >
                {t("Скачать пакет изменений", "Export changes")}
              </button>
              <label>
                {t("Открыть пакет", "Open package")}
                <input
                  id="restore"
                  type="file"
                  accept=".json"
                  onChange={(e) => {
                    if (e.target.files?.[0]) restore(e.target.files[0]);
                  }}
                />
              </label>
              <p>
                {t(
                  "Владелец проверяет пакет командой node kg/publish.mjs в чистой бета-ветке. Отправка в GitHub — отдельный шаг после проверки изменений.",
                  "The owner runs node kg/publish.mjs in a clean beta checkout. Pushing to GitHub is a separate step after review.",
                )}
              </p>
              {!navigator.onLine && (
                <p>
                  {t(
                    "Публикация требует сети.",
                    "Publishing requires a connection.",
                  )}
                </p>
              )}
              <button
                onClick={() => {
                  if (
                    confirm(
                      t(
                        "Вернуть текущую опубликованную версию в черновик?",
                        "Reset draft to published version?",
                      ),
                    )
                  ) {
                    choose(0);
                    set(structuredClone(course));
                    base(version);
                  }
                }}
              >
                {t("Вернуть опубликованное", "Restore published version")}
              </button>
              <p>
                {t("Пройдено на устройстве", "Local progress")} · {count(data)}{" "}
                / {topics.length}
              </p>
              <label>
                {t("Обезличенная сводка", "Anonymous summary")}
                <input
                  type="file"
                  accept=".json"
                  onChange={async (e) => {
                    try {
                      const f = e.target.files![0];
                      if (f.size > 50000) throw Error();
                      const r = z
                        .object({
                          schema: z.literal(1),
                          topics: z.array(
                            z
                              .object({
                                id: z.string(),
                                score: z.number().min(0).max(100).nullable(),
                                credit: z.boolean(),
                              })
                              .strict(),
                          ),
                        })
                        .strict()
                        .parse(JSON.parse(await f.text()));
                      report(
                        r.topics.filter((x) => x.credit).length +
                          " / " +
                          r.topics.length,
                      );
                    } catch {
                      report(t("Неверная сводка", "Invalid summary"));
                    }
                  }}
                />
              </label>
              <output>{summary}</output>
            </>
          )}
          {["lesson", "lab", "test"].includes(view) && (
            <>
              <div className="row">
                <button
                  id="preview"
                  disabled={view === "lab" && errors.length > 0}
                  onClick={() => preview(!showPreview)}
                >
                  {t("Предпросмотр", "Preview")}
                </button>
                <button onClick={() => width(!size)}>
                  {size ? t("Компьютер", "Desktop") : t("Телефон", "Phone")}
                </button>
              </div>
              {showPreview && (
                <section
                  className="stack swatch"
                  id="preview-area"
                  style={{ maxWidth: size ? 360 : "100%" }}
                >
                  {view === "lesson" ? (
                    <>
                      <h2>{tr(l.title)}</h2>
                      {l.blocks.map((b) => (
                        <Content b={b} key={b.id} c={c} />
                      ))}
                    </>
                  ) : view === "lab" && !errors.length ? (
                    <Lab key={JSON.stringify(s)} s={s} preview />
                  ) : q ? (
                    <Preview key={q.id} q={q} />
                  ) : (
                    t("Добавь вопрос", "Add a question")
                  )}
                </section>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
