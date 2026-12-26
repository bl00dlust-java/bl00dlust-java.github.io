import { useEffect, useState, useRef } from "react";
import {
  type Data,
  type Attempt,
  find,
  uid,
  now,
  course,
  topics,
  exercises,
  correct,
  grade,
  start,
  suggest,
  credit,
  assess,
  outcome,
  union,
  shuffle,
} from "./domain";
import {
  data,
  change,
  save,
  flush,
  refresh,
  status,
  pref,
  tr,
  t,
  en,
} from "./store";
import { I, href, go, step, Dialog, External, Empty, Art } from "./ui";
import type {
  Topic,
  Lesson,
  Block,
  Course,
  Scenario,
  Question,
  Pair,
} from "./schema";
export function Content({ b, c = course }: { b: Block; c?: Course }) {
  const media = c.media.find((m) => m.id === b.url);
  const text = tr(b.text);
  switch (b.type) {
    case "archive":
      return (
        <details>
          <summary>
            {t("Подробнее из первого курса", "Original edition")} · RU
          </summary>
          <div lang="ru" className="pre">
            {b.text[0]}
          </div>
        </details>
      );
    case "image":
      return (
        <figure>
          <img src={media?.data} alt={text} />
          <figcaption>{text}</figcaption>
        </figure>
      );
    case "video":
      return (
        <>
          <video controls src={media?.data} aria-label={text} />
          <p>{text}</p>
        </>
      );
    case "link":
      return b.url?.startsWith("https://") ? (
        <External url={b.url}>{text}</External>
      ) : (
        <p>{text}</p>
      );
    case "table":
      return (
        <table>
          <tbody>
            {text.split("\n").map((r, i) => (
              <tr key={i}>
                {r
                  .split("|")
                  .map((v, k) =>
                    i ? <td key={k}>{v}</td> : <th key={k}>{v}</th>,
                  )}
              </tr>
            ))}
          </tbody>
        </table>
      );
    default: {
      const labels = {
        summary: t("Вывод", "Takeaway"),
        example: t("Ситуация", "Situation"),
        question: t("Попробуй", "Try it"),
        warning: t("Важно", "Important"),
        rule: t("Правило", "Rule"),
        text: "",
      };
      return (
        <div className={"block " + b.type}>
          {labels[b.type] && <b>{labels[b.type]}</b>}
          <p>{text}</p>
        </div>
      );
    }
  }
}
function Notes({ l, block }: { l: Lesson; block: string }) {
  const parts = l.blocks.filter(
    (b) =>
      !["archive", "summary", "rule"].includes(b.type) ||
      data.marks.includes(b.id) ||
      data.notes.some((n) => n.block === b.id),
  );
  const [id, choose] = useState(block);
  const b =
    parts.find((x) => x.id === id) ||
    parts.find(
      (x) =>
        data.notes.some((n) => n.block === x.id) || data.marks.includes(x.id),
    ) ||
    parts[0] ||
    l.blocks[0];

  const notes = data.notes.filter((n) => n.block === b.id),
    mark = data.marks.includes(b.id);
  const [show, setShow] = useState(!!block && notes.length > 0);
  return (
    <div className="notes">
      <div className="row">
        <button
          aria-pressed={mark}
          onClick={() =>
            change(
              (d) =>
                (d.marks = mark
                  ? d.marks.filter((x) => x !== b.id)
                  : [...d.marks, b.id]),
            )
          }
        >
          <I n="bookmark" />
          {mark ? t("В закладках", "Saved") : t("Закладка", "Bookmark")}
        </button>
        <button onClick={() => setShow(!show)} aria-expanded={show}>
          <I n="edit" />
          {t("Заметки", "Notes")} {notes.length || ""}
        </button>
      </div>
      {show && (
        <label>
          {t("Фрагмент урока", "Lesson passage")}
          <select value={b.id} onChange={(e) => choose(e.target.value)}>
            {parts.map((x, i) => (
              <option key={x.id} value={x.id}>
                {i + 1}. {tr(x.text).slice(0, 40)}
                {tr(x.text).length > 40 ? "…" : ""}{" "}
                {data.marks.includes(x.id) ? "★" : ""}{" "}
                {data.notes.some((n) => n.block === x.id) ? "✎" : ""}
              </option>
            ))}
          </select>
        </label>
      )}
      {show &&
        [...notes, ...(!notes.length ? [undefined] : [])].map((n, i) => (
          <div className="row" key={i}>
            <textarea
              aria-label={t("Текст заметки", "Note text")}
              value={n?.text || ""}
              maxLength={8000}
              onChange={(e) => {
                const text = e.target.value;
                change((d) => {
                  if (n) {
                    n.text = text;
                    n.updated = now();
                  } else
                    d.notes.push({
                      id: uid(),
                      block: b.id,
                      lesson: l.id,
                      text,
                      updated: now(),
                    });
                });
              }}
            />
            {n && (
              <button
                onClick={() => {
                  if (confirm(t("Удалить заметку?", "Delete note?")))
                    change(
                      (d) => (d.notes = d.notes.filter((v) => v.id !== n.id)),
                    );
                }}
              >
                {t("Удалить", "Delete")}
              </button>
            )}
          </div>
        ))}
    </div>
  );
}
export function Reader({
  m,
  index,
  block,
}: {
  m: Topic;
  index: number;
  block: string;
}) {
  const l = m.lessons[index],
    p = data.prefs;
  useEffect(() => {
    if (!l) return;
    const pos = data.reading[l.id]?.offset || 0;
    change((d) => {
      d.started ??= now();
      d.last = href("module", m.id, index).slice(2);
      d.reading[l.id] ??= { block: l.blocks[0].id, offset: 0, updated: now() };
    });
    let timer = 0,
      active = true;
    function persist() {
      const b = l.blocks.find(
        (x) =>
          (document.getElementById(x.id)?.getBoundingClientRect().bottom || 0) >
          85,
      );
      if (data.reading[l.id])
        change(
          (d) =>
            (d.reading[l.id] = {
              block: b?.id || l.blocks[0].id,
              offset: Math.max(0, scrollY),
              updated: now(),
            }),
        );
    }
    const onScroll = () => {
      clearTimeout(timer);
      timer = window.setTimeout(persist, 160);
    };
    document.fonts.ready.then(() => {
      if (active) {
        if (block && l.blocks.some((b) => b.id === block))
          document.getElementById(block)?.scrollIntoView();
        else scrollTo(0, pos);
        addEventListener("scroll", onScroll);
      }
    });
    return () => {
      active = false;
      clearTimeout(timer);
      removeEventListener("scroll", onScroll);
    };
  }, [l, block]);
  if (!l) return <Empty>{t("Урок не найден", "Lesson missing")}</Empty>;
  const last = index + 1 === m.lessons.length;
  return (
    <article className="read stack">
      <div className="line">
        <a href="#/course">{tr(m.title)}</a>
        <div className="row">
          <button
            aria-label={t("Мельче", "Smaller")}
            disabled={p.size <= 16}
            onClick={() => pref({ size: p.size - 2 })}
          >
            A−
          </button>
          <button
            aria-label={t("Крупнее", "Larger")}
            disabled={p.size >= 26}
            onClick={() => pref({ size: p.size + 2 })}
          >
            A+
          </button>
        </div>
      </div>
      <div className="row">
        {m.lessons.map((v, j) => (
          <a
            key={v.id}
            className={"btn " + (index === j ? "primary" : "")}
            href={href("module", m.id, j)}
            aria-label={tr(v.title)}
          >
            {data.lessons.includes(v.id) ? "✓ " : ""}
            {j + 1}
          </a>
        ))}
        <small>
          <I n="schedule" /> {l.duration} {t("мин", "min")}
        </small>
      </div>
      <h1>{tr(l.title)}</h1>
      {l.blocks
        .filter(
          (b) =>
            b.type !== "summary" ||
            !l.blocks.some(
              (x) => x.type === "rule" && tr(x.text) === tr(b.text),
            ),
        )
        .map((b) => (
          <section key={b.id} id={b.id}>
            <Content b={b} />
          </section>
        ))}
      <Notes l={l} block={block} />
      {m.id === "devices" && find("mobile") && (
        <a href={href("module", "mobile", 2)}>
          Wi-Fi · {t("Отдельный урок", "Related lesson")}
        </a>
      )}
      <small>
        <External url={l.source}>
          {t("Источник", "Source")} · {new URL(l.source).hostname}
        </External>{" "}
        · {l.checked}
      </small>
      <div className="actions row">
        <button
          className="primary"
          id="lesson-next"
          onClick={() => {
            change((d) => {
              d.lessons = union(d.lessons, [l.id]);
              d.reading[l.id].offset = 0;
            });
            go(last ? step(m).next : href("module", m.id, index + 1));
          }}
        >
          {last
            ? t("Завершить уроки", "Finish lessons")
            : t("Следующий урок", "Next lesson")}
          <I n="arrow_forward" />
        </button>
        <a href={step(m).quiz}>{t("Тест", "Test")}</a>
      </div>
    </article>
  );
}
const grades: Pair[] = [
  ["Нужно хотя бы 12 символов.", "Use at least 12 characters."],
  [
    "Замени повтор или известный шаблон.",
    "Replace the repetition or predictable pattern.",
  ],
  ["Убери очевидную последовательность.", "Remove the obvious sequence."],
  ["Увеличь длину до 16 символов.", "Use at least 16 characters."],
  ["Выбери уникальную фразу.", "Use a unique phrase."],
  [
    "От 16 символов, без явных повторов и совпадений с другим сервисом.",
    "At least 16 characters, no obvious repetition or reuse.",
  ],
];
const endings: Pair[] = [
  [
    "В учебном сценарии посторонний вошёл в аккаунт. Пароль от другого сервиса совпал.",
    "Someone signed in using a password from another practice service.",
  ],
  [
    "В этой ситуации доступ оказался под угрозой",
    "Access was at risk in this situation",
  ],
  [
    "Вход остановлен, но пароль стоит заменить",
    "Sign-in stopped, but replace the reused password",
  ],
  ["Фразу можно улучшить", "Improve your phrase"],
  ["Подключи дополнительное подтверждение", "Enable a second factor"],
  ["Ты защитил учебный аккаунт!", "You secured the practice account!"],
];
type Result = { ok: boolean; title: Pair; reason: Pair };
export function Password({
  finish,
  preview = false,
}: {
  finish: (r: Result, a: string[]) => void;
  preview?: boolean;
}) {
  const box = useRef<HTMLInputElement>(null);
  const [level, set] = useState(0),
    [show, reveal] = useState(false);
  const saved = preview ? [] : data.training["final-passwords"] || [];
  const [reuse, choice] = useState<boolean | null>(
      saved.includes("reuse") ? true : saved.includes("unique") ? false : null,
    ),
    [mfa, second] = useState(saved.includes("mfa"));
  const evaluate = (used = reuse) =>
    set(assess(box.current?.value || "", used === false));
  const remember = (used: boolean | null, extra: boolean) => {
    const a = [
      ...(used === null ? [] : [used ? "reuse" : "unique"]),
      ...(extra ? ["mfa"] : []),
    ];
    if (!preview) change((d) => (d.training["final-passwords"] = a));
    return a;
  };
  useEffect(() => {
    const el = box.current!;
    const clear = () => {
      el.value = "";
      set(0);
    };
    addEventListener("pagehide", clear);
    return () => {
      el.value = "";
      removeEventListener("pagehide", clear);
    };
  }, []);
  const label =
    level < 2
      ? t("Слабый", "Weak")
      : level < 5
        ? t("Нормальный", "Fair")
        : t("Отличный", "Excellent");
  return (
    <div className="stack">
      <b>Луна · student@example.invalid</b>
      <label htmlFor="phrase">
        {t(
          "Придумай пароль только для упражнения. Не вводи настоящий пароль",
          "Make up a password only for practice. Never enter a real password.",
        )}
      </label>
      <div className="line">
        <input
          id="phrase"
          type={show ? "text" : "password"}
          ref={box}
          maxLength={256}
          autoComplete="off"
          spellCheck={false}
          autoCapitalize="off"
          onInput={() => evaluate()}
        />
        <button
          className="pill"
          aria-label={t("Показать символы", "Show characters")}
          aria-pressed={show}
          onClick={() => reveal(!show)}
        >
          <I n={show ? "visibility_off" : "visibility"} />
          <span aria-hidden="true" className="reveal">
            <span>{show ? t("Скрыть", "Hide") : t("Показать", "Show")}</span>
          </span>
        </button>
      </div>
      <div className="row">
        {t("Луна,Кедр,Маяк,Волна,Атлас", "Moon,Cedar,Lighthouse,Wave,Atlas")
          .split(",")
          .map((w) => (
            <button
              className="word"
              key={w}
              onClick={() => {
                box.current!.value = (box.current!.value + " " + w)
                  .trim()
                  .slice(0, 256);
                evaluate();
              }}
            >
              {w}
            </button>
          ))}
      </div>
      <div role="status">
        <b>
          <I n={level === 5 ? "check_circle" : "info"} /> {label}
        </b>
        <progress
          max={3}
          value={level < 2 ? 1 : level < 5 ? 2 : 3}
          aria-label={label}
        />
        {tr(grades[level])}
      </div>
      <small>
        {t(
          "Это учебная эвристика. Она не измеряет реальную стойкость пароля. При выходе поле очищается.",
          "This training heuristic cannot establish real password strength. Leaving clears this field.",
        )}
      </small>
      <fieldset>
        <legend>
          {t(
            "Фраза используется в другом учебном сервисе?",
            "Is the phrase used on another practice service?",
          )}
        </legend>
        {[true, false].map((v) => (
          <label className="choice" key={String(v)}>
            <input
              name="reuse"
              type="radio"
              value={String(v)}
              checked={reuse === v}
              onChange={() => {
                choice(v);
                evaluate(v);
                remember(v, mfa);
              }}
            />
            {v ? t("Да", "Yes") : t("Нет, только здесь", "No, only here")}
          </label>
        ))}
      </fieldset>
      <label className="choice">
        <input
          type="checkbox"
          id="factor"
          checked={mfa}
          onChange={() => {
            second(!mfa);
            remember(reuse, !mfa);
          }}
        />
        {t("Включить второй фактор", "Enable a second factor")}
      </label>
      <button
        id="protect"
        className="primary"
        disabled={reuse === null}
        onClick={() => {
          const g = assess(box.current!.value, !reuse),
            r = outcome(g, !!reuse, mfa);
          box.current!.value = "";
          reveal(false);
          set(0);
          finish(
            {
              ok: r === 5,
              title: endings[r],
              reason:
                r === 5
                  ? [
                      "Сработали длина, уникальность и второй фактор.",
                      "Length, uniqueness and a second factor worked together.",
                    ]
                  : reuse
                    ? [
                        "Не повторяй пароли. Включи второй фактор.",
                        "Avoid reuse. Turn on a second factor.",
                      ]
                    : g === 5
                      ? [
                          "Одной фразы недостаточно для этого задания.",
                          "A phrase alone is insufficient for this task.",
                        ]
                      : grades[g],
            },
            remember(reuse, mfa),
          );
        }}
      >
        {t("Проверить защиту", "Check protection")}
      </button>
    </div>
  );
}
function Mock({ scene, stage }: { scene: string; stage: number }) {
  const screens: Record<string, [string, string, string[]]> = {
    phishing: [
      "mail",
      t("Входящие · 1", "Inbox · 1"),
      [
        "prize@promo.invalid",
        "school.invalid → award.invalid",
        t("Вложение · Список.zip", "Attachment · List.zip"),
      ],
    ],
    privacy: [
      "visibility",
      t("Черновик публикации", "Post draft"),
      [
        t("Адрес в кадре", "Address in frame"),
        t("Точная геометка", "Precise location"),
        t("Телефон · общедоступно", "Phone · public"),
      ],
    ],
    devices: [
      "computer",
      t("Параметры компьютера", "Computer settings"),
      [
        t("Автообновление", "Automatic updates"),
        t("Источник приложений", "Application source"),
        t("Архив · проект", "Backup · project"),
      ],
    ],
    recovery: [
      "lock",
      t("Центр безопасности", "Security center"),
      [
        t("Планшет · 03:15", "Tablet · 03:15"),
        t("Восстановление", "Recovery"),
        t("Сеансы · 2", "Sessions · 2"),
      ],
    ],
    money: [
      "assignment",
      t("Учебная покупка", "Practice purchase"),
      [
        t("Заказ · Орбита · 300", "Order · Orbit · 300"),
        t("Запрос · Лист · 3000", "Request · Leaf · 3000"),
        t("Поддержка", "Support"),
      ],
    ],
    calls: [
      "support_agent",
      stage
        ? t("Звонок завершён", "Call ended")
        : t("Входящий вызов", "Incoming call"),
      [
        t("Служба банка", "Bank support"),
        t("Номер не проверен", "Unverified number"),
        t("Контакты", "Contacts"),
      ],
    ],
    mobile: [
      "devices",
      t("Настройки телефона", "Phone settings"),
      [
        t("Доступ приложений", "Permissions"),
        t("Поиск устройства", "Device finder"),
        "Wi-Fi",
      ],
    ],
    social: [
      "chat",
      t("Личные сообщения", "Messages"),
      [
        t("Новый подписчик", "New follower"),
        t("Саша · новый профиль", "Alex · new profile"),
        t("Пожаловаться", "Report"),
      ],
    ],
    children: [
      "group",
      t("Игровой чат", "Game chat"),
      [
        t("Игрок приглашает в чат", "Chat invitation"),
        t("История сообщений", "Chat history"),
        t("Помощь", "Help"),
      ],
    ],
    ai: [
      "chat",
      t("Семейный чат", "Family chat"),
      [
        "▂▃▅▂▇▂▅▃▂ · 0:09",
        t("Фото · без даты", "Photo · undated"),
        t("Новый контакт", "New contact"),
      ],
    ],
    basics: [
      "notifications",
      t("Уведомления", "Alerts"),
      [
        t("Приглашение", "Invitation"),
        t("Почта", "Mail"),
        t("Альбом", "Album"),
      ],
    ],
  };
  const model = screens[scene];
  if (!model || stage >= model[2].length) return null;
  return (
    <div className="mock">
      <b>
        <I n={model[0]} /> {model[1]}
      </b>
      <div className="row">
        {model[2].map((x, j) => (
          <span key={x} className={stage === j ? "selected" : ""}>
            {stage > j ? "✓ " : ""}
            {x}
          </span>
        ))}
      </div>
    </div>
  );
}
export function Lab({
  s,
  preview = false,
}: {
  s: Scenario;
  preview?: boolean;
}) {
  const m = topics.find((x) => x.scenario.id === s.id);
  const [trial, retry] = useState(0),
    [result, setResult] = useState<Result | null>(null),
    [fake, setFake] = useState<string[]>([]);
  const choices = preview ? fake : data.training[s.id] || [];
  let node = s.nodes.find((n) => n.id === s.start)!;
  const path = [node];
  for (const id of choices) {
    const next = node.options.find((o) => o.id === id)?.next;
    const n = s.nodes.find((n) => n.id === next);
    if (!n) break;
    node = n;
    path.push(node);
  }
  const [order] = useState(() =>
    s.nodes.map((n) => shuffle(n.options.map((o) => o.id))),
  );
  const options =
    order[s.nodes.indexOf(node)]
      ?.map((id) => node.options.find((o) => o.id === id)!)
      .filter(Boolean) || node.options;
  useEffect(() => {
    if (!preview)
      change((d) => {
        d.last = href("lab", s.id).slice(2);
        d.training[s.id] ??= [];
      });
  }, [s.id]);
  function finish(r: Result, a: string[]) {
    if (!preview)
      change((d) => {
        delete d.training[s.id];
        d.runs.push({
          id: uid(),
          lab: s.id,
          ok: r.ok,
          date: now(),
          actions: a,
        });
        if (r.ok) d.last = m && !credit(d, m) ? step(m).next.slice(2) : "";
      });
    setResult(r);
  }
  const back = () => {
    retry(trial + 1);
    setFake([]);
    setResult(null);
    requestAnimationFrame(() =>
      document.querySelector<HTMLElement>("#exercise")?.focus(),
    );
  };
  const next = m
    ? credit(data, m)
      ? "#/results"
      : step(m).next
    : "#/practice";
  return (
    <article className="read stack" id="exercise" tabIndex={-1}>
      <div className="row">
        <I n="experiment" />
        {t("Учебная ситуация", "Practice scenario")} ·{" "}
        {t("Все действия внутри макета", "All actions are simulated")}
      </div>
      <h1>{tr(s.title)}</h1>
      {s.type === "password" ? (
        <Password key={trial} preview={preview} finish={finish} />
      ) : (
        <div className={"stack lab " + s.type}>
          <div className="line">
            <I n={m?.icon || "quiz"} />
            <b>
              {path.length} / {s.nodes.length}
            </b>
          </div>
          {path.slice(0, -1).map((n, i) => (
            <div className="bubble" key={i}>
              ✓ {tr(n.options.find((o) => o.id === choices[i])!.text)}
              <small>
                {tr(n.options.find((o) => o.id === choices[i])!.reason)}
              </small>
            </div>
          ))}
          <Mock scene={s.type} stage={path.length - 1} />
          <div className="message" aria-live="polite">
            {tr(node.text)}
          </div>
          {options.map((o) => (
            <button
              key={node.id + o.id}
              className="answer"
              data-option={o.id}
              onClick={() => {
                if (result) return;
                const a = [...choices, o.id];
                if (["pass", "fail"].includes(o.next)) {
                  const ok = o.next === "pass";
                  finish(
                    {
                      ok,
                      title: ok
                        ? ["Задание выполнено", "Task completed"]
                        : ["Есть риск", "That could be risky"],
                      reason: o.reason,
                    },
                    a,
                  );
                } else {
                  if (preview) setFake(a);
                  else change((d) => (d.training[s.id] = a));
                  requestAnimationFrame(() =>
                    document.querySelector<HTMLElement>("#exercise")?.focus(),
                  );
                }
              }}
            >
              {tr(o.text)}
              <I n="chevron_right" />
            </button>
          ))}
        </div>
      )}
      {!preview && (
        <div className="line">
          <a href="#/practice">{t("Выйти из задания", "Leave task")}</a>
          <button
            onClick={() => {
              change((d) => delete d.training[s.id]);
              back();
            }}
          >
            {t("Начать заново", "Start over")}
          </button>
        </div>
      )}
      {result && (
        <Dialog title={tr(result.title)} close={back}>
          <I n={result.ok ? "verified_user" : "info"} />
          <p>{tr(result.reason)}</p>
          <div className="row">
            <button onClick={back}>
              {t("Попробовать снова", "Try again")}
            </button>
            <button
              id="continue"
              className="primary"
              onClick={() => {
                back();
                if (!preview)
                  go(
                    result.ok
                      ? next
                      : m && step(m).n >= 0
                        ? step(m).lesson
                        : "#/practice",
                  );
              }}
            >
              {t("Продолжить", "Continue")}
            </button>
          </div>
        </Dialog>
      )}
    </article>
  );
}
export function Options({
  q,
  answers,
  choose,
  numbered = false,
  diagnostic = false,
}: {
  q: Question;
  answers: string[];
  choose: (v: string[]) => void;
  numbered?: boolean;
  diagnostic?: boolean;
}) {
  const multi = q.correct.length > 1;
  return (
    <fieldset aria-describedby={numbered ? "quiz-instruction" : undefined}>
      <legend>{tr(q.prompt)}</legend>
      {numbered && (
        <small id="quiz-instruction" aria-live="polite">
          {multi
            ? t("Выбери несколько ответов", "Select multiple answers") +
              " · " +
              t("выбрано ", "selected ") +
              answers.length +
              t(" из ", " of ") +
              q.correct.length +
              (answers.length > q.correct.length
                ? t(". Сними лишние отметки.", ". Deselect extra choices.")
                : "")
            : t("Выбери один ответ", "Choose one answer")}
        </small>
      )}
      {!numbered && multi && (
        <small>
          {t("Выбери все подходящие ответы", "Select all that apply")}
        </small>
      )}
      {[
        ...q.options,
        ...(diagnostic
          ? [{ id: "unknown", text: ["Не знаю", "I don’t know"] as Pair }]
          : []),
      ].map((o, index) => (
        <label className="choice" key={o.id}>
          <input
            type={multi ? "checkbox" : "radio"}
            name={q.id}
            value={o.id}
            checked={answers.includes(o.id)}
            onChange={() =>
              choose(
                multi && o.id !== "unknown"
                  ? answers.includes(o.id)
                    ? answers.filter((v) => v !== o.id)
                    : [...answers.filter((v) => v !== "unknown"), o.id]
                  : [o.id],
              )
            }
          />
          {numbered && (
            <span className="choice-key" aria-hidden="true">
              {answers.includes(o.id) ? (
                <I n="check" />
              ) : (
                t("АБВГДЕЖЗИКЛМ", "ABCDEFGHIJKL")[index]
              )}
            </span>
          )}
          <span>{tr(o.text)}</span>
        </label>
      ))}
    </fieldset>
  );
}
export function Quiz({ name }: { name: string }) {
  const [confirm, setConfirm] = useState(false),
    [owned, setOwned] = useState<boolean>(),
    [take, setTake] = useState(0);
  const a = data.draft[name];
  useEffect(() => {
    let active = true,
      release = () => {};
    const channel =
      typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel("kg2-beta-" + name)
        : null;
    channel?.addEventListener("message", () => {
      release();
      setOwned(false);
    });
    if (take) channel?.postMessage("release");
    const acquire = async (lock: unknown) => {
      if (!active) return;
      if (!lock) {
        setOwned(false);
        return;
      }
      if (take) await refresh();
      if (!active) return;
      if (!data.draft[name] || data.last !== href("quiz", name).slice(2))
        await change((d) => {
          d.draft[name] ??= start(name);
          d.last = href("quiz", name).slice(2);
        });
      if (!active) return;
      setOwned(true);
      await new Promise<void>((r) => (release = r));
      // A tab taking over this Web Lock must see the last answer.
      await flush();
    };
    if (navigator.locks)
      navigator.locks.request(
        "kg2-beta-" + name,
        { ifAvailable: !take },
        acquire,
      );
    else acquire(true);
    return () => {
      active = false;
      channel?.close();
      release();
    };
  }, [name, take]);
  if (owned === false)
    return (
      <div className="box stack">
        {t("Тест открыт в другой вкладке.", "Test open in another tab.")}
        <button
          onClick={() => {
            setOwned(undefined);
            setTake(take + 1);
          }}
        >
          {t("Перенести управление сюда", "Take control here")}
        </button>
        <a href="#/results">{t("Посмотреть результаты", "View results")}</a>
      </div>
    );
  if (!a || !owned)
    return <p role="status">{t("Открываем попытку…", "Opening attempt…")}</p>;
  const q = a.items[a.step];
  const total = a.items.length;
  // Empty arrays mark explicit skips. No key means no answer has been given.
  // Count selections only: correctness is checked after the final confirmation.
  const states = a.items.map((item) => {
    const chosen = a.answers[item.id];
    if (!chosen) return "pending";
    if (!chosen.length) return "skipped";
    return chosen.length === item.correct.length ? "answered" : "partial";
  });
  const idsFor = (state: (typeof states)[number]) =>
    states.flatMap((value, i) => (value === state ? [i] : []));
  const skipped = idsFor("skipped"),
    pending = idsFor("pending"),
    partial = idsFor("partial");
  const count = total - skipped.length - pending.length - partial.length;
  const nextSkip =
    skipped.find((i) => i > a.step) ?? skipped.find((i) => i !== a.step);
  const selection = a.answers[q.id] || [];
  const canFinish = a.step + 1 === total || count + skipped.length === total;
  const labels = {
    answered: t("Есть ответ", "Answered"),
    skipped: t("Пропущен", "Skipped"),
    pending: t("Без ответа", "Unanswered"),
    partial: t("Не завершён", "Incomplete"),
  };
  function move(i: number) {
    a.step = i;
    save();
    setConfirm(false);
    requestAnimationFrame(() => {
      const card = document.getElementById("question");
      if (!card || document.querySelector("dialog[open]")) return;
      card.focus({ preventScroll: true });
      const top = document.querySelector<HTMLElement>(".quiz-title");
      if (top && top.getBoundingClientRect().top < 0)
        top.scrollIntoView({ block: "start" });
    });
  }
  function choose(values: string[]) {
    change(() => {
      if (values.length) a.answers[q.id] = values;
      else delete a.answers[q.id];
    });
  }
  function advance(skip: boolean) {
    if (data.draft[name]?.items[a.step]?.id !== q.id) return;
    if (skip) a.answers[q.id] = [];
    if (!canFinish) return move(a.step + 1);
    if (skip) save();
    setConfirm(true);
  }
  const finish = () => {
    if (data.draft[name]?.id !== a.id) return;
    const result = { ...a, ...grade(a), finished: now() };
    change((d) => {
      d.attempts.push(result);
      delete d.draft[name];
      d.last = href("review", a.id).slice(2);
    });
    // Browser Back must not silently start a fresh attempt after submission.
    location.replace(href("review", a.id));
  };
  return (
    <section className="quiz stack">
      <div className="line quiz-title">
        <h1>
          <I n={name === "exam" ? "workspace_premium" : "quiz"} />
          {name === "exam"
            ? t("Итоговый экзамен", "Final exam")
            : tr(find(name)!.title)}
        </h1>
        <button
          className="quiz-jump"
          aria-controls="quiz-map"
          onClick={() => {
            const panel = document.getElementById("quiz-map");
            panel?.scrollIntoView({ block: "start" });
            panel
              ?.querySelector<HTMLButtonElement>("[aria-current]")
              ?.focus({ preventScroll: true });
          }}
        >
          <I n="dashboard" />
          {t("Вопросы", "Questions")}
        </button>
      </div>
      <div className="quiz-layout">
        <section
          className="box stack"
          id="question"
          tabIndex={-1}
          aria-labelledby="question-count"
          aria-describedby="quiz-instruction"
        >
          <div className="stack slim">
            <div className="line quiz-meta">
              <b id="question-count">
                {t("Вопрос", "Question")} {a.step + 1} / {total}
                {states[a.step] === "skipped" && (
                  <span className="quiz-skipped-label">
                    {" "}
                    · {labels.skipped}
                  </span>
                )}
              </b>
              <small id="quiz-completed" aria-live="polite">
                {t("Отвечено ", "Answered ")}
                {count}
                {t(" из ", " of ")}
                {total}
              </small>
            </div>
            <progress
              aria-labelledby="quiz-completed"
              value={count}
              max={total}
            />
          </div>
          <Options
            key={q.id}
            q={q}
            answers={selection}
            choose={choose}
            numbered
          />
          <div className="quiz-actions">
            <button disabled={!a.step} onClick={() => move(a.step - 1)}>
              <I n="arrow_back" />
              {t("Назад", "Back")}
            </button>
            {selection.length > 0 ? (
              <button
                id="clear-answer"
                className="plain"
                onClick={() => {
                  choose([]);
                  document
                    .querySelector<HTMLInputElement>("#question input")
                    ?.focus({ preventScroll: true });
                }}
              >
                {t("Снять выбор", "Clear choice")}
              </button>
            ) : (
              <button
                id="skip-question"
                className="plain"
                onClick={() => advance(true)}
              >
                {t("Пропустить", "Skip")}
              </button>
            )}
            <button
              id="next"
              className="primary"
              disabled={states[a.step] !== "answered"}
              onClick={() => advance(false)}
            >
              {canFinish ? t("Завершить", "Finish") : t("Далее", "Next")}
              <I n={canFinish ? "check" : "arrow_forward"} />
            </button>
          </div>
        </section>
        <nav
          id="quiz-map"
          className="box stack quiz-map"
          aria-labelledby="quiz-map-title"
        >
          <h2 id="quiz-map-title">{t("Вопросы", "Questions")}</h2>
          <div className="quiz-steps">
            {a.items.map((item, i) => {
              const current = i === a.step;
              const status = labels[states[i]];
              return (
                <button
                  key={item.id}
                  className={states[i]}
                  title={status}
                  aria-current={current ? "step" : undefined}
                  aria-label={
                    t("Вопрос ", "Question ") + (i + 1) + ", " + status
                  }
                  onClick={() => move(i)}
                >
                  {i + 1}
                  {states[i] === "answered" && <I n="check" />}
                  {states[i] === "partial" && <I n="edit" />}
                </button>
              );
            })}
          </div>
          <div className="quiz-key">
            <div className="line">
              <span aria-hidden="true" className="key-current" />
              {t("Сейчас открыт", "Current")}
              <b>№ {a.step + 1}</b>
            </div>
            <div className="line">
              <span aria-hidden="true" className="answered">
                <I n="check" />
              </span>
              {t("Есть ответ", "Answered")}
              <b>{count}</b>
            </div>
            <div className="line">
              <span aria-hidden="true" className="skipped" />
              {t("Пропущено", "Skipped")}
              <b>{skipped.length}</b>
            </div>
            <div className="line">
              <span aria-hidden="true" />
              {t("Без ответа", "Unanswered")}
              <b>{pending.length}</b>
            </div>
            {partial.length > 0 && (
              <div className="line">
                <span className="partial" aria-hidden="true">
                  <I n="edit" />
                </span>
                {t("Не завершено", "Incomplete")}
                <b>{partial.length}</b>
              </div>
            )}
            {nextSkip !== undefined && (
              <button className="to-skipped" onClick={() => move(nextSkip)}>
                {t("К пропуску № ", "Go to skipped #")}
                {nextSkip + 1}
                <I n="arrow_forward" />
              </button>
            )}
          </div>
          <div className="row quiz-pass">
            <I n="trophy" />
            <b>
              {t("Зачёт от ", "Pass at ") +
                Math.ceil(total * a.threshold) +
                " / " +
                total}
            </b>
          </div>
        </nav>
      </div>
      {confirm && (
        <Dialog
          title={t("Завершить попытку?", "Finish attempt?")}
          close={() => setConfirm(false)}
        >
          <p>
            {t("Отвечено ", "Answered ")}
            {count} / {total}.
          </p>
          {skipped.length > 0 && (
            <p>
              {t("Пропущено", "Skipped")} ·{" "}
              {skipped.map((i) => i + 1).join(", ")}
            </p>
          )}
          {pending.length > 0 && (
            <p>
              {t("Без ответа", "Unanswered")} ·{" "}
              {pending.map((i) => i + 1).join(", ")}
            </p>
          )}
          {partial.length > 0 && (
            <p>
              {t("Не завершено", "Incomplete")} ·{" "}
              {partial.map((i) => i + 1).join(", ")}
            </p>
          )}
          {count < total && (
            <>
              <p>
                {t(
                  "За пропуски и незавершённые вопросы будет 0 баллов.",
                  "Skipped and unfinished questions earn zero points.",
                )}
              </p>
              {skipped.length > 0 && (
                <button onClick={() => move(skipped[0])}>
                  {t("К пропускам", "Return to gaps")}
                </button>
              )}
              {partial.length + pending.length > 0 && (
                <button onClick={() => move(partial[0] ?? pending[0])}>
                  {t("Продолжить с № ", "Continue at #")}
                  {(partial[0] ?? pending[0]) + 1}
                </button>
              )}
            </>
          )}
          <button id="submit" className="primary" onClick={finish}>
            {t("Подтвердить", "Confirm")}
          </button>
        </Dialog>
      )}
    </section>
  );
}
export function Recommendations({ a }: { a?: Attempt }) {
  return (
    <div className="stack">
      {suggest(data, a).map(({ t: m, reason }) => (
        <a className="tile" key={m.id} href={step(m).link}>
          <Art m={m} />
          <span>
            {tr(m.title)}
            <small>
              {
                [
                  t("Незаконченный шаг", "Unfinished step"),
                  t("Стоит разобрать ответ", "Review an answer"),
                  t("По порядку карты", "In map order"),
                ][reason]
              }
            </small>
          </span>
        </a>
      ))}
    </div>
  );
}
export function Review({ a }: { a: Attempt }) {
  const diag = a.key === "diagnostic",
    m = find(a.key),
    quiz = href("quiz", a.key),
    next = m && !credit(data, m) ? step(m).next : "#/results",
    retry = data.draft[a.key]
      ? t("Продолжить тест", "Resume test")
      : t("Повторить", "Retry");
  return (
    <section className="read stack">
      <h1>{t("Разбор ответов", "Review")}</h1>
      {diag ? (
        <p>{t("Вводный тест без оценки", "Ungraded introductory quiz")}</p>
      ) : (
        <div className="box">
          <h2>
            {a.score}% ·{" "}
            {a.passed
              ? t("Тест сдан", "Passed")
              : t("Можно повторить", "Try again")}
          </h2>
          {a.items.filter((q) => correct(a, q)).length} / {a.items.length}
          {m && <p>{step(m).text}</p>}
        </div>
      )}
      <div className="row">
        <a className="btn primary" href={next}>
          {next === quiz
            ? retry
            : next === "#/results"
              ? t("Мои результаты", "My results")
              : t("Продолжить", "Continue")}
        </a>
        {!diag && next !== quiz && (
          <a className="btn" href={quiz}>
            {retry}
          </a>
        )}
      </div>
      {a.items.map((q, i) => {
        const topic = course.topics.find((t) =>
          t.lessons.some((l) => l.id === q.lesson),
        );
        const answer = (ids: string[] = []) =>
          q.options
            .filter((o) => ids.includes(o.id))
            .map((o) => tr(o.text))
            .join(" · ");
        const chosen = a.answers[q.id];
        const right = correct(a, q);
        return (
          <section key={q.id} className="box stack">
            <b>
              {i + 1}. {tr(q.prompt)}
            </b>
            <strong className="row">
              <I n={right ? "check_circle" : "info"} />
              {right
                ? t("Верно", "Correct")
                : !chosen
                  ? t("Без ответа", "Unanswered")
                  : !chosen.length
                    ? t("Пропущен", "Skipped")
                    : chosen.includes("unknown")
                      ? t("Не знаю", "Unsure")
                      : chosen.length !== q.correct.length
                        ? t("Ответ не завершён", "Incomplete answer")
                        : t("Ошибка", "Incorrect")}
            </strong>
            {answer(chosen) && (
              <p>
                {t("Твой ответ — ", "Your answer — ")}
                {answer(chosen)}
              </p>
            )}
            {!right && (
              <p>
                {t("Верный ответ — ", "Correct answer — ")}
                {answer(q.correct)}
              </p>
            )}
            {tr(q.explanation)}
            {topic && (
              <a
                href={href(
                  "module",
                  topic.id,
                  topic.lessons.findIndex((l) => l.id === q.lesson),
                )}
              >
                {t("К уроку", "Read lesson")}
              </a>
            )}
          </section>
        );
      })}
    </section>
  );
}
