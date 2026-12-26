import { useState, useEffect } from "react";
import {
  topics,
  course,
  exercises,
  find,
  credit,
  eligible,
  practiced,
  best,
  count,
  certificate,
  pack,
  download,
  parseBackup,
  empty,
  merge,
  union,
  version,
  type Data,
  type Cert,
} from "./domain";
import { data, read, replace, tr, t, en, change, status } from "./store";
import {
  Dialog,
  I,
  Empty,
  External,
  Shield,
  Art,
  step,
  href,
  questionPosition,
} from "./ui";
import { Offline, task } from "./offline";
import { Recommendations } from "./study";
const fmt = (s: string) =>
  new Date(s).toLocaleDateString(en() ? "en-GB" : "ru-RU");
function Certificate() {
  const [name, set] = useState(""),
    [busy, wait] = useState(false),
    [error, fail] = useState(false);
  async function issue(c?: Cert, old = false) {
    if (busy) return;
    wait(true);
    fail(false);
    try {
      if (!c) {
        c = certificate(data, name.trim());
        await change((d) => d.certificates.push(c!));
      }
      await (await import("./pdf")).pdf(c, old);
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  const original = topics.filter(
    (m) => data.legacy[m.id] && m.items.some((q) => q.id.startsWith("old-")),
  );
  return (
    <section className="box stack">
      <h2>{t("Сертификат", "Certificate")}</h2>
      <small>
        {t(
          "Локальный номер не подтверждает подлинность. Учебный документ не имеет государственного статуса.",
          "The local number does not prove authenticity. This is an educational document only.",
        )}
      </small>
      {eligible(data) ? (
        <>
          <label>
            {t("Имя или псевдоним по желанию", "Optional name or alias")}
            <input
              id="name"
              value={name}
              maxLength={110}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          <button
            id="issue"
            disabled={busy}
            onClick={() => issue()}
            className="primary"
          >
            {busy
              ? t("Подготовка…", "Preparing…")
              : t("Выдать новый PDF", "Issue new PDF")}
          </button>
        </>
      ) : (
        <p>
          {t(
            "Для выдачи нужны все темы и успешный экзамен.",
            "Pass all topics and the exam to qualify.",
          )}
        </p>
      )}
      {error && (
        <p role="alert">
          {t(
            "Не удалось собрать PDF. Скачай курс и повтори.",
            "Could not generate PDF. Download the course and try again.",
          )}
        </p>
      )}
      {data.certificates.map((c) => (
        <div className="stack" key={c.id}>
          <strong>
            {c.name} · {fmt(c.issued)}
          </strong>
          <small>
            {c.id} · {c.exam}%
          </small>
          <button className="again" disabled={busy} onClick={() => issue(c)}>
            {t("Скачать повторно", "Download again")}
          </button>
        </div>
      ))}
      {original.length === 6 && (
        <button
          id="legacy"
          onClick={() =>
            issue(
              {
                id: "",
                version: "1",
                issued: original
                  .map((m) => data.legacy[m.id].date)
                  .sort()
                  .at(-1)!,
                exam: 0,
                practice: 0,
                results: original.map((m) => ({
                  title: m.title,
                  score: data.legacy[m.id].score,
                })),
              },
              true,
            )
          }
        >
          {t(
            "Сертификат первого курса · 6 тем",
            "Original certificate · 6 topics",
          )}
        </button>
      )}
    </section>
  );
}
function Results() {
  const n = count(data),
    pr = new Set(data.runs.filter((r) => r.ok).map((r) => r.lab)).size,
    exam = best(data, "exam");
  return (
    <div className="stack">
      <h1>{t("Мои результаты", "My results")}</h1>
      <div className="hero">
        <div className="stack">
          <h2 id="stats">
            {n} / {topics.length} · {Math.floor((n * 100) / topics.length)}%
          </h2>
          <p>
            {t("Выполнено заданий", "Tasks completed")} · {pr} /{" "}
            {exercises.length}
          </p>
          <div className="row">
            {[
              [n > 0, t("Первый модуль", "First topic")],
              [pr > 0, t("Практикум", "Hands-on")],
              [eligible(data), t("Курс завершён", "Course complete")],
            ].map(
              ([ok, name]) =>
                ok && (
                  <b key={String(name)}>
                    <I n="trophy" /> {name}
                  </b>
                ),
            )}
          </div>
          <a className="btn primary" href="#/quiz?id=exam">
            {t("Экзамен", "Exam")} ·{" "}
            {data.draft.exam
              ? t("Продолжить · ", "Resume · ") +
                questionPosition(data.draft.exam)
              : exam === undefined
                ? t("Начать", "Start")
                : exam + "%"}
          </a>
        </div>
        <Shield />
      </div>
      {data.attempts.some((a) => a.legacy) ||
      Object.keys(data.legacy).length > 0 ? (
        <p>
          {t("История первого курса", "Original course history")} ·{" "}
          {Object.keys(data.legacy).length * 100 +
            new Set([
              ...data.perfect,
              ...data.attempts
                .filter((a) => a.legacy && a.score === 100)
                .map((a) => a.key),
            ]).size *
              25}{" "}
          XP
        </p>
      ) : null}
      {n < topics.length && (
        <>
          <h2>{t("Что дальше", "Next steps")}</h2>
          <Recommendations />
        </>
      )}
      <section className="box stack">
        <h2>{t("Лучшие результаты", "Personal bests")}</h2>
        {topics.map((m) => {
          const x = best(data, m.id);
          return (
            <a key={m.id} className="score" href={step(m).link}>
              <span>
                {tr(m.title)}
                <small>{step(m).text}</small>
              </span>
              <span>
                {x === undefined ? t("Не пройдено", "Not taken") : x + "%"}
                {x !== undefined && (
                  <progress aria-label={tr(m.title)} value={x} max={100} />
                )}
              </span>
            </a>
          );
        })}
      </section>
      <Certificate />
      <section className="box stack">
        <h2>{t("История", "History")}</h2>
        {!data.attempts.length && !data.runs.length && (
          <p>
            {t(
              "Заверши тест или задание, чтобы увидеть первую запись.",
              "Finish a test or task to see your first entry.",
            )}
          </p>
        )}
        {data.attempts
          .slice()
          .reverse()
          .map((a) => (
            <a key={a.id} href={href("review", a.id)}>
              {fmt(a.finished!)} ·{" "}
              {a.key === "diagnostic"
                ? t("Вводный тест", "Introductory quiz")
                : (find(a.key)
                    ? tr(find(a.key)!.title)
                    : t("Экзамен", "Exam")) +
                  " · " +
                  a.score +
                  "%"}
            </a>
          ))}
        {data.runs
          .slice()
          .reverse()
          .map((r) => (
            <small key={r.id}>
              {fmt(r.date)} ·{" "}
              {tr(
                exercises.find((s) => s.id === r.lab)?.title || [r.lab, r.lab],
              )}{" "}
              · {r.ok ? "✓" : t("Повторить", "Retry")}
            </small>
          ))}
      </section>
      <button id="export" onClick={() => download("progress.json", pack(data))}>
        {t("Экспорт без имени", "Export without name")}
      </button>
      <button
        onClick={() =>
          download(
            "summary.json",
            JSON.stringify({
              schema: 1,
              topics: topics.map((m) => ({
                id: m.id,
                score: best(data, m.id) ?? null,
                credit: credit(data, m),
              })),
            }),
          )
        }
      >
        {t("Скачать обезличенную сводку", "Export anonymous summary")}
      </button>
    </div>
  );
}
function Backup() {
  const [preview, set] = useState<Data>(),
    [error, fail] = useState(false),
    [names, include] = useState(false),
    [reset, ask] = useState(""),
    [ready, message] = useState("");
  const summary = (d: Data) =>
    count(d) +
    " / " +
    topics.length +
    " · " +
    t("Попытки", "Attempts") +
    " " +
    d.attempts.length +
    " · " +
    t("Заметки", "Notes") +
    " " +
    d.notes.length +
    " · PDF " +
    d.certificates.length;
  const readCopy = (str: string) => {
    try {
      set(parseBackup(str));
      fail(false);
      message("");
    } catch {
      fail(true);
    }
  };
  const commit = async (d: Data, all = false) => {
    try {
      if (await replace(d, all)) {
        if (all) await task("remove").catch(() => {});
        message(t("Готово", "Done"));
        set(undefined);
        ask("");
        fail(false);
      } else fail(true);
    } catch {
      fail(true);
    }
  };
  return (
    <section className="box stack">
      <h2>
        {t("Копии и сброс · только бета", "Backups and reset · beta only")}
      </h2>
      <p>{summary(data)}</p>
      <label className="choice">
        <input
          type="checkbox"
          checked={names}
          onChange={() => include(!names)}
        />
        {t("Добавить имена из сертификатов", "Include certificate names")}
      </label>
      <button
        id="export"
        onClick={() => download("kg2-progress.json", pack(data, names))}
      >
        {t("Скачать копию", "Export backup")}
      </button>
      <label>
        {t("Импорт из JSON до 12 МБ", "Import JSON up to 12 MB")}
        <input
          id="import"
          type="file"
          accept=".json"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f)
              try {
                if (f.size > 12000000) throw Error();
                readCopy(await f.text());
              } catch {
                fail(true);
              }
          }}
        />
      </label>
      <button
        id="rollback"
        onClick={async () => readCopy((await read("rollback")) || "")}
      >
        {t(
          "Вернуть состояние до импорта или сброса",
          "Restore before import or reset",
        )}
      </button>
      {error && (
        <p role="alert">
          {t(
            "Копия отсутствует, повреждена, несовместима или не поместилась. Выбери другой файл.",
            "Backup missing, invalid, incompatible or too large. Choose another file.",
          )}
        </p>
      )}
      {ready && <p role="status">{ready}</p>}
      {preview && (
        <Dialog
          title={t("Проверка копии", "Backup preview")}
          close={() => set(undefined)}
        >
          <p>{summary(preview)}</p>
          <small>
            {t(
              "При объединении останутся текущие настройки и открытые черновики. Замена сохранит одну точку отката.",
              "Merging keeps local preferences and drafts. Replacing retains one rollback point.",
            )}
          </small>
          <button id="merge" onClick={() => commit(merge(data, preview))}>
            {t("Объединить", "Merge")}
          </button>
          <button id="replace" onClick={() => commit(preview)}>
            {t("Заменить", "Replace")}
          </button>
        </Dialog>
      )}
      <div className="row">
        <button id="reset" onClick={() => ask("lessons")}>
          {t("Сбросить обучение", "Reset learning")}
        </button>
        <button onClick={() => ask("all")}>
          {t("Очистить все данные этой версии", "Clear all beta data")}
        </button>
      </div>
      {reset && (
        <Dialog
          title={t("Удаление данных беты", "Delete beta data")}
          close={() => ask("")}
        >
          <p>{summary(data)}</p>
          <p>
            {t(
              "Будут удалены уроки, попытки, практика, заметки, отметки и сертификаты.",
              "Removes lessons, attempts, practice, notes, bookmarks and certificates.",
            )}{" "}
            {reset === "all"
              ? t(
                  "Также оформление, локальные копии, пакет и черновик редактора.",
                  "Also preferences, backups, course files and editor draft.",
                )
              : t(
                  "Оформление останется. Можно отменить через восстановление до следующего импорта или сброса.",
                  "Keeps appearance. Can be undone until the next import or reset.",
                )}
          </p>
          <button
            onClick={() => download("kg2-progress.json", pack(data, names))}
          >
            {t("Скачать копию", "Export backup")}
          </button>
          <button
            id="confirm-reset"
            onClick={() =>
              commit(
                reset === "all" ? empty() : { ...empty(), prefs: data.prefs },
                reset === "all",
              )
            }
          >
            {t("Подтвердить удаление", "Confirm deletion")}
          </button>
        </Dialog>
      )}
    </section>
  );
}
const pages = () => [
  ["search", "search", t("Поиск", "Search")],
  ["notes", "bookmark", t("Заметки и закладки", "Notes and bookmarks")],
  ["tools", "construction", t("Инструменты", "Tools")],
  ["settings", "settings", t("Настройки и офлайн", "Settings and offline")],
  ["certificate", "workspace_premium", t("Сертификат", "Certificate")],
  ["knowledge", "library_books", t("Справочник", "Guide")],
  ["help", "help", t("Помощь и FAQ", "Help and FAQ")],
  ["privacy", "lock", t("Конфиденциальность", "Privacy")],
  ["news", "news", t("Новости и источники", "News and sources")],
  ["educators", "school", t("Родителям и педагогам", "Families and teachers")],
  ["feedback", "bug_report", t("Сообщить об ошибке", "Report an issue")],
  ["project", "info", t("О проекте", "About")],
  ["editor", "edit", t("Редактор", "Editor")],
];
function guide() {
  return [
    [
      t("Фишинг", "Phishing"),
      t(
        "Обман с помощью поддельной просьбы. Открой сервис самостоятельно.",
        "A deceptive request. Check the service independently.",
      ),
    ],
    [
      "MFA",
      t(
        "Проверка входа с помощью нескольких независимых факторов.",
        "Sign-in verified with independent factors.",
      ),
    ],
    [
      t("Утечка данных", "Data leak"),
      t(
        "Данные стали доступны посторонним. Защити затронутые аккаунты.",
        "Information reached others without permission. Secure the affected accounts.",
      ),
    ],
    [
      t("Цифровой след", "Digital footprint"),
      t(
        "Сведения, остающиеся после действий в сети.",
        "Details left by online activity.",
      ),
    ],
    [
      t("Менеджер паролей", "Password manager"),
      t(
        "Инструмент для создания и хранения уникальных паролей.",
        "A tool for creating and storing unique passwords.",
      ),
    ],
    [
      t("Сеанс", "Session"),
      t(
        "Период между входом в аккаунт и выходом из него.",
        "Time between signing in and signing out.",
      ),
    ],
  ];
}
function faq() {
  return [
    [
      t("Как получить сертификат?", "How do I get a certificate?"),
      t(
        "Пройди уроки и итоговую практику каждой темы. Сдай тесты и экзамен.",
        "Complete the lessons and final tasks. Pass the tests and exam.",
      ),
    ],
    [
      t("Где хранится прогресс?", "Where is progress kept?"),
      t(
        "В этом браузере. Для переноса открой настройки и скачай копию.",
        "In this browser. Export a backup in Settings to move it.",
      ),
    ],
    [
      t("Как работать без сети?", "How can I study offline?"),
      t(
        "В настройках скачай курс и дождись подтверждения.",
        "Download the course in Settings and wait for confirmation.",
      ),
    ],
  ];
}
function Library({
  notes = false,
  query,
  setQuery,
}: {
  notes?: boolean;
  query: string;
  setQuery: (q: string) => void;
}) {
  const [local, update] = useState(""),
    q = notes ? local : query,
    set = notes ? update : setQuery,
    [type, filter] = useState("");
  const kinds = [
    t("Уроки", "Lessons"),
    t("Задания", "Practice"),
    t("Справочник", "Guide"),
    "FAQ",
  ];
  const items = topics.flatMap((m) =>
    m.lessons.flatMap((l, i) =>
      l.blocks.flatMap((b, j) => {
        const own = data.notes
          .filter((n) => n.block === b.id)
          .map((n) => n.text);
        return notes && !own.length && !data.marks.includes(b.id)
          ? []
          : [
              {
                title: tr(m.title) + " · " + tr(l.title),
                text: notes ? own.join(" · ") || tr(b.text) : tr(b.text),
                url: href("module", m.id, i) + "&block=" + b.id,
                k: 0,
                first: !j,
              },
            ];
      }),
    ),
  );
  if (!notes) {
    exercises.forEach((s) =>
      items.push({
        title: tr(s.title),
        text: s.nodes.map((n) => tr(n.text)).join(" "),
        url: href("lab", s.id),
        k: 1,
        first: true,
      }),
    );
    [guide(), faq()].forEach((list, i) =>
      list.forEach(([title, text]) =>
        items.push({
          title,
          text,
          url: i ? "#/help" : "#/knowledge",
          k: i + 2,
          first: true,
        }),
      ),
    );
  }
  const term = q.toLowerCase().trim(),
    found = items.filter(
      (x) =>
        (!type || x.k === +type) &&
        (notes || x.first || term) &&
        (x.text + " " + (x.first || notes ? x.title : ""))
          .toLowerCase()
          .includes(term),
    );
  return (
    <>
      <input
        type="search"
        className={notes ? "" : "mobile-only"}
        aria-label={
          notes ? t("Фильтр заметок", "Filter notes") : t("Поиск", "Search")
        }
        placeholder={t("Что найти?", "Search for…")}
        value={q}
        onChange={(e) => set(e.target.value)}
      />
      {!notes && (
        <select
          aria-label={t("Раздел", "Section")}
          value={type}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">{t("Все разделы", "All sections")}</option>
          {kinds.map((name, i) => (
            <option key={name} value={i}>
              {name}
            </option>
          ))}
        </select>
      )}
      {!found.length && (
        <Empty>
          {notes
            ? t(
                "Открой урок и добавь заметку или закладку.",
                "Open a lesson to add a note or bookmark.",
              )
            : t(
                "Совпадений нет. Сократи запрос.",
                "No matches. Try a shorter phrase.",
              )}
        </Empty>
      )}
      {found.map((v, i) => (
        <a key={i} className="box" href={v.url}>
          {v.title}
          <small>{v.text.slice(0, 190)}</small>
        </a>
      ))}
    </>
  );
}
function Tools() {
  const [sample, set] = useState(""),
    [length, size] = useState(20);
  const choices = t(
    "Почта защищена вторым фактором,У каждого сервиса свой пароль,Обновления включены,Сеансы проверены,Восстановление настроено,Видимость проверена",
    "Mail has MFA,Passwords are unique,Updates enabled,Sessions reviewed,Recovery configured,Visibility checked",
  ).split(",");
  return (
    <>
      <label>
        {t("Длина учебного примера", "Practice sample length")} · {length}
        <input
          type="range"
          min={12}
          max={48}
          value={length}
          onChange={(e) => size(+e.target.value)}
        />
      </label>
      <button
        onClick={() =>
          set(
            Array.from(
              crypto.getRandomValues(new Uint8Array(length)),
              (v) =>
                "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"[
                  v % 64
                ],
            ).join(""),
          )
        }
      >
        {t("Создать пример только для занятия", "Generate classroom example")}
      </button>
      {sample && <output>{sample}</output>}
      <h2>
        {t("Самопроверка", "Checklist")} · {data.check.length} / 6
      </h2>
      {["mail", "unique", "updates", "sessions", "recovery", "privacy"].map(
        (v, i) => (
          <label className="choice" key={v}>
            <input
              type="checkbox"
              checked={data.check.includes(v)}
              onChange={() =>
                change(
                  (d) =>
                    (d.check = d.check.includes(v)
                      ? d.check.filter((x) => x !== v)
                      : [...d.check, v]),
                )
              }
            />
            {choices[i]}
          </label>
        ),
      )}
    </>
  );
}
export default function More({
  page,
  query,
  setQuery,
}: {
  page: string;
  query: string;
  setQuery: (q: string) => void;
}) {
  if (page === "results") return <Results />;
  const section =
    (
      {
        about: "project",
        faq: "help",
        parents: "educators",
        teachers: "educators",
        glossary: "knowledge",
        bookmarks: "notes",
      } as Record<string, string>
    )[page] || page;
  const title = pages().find((x) => x[0] === section)?.[2];
  if (section === "more")
    return (
      <div className="stack">
        <h1>{t("Ещё", "More")}</h1>
        <div className="cards">
          {pages().map(([p, i, n]) => (
            <a
              key={p}
              className={
                "tile " +
                (["search", "settings"].includes(p) ? "mobile-only" : "")
              }
              href={"#/" + p}
            >
              <I n={i} />
              {n}
            </a>
          ))}
        </div>
      </div>
    );
  if (!title)
    return (
      <Empty error>
        {t(
          "Такой страницы нет. Вернись к темам.",
          "Page not found. Return to topics.",
        )}
      </Empty>
    );
  return (
    <div className="read stack">
      <h1>{title}</h1>
      {section === "settings" && (
        <>
          <Offline />
          <Backup />
        </>
      )}
      {section === "certificate" && <Certificate />}
      {section === "tools" && <Tools />}
      {["search", "notes"].includes(section) && (
        <Library
          notes={section === "notes"}
          query={query}
          setQuery={setQuery}
        />
      )}
      {["knowledge", "help"].includes(section) &&
        (section === "knowledge" ? guide() : faq()).map(([q, a]) => (
          <section className="stack slim" key={q}>
            <h2>{q}</h2>
            <p>{a}</p>
          </section>
        ))}
      {section === "knowledge" &&
        topics.map((m) => (
          <a href={href("module", m.id, 0)} key={m.id}>
            {tr(m.title)} · {tr(m.goal)}
          </a>
        ))}
      {section === "privacy" && (
        <p>
          {t(
            "Один профиль браузера хранит один набор результатов. Ничего не отправляется учителю. Не вводи настоящие секреты. Экспорт содержит ответы и заметки. На общем компьютере сохрани копию и очисти данные этой версии. Основная версия хранится отдельно.",
            "One browser profile holds one learning record. Nothing goes to your teacher. Never enter real secrets. Exports include answers and notes. On a shared computer, back up and clear this version. The original course is separate.",
          )}
        </p>
      )}
      {section === "news" && (
        <>
          <p>
            {t(
              "В версии 2.0 появились карта, задания и экзамен. Материалы проверены 22 декабря 2026 года.",
              "Version 2.0 adds a map, tasks and an exam. Reviewed 22 December 2026.",
            )}
          </p>
          {[
            ...new Map([
              ...topics.flatMap((m) => [
                ...m.sources.map(
                  ([name, url]) => [url, name + " · RU"] as const,
                ),
                ...m.lessons.map(
                  (l) =>
                    [
                      l.source,
                      new URL(l.source).hostname + " · " + tr(m.title),
                    ] as const,
                ),
              ]),
              [
                "https://www.cisa.gov/secure-our-world",
                "CISA · Secure Our World",
              ],
              ["https://cbr.ru/information_security/", "Банк России · RU"],
            ] as [string, string][]).entries(),
          ].map(([url, text]) => (
            <External key={url} url={url}>
              {text}
            </External>
          ))}
        </>
      )}
      {section === "educators" && (
        <p>
          {t(
            "Открой практику, выбери ситуацию и попроси класс обосновать решение. Сравните последствия двух вариантов. Обсуждайте вымышленные истории. Дома вместе проверьте настройки видимости и договоритесь, к кому обратиться за помощью.",
            "Open Practice and ask the class to explain a decision. Compare two outcomes using fictional details. At home, review privacy settings together and agree who can help.",
          )}
        </p>
      )}
      {section === "feedback" && (
        <>
          <p>
            {t(
              "В отчёт войдут только версия, раздел и время. Проверь файл перед отправкой. Не добавляй личные данные.",
              "The report includes version, section and time only. Review before sharing. Leave out personal data.",
            )}
          </p>
          <button
            onClick={() =>
              download(
                "report.json",
                JSON.stringify({
                  version,
                  screen: section,
                  date: new Date().toISOString(),
                }),
              )
            }
          >
            {t("Скачать отчёт", "Download report")}
          </button>
          <External url="https://github.com/bl00dlust-java/bl00dlust-java.github.io/issues/new">
            {t("Открыть форму GitHub", "Open GitHub form")}
          </External>
        </>
      )}
      {section === "project" && (
        <p>
          {t(
            "Бесплатный школьный курс для самостоятельной практики. Можно открыть любую тему и повторять задания без штрафов. Регистрация и установка не нужны.",
            "A free school course for independent practice. Open any topic and repeat without penalties. No account or installation required.",
          )}
        </p>
      )}
    </div>
  );
}
