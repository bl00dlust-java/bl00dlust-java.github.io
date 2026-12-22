import { useEffect, useRef, type ReactNode } from "react";
import { glyphs } from "./glyphs";
import { t, tr, data } from "./store";
import {
  topics,
  credit,
  practiced,
  historyFor,
  passed,
  type Data,
} from "./domain";
import type { Topic } from "./schema";
export const I = ({ n }: { n: string }) => (
  <span className="mi" aria-hidden="true">
    {glyphs[n] || glyphs.star}
  </span>
);
export const href = (screen: string, id?: string, tab?: number) =>
  "#/" +
  screen +
  (id ? "?id=" + id : "") +
  (tab !== undefined ? "&tab=" + tab : "");
export const go = (to: string) => {
  location.hash = to;
};
export const number = (i: number) => String(i + 1).padStart(2, "0");
export function step(m: Topic, d: Data = data) {
  const done = credit(d, m),
    a = d.draft[m.id],
    r = historyFor(d, m.id).at(-1);
  const n = m.lessons.findIndex((l) => !d.lessons.includes(l.id)),
    practice = practiced(d, m);
  const lesson = href("module", m.id, Math.max(n, 0)),
    quiz = href("quiz", m.id),
    lab = href("lab", m.scenario.id);
  const next = n >= 0 ? lesson : !practice ? lab : quiz;
  const draft = a
    ? t("Тест · вопрос ", "Test · question ") +
      (a.step + 1) +
      " / " +
      a.items.length
    : d.training[m.scenario.id]
      ? t("Продолжить задание", "Resume task")
      : "";
  const text = done
    ? t("Освоено", "Completed") + (draft ? " · " + draft : "")
    : draft ||
      (!passed(d, m.id) && r
        ? t("Можно повторить", "Try again")
        : n >= 0
          ? n || d.reading[m.lessons[n].id]
            ? t("Урок ", "Lesson ") + (n + 1) + " / " + m.lessons.length
            : t("Можно начать", "Ready to start")
          : passed(d, m.id)
            ? t("Осталась практика", "Practice left")
            : practice
              ? t("Остался тест", "Test left")
              : t("Осталось задание", "Task left"));
  const link = a
    ? quiz
    : d.training[m.scenario.id]
      ? lab
      : done
        ? "#/results"
        : r && !r.passed && !passed(d, m.id)
          ? href("review", r.id)
          : next;
  return { done, text, link, lesson, quiz, lab, next, n };
}
export function Dialog({
  title,
  close,
  children,
  cls = "",
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  cls?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    el.querySelector("h2")?.focus();
    return () => el.close();
  }, []);
  return (
    <dialog
      className={cls}
      aria-labelledby="modal-title"
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="stack">
        <div className="line">
          <h2 tabIndex={-1} id="modal-title">
            {title}
          </h2>
          <button
            className="round plain"
            aria-label={t("Закрыть", "Close")}
            onClick={close}
          >
            <I n="close" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Shield() {
  return (
    <svg className="shield" viewBox="0 0 400 260" aria-hidden="true">
      <defs>
        <linearGradient id="face" x1="0" x2=".8" y2=".9">
          <stop stopColor="var(--coreTop)" />
          <stop offset="1" stopColor="var(--core)" />
        </linearGradient>
      </defs>
      <g fill="none" stroke="var(--orbit)" strokeWidth="1.7">
        <ellipse
          cx="205"
          cy="134"
          rx="179"
          ry="64"
          transform="rotate(-19 205 134)"
        />
        <ellipse
          cx="202"
          cy="128"
          rx="156"
          ry="78"
          transform="rotate(26 202 128)"
          strokeDasharray="5 7"
        />
      </g>
      <g fill="var(--coreTop)">
        <circle cx="45" cy="153" r="5" />
        <circle cx="332" cy="70" r="5" />
        <path d="M113 34l4 11 11 4-11 4-4 11-4-11-11-4 11-4Zm211 148 4 11 11 4-11 4-4 11-4-11-11-4 11-4Z" />
      </g>
      <ellipse cx="208" cy="234" rx="74" ry="8" fill="var(--shadow)" />
      <g className="float" transform="rotate(9 200 130)">
        <path
          fill="var(--side)"
          d="M208 28Q243 58 296 60L293 126Q288 201 210 231Q117 196 115 121L112 63Z"
        />
        <path
          fill="var(--rim)"
          stroke="var(--glint)"
          strokeWidth="3"
          d="M193 20Q200 15 207 20Q245 46 280 48Q292 49 290 61L286 125Q280 188 200 221Q118 191 112 125L108 60Q108 50 120 48Q155 46 193 20Z"
        />
        <path
          fill="url(#face)"
          d="M200 34Q243 61 276 62L272 124Q267 177 200 206Q132 179 126 124L122 62Q160 59 200 34Z"
        />
        <path
          fill="var(--shine)"
          d="M200 34Q157 60 122 62L127 128Q137 179 200 206Z"
        />
        <path
          d="M161 115l28 27 52-58"
          stroke="var(--tick)"
          strokeWidth="18"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
      <g transform="translate(82 169) rotate(-16)">
        <rect
          fill="var(--keybg)"
          x="-37"
          y="-33"
          width="77"
          height="66"
          rx="23"
        />
        <g stroke="var(--key)" strokeWidth="7" fill="none">
          <circle cx="-12" cy="0" r="11" />
          <path d="M0 0H26m-6 0v11M10 0v8" />
        </g>
      </g>
      <g transform="translate(306 97) rotate(17)">
        <rect
          fill="var(--lockbg)"
          x="-32"
          y="-32"
          width="64"
          height="64"
          rx="20"
        />
        <rect x="-15" y="-4" width="30" height="23" rx="6" fill="var(--lock)" />
        <path
          d="M-9 0v-9a9 9 0 0118 0v9"
          stroke="var(--lock)"
          strokeWidth="5"
          fill="none"
        />
        <circle cy="6" r="3" fill="var(--lockbg)" />
      </g>
    </svg>
  );
}
export function Art({ m }: { m: Topic }) {
  const i = Math.max(
    0,
    topics.findIndex((x) => x.id === m.id),
  );
  return (
    <span aria-hidden="true" className={"art art" + (i % 6)}>
      <svg viewBox="0 0 80 80">
        <path
          fill="currentColor"
          opacity=".16"
          d={
            [
              "M4 37Q12 1 43 5Q82 9 75 44Q70 78 31 74Q0 70 4 37",
              "M21 6H56Q74 6 74 26V56Q74 74 56 74H21Q6 74 6 56V22Q6 6 21 6",
              "M40 2Q48 3 63 17Q94 42 62 63Q41 89 18 64Q-9 42 15 19Z",
            ][i % 3]
          }
          transform={"rotate(" + (i % 2 ? 12 : -8) + " 40 40)"}
        />
        <path d="M67 2l3 8 8 3-8 3-3 8-3-8-8-3 8-3Z" fill="currentColor" />
        <circle cx="10" cy="65" r="4" fill="currentColor" />
      </svg>
      <I n={m.icon} />
    </span>
  );
}
export function Empty({
  children,
  error = false,
}: {
  children: ReactNode;
  error?: boolean;
}) {
  return (
    <div className="box">
      <I n={error ? "info" : "search"} />
      <p>{children}</p>
      <a className="btn" href="#/">
        {t("К карте", "Course map")}
      </a>
    </div>
  );
}
export const External = ({
  url,
  children,
}: {
  url: string;
  children: ReactNode;
}) =>
  navigator.onLine ? (
    <a target="_blank" rel="noreferrer" href={url}>
      {children} ↗
    </a>
  ) : (
    <span>
      {children} · {t("Нужна сеть", "Online only")}
    </span>
  );
