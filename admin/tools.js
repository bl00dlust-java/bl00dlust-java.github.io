(() => {
  const $ = (id) => document.getElementById(id);
  const editor = $("content-json"),
    sim = $("sim-list");
  let dirty = false;
  document.addEventListener("input", (e) => {
    if (
      e.target.matches("input:not([type=password]),textarea,select") &&
      !e.target.closest("#editor-tools")
    )
      dirty = true;
  });
  window.addEventListener("beforeunload", (e) => {
    if (dirty) {
      e.preventDefault();
      e.returnValue = true;
    }
  });
  document
    .querySelectorAll("#content-status,#publishStatus,#sim-status")
    .forEach((el) =>
      new MutationObserver(() => {
        if (/^(Сохранено в бета-ветке|Настройки сохранены)/.test(el.textContent))
          dirty = false;
        if (/удалён из черновика/i.test(el.textContent)) dirty = true;
      }).observe(el, { childList: true }),
    );
  document
    .querySelectorAll(
      "#content-load,#sim-load,#loadConfig,#content-publish,#publish,#sim-publish",
    )
    .forEach((button) =>
      button.addEventListener(
        "click",
        (e) => {
          const publish = /publish/i.test(button.id);
          if (
            (publish || dirty) &&
            !confirm(
              publish
                ? "Опубликовать изменения в бета-версии?"
                : "Заменить текущий черновик версией из GitHub?",
            )
          )
            e.stopImmediatePropagation();
        },
        true,
      ),
    );
  document
    .querySelectorAll("main [role=status]")
    .forEach((el) => el.setAttribute("aria-live", "polite"));
  if (!sim && !editor) return;
  const title = sim ? "Сценарии" : "Материалы";
  const box = document.createElement("section");
  box.id = "editor-tools";
  box.className = "admin-card";
  box.innerHTML = `<h2>${title} · предпросмотр</h2><p>Загрузи опубликованную копию для просмотра или выбери свой JSON. Для записи в GitHub сначала загрузи текущую версию из репозитория в редакторе.</p>
<button class="button button-ghost" id="local-copy">Открыть копию сайта</button><button class="button button-ghost" id="export">Скачать JSON</button>
<label>Импорт JSON<input type="file" id="import" accept=".json,application/json"></label>
<label>Найти в черновике<input type="search" id="filter"></label>
<div id="counter" role="status"></div><div class="hub-article-list" id="preview-list"></div>`;
  document.querySelector("main").append(box);
  const filename = sim ? "simulators.json" : "hub-content.json";
  function render() {
    const host = $("preview-list");
    host.replaceChildren();
    try {
      const data = window.draft.get();
      const rows = sim
        ? data.scenarios
        : [...data.articles, ...data.glossary, ...data.news];
      const q = $("filter").value.trim().toLowerCase();
      const result = rows.filter((x) =>
        Object.values(x).join(" ").toLowerCase().includes(q),
      );
      $("counter").textContent = "Найдено записей — " + result.length;
      for (const x of result) {
        const el = document.createElement("article");
        el.className = "hub-article";
        const h = document.createElement("h3");
        h.textContent = x.title || x.term;
        const p = document.createElement("p");
        p.textContent = x.text || x.definition || x.prompt;
        el.append(h, p);
        if (sim)
          for (const [j, opt] of x.options.entries()) {
            const line = document.createElement("p");
            line.textContent = (j === x.correctIndex ? "Верно · " : "") + opt;
            el.append(line);
          }
        host.append(el);
      }
    } catch (e) {
      $("counter").textContent = "Проверь черновик. " + e.message;
    }
  }
  async function load(data) {
    try {
      const next = await data;
      if (dirty && !confirm("Заменить текущий черновик?")) return;
      window.draft.set(next);
      dirty = true;
      render();
    } catch (e) {
      $("counter").textContent = e.message;
    }
  }
  $("local-copy").onclick = () =>
    load(fetch("../data/" + filename).then((r) => r.json()));
  $("import").onchange = (e) => {
    const f = e.target.files[0];
    if (f) load(f.text().then(JSON.parse));
  };
  $("filter").oninput = render;
  $("export").onclick = () => {
    try {
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(window.draft.get(), null, 2)], {
          type: "application/json",
        }),
      );
      const a = document.createElement("a");
      a.download = filename;
      a.href = url;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (e) {
      $("counter").textContent = e.message;
    }
  };
  editor?.addEventListener("input", render);
  window.addEventListener("draft-loaded", () => {
    dirty = false;
    render();
  });
  if (sim) new MutationObserver(render).observe(sim, { childList: true });
})();
