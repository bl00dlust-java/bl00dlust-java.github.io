import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { topics, credit } from "./domain";
import { data, t, tr } from "./store";
import { Art, step, number, I } from "./ui";
import type { Topic } from "./schema";

type Point = { x: number; y: number };
type Edge = { d: string; at: string };
// Join adjacent centres in DOM order. At each end, bow the line around
// the label instead of drawing through it. Single-column bends alternate.
function connect(a: Point, b: Point, width: number, columns: number): Edge {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  if (columns === 1) {
    const y = (a.y + b.y) / 2;
    return {
      d: `M${a.x} ${a.y} C${a.x} ${y + dy * 0.16} ${b.x} ${y - dy * 0.16} ${b.x} ${b.y}`,
      at: `translate(${(a.x + b.x) / 2} ${y}) rotate(${(Math.atan2(dy * 0.18, dx) * 180) / Math.PI})`,
    };
  }
  const bend =
    Math.sign(a.x - width / 2) * Math.min(112, (width / columns) * 0.54);
  const horizontal = Math.abs(dx) > 1;
  const ease = horizontal ? dx * 0.48 : bend;
  const first = { x: a.x + ease, y: a.y },
    last = { x: b.x + (horizontal ? -ease : bend), y: b.y };
  const x = (a.x + 3 * first.x + 3 * last.x + b.x) / 8,
    y = (a.y + b.y) / 2;
  const angle = (Math.atan2(2 * dy, dx + last.x - first.x) * 180) / Math.PI;
  return {
    d: `M${a.x} ${a.y} C${first.x} ${first.y} ${last.x} ${last.y} ${b.x} ${b.y}`,
    at: `translate(${x} ${y}) rotate(${angle})`,
  };
}
export function Trail({ select }: { select: (m: Topic) => void }) {
  const ref = useRef<HTMLDivElement>(null),
    [columns, cols] = useState(3),
    [edges, draw] = useState<Edge[]>([]);
  useLayoutEffect(() => {
    const el = ref.current!;
    const measure = () => {
      const w = el.clientWidth,
        n = w >= 876 ? 4 : w >= 642 ? 3 : w >= 416 ? 2 : 1;
      if (n !== columns) {
        cols(n);
        return;
      }
      const points = Array.from(
        el.querySelectorAll<HTMLElement>(".waypoint"),
        (item) => {
          const art = item.querySelector<HTMLElement>(".art")!;
          return {
            x: item.offsetLeft + art.offsetLeft + art.offsetWidth / 2,
            y: item.offsetTop + art.offsetTop + art.offsetHeight / 2,
          };
        },
      );
      draw(points.slice(1).map((b, i) => connect(points[i], b, w, n)));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    el.querySelectorAll(".waypoint").forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [columns]);
  return (
    <div
      className="trail"
      ref={ref}
      data-columns={columns}
      style={{ "--cols": columns } as CSSProperties}
    >
      <svg className="trail-lines" aria-hidden="true">
        {edges.map(({ d, at }, i) => (
          <g key={i} className={credit(data, topics[i]) ? "finished" : ""}>
            <path className="track" d={d} pathLength={1} />
            <path className="direction" transform={at} d="M-3 -5L2 0L-3 5" />
          </g>
        ))}
      </svg>
      {topics.map((m, i) => {
        const row = Math.floor(i / columns),
          col = row % 2 ? columns - (i % columns) : (i % columns) + 1;
        const s = step(m);
        return (
          <button
            key={m.id}
            className={"waypoint " + (s.done ? "done" : "")}
            id={"topic-" + m.id}
            aria-haspopup="dialog"
            onClick={() => select(m)}
            style={
              {
                gridColumn: col,
                gridRow: row + 1,
                "--order": i,
                "--drop": columns === 1 ? 0 : col % 2 ? 0 : 24,
              } as CSSProperties
            }
          >
            <Art m={m} />
            <span className="caption">
              <b>{tr(m.title)}</b>
              <small>
                {number(i)} ·{" "}
                {s.done ? (
                  <>
                    <I n="check" />
                    {s.text}
                  </>
                ) : s.n > 0 ||
                  data.draft[m.id] ||
                  data.training[m.scenario.id] ||
                  data.reading[m.lessons[0].id] ? (
                  s.text
                ) : (
                  m.lessons.reduce((a, l) => a + l.duration, 0) +
                  5 +
                  " " +
                  t("мин", "min")
                )}
              </small>
            </span>
          </button>
        );
      })}
    </div>
  );
}
