import {
  copyFileSync as copy,
  readFileSync as read,
  writeFileSync as write,
  mkdirSync,
  readdirSync as list,
} from "node:fs";
import { PNG } from "pngjs";
import { createHash } from "node:crypto";
mkdirSync("dist/admin", { recursive: true });
const font = list("dist/assets").find((v) => v.startsWith("onest-cyrillic"));
write(
  "dist/index.html",
  read("dist/index.html", "utf8").replace(
    "<title>",
    '<link rel="preload" crossorigin as="font" type="font/woff2" href="/beta/assets/' +
      font +
      '"><title>',
  ),
);
for (const name of [
  "classic",
  "hub",
  "bug-report",
  "admin-dashboard",
  "admin/index",
  "admin/content",
  "admin/dashboard",
  "admin/simulators",
  "admin/fonts",
  "404",
])
  copy("dist/index.html", "dist/" + name + ".html");
for (const size of [192, 512]) {
  const icon = new PNG({ width: size, height: size });
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const a = x / size - 0.5,
        b = y / size;
      const inside =
        b > 0.2 + Math.abs(a) * 0.32 &&
        Math.abs(a) < 0.28 &&
        b < 0.84 - a * a * 3.9;
      const tick =
        Math.abs(b - (a < -0.045 ? 0.67 + a : 0.58 - a)) < 0.045 &&
        a > -0.16 &&
        a < 0.15;
      icon.data.set(
        tick
          ? [0, 76, 58, 255]
          : inside
            ? [186, 250, 206, 255]
            : [0, 99, 80, 255],
        (y * size + x) * 4,
      );
    }
  write("dist/icon-" + size + ".png", PNG.sync.write(icon));
}
write(
  "dist/course.webmanifest",
  JSON.stringify({
    name: "Кибергигиена 2.0",
    short_name: "Кибергигиена",
    start_url: "/beta/",
    scope: "/beta/",
    display: "standalone",
    theme_color: "#006853",
    background_color: "#f6f9f7",
    icons: [192, 512].map((n) => ({
      src: "icon-" + n + ".png",
      sizes: n + "x" + n,
      type: "image/png",
    })),
  }),
);
for (const file of ["onest", "symbols"])
  copy("assets/md/" + file + ".txt", "dist/" + file + ".txt");
const files = list("dist", { recursive: true, withFileTypes: true })
  .filter((x) => x.isFile())
  .map((x) => (x.parentPath + "/" + x.name).replace(/^dist\//, ""))
  .sort()
  .map((url) => {
    const bytes = read("dist/" + url);
    return {
      url,
      size: bytes.length,
      hash: createHash("sha256").update(bytes).digest("hex"),
    };
  });
const build = createHash("sha256")
  .update(JSON.stringify(files))
  .digest("hex")
  .slice(0, 12);
write("dist/offline.json", JSON.stringify({ files, build }));
write(
  "dist/sw.js",
  read("kg/worker.js", "utf8").replace(
    "__FILES__",
    JSON.stringify({ files, build }),
  ),
);
console.log(
  "Beta build",
  build,
  files.length,
  files.reduce((n, f) => n + f.size, 0),
);
