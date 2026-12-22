import {
  readdir,
  readFile,
  rm,
  writeFile,
  cp,
  copyFile,
  mkdir,
} from "node:fs/promises";

await mkdir("dist", { recursive: true });
for (const directory of ["assets", "css", "js", "data"]) {
  await cp(directory, `dist/${directory}`, { recursive: true });
}
await mkdir("dist/admin", { recursive: true });
for (const file of [
  "index.html",
  "fonts.html",
  "content.html",
  "simulators.html",
  "tools.js",
  "admin.js",
  "content-editor.js",
  "simulators-editor.js",
]) {
  try {
    await copyFile(`admin/${file}`, `dist/admin/${file}`);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}
for (const file of [
  "classic.html",
  "hub.html",
  "bug-report.html",
  "font-settings.json",
  ".nojekyll",
]) {
  try {
    await copyFile(file, `dist/${file}`);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

for (const old of [
  "css/welcome.css",
  "css/hub.css",
  "js/welcome.js",
  "js/welcome-init.js",
])
  await rm("dist/" + old, { force: true });
await writeFile(
  "dist/admin-dashboard.html",
  '<!doctype html><html lang="ru"><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=admin/dashboard.html"><title>Панель управления</title><a href="admin/dashboard.html">Открыть панель</a></html>',
);
await writeFile(
  "dist/404.html",
  '<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Страница не найдена</title><style>body{font:18px system-ui;background:#f7f2fa;color:#22005d;text-align:center;padding:18vh 20px}a{color:#6750a4}</style><h1>Страница не найдена</h1><a href="index.html#/">К курсу</a></html>',
);

// Keep early theme selection synchronous without a blocking network request.
const appearance = await readFile("js/appearance.js", "utf8");
const files = await readdir("dist/assets");
const icons = await readFile("js/icons.js", "utf8");
for (const page of [
  "index",
  "classic",
  "hub",
  "bug-report",
  "admin/dashboard",
  "admin/content",
  "admin/fonts",
  "admin/simulators",
]) {
  const file = "dist/" + page + ".html";
  let html = await readFile(file, "utf8");
  html = html
    .replace(
      /<script src="(?:\.\.\/)?js\/appearance\.js"><\/script>/,
      () => "<script>" + appearance + "</script>",
    )
    .replace(
      /<script src="(?:\.\.\/)?js\/icons\.js"><\/script>/,
      () => "<script>" + icons + "</script>",
    );
  const prefix = page.startsWith("admin/") ? "../" : "./";
  const bundled = page === "index" || page === "admin/dashboard";
  const name = bundled
    ? files.find((x) => x.startsWith("onest-cyrillic-") && x.endsWith(".woff2"))
    : "md/onest-cyrillic-wght-normal.woff2";
  if (name)
    html = html.replace(
      "</head>",
      '<link rel="preload" as="font" type="font/woff2" crossorigin href="' +
        prefix +
        "assets/" +
        name +
        '"></head>',
    );
  await writeFile(file, html);
}
