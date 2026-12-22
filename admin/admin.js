(() => {
  const $ = (id) => document.getElementById(id),
    repo = "bl00dlust-java/bl00dlust-java.github.io",
    branch = "work/audit-fixes-2026-11-05";
  let token = "",
    fonts = [],
    previewUrl = null,
    previewFontFace = null,
    previewFontsSnapshot = null,
    configLoaded = false,
    configSha = "",
    config = {
      fonts: [],
      assignments: { heading: "", body: "", ui: "", mono: "" },
    };
  const status = (id, msg) => ($(id).textContent = msg);
  const validFamily = (value) =>
    typeof value === "string" &&
    value.length <= 80 &&
    /^[a-zA-Z0-9 _-]+$/.test(value.trim());
  const api = async (path, opts = {}) => {
    const r = await fetch("https://api.github.com/repos/" + repo + "/" + path, {
      ...opts,
      headers: {
        Authorization: "Bearer " + token,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        ...(opts.headers || {}),
      },
    });
    const raw = await r.text();
    let d = {};
    try {
      d = raw ? JSON.parse(raw) : {};
    } catch {}
    if (!r.ok) {
      const e = new Error(d.message || "GitHub API вернул HTTP " + r.status);
      e.status = r.status;
      e.documentation = d.documentation_url || "";
      e.requestId = r.headers.get("x-github-request-id") || "";
      throw e;
    }
    return d;
  };
  const explainApiError = (e) => {
    const suffix = e.requestId ? " (Request ID: " + e.requestId + ")" : "";
    if (e.status === 401)
      return (
        "Токен не принят GitHub (401). Проверь, что он скопирован полностью, не истёк и не отозван." +
        suffix
      );
    if (e.status === 403)
      return (
        "GitHub запретил запрос (403): " +
        e.message +
        ". Проверь разрешения Contents: Read and write и доступ токена к репозиторию." +
        suffix
      );
    if (e.status === 404)
      return (
        "GitHub не нашёл репозиторий или файл (404). Проверь адрес репозитория и выбранную ветку." +
        suffix
      );
    if (e.status === 429)
      return (
        "Слишком много запросов к GitHub (429). Подожди и повтори." + suffix
      );
    if (
      e instanceof TypeError ||
      /networkerror|failed to fetch|load failed/i.test(e.message || "")
    )
      return (
        "Браузер не смог связаться с api.github.com. Это сетевая ошибка, не подтверждение неверного токена. Открой панель во внешнем браузере; проверь VPN, блокировщики и доступ к GitHub API." +
        suffix
      );
    return (
      "GitHub API: " +
      e.message +
      (e.status ? " (HTTP " + e.status + ")" : "") +
      suffix
    );
  };
  const toB64 = (bytes) => {
    let s = "";
    for (let i = 0; i < bytes.length; i += 0x8000)
      s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(s);
  };
  const setLists = () =>
    ["headFont", "bodyFont", "uiFont", "monoFont"].forEach((id) => {
      const el = $(id),
        selected = el.value;
      el.replaceChildren();
      const base = document.createElement("option");
      base.value = "";
      base.textContent = "Текущий шрифт сайта";
      el.append(base);
      fonts.forEach((f) => {
        if (!f || typeof f.family !== "string") return;
        const option = document.createElement("option");
        option.value = f.family;
        option.textContent = f.family;
        el.append(option);
      });
      if ([...el.options].some((o) => o.value === selected))
        el.value = selected;
    });
  $("connect").onclick = async () => {
    token = $("token").value.trim();
    if (!token) {
      status("connectStatus", "Вставь токен.");
      return;
    }
    try {
      let publicRepo;
      try {
        const probe = await fetch("https://api.github.com/repos/" + repo, {
          headers: { Accept: "application/vnd.github+json" },
        });
        if (!probe.ok)
          throw new Error("Публичная проверка вернула HTTP " + probe.status);
        publicRepo = await probe.json();
      } catch (probeError) {
        throw new Error(
          "Даже обычный запрос без токена не прошёл: " +
            explainApiError(probeError),
        );
      }
      try {
        await api("contents/index.html?ref=" + encodeURIComponent(branch));
        status(
          "connectStatus",
          "Подключение подтверждено. Публичный и авторизованный запросы работают (ветка: " +
            branch +
            ").",
        );
      } catch (authError) {
        if (
          authError instanceof TypeError ||
          /networkerror|failed to fetch|load failed/i.test(
            authError.message || "",
          )
        )
          throw new Error(
            "Публичный запрос к GitHub API работает, но запрос с токеном блокируется браузером (вероятно, CORS/preflight или фильтр сети). Это не доказывает ошибку токена. " +
              explainApiError(authError),
          );
        if (authError.status === 404)
          throw new Error(
            "Репозиторий доступен, но index.html не найден в ветке " +
              branch +
              ".",
          );
        if (authError.status === 403)
          throw new Error(
            "Репозиторий найден, но GitHub отказал в доступе. Проверь Contents: Read and write.",
          );
        throw authError;
      }
    } catch (e) {
      status("connectStatus", "Ошибка подключения: " + e.message);
    }
  };
  $("fontFile").onchange = () => {
    const file = $("fontFile").files[0];
    if (!file) return;
    if (previewFontFace) {
      document.fonts.delete(previewFontFace);
      previewFontFace = null;
    }
    if (previewFontsSnapshot) {
      fonts = previewFontsSnapshot;
      previewFontsSnapshot = null;
      setLists();
    }
    if (file.size > 5 * 1024 * 1024) {
      status("publishStatus", "Файл превышает 5 МБ.");
      $("fontFile").value = "";
      return;
    }
    $("fontName").value =
      $("fontName").value || file.name.replace(/\.[^.]+$/, "");
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = URL.createObjectURL(file);
  };
  $("preview").onclick = async () => {
    const file = $("fontFile").files[0],
      family = $("fontName").value.trim();
    if (!file || !family) {
      status("publishStatus", "Выбери файл и название.");
      return;
    }
    if (!validFamily(family)) {
      status(
        "publishStatus",
        "Название шрифта: только латинские буквы, цифры, пробел, дефис и подчёркивание (до 80 символов).",
      );
      return;
    }
    if (!previewUrl) previewUrl = URL.createObjectURL(file);
    try {
      if (previewFontFace) {
        document.fonts.delete(previewFontFace);
        previewFontFace = null;
      }
      const face = await new FontFace(family, 'url("' + previewUrl + '")', {
        weight: $("fontWeight").value,
      }).load();
      document.fonts.add(face);
      previewFontFace = face;
      const ext = file.name.split(".").pop().toLowerCase(),
        fontPath = "assets/fonts/" + file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
      if (!previewFontsSnapshot)
        previewFontsSnapshot = fonts.map((f) => ({ ...f }));
      fonts = previewFontsSnapshot.filter((f) => f.family !== family);
      fonts.push({
        family,
        src: "/" + fontPath,
        weight: $("fontWeight").value,
        format: ext,
      });
      setLists();
      $("fontPreview").style.fontFamily = '"' + family + '",sans-serif';
      $("fontPreview").textContent =
        $("previewText").value + "\nАа Бб Вв 0123456789";
      status(
        "publishStatus",
        "Предпросмотр включён. Шрифт добавлен в списки назначения.",
      );
    } catch (e) {
      status("publishStatus", "Шрифт не удалось прочитать.");
    }
  };
  $("loadConfig").onclick = async () => {
    configLoaded = false;
    const btn = $("loadConfig");
    btn.disabled = true;
    status("publishStatus", "Загружаю настройки из GitHub…");
    if (!token) {
      status("publishStatus", "Сначала нажми «Проверить подключение».");
      btn.disabled = false;
      return;
    }
    try {
      const d = await api(
        "contents/font-settings.json?ref=" + encodeURIComponent(branch),
      );
      if (!d.content) throw new Error("GitHub вернул пустой файл настроек.");
      const decoded = decodeURIComponent(
        escape(atob(d.content.replace(/\\s/g, ""))),
      );
      const loaded = JSON.parse(decoded);
      if (
        !loaded ||
        typeof loaded !== "object" ||
        Array.isArray(loaded) ||
        !Array.isArray(loaded.fonts) ||
        !loaded.assignments ||
        typeof loaded.assignments !== "object" ||
        Array.isArray(loaded.assignments)
      )
        throw new Error(
          "Файл настроек имеет неверную структуру: ожидаются массив fonts и объект assignments.",
        );
      const validFont = (f) =>
        f &&
        typeof f === "object" &&
        !Array.isArray(f) &&
        validFamily(f.family) &&
        typeof f.src === "string" &&
        /^\/assets\/fonts\/[a-zA-Z0-9._-]+$/.test(f.src) &&
        !f.src.split("/").includes("..") &&
        typeof f.format === "string" &&
        ["woff2", "woff", "ttf", "otf"].includes(f.format) &&
        f.src.toLowerCase().endsWith("." + f.format) &&
        [400, 500, 600, 700].includes(Number(f.weight));
      if (
        !loaded.fonts.every(validFont) ||
        new Set(loaded.fonts.map((f) => f.family)).size !== loaded.fonts.length
      )
        throw new Error(
          "В списке шрифтов есть неверная запись, повторяющееся название или небезопасный путь к файлу.",
        );
      const families = new Set(loaded.fonts.map((f) => f.family));
      if (
        !["heading", "body", "ui", "mono"].every(
          (key) =>
            typeof loaded.assignments[key] === "string" &&
            (loaded.assignments[key] === "" ||
              families.has(loaded.assignments[key])),
        )
      )
        throw new Error(
          "Назначения шрифтов должны быть пустыми или ссылаться на шрифт из списка.",
        );
      config = loaded;
      fonts = config.fonts;
      configSha = d.sha;
      setLists();
      const a = config.assignments;
      configLoaded = true;
      $("headFont").value = a.heading || "";
      $("bodyFont").value = a.body || "";
      $("uiFont").value = a.ui || "";
      $("monoFont").value = a.mono || "";
      status(
        "publishStatus",
        "Настройки загружены. Найдено шрифтов: " + fonts.length + ".",
      );
    } catch (e) {
      status(
        "publishStatus",
        "Не удалось загрузить настройки: " +
          (e.status === 404
            ? "файл font-settings.json не найден."
            : explainApiError(e)),
      );
    } finally {
      btn.disabled = false;
    }
  };
  $("publish").onclick = async () => {
    if (!token) {
      status("publishStatus", "Сначала подключись к GitHub.");
      return;
    }
    if (!configLoaded) {
      status(
        "publishStatus",
        "Сначала загрузи текущие настройки GitHub. Это защитит от случайной замены конфигурации.",
      );
      return;
    }
    const file = $("fontFile").files[0],
      family = $("fontName").value.trim();
    let stage = "подготовка",
      uploadedAssetPath = "";
    try {
      stage = "проверка актуальности настроек";
      status("publishStatus", "Публикация: " + stage + "…");
      const loadedCfg = await api(
        "contents/font-settings.json?ref=" + encodeURIComponent(branch),
      );
      if (loadedCfg.sha !== configSha)
        throw Error(
          "Настройки изменились после загрузки. Загрузите актуальную версию и повторите изменения.",
        );
      if (file) {
        if (file.size > 5 * 1024 * 1024)
          throw Error("Размер файла превышает 5 МБ.");
        const ext = file.name.split(".").pop().toLowerCase();
        if (!["woff2", "woff", "ttf", "otf"].includes(ext))
          throw Error("Формат не поддерживается.");
        if (!validFamily(family))
          throw Error(
            "Название шрифта: только латинские буквы, цифры, пробел, дефис и подчёркивание (до 80 символов).",
          );
        const path =
            "assets/fonts/" + file.name.replace(/[^a-zA-Z0-9._-]/g, "-"),
          bytes = new Uint8Array(await file.arrayBuffer());
        let old = null;
        stage = "проверка существующего файла шрифта";
        status("publishStatus", "Публикация: " + stage + "…");
        try {
          old = await api(
            "contents/" + path + "?ref=" + encodeURIComponent(branch),
          );
        } catch (e) {
          if (e.status !== 404) throw e;
        }
        if (old)
          throw Error(
            "Файл с таким именем уже существует в assets/fonts. Переименуй файл шрифта и повтори публикацию, чтобы не заменить действующий шрифт.",
          );
        stage = "загрузка файла шрифта в assets/fonts";
        status("publishStatus", "Публикация: " + stage + "…");
        uploadedAssetPath = path;
        await api("contents/" + path, {
          method: "PUT",
          body: JSON.stringify({
            message: "Add font " + file.name,
            content: toB64(bytes),
            branch,
            ...(old ? { sha: old.sha } : {}),
          }),
        });
        fonts = fonts.filter((f) => f.family !== family);
        fonts.push({
          family,
          src: "/" + path,
          weight: $("fontWeight").value,
          format: ext,
        });
      }
      config = {
        version: 1,
        fonts,
        assignments: {
          heading: $("headFont").value,
          body: $("bodyFont").value,
          ui: $("uiFont").value,
          mono: $("monoFont").value,
        },
      };
      stage = "сохранение font-settings.json";
      status("publishStatus", "Публикация: " + stage + "…");
      const savedCfg = await api("contents/font-settings.json", {
        method: "PUT",
        body: JSON.stringify({
          message: "Publish typography settings",
          content: btoa(
            unescape(encodeURIComponent(JSON.stringify(config, null, 2))),
          ),
          branch,
          sha: loadedCfg.sha,
        }),
      });
      configSha = savedCfg.content?.sha || configSha;
      previewFontsSnapshot = null;
      previewFontFace = null;
      setLists();
      configLoaded = true;
      status(
        "publishStatus",
        "Настройки сохранены в бета-ветке. Для обновления сайта запусти сборку Pages из main.",
      );
    } catch (e) {
      let recovery = "";
      if (uploadedAssetPath) {
        try {
          const latest = await api(
            "contents/font-settings.json?ref=" + encodeURIComponent(branch),
          );
          const decoded = decodeURIComponent(
            escape(atob((latest.content || "").replace(/\\s/g, ""))),
          );
          const latestConfig = JSON.parse(decoded);
          if (
            !latestConfig ||
            typeof latestConfig !== "object" ||
            Array.isArray(latestConfig) ||
            !Array.isArray(latestConfig.fonts)
          )
            throw new Error("Нельзя безопасно проверить ссылки на шрифт.");
          const isReferenced = latestConfig.fonts.some(
            (f) => f && f.src === "/" + uploadedAssetPath,
          );
          recovery = isReferenced
            ? " Файл уже используется сохранёнными настройками и оставлен на месте."
            : " Файл не найден в текущих настройках; он оставлен без автоматического удаления, чтобы не повредить параллельную публикацию. При необходимости его можно удалить вручную после повторной проверки.";
        } catch (cleanupError) {
          recovery =
            " Не удалось проверить текущие настройки; файл оставлен для безопасности. Проверь assets/fonts и font-settings.json вручную.";
        }
      }
      status(
        "publishStatus",
        "Не удалось опубликовать (этап: " +
          stage +
          "): " +
          explainApiError(e) +
          recovery,
      );
    }
  };
  $("clearPreview").onclick = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = null;
    if (previewFontFace) {
      document.fonts.delete(previewFontFace);
      previewFontFace = null;
    }
    if (previewFontsSnapshot) {
      fonts = previewFontsSnapshot;
      previewFontsSnapshot = null;
      setLists();
    }
    $("fontFile").value = "";
    $("fontName").value = "";
    $("fontPreview").style.fontFamily = "";
    $("fontPreview").textContent =
      "Кибергигиена — цифровая безопасность\nАа Бб Вв 0123456789";
    status("publishStatus", "Предпросмотр сброшен.");
  };
})();
