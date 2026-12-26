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
import "./motion.css";
import { Pill, questionPosition } from "./ui";
import { Trail } from "./trail";
const More = lazy(() => import("./more"));
const Editor = lazy(() => import("./editor"));
const nav = () => [
  ["", "dashboard", t("Карта", "Map")],
  ["course", "school", t("Обучение", "Lessons")],
  ["practice", "experiment", t("Практика", "Practice")],
  ["results", "monitoring", t("Итоги", "Results")],
  ["more", "more_horiz", t("Ещё", "More")],
];
function Appearance({ close }: { close: () => void }) {
  const p = data.prefs;
  return (
    <Dialog title={t("Оформление", "Appearance")} close={close}>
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
      <fieldset>
        <legend>{t("Движение", "Motion")}</legend>
        {(["auto", "standard", "lite"] as const).map((motion, i) => (
          <label className="choice" key={motion}>
            <input
              type="radio"
              name="motion"
              value={motion}
              checked={p.motion === motion}
              onChange={() => pref({ motion, seen: true })}
            />
            {
              [
                t("По системе", "System default"),
                t("Обычный", "Standard"),
                t("Лёгкий, без анимаций", "Lite, no animations"),
              ][i]
            }
          </label>
        ))}
      </fieldset>
      {reduce.matches && (
        <small>
          {t(
            "В системе включено ограничение движения.",
            "Motion is reduced by your system.",
          )}
        </small>
      )}
    </Dialog>
  );
}
function Navigation({
  page,
  settings,
  query,
  setQuery,
}: {
  page: string;
  settings: () => void;
  query: string;
  setQuery: (q: string) => void;
}) {
  const p = data.prefs,
    [open, setOpen] = useState(false),
    rail = useRef<HTMLElement>(null),
    wide = matchMedia("(min-width:1200px)").matches,
    collapsed = (!wide || p.compact) && !open,
    lite = p.motion === "lite",
    dark = document.documentElement.dataset.theme === "dark",
    menu = t("Меню", "Menu"),
    search = t("Поиск", "Search"),
    current =
      page === "module"
        ? "course"
        : page === "lab"
          ? "practice"
          : ["review", "quiz", "certificate"].includes(page)
            ? "results"
            : nav().some((n) => n[0] === page) ||
                ["settings", "search"].includes(page)
              ? page
              : "more";
  useEffect(() => {
    const dismiss = (event: Event) => {
      if (!rail.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) {
        setOpen(false);
        document.getElementById("collapse")?.focus();
      }
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  useEffect(() => setOpen(false), [wide]);
  const link = ([name, icon, title]: string[]) => (
    <a
      className="nav"
      key={name}
      href={"#/" + name}
      onClick={() => setOpen(false)}
      aria-label={title}
      aria-current={name === current ? "page" : undefined}
    >
      <I n={icon} />
      <span className="label">{title}</span>
      <span aria-hidden="true" className="reveal">
        <span>{title}</span>
      </span>
    </a>
  );
  function searchFor(q: string) {
    setQuery(q);
    if (page !== "search") go("#/search");
    else scrollTo(0, 0);
  }
  return (
    <>
      <aside
        ref={rail}
        className={"rail " + (open ? "open" : collapsed ? "folded" : "")}
      >
        <div className="railTop">
          <form
            role="search"
            className="finder"
            onSubmit={(e) => {
              e.preventDefault();
              searchFor(query);
              document.querySelector<HTMLElement>("main .box")?.focus();
            }}
          >
            <I n="search" />
            <input
              type="search"
              aria-label={search}
              placeholder={search}
              value={query}
              onChange={(e) => searchFor(e.target.value)}
              onClick={() => {
                if (!query && page !== "search") searchFor("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  if (query) setQuery("");
                  else e.currentTarget.blur();
                }
              }}
            />
          </form>
          <Pill
            id="collapse"
            icon={collapsed ? "menu" : "chevron_left"}
            title={
              collapsed
                ? t("Раскрыть меню", "Open menu")
                : t("Свернуть меню", "Close menu")
            }
            expanded={!collapsed}
            action={() =>
              wide ? pref({ compact: !p.compact }) : setOpen(!open)
            }
          />
        </div>
        <nav aria-label={menu}>
          {nav().map(link)}
          <hr />
          {link(["settings", "settings", t("Настройки", "Settings")])}
        </nav>
      </aside>
      <nav className="dock" aria-label={menu}>
        {nav().map(link)}
      </nav>
      <header>
        <div className="brand">
          <I n="verified_user" />
          <b>
            {!page
              ? t("Безопасность", "Online safety")
              : t("Кибергигиена", "Cyber hygiene")}
          </b>
        </div>
        <div className="row quick">
          <Pill
            id="language"
            icon="language"
            title={en() ? "Русский" : "English"}
            action={() => pref({ lang: en() ? "ru" : "en" })}
          />
          <Pill
            id="mode"
            icon="bolt"
            title={t("Лёгкий режим", "Lite mode")}
            pressed={lite}
            action={() =>
              pref({ motion: lite ? "standard" : "lite", seen: true })
            }
          />
          <Pill
            id="appearance"
            icon="palette"
            title={t("Оформление", "Appearance")}
            action={settings}
          />
          <Pill
            id="theme"
            icon={dark ? "light_mode" : "dark_mode"}
            title={
              dark
                ? t("Светлая тема", "Light mode")
                : t("Тёмная тема", "Dark mode")
            }
            action={() => pref({ theme: dark ? "light" : "dark" })}
          />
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
  const list = catalog,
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
    : d.last && lastId !== "diagnostic"
      ? "#/" + d.last
      : "";
  const caption = resumable
    ? tr(resumable.title) + " · " + step(resumable).text
    : reviewed
      ? t("Итоги", "Results")
      : lastId === "exam"
        ? t("Экзамен", "Exam") +
          (d.draft.exam ? " · " + questionPosition(d.draft.exam) : "")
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
    <Dialog title={tr(sel.title)} close={close}>
      <div className="row topic-head">
        <Art m={sel} />
        <span>
          {duration(sel)} {t("мин", "min")} · {sel.lessons.length}{" "}
          {t("урока", "lessons")}
        </span>
      </div>
      <p>{tr(sel.goal)}</p>
      <div className="stack slim topic-steps">
        {[
          ...sel.lessons.map((l, i) => ({
            link: href("module", sel.id, i),
            text: tr(l.title),
            icon: data.lessons.includes(l.id) ? "check" : "auto_stories",
          })),
          {
            link: step(sel).lab,
            text: tr(sel.scenario.title),
            icon: "experiment",
          },
          {
            link: step(sel).quiz,
            text: d.draft[sel.id]
              ? t("Тест · ", "Test · ") + questionPosition(d.draft[sel.id])
              : t("Тест по теме", "Topic test"),
            icon: "quiz",
          },
        ].map((item) => (
          <a
            key={item.link}
            href={item.link}
            className={"btn " + (step(sel).link === item.link ? "primary" : "")}
            id={step(sel).link === item.link ? "start-topic" : undefined}
          >
            <I n={item.icon} />
            {item.text}
            <I n="chevron_right" />
          </a>
        ))}
        {step(sel).link.startsWith("#/review") && (
          <a id="start-topic" className="btn primary" href={step(sel).link}>
            {t("Разбор ответов", "Review answers")}
          </a>
        )}
      </div>
    </Dialog>
  );
  const visible = topics.filter(
    (m) =>
      tr(m.title).toLowerCase().includes(q.toLowerCase()) &&
      (!filter || credit(d, m) === (filter === "done")) &&
      (!limit || duration(m) <= limit),
  );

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
              </div>
            </div>
            <Shield />
          </section>
          <div className="line">
            <h2>{t("Карта курса", "Course map")}</h2>
            <small>{t("Выбери любую тему", "Pick any topic")}</small>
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
      {!list ? (
        <Trail select={select} />
      ) : (
        <div className="stack slim">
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
      )}
      {detail}
      {(list || url !== "#/quiz?id=exam") && (
        <a className="tile" href="#/quiz?id=exam">
          <I n="workspace_premium" />
          {t("Итоговый экзамен", "Final exam")} ·{" "}
          {d.draft.exam
            ? questionPosition(d.draft.exam)
            : passed(d, "exam")
              ? "✓"
              : total * course.exam.reduce((a, b) => a + b, 0) +
                " " +
                t("вопроса", "questions")}
          <I n="arrow_forward" />
        </a>
      )}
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
    page:
      page === "home" || (page === "quiz" && s.get("id") === "diagnostic")
        ? ""
        : page,
    id: s.get("id") || "",
    tab: s.get("tab"),
    block: s.get("block") || "",
  };
}
function Screen({
  query,
  setQuery,
}: {
  query: string;
  setQuery: (q: string) => void;
}) {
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
  if (page === "quiz" && ((m && !m.archived) || id === "exam"))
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
  return <More page={page} query={query} setQuery={setQuery} />;
}
function App() {
  useData();
  const [, render] = useState(0),
    [settings, set] = useState(false),
    [query, setQuery] = useState("");
  const { page } = route(),
    p = data.prefs;
  useEffect(() => {
    function navigate() {
      render((n) => n + 1);
      set(false);
      if (route().page !== "search") setQuery("");
      scrollTo(0, 0);
      requestAnimationFrame(() => {
        if (
          !document.querySelector("dialog[open]") &&
          !(
            route().page === "search" &&
            document.activeElement?.closest(".finder")
          ) &&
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
  const open = () => set(true);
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
      <Navigation
        page={page}
        settings={open}
        query={query}
        setQuery={setQuery}
      />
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
          <Screen key={location.hash} query={query} setQuery={setQuery} />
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
      {settings && (
        <Appearance
          close={() => {
            set(false);
            requestAnimationFrame(() =>
              document.getElementById("appearance")?.focus(),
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
