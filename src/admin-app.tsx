import { BookOpen, SlidersHorizontal, PenSquare } from "lucide-react";
const sections = [
  [
    "fonts",
    "Шрифты",
    "Загрузка, предпросмотр и назначение шрифтов для разных типов текста.",
    SlidersHorizontal,
  ],
  [
    "content",
    "Материалы",
    "Статьи, термины, полезные ссылки и источники базы знаний.",
    BookOpen,
  ],
  [
    "simulators",
    "Тренажёры",
    "Учебные ситуации, варианты ответа и пояснения к заданиям.",
    PenSquare,
  ],
] as const;
export default function AdminApp() {
  return (
    <main className="wrap admin-wrap">
      <span className="eyebrow">Бета-версия</span>
      <h1>Управление курсом</h1>
      <p className="page-lead">
        Выбери раздел для редактирования. Для публикации потребуется доступ к
        репозиторию GitHub.
      </p>
      <section className="dash-grid">
        {sections.map(([slug, title, desc, Icon]) => (
          <a key={slug} href={slug + ".html"}>
            <Icon className="mi" aria-hidden="true" />
            <h2>{title}</h2>
            <p>{desc}</p>
            <b>Открыть редактор</b>
          </a>
        ))}
      </section>
      <div className="panel">
        <h3>Публикация</h3>
        <p>
          Редакторы сохраняют изменения в ветку work/audit-fixes-2026-11-05.
          Для публикации запусти сборку Pages из main и проверь обновления в бета-версии.
        </p>
        <a className="inline" href="../index.html#/">
          Открыть курс
        </a>
      </div>
    </main>
  );
}
