(() => {
  const admin = location.pathname.includes("/admin/");
  const base = admin ? "../" : "";
  const course = base + "index.html#/";
  const hub = base + "hub.html#";
  const $ = (s) => document.querySelector(s);
  const items = [
    ["home", "Главная", course],
    ["school", "Обучение", course + "course"],
    ["experiment", "Практика", hub + "practice"],
    ["monitoring", "Прогресс", course + "results"],
    ["library_books", "База знаний", hub + "knowledge"],
    ["construction", "Инструменты", hub + "tools"],
    ["help", "Помощь", hub + "help"],
    ["workspace_premium", "Сертификат", course + "certificate"],
    ["info", "О проекте", course + "project"],
    ["bug_report", "Сообщить об ошибке", base + "bug-report.html"],
  ];
  const editors = [
    ["dashboard", "Обзор", "dashboard.html"],
    ["text_fields", "Шрифты", "fonts.html"],
    ["edit", "Материалы", "content.html"],
    ["quiz", "Тренажёры", "simulators.html"],
  ];
  const link = ([i, t, h]) =>
    `<a class="navlink" aria-label="${t}" href="${h}" title="${t}">${icon(i)}<span>${t}</span></a>`;
  const brand = `<a class="wordmark" href="${course}" aria-label="Кибергигиена">${icon("verified_user")}<span>Кибергигиена</span></a>`;
  const button = (name, label, id) =>
    `<button class="round" data-ui="${id}" aria-label="${label}" title="${label}">${icon(name)}</button>`;
  const settings = button("palette", "Настроить оформление", "prefs");
  const nav = `${admin ? editors.map(link).join("") + "<hr>" : ""}${items.slice(0, 4).map(link).join("")}<hr>${items.slice(4).map(link).join("")}`;
  const root = document.body;
  root.classList.toggle("compact", !!UI.read("cyber-compact", false));
  root.insertAdjacentHTML(
    "afterbegin",
    `<a class="skip" href="#main">К содержанию</a>
<aside id="rail"><div class="row">${button("menu", "Изменить ширину меню", "collapse")}${brand}</div><nav aria-label="Разделы">${nav}</nav><button class="navlink" data-ui="prefs" title="Оформление" aria-label="Оформление">${icon("palette")}<span>Оформление</span></button></aside>
<header class="topbar">${brand}<span class="crumb">${admin ? "Управление" : "Учебная платформа"}</span><div class="row">${location.pathname.includes("/beta/") ? '<a class="beta" href="/">На основной сайт</a>' : ""}${settings}${button("contrast", "Сменить тему", "mode")}</div></header>
<nav id="dock" aria-label="Быстрый доступ">${(admin ? editors : items.slice(0, 4)).map(link).join("")}<button data-ui="more" class="navlink">${icon("more_horiz")}<span>Ещё</span></button></nav>
<dialog id="more"><div class="row">${brand}${button("close", "Закрыть", "close")}</div>${nav}</dialog>
<dialog id="prefs"><div class="row"><h2>Оформление</h2>${button("close", "Закрыть", "close")}</div><h3>Тема</h3><div class="group">${["system", "light", "dark"].map((v, i) => `<button data-mode="${v}">${icon(["computer", "light_mode", "dark_mode"][i])}${["Система", "Светлая", "Тёмная"][i]}</button>`).join("")}</div><h3>Цвет интерфейса</h3><div class="swatches">${["6750A4", "3264D8", "006C51", "006A6A", "984061", "995C00"].map((c, i) => `<button style="--seed:#${c}" data-color-id="${i}" aria-label="${["Лаванда", "Синий", "Изумруд", "Бирюза", "Розовый", "Оранжевый"][i]}">${icon("check")}</button>`).join("")}</div><p role="status">Изменения видны сразу.</p><button class="button" data-ui="close">Готово</button></dialog>`,
  );
  const main = $("main") || $("#admin-root");
  main.tabIndex = -1;
  if (!main.id) main.id = "main";
  $(".skip").href = "#" + main.id;
  if (location.pathname.includes("/beta/"))
    $("#more").insertAdjacentHTML(
      "beforeend",
      link(["open_in_new", "На основной сайт", "/"]),
    );
  $(".skip").onclick = (e) => {
    e.preventDefault();
    main.focus();
    main.scrollIntoView();
  };
  root.insertAdjacentHTML(
    "beforeend",
    `<footer>${brand}<a href="${course}about">О курсе</a><a href="${course}faq">Вопросы</a><a href="${course}privacy">Конфиденциальность</a><a href="${base}bug-report.html">Обратная связь</a></footer>`,
  );
  function sync() {
    const path = location.pathname.split("/").pop();
    const key =
      path === "hub.html"
        ? hub + (location.hash.slice(1) || "practice")
        : admin || path === "bug-report.html"
          ? path
          : course +
            location.hash
              .slice(2)
              .split("?")[0]
              .replace(/^(module|review|quiz)$/, "course");
    document.querySelectorAll("a.navlink").forEach((a) => {
      if (a.getAttribute("href") === key)
        a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    const crumb = $("#rail [aria-current]");
    const dock = $("#dock button");
    if (!admin && !$("#dock a[aria-current]"))
      dock.setAttribute("aria-current", "page");
    else dock.removeAttribute("aria-current");

    $(".crumb").textContent = crumb?.title || "Кибергигиена";
    $("[data-ui=collapse]").setAttribute(
      "aria-expanded",
      String(!root.classList.contains("compact")),
    );
  }
  sync();
  window.addEventListener("hashchange", sync);
  function reflect() {
    document
      .querySelectorAll("[data-mode]")
      .forEach((b) =>
        b.setAttribute("aria-pressed", String(b.dataset.mode === UI.theme)),
      );
    document
      .querySelectorAll("[data-color-id]")
      .forEach((b) =>
        b.setAttribute("aria-pressed", String(+b.dataset.colorId === UI.color)),
      );
  }
  document.addEventListener("click", (e) => {
    const el = e.target.closest("button,a,dialog");
    if (!el) return;
    const { ui, mode, colorId } = el.dataset;
    if (ui === "collapse") {
      if (matchMedia("(max-width:1199px)").matches) $("#more").showModal();
      else {
        UI.write("cyber-compact", root.classList.toggle("compact"));
        sync();
      }
    }
    if (ui === "more" || ui === "prefs") {
      reflect();
      $("#" + ui).showModal();
    }
    if (ui === "close" || el.matches("dialog a")) el.closest("dialog").close();
    if (el.matches("dialog") && e.target === el) {
      const r = el.getBoundingClientRect();
      if (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      )
        el.close();
    }
    if (mode || colorId != null || ui === "mode") {
      const ok = UI.set(
        ui === "mode"
          ? document.documentElement.dataset.theme === "dark"
            ? "light"
            : "dark"
          : mode || UI.theme,
        colorId == null ? UI.color : +colorId,
      );
      reflect();
      $("#prefs p").textContent = ok
        ? "Сохранено на этом устройстве."
        : "Сохранение недоступно.";
    }
  });
  document.addEventListener("pointerdown", (e) => {
    const b = e.target.closest("button:not(:disabled),.button,.navlink");
    if (!b || matchMedia("(prefers-reduced-motion:reduce)").matches) return;
    const r = b.getBoundingClientRect(),
      wave = document.createElement("span");
    wave.className = "wave";
    wave.style.left = e.clientX - r.left + "px";
    wave.style.top = e.clientY - r.top + "px";
    b.append(wave);
    wave
      .animate(
        [
          { transform: "scale(0)", opacity: 0.2 },
          { transform: "scale(1)", opacity: 0 },
        ],
        { duration: 460 },
      )
      .finished.then(() => wave.remove());
  });
})();
