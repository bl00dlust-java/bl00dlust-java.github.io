(() => {
  "use strict";
  const repo = "bl00dlust-java/bl00dlust-java.github.io",
    branch = "work/audit-fixes-2026-11-05",
    path = "contents/data/simulators.json?ref=" + branch;
  const $ = (id) => document.getElementById(id);
  let token = "",
    scenarios = [],
    editingId = "",
    fileSha = "",
    hasLoaded = false;
  const set = (id, value) => {
    $(id).textContent = value;
  };
  const encode = (value) => btoa(unescape(encodeURIComponent(value)));
  const decode = (value) =>
    decodeURIComponent(escape(atob(value.replace(/\\s/g, ""))));
  async function api(url, options = {}) {
    const response = await fetch(
      "https://api.github.com/repos/" + repo + "/" + url,
      {
        ...options,
        headers: {
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
          ...(token ? { Authorization: "Bearer " + token } : {}),
          ...(options.headers || {}),
        },
      },
    );
    const raw = await response.text();
    let data = {};
    try {
      data = raw ? JSON.parse(raw) : {};
    } catch (_) {}
    if (!response.ok) {
      const error = new Error(data.message || "HTTP " + response.status);
      error.status = response.status;
      throw error;
    }
    return data;
  }
  function validate(value) {
    if (
      !value ||
      value.version !== 1 ||
      !Array.isArray(value.scenarios) ||
      value.scenarios.length > 50
    )
      throw new Error(
        "Ожидается version: 1 и массив scenarios (до 50 записей).",
      );
    const ids = new Set();
    value.scenarios.forEach((x, i) => {
      const text = (v, max) =>
        typeof v === "string" && v.trim().length > 0 && v.length <= max;
      if (!x || !text(x.id, 40) || !/^[a-z0-9-]+$/.test(x.id) || ids.has(x.id))
        throw new Error(
          "Сценарий " + (i + 1) + ": некорректный или повторяющийся ID.",
        );
      ids.add(x.id);
      if (
        !text(x.title, 160) ||
        !text(x.prompt, 1200) ||
        !text(x.explanation, 1200) ||
        !Array.isArray(x.options) ||
        x.options.length < 2 ||
        x.options.length > 5 ||
        !x.options.every((v) => text(v, 300)) ||
        !Number.isInteger(x.correctIndex) ||
        x.correctIndex < 0 ||
        x.correctIndex >= x.options.length
      )
        throw new Error(
          "Сценарий " +
            (i + 1) +
            ": проверь название, описание, варианты и правильный ответ.",
        );
      if (x.category !== undefined && !text(x.category, 80))
        throw new Error("Сценарий " + (i + 1) + ": некорректная категория.");
    });
    return value;
  }
  function clearForm() {
    editingId = "";
    $("sim-id").value = "";
    $("sim-category").value = "";
    $("sim-title").value = "";
    $("sim-prompt").value = "";
    $("sim-options").value = "";
    $("sim-correct").value = "1";
    $("sim-explanation").value = "";
    $("sim-add").textContent = "Добавить сценарий";
  }
  function slug(value) {
    const map = {
      а: "a",
      б: "b",
      в: "v",
      г: "g",
      д: "d",
      е: "e",
      ё: "e",
      ж: "zh",
      з: "z",
      и: "i",
      й: "i",
      к: "k",
      л: "l",
      м: "m",
      н: "n",
      о: "o",
      п: "p",
      р: "r",
      с: "s",
      т: "t",
      у: "u",
      ф: "f",
      х: "h",
      ц: "ts",
      ч: "ch",
      ш: "sh",
      щ: "shch",
      ъ: "",
      ы: "y",
      ь: "",
      э: "e",
      ю: "yu",
      я: "ya",
    };
    return (
      Array.from(value.toLowerCase())
        .map((ch) => (map[ch] !== undefined ? map[ch] : ch))
        .join("")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 30) || "scenario"
    );
  }
  function renderList() {
    const list = $("sim-list");
    list.replaceChildren();
    if (!scenarios.length) {
      const p = document.createElement("p");
      p.textContent = "Сценариев пока нет.";
      list.append(p);
      return;
    }
    scenarios.forEach((item, index) => {
      const row = document.createElement("article");
      row.className = "hub-article";
      const h = document.createElement("h3");
      h.textContent = item.title;
      const p = document.createElement("p");
      p.textContent =
        (item.category || "Тренажёр") +
        " · " +
        item.options.length +
        " варианта ответа";
      const edit = document.createElement("button");
      edit.className = "button button-ghost";
      edit.type = "button";
      edit.textContent = "Изменить";
      edit.addEventListener("click", () => {
        editingId = item.id;
        $("sim-id").value = item.id;
        $("sim-category").value = item.category || "";
        $("sim-title").value = item.title;
        $("sim-prompt").value = item.prompt;
        $("sim-options").value = item.options.join("\n");
        $("sim-correct").value = String(item.correctIndex + 1);
        $("sim-explanation").value = item.explanation;
        $("sim-add").textContent = "Сохранить изменения";
        set("sim-form-status", "Редактируется: " + item.title);
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
      const remove = document.createElement("button");
      remove.className = "button button-ghost";
      remove.type = "button";
      remove.textContent = "Удалить";
      remove.addEventListener("click", () => {
        if (!confirm("Удалить сценарий из черновика?")) return;
        scenarios.splice(index, 1);
        renderList();
        set(
          "sim-status",
          "Сценарий удалён из черновика. Нажми «Опубликовать», чтобы сохранить изменение в GitHub.",
        );
        if (editingId === item.id) clearForm();
      });
      row.append(h, p, edit, remove);
      list.append(row);
    });
  }
  $("sim-connect").addEventListener("click", async () => {
    token = $("sim-token").value.trim();
    if (!token) {
      set("sim-connect-status", "Введи токен.");
      return;
    }
    try {
      await api("contents/index.html?ref=" + branch);
      set(
        "sim-connect-status",
        "Подключение подтверждено. Токен не сохраняется.",
      );
    } catch (error) {
      set("sim-connect-status", "Ошибка подключения: " + error.message);
    }
  });
  $("sim-add").addEventListener("click", () => {
    try {
      const options = $("sim-options")
        .value.split("\n")
        .map((x) => x.trim())
        .filter(Boolean);
      const title = $("sim-title").value.trim(),
        baseId = slug(title);
      let id = editingId || baseId;
      let suffix = 2;
      while (!editingId && scenarios.some((x) => x.id === id)) {
        id = baseId + "-" + suffix++;
      }
      const item = {
        ...scenarios.find((x) => x.id === editingId),
        id,
        category: $("sim-category").value.trim() || "ТРЕНАЖЁР",
        title,
        prompt: $("sim-prompt").value.trim(),
        options,
        correctIndex: Number($("sim-correct").value) - 1,
        explanation: $("sim-explanation").value.trim(),
      };
      const draft = editingId
        ? scenarios.map((x) => (x.id === editingId ? item : x))
        : [...scenarios, item];
      validate({ version: 1, scenarios: draft });
      scenarios = draft;
      renderList();
      clearForm();
      set(
        "sim-form-status",
        "Сценарий добавлен в черновик. Не забудь опубликовать изменения.",
      );
    } catch (error) {
      set("sim-form-status", "Проверь данные: " + error.message);
    }
  });
  $("sim-clear").addEventListener("click", clearForm);
  $("sim-load").addEventListener("click", async () => {
    hasLoaded = false;
    if (!token) {
      set("sim-status", "Сначала подключись к GitHub.");
      return;
    }
    try {
      const file = await api(path);
      fileSha = file.sha;
      const data = validate(JSON.parse(decode(file.content)));
      scenarios = data.scenarios;
      hasLoaded = true;
      window.dispatchEvent(new Event("draft-loaded"));
      renderList();
      set("sim-status", "Загружено сценариев: " + scenarios.length + ".");
    } catch (error) {
      set("sim-status", "Не удалось загрузить: " + error.message);
    }
  });
  $("sim-publish").addEventListener("click", async () => {
    if (!token) {
      set("sim-status", "Сначала подключись к GitHub.");
      return;
    }
    if (!hasLoaded) {
      set(
        "sim-status",
        "Сначала загрузи текущие сценарии из GitHub. Это защитит от случайной публикации пустого списка.",
      );
      return;
    }
    try {
      const data = validate({ version: 1, scenarios });
      const current = await api(path);
      if (current.sha !== fileSha)
        throw new Error(
          "Файл сценариев изменился после загрузки. Загрузите актуальную версию и повторите изменения.",
        );
      const result = await api("contents/data/simulators.json", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: "Update interactive learning scenarios",
          content: encode(JSON.stringify(data, null, 2)),
          branch,
          sha: current.sha,
        }),
      });
      fileSha = result.content?.sha || "";
      set(
        "sim-status",
        "Сохранено в бета-ветке. Для обновления сайта запусти сборку Pages из main.",
      );
    } catch (error) {
      set("sim-status", "Не удалось опубликовать: " + error.message);
    }
  });
  renderList();
  window.draft = {
    get: () => validate({ version: 1, scenarios }),
    set: (data) => {
      scenarios = validate(data).scenarios;
      clearForm();
      renderList();
    },
  };
})();
