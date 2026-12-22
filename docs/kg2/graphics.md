# Компоненты и графика

| ID и место | Назначение и имя | Светлый / тёмный / статичный | Происхождение |
|---|---|---|---|
| rail, dock, header | Ссылки с aria-label, текущая страница aria-current. Tab и Enter, Escape для временного меню. До 600 px пять пунктов снизу | ink, muted, high / инверсные роли поверхностей / без движения | Material Symbols, Apache 2.0 |
| shield · карта и результаты | Декоративный SVG рядом с заголовком | coreTop, core, rim, glint, tick, shadow, keybg, lockbg, orbit / отдельная тёмная схема / без bob | Собственный SVG проекта |
| art · тематические узлы | Декор рядом с видимым названием и статусом. Tab, Enter, Space. На телефоне колонка и нижняя панель | Цветные фигуры с разными углами и значками / осветлённый foreground / постоянный контур | Фигуры проекта и Material Symbols |
| state · прогресс, ошибка и пустая выдача | Зачёт с галочкой и текстом, ошибка info, пусто search, ссылка на карту | ink, primary, error / роли тёмной схемы / статично | Material Symbols |
| lab, mock · практика | Макет, выбор, исход verified_user или info, повтор. Клавиши Tab, Enter, Space, Escape. На узком экране варианты во всю ширину | tonal, paper, ink / парные роли / результат сразу | Material Symbols |
| awards · результаты | trophy с текстом трёх достижений, диаграмма progress с подписью и числом | primary, high / тёмная схема / без анимации | Material Symbols и HTML |
| dialog, switch · режим и настройки | Заголовок и радиогруппа, Tab, стрелки, Space, Escape. Нижний лист на телефоне | paper, tonal, outline / парные роли / без входного перехода | Проект |
| inputs, actions · формы | label или aria-label. Tab, Enter, Space, нативные стрелки. Перенос кнопок по ширине | покой, hover, focus-visible, active, checked, pressed, disabled, ожидание role=status, ошибка alert, подтверждение dialog | Проект |
| editor · медиатека | Один и тот же компонент на обеих поверхностях. У нового рисунка обязательны описания RU и EN | light / dark / статичная версия | Материалы владельца |
| print · сертификат | Отдельный печатный знак и подписанные полосы | белая бумага, тёмный текст, пригодно для серой шкалы | Рисунок проекта, Onest OFL 1.1 |

Материалы шрифта и значков сопровождают файлы onest.txt и symbols.txt. Системные пиктограммы декоративны внутри именованных кнопок и ссылок. Пары главного экрана для каждой палитры доступны в evidence/themes. Сравнение одинакового размера дано для обычного и лёгкого режимов.

| ID узла | Значок | Тема |
|---|---|---|
| basics | verified_user | Основы |
| passwords | key | Пароли и вход |
| phishing | mail | Фишинг |
| privacy | visibility | Приватность |
| devices | computer | Устройства и сети |
| recovery | lock | Восстановление |
| calls | support_agent | Звонки мошенников |
| money | assignment | Деньги и покупки |
| social | group | Социальные сети |
| children | favorite | Дети и интернет |
| ai | science | ИИ и дипфейки |
| mobile | devices | Смартфон и Wi-Fi |
