import { createRoot } from "react-dom/client";
import {
  Component,
  Suspense,
  lazy,
  useEffect,
  useState,
  useRef,
  type ReactNode,
} from "react";
import {
  topics,
  course,
  find,
  historyFor,
  exercises,
  download,
  pack,
  credit,
  count,
  passed,
  version,
  now,
} from "./domain";
import {
  apply,
  init,
  reduce,
  status,
  data,
  save,
  pref,
  useData,
  t,
  tr,
  en,
  refresh,
} from "./store";
import { I, Art, Dialog, Shield, step, href, go, number, Empty } from "./ui";
import { Lab, Quiz, Reader, Review } from "./study";
import type { Topic } from "./schema";
import "./style.css";
const More = lazy(() => import("./more"));
const Editor = lazy(() => import("./editor"));
const nav = () => [
  ["", "dashboard", t("Карта", "Map")],
  ["course", "school", t("Обучение", "Lessons")],
  ["practice", "experiment", t("Практика", "Practice")],
  ["results", "monitoring", t("Итоги", "Results")],
  ["more", "more_horiz", t("Ещё", "More")],
];
const sub = () => [
  ["search", "search", t("Поиск", "Search")],
  ["notes", "bookmark", t("Заметки", "Notes")],
  ["knowledge", "library_books", t("Справочник", "Guide")],
  ["tools", "construction", t("Инструменты", "Tools")],
  ["certificate", "workspace_premium", t("Сертификат", "Certificate")],
  ["settings", "settings", t("Настройки", "Settings")],
];
function Appearance({ first, close }: { first: boolean; close: () => void }) {
  const p = data.prefs,
    [value, set] = useState<"standard" | "lite">(
      reduce.matches ? "lite" : "standard",
    );
  const choices = [
    [
      "standard",
      t("Обычный", "Standard"),
      t(
        "Плавные переходы и анимированные иллюстрации.",
        "Smooth transitions and animated artwork.",
      ),
    ],
    [
      "lite",
      t("Лёгкий", "Lite"),
      t(
        "Без анимаций, с упрощёнными эффектами. Подойдёт, если движение отвлекает или устройство работает медленно.",
        "No animation, simpler effects. Useful if movement distracts you or your device is slow.",
      ),
    ],
  ] as const;
  const skip = () => {
    if (first) pref({ seen: true, motion: "auto" });
    close();
  };
  useEffect(() => {
    if (!first) return;
    history.pushState({ mode: true }, "", location.href);
    const back = () => skip();
    addEventListener("popstate", back);
    return () => {
      removeEventListener("popstate", back);
      if (history.state?.mode) history.back();
    };
  }, []);
  return (
    <Dialog
      title={
        first
          ? t("Как показывать курс?", "How should the course look?")
          : t("Оформление", "Appearance")
      }
      close={skip}
    >
      {!first && (
        <>
          <div className="row">
            {(["system", "light", "dark"] as const).map((theme, i) => (
              <button
                key={theme}
                data-theme-choice={theme}
                aria-pressed={p.theme === theme}
                onClick={() => pref({ theme })}
              >
                {
                  [
                    t("Система", "System"),
                    t("Светлая", "Light"),
                    t("Тёмная", "Dark"),
                  ][i]
                }
              </button>
            ))}
          </div>
          <div className="row colors">
            {t(
              "Лаванда,Синий,Изумруд,Бирюза,Роза,Апельсин",
              "Lavender,Blue,Emerald,Teal,Rose,Orange",
            )
              .split(",")
              .map((x, color) => (
                <button
                  key={color}
                  data-color={color}
                  className="round"
                  aria-label={x}
                  aria-pressed={p.color === color}
                  onClick={() => pref({ color })}
                >
                  {p.color === color && <I n="check" />}
                </button>
              ))}
          </div>
        </>
      )}
      <fieldset className="stack">
        <legend className="sr">{t("Режим", "Mode")}</legend>
        {!first && (
          <label className="choice">
            <input
              type="radio"
              name="motion"
              value="auto"
              checked={p.motion === "auto"}
              onChange={() => pref({ motion: "auto", seen: true })}
            />
            {t("По системе", "System default")}
          </label>
        )}
        {choices.map(([v, label, text]) => (
          <label className="choice" key={v}>
            <input
              type="radio"
              name="motion"
              value={v}
              checked={(first ? value : p.motion) === v}
              onChange={() =>
                first ? set(v) : pref({ motion: v, seen: true })
              }
            />
            <span>
              <strong>{label}</strong>
              <small>{text}</small>
            </span>
          </label>
        ))}
      </fieldset>
      {first ? (
        <>
          <small>
            {t(
              "Изменить выбор можно в разделе «Оформление».",
              "You can change this in Appearance.",
            )}
          </small>
          <div className="row">
            <button
              id="mode-go"
              className="primary"
              onClick={() => {
                pref({ motion: value, seen: true });
                close();
              }}
            >
              {t("Продолжить", "Continue")}
            </button>
            <button id="skip" onClick={skip}>
              {t("Пропустить", "Skip")}
            </button>
          </div>
        </>
      ) : (
        <>
          <label className="choice">
            <input
              type="checkbox"
              checked={p.hover}
              onChange={() => pref({ hover: !p.hover })}
            />
            {t("Раскрывать при наведении", "Expand on hover")}
          </label>
          <button onClick={close}>{t("Готово", "Done")}</button>
        </>
      )}
    </Dialog>
  );
}
function Navigation({
  page,
  settings,
}: {
  page: string;
  settings: () => void;
}) {
  const p = data.prefs,
    [open, setOpen] = useState(false),
    [tip, setTip] = useState({ top: 0, text: "" }),
    timer = useRef(0);
  const wide = matchMedia("(min-width:1200px)").matches,
    compact = !wide || p.compact;
  const hide = () => {
    clearTimeout(timer.current);
    setOpen(false);
    setTip({ top: 0, text: "" });
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") hide();
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);
  const current =
    page === "module"
      ? "course"
      : page === "lab"
        ? "practice"
        : ["review", "quiz", "certificate"].includes(page)
          ? "results"
          : nav().some((n) => n[0] === page)
            ? page
            : "more";
  const link = ([name, icon, title]: string[]) => (
    <a
      className="nav"
      key={name}
      href={"#/" + name}
      onClick={hide}
      aria-label={title}
      aria-current={name === current ? "page" : undefined}
    >
      <I n={icon} />
      <span className="label">{title}</span>
    </a>
  );
  const menu = t("Меню", "Menu");
  return (
    <>
      <aside
        className={"rail " + (open ? "open" : "")}
        onMouseEnter={() => {
          if (
            compact &&
            p.hover &&
            matchMedia("(hover:hover) and (pointer:fine)").matches
          )
            timer.current = window.setTimeout(() => setOpen(true), 250);
        }}
        onMouseLeave={hide}
        onFocus={(e) => {
          if (e.target.matches(":focus-visible"))
            setTip({
              top: e.target.getBoundingClientRect().top,
              text: e.target.getAttribute("aria-label") || "",
            });
        }}
        onBlur={() => setTip({ top: 0, text: "" })}
      >
        <div className="brand">
          <button
            className="plain round"
            id="collapse"
            aria-label={menu}
            aria-expanded={!compact || open}
            onClick={() => {
              if (wide) {
                pref({ compact: !p.compact });
                hide();
              } else setOpen(!open);
            }}
          >
            <I n="menu" />
          </button>
          <strong className="label">{t("Меню курса", "Course menu")}</strong>
        </div>
        <nav aria-label={menu}>
          {nav().map(link)}
          <hr />
          {sub().map(link)}
        </nav>
        <button
          className="nav"
          onClick={() => {
            hide();
            settings();
          }}
          aria-label={t("Оформление", "Appearance")}
        >
          <I n="palette" />
          <span className="label">{t("Оформление", "Appearance")}</span>
        </button>
      </aside>
      {compact && !open && tip.text && (
        <div
          role="tooltip"
          style={{ top: Math.min(innerHeight - 52, tip.top) }}
        >
          {tip.text}
        </div>
      )}
      <nav className="dock" aria-label={menu}>
        {nav().map(link)}
      </nav>
      <header>
        <a className="brand" href="#/">
          <I n="verified_user" />
          <b>
            {!page
              ? t("Безопасность", "Online safety")
              : t("Кибергигиена", "Cyber hygiene")}
          </b>
        </a>
        <div className="row">
          <button
            className="plain round"
            aria-label={t("Язык · English", "Language · Русский")}
            onClick={() => pref({ lang: en() ? "ru" : "en" })}
          >
            {en() ? "RU" : "EN"}
          </button>
          <button
            className="plain round"
            id="appearance"
            onClick={settings}
            aria-label={t("Оформление", "Appearance")}
          >
            <I n="palette" />
          </button>
          <button
            className="plain round"
            id="theme"
            onClick={() =>
              pref({
                theme:
                  document.documentElement.dataset.theme === "dark"
                    ? "light"
                    : "dark",
              })
            }
            aria-label={t("Сменить тему", "Change theme")}
          >
            <I
              n={
                document.documentElement.dataset.theme === "dark"
                  ? "light_mode"
                  : "dark_mode"
              }
            />
          </button>
        </div>
      </header>
    </>
  );
}
function CourseMap({ catalog = false }: { catalog?: boolean }) {
  const d = data,
    [sel, select] = useState<Topic>(),
    [q, query] = useState(""),
    [filter, setFilter] = useState(""),
    [limit, setLimit] = useState(0);
  const list = catalog || d.prefs.list,
    total = topics.length,
    k = count(d),
    percentage = Math.floor((k * 100) / total);
  const lastId = new URLSearchParams(d.last.split("?")[1]).get("id") || "";
  const reviewed = d.last.startsWith("review")
    ? d.attempts.find((a) => a.id === lastId)
    : undefined;
  const last =
    find(reviewed?.key || lastId) ||
    topics.find((x) => x.scenario.id === lastId);
  const resumable = reviewed
    ? last && !credit(d, last)
      ? last
      : topics.find((m) => !credit(d, m))
    : last;
  const url = reviewed
    ? resumable
      ? step(resumable).link
      : "#/results"
    : d.last
      ? "#/" + d.last
      : "";
  const caption = resumable
    ? tr(resumable.title) + " · " + step(resumable).text
    : reviewed
      ? t("Итоги", "Results")
      : lastId === "exam"
        ? t("Экзамен", "Exam")
        : lastId === "diagnostic"
          ? t("Диагностика", "Placement")
          : t("Практика", "Practice");
  const begin = href("module", topics[0].id, 0);
  const close = () => {
    select(undefined);
    requestAnimationFrame(() =>
      document.getElementById("topic-" + sel?.id)?.focus(),
    );
  };
  const duration = (m: Topic) =>
    m.lessons.reduce((n, l) => n + l.duration, 0) + 5;
  const detail = sel && (
    <>
      <p>{tr(sel.goal)}</p>
      <small>
        {duration(sel)} {t("мин", "min")} · {tr(sel.scenario.title)}
      </small>
      <div className="stack slim">
        {sel.lessons.map((l, i) => (
          <a key={l.id} href={href("module", sel.id, i)}>
            {d.lessons.includes(l.id) ? "✓" : number(i)}　{tr(l.title)}
          </a>
        ))}
      </div>
      <a id="start-topic" className="btn primary" href={step(sel).link}>
        {step(sel).done ? t("Результат", "Results") : t("Начать", "Start")}{" "}
        <I n="arrow_forward" />
      </a>
      <div className="row">
        <a href={step(sel).lab}>{t("Практика", "Practice")}</a>
        <a href={step(sel).quiz}>{t("Тест", "Test")}</a>
      </div>
    </>
  );
  const visible = topics.filter(
    (m) =>
      tr(m.title).toLowerCase().includes(q.toLowerCase()) &&
      (!filter || credit(d, m) === (filter === "done")) &&
      (!limit || duration(m) <= limit),
  );
  const mobile = innerWidth < 960;
  return (
    <div className="stack map">
      {!catalog ? (
        <>
          <section className="hero">
            <div className="stack">
              <div className="row">
                <span className="eyebrow">
                  <I n="school" /> {t("Бесплатный курс", "Free course")}
                </span>
                <small>
                  {k} / {total} · {percentage}%
                </small>
              </div>
              <h1>
                {t("Кибергигиена", "Cyber hygiene")}
                <span> 2.0</span>
              </h1>
              <p>
                {t(
                  "Научись защищать аккаунты, узнавать обман и беречь личные данные.",
                  "Protect your accounts, spot scams and keep your personal data safe.",
                )}
              </p>
              <div className="row">
                <a id="begin" className="btn primary" href={url || begin}>
                  {url
                    ? t("Продолжить", "Resume") + " · " + caption
                    : t("Начать с основ", "Start with basics")}
                  <I n="arrow_forward" />
                </a>
                <a className="btn plain" href="#/quiz?id=diagnostic">
                  {t("Подобрать маршрут", "Find my route")} · 2 
                  {t("мин", "min")}
                </a>
              </div>
            </div>
            <Shield />
          </section>
          <div className="line">
            <h2>{t("Карта курса", "Course map")}</h2>
            <div className="switch">
              {[false, true].map((v) => (
                <button
                  key={String(v)}
                  aria-pressed={list === v}
                  onClick={() => {
                    pref({ list: v });
                    if (sel)
                      requestAnimationFrame(() =>
                        document.getElementById("topic-" + sel.id)?.focus(),
                      );
                  }}
                >
                  <I n={v ? "assignment" : "dashboard"} />
                  {v ? t("Список", "List") : t("Карта", "Map")}
                </button>
              ))}
            </div>
          </div>
        </>
      ) : (
        <>
          <h1>{t("Обучение", "Lessons")}</h1>
          <div className="row">
            <input
              type="search"
              placeholder={t("Название темы", "Topic title")}
              aria-label={t("Тема", "Topic")}
              value={q}
              onChange={(e) => query(e.target.value)}
            />
            <select
              aria-label={t("Статус", "Status")}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="">{t("Все темы", "All topics")}</option>
              <option value="done">{t("Освоено", "Completed")}</option>
              <option value="new">{t("Не завершено", "Incomplete")}</option>
            </select>
            <select
              aria-label={t("Длительность", "Duration")}
              onChange={(e) => setLimit(+e.target.value)}
            >
              <option value="0">
                {t("Любая длительность", "Any duration")}
              </option>
              {[15, 20, 25].map((n) => (
                <option key={n} value={n}>
                  ≤ {n} {t("мин", "min")}
                </option>
              ))}
            </select>
          </div>
        </>
      )}
      <div className={"layout " + (sel && !mobile ? "split" : "")}>
        <div className={list ? "stack slim" : "road"}>
          {visible.map((m) => {
            const i = topics.indexOf(m),
              s = step(m);
            return (
              <button
                id={"topic-" + m.id}
                key={m.id}
                className={"tile " + (s.done ? "done" : "")}
                aria-pressed={sel === m}
                onClick={() => select(m)}
              >
                <Art m={m} />
                <span className="caption">
                  <small>
                    {number(i)} · {duration(m)} {t("мин", "min")}
                  </small>
                  <b>{tr(m.title)}</b>
                  <small>
                    {s.done ? "✓ " : ""}
                    {s.text}
                  </small>
                </span>
                <I n="chevron_right" />
              </button>
            );
          })}
          {!visible.length && (
            <Empty>
              {t(
                "Измени фильтры, чтобы увидеть темы.",
                "Change the filters to find topics.",
              )}
            </Empty>
          )}
        </div>
        {sel &&
          (mobile ? (
            <Dialog title={tr(sel.title)} close={close}>
              {detail}
            </Dialog>
          ) : (
            <div className="panel box stack">
              <div className="line">
                <h2>{tr(sel.title)}</h2>
                <button
                  className="round"
                  aria-label={t("Закрыть", "Close")}
                  onClick={close}
                >
                  <I n="close" />
                </button>
              </div>
              {detail}
            </div>
          ))}
      </div>
      <a className="tile" href="#/quiz?id=exam">
        <I n="workspace_premium" />
        {t("Итоговый экзамен", "Final exam")} ·{" "}
        {passed(d, "exam")
          ? "✓"
          : total * course.exam.reduce((a, b) => a + b, 0) +
            " " +
            t("вопроса", "questions")}
        <I n="arrow_forward" />
      </a>
      <a href="#/settings">
        {t("Скачать курс для работы без сети", "Download for offline use")}
      </a>
    </div>
  );
}
function route() {
  const [name, query] = location.hash.replace(/^#\/?/, "").split("?");
  const s = new URLSearchParams(query),
    file = location.pathname;
  const page = location.hash
    ? name
    : file.endsWith("404.html")
      ? "not-found"
      : file.includes("/admin")
        ? "editor"
        : file.endsWith("bug-report.html")
          ? "feedback"
          : file.endsWith("hub.html")
            ? "practice"
            : "";
  return {
    page: page === "home" ? "" : page,
    id: s.get("id") || "",
    tab: s.get("tab"),
    block: s.get("block") || "",
  };
}
function Screen({ settings }: { settings: () => void }) {
  const { page, id, tab, block } = route(),
    m = find(id);
  if (page === "" || page === "course") return <CourseMap catalog={!!page} />;
  if (page === "module" && m && !m.archived)
    return (
      <Reader
        m={m}
        index={tab === null ? Math.max(0, step(m).n) : +tab}
        block={block}
      />
    );
  if (
    page === "quiz" &&
    ((m && !m.archived) || ["exam", "diagnostic"].includes(id))
  )
    return <Quiz name={id} />;
  if (page === "review") {
    const a =
      data.attempts.find((a) => a.id === id) ||
      historyFor(data, id)[Number(tab) || 0];
    if (a) return <Review a={a} />;
  }
  if (page === "practice")
    return (
      <div className="stack">
        <h1>{t("Практика", "Practice")}</h1>
        <p>
          {t(
            "Открывай любое задание. Для зачёта темы выполни её итоговую практику.",
            "Explore any task. Only the topic’s final task counts toward completion.",
          )}
        </p>
        {[topics.map((x) => x.scenario), course.extras].map((list, i) => (
          <section key={i} className="stack">
            <h2>
              {i
                ? t("Дополнительные ситуации", "More situations")
                : t("Итоговые задания", "Final tasks")}
            </h2>
            <div className="cards">
              {list.map((s, j) => (
                <a className="tile" href={href("lab", s.id)} key={s.id}>
                  {i ? <I n="experiment" /> : <Art m={topics[j]} />}
                  <span>
                    {tr(s.title)}
                    <small>
                      {data.runs.some((r) => r.lab === s.id && r.ok)
                        ? t("✓ Выполнено", "✓ Completed")
                        : data.training[s.id]
                          ? t("Продолжить", "Resume")
                          : t("Открыть", "Open")}
                    </small>
                  </span>
                </a>
              ))}
            </div>
          </section>
        ))}
      </div>
    );
  if (page === "lab") {
    const s = exercises.find((s) => s.id === id);
    if (s) return <Lab s={s} />;
  }
  if (page === "editor") return <Editor />;
  return <More page={page} settings={settings} />;
}
function App() {
  useData();
  const [, render] = useState(0),
    [settings, set] = useState(false);
  const { page } = route(),
    p = data.prefs;
  useEffect(() => {
    function navigate() {
      render((n) => n + 1);
      set(false);
      scrollTo(0, 0);
      requestAnimationFrame(() => {
        if (
          !document.querySelector("dialog[open]") &&
          !document.querySelector("main")?.contains(document.activeElement)
        )
          document.querySelector("main")?.focus({ preventScroll: true });
      });
    }
    function update() {
      render((n) => n + 1);
    }
    addEventListener("hashchange", navigate);
    for (const e of ["resize", "online", "offline"])
      addEventListener(e, update);
  }, []);
  const open = () => set(true),
    first = !page && !p.seen;
  const ok = status === "saved" || status === "saving";
  return (
    <div className={p.compact ? "compact" : ""}>
      <a
        className="skip"
        href="#content"
        onClick={(e) => {
          e.preventDefault();
          document.querySelector("main")?.focus();
        }}
      >
        {t("К содержанию", "Skip to content")}
      </a>
      <Navigation page={page} settings={open} />
      <main tabIndex={-1} id="content">
        {!ok && (
          <div className="notice row" role="alert">
            {status === "memory"
              ? t(
                  "Только на этой странице. После закрытия данные исчезнут.",
                  "Temporary session. Data will be lost on close.",
                )
              : status === "conflict"
                ? t(
                    "Есть более свежая запись в другой вкладке.",
                    "Another tab saved newer data.",
                  )
                : t(
                    "Запись не удалась. Скачай копию.",
                    "Save failed. Export a copy.",
                  )}
            <button onClick={() => download("kg2.json", pack(data))}>
              {t("Экспорт", "Export")}
            </button>
            {status === "conflict" ? (
              <button onClick={() => refresh(true)}>
                {t("Объединить", "Merge")}
              </button>
            ) : (
              status === "failed" && (
                <button onClick={save}>{t("Повторить", "Retry")}</button>
              )
            )}
          </div>
        )}
        <Suspense fallback={<p role="status">{t("Загрузка…", "Loading…")}</p>}>
          <Screen key={location.hash} settings={open} />
        </Suspense>
        <footer>
          <span role="status">
            {ok
              ? status === "saved"
                ? t("Сохранено на устройстве", "Saved on device")
                : t("Сохраняем…", "Saving…")
              : t("Не сохранено", "Not saved")}
          </span>{" "}
          · β {version} · <a href="#/privacy">{t("Данные", "Privacy")}</a>
        </footer>
      </main>
      {(first || settings) && (
        <Appearance
          first={first}
          close={() => {
            set(false);
            requestAnimationFrame(() =>
              document.getElementById(first ? "begin" : "appearance")?.focus(),
            );
          }}
        />
      )}
    </div>
  );
}
class Boundary extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  render() {
    return this.state.broken ? (
      <div className="box">
        <p>
          {t(
            "Не удалось открыть раздел. Данные можно выгрузить.",
            "Unable to open section. You can export your data.",
          )}
        </p>
        <button onClick={() => download("kg2.json", pack(data))}>
          {t("Экспорт", "Export")}
        </button>
        <a href="/beta/">{t("Открыть карту", "Open map")}</a>
      </div>
    ) : (
      this.props.children
    );
  }
}
init().then(() =>
  createRoot(document.getElementById("root")!).render(
    <Boundary>
      <App />
    </Boundary>,
  ),
);
