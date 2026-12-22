import { PDFDocument, PageSizes } from "pdf-lib";
import { type Cert, download } from "./domain";
import { tr, t, en } from "./store";
export async function pdf(c: Cert, old = false) {
  await Promise.all(
    [400, 700].map((w) =>
      document.fonts.load(w + " 32px Onest", "Кибергигиена Online"),
    ),
  );
  const canvas = document.createElement("canvas");
  canvas.width = 1984;
  canvas.height = 2806;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(2, 2);
  function rect(x: number, y: number, w: number, h: number, color: string) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  const ink = "#142e2b",
    brand = "#006653",
    mint = "#d8f3e9",
    mute = "#3f5652";
  function write(
    text: string,
    x: number,
    y: number,
    n: number,
    bold = false,
    color = ink,
    max = 838,
  ) {
    ctx.fillStyle = color;
    ctx.font = (bold ? "700" : "400") + " " + n + "px Onest, sans-serif";
    ctx.fillText(text, x, y, max);
  }
  rect(0, 0, 992, 1403, "white");
  rect(0, 0, 992, 22, brand);
  write(
    t("КИБЕРГИГИЕНА", "CYBER HYGIENE") + (old ? " · 1.0" : " · 2.0"),
    72,
    106,
    25,
    true,
    brand,
  );
  ctx.fillStyle = brand;
  ctx.fill(new Path2D("M860 54L908 70V98Q904 136 860 158Q816 136 812 98V70Z"));
  ctx.lineWidth = 7;
  ctx.strokeStyle = "white";
  ctx.stroke(new Path2D("M840 100l14 14 28-32"));
  write(t("Сертификат", "Certificate"), 68, 220, 82, true);
  write(
    t(
      "о завершении курса цифровой безопасности",
      "of completion in online safety",
    ),
    72,
    268,
    30,
  );
  write(t("УЧАСТНИК КУРСА", "PARTICIPANT"), 72, 347, 18, true, mute);
  let lines: string[] = [],
    line = "";
  const name = c.name || t("Участник курса", "Course participant");
  ctx.font = "700 36px Onest";
  for (const word of name.split(/\s+/u)) {
    if (line && ctx.measureText(line + " " + word).width > 835) {
      lines.push(line);
      line = "";
    }
    if (line) line += " ";
    for (const letter of word) {
      if (ctx.measureText(line + letter).width > 835) {
        lines.push(line);
        line = "";
      }
      line += letter;
    }
  }
  lines.push(line);
  lines.forEach((s, i) =>
    write(
      s,
      72,
      393 + i * Math.min(43, 135 / lines.length),
      Math.min(36, 132 / lines.length),
      true,
    ),
  );
  rect(72, 544, 848, 134, mint);
  const metrics = [
    ...(old
      ? []
      : [
          [t("Экзамен", "Exam"), c.exam + "%"],
          [t("Итоговая практика", "Final tasks"), c.practice + "%"],
        ]),
    [t("Освоено тем", "Topics passed"), String(c.results.length)],
  ];
  metrics.forEach(([label, n], i) => {
    const x = 102 + i * 276;
    write(label, x, 585, 20, false, mute);
    write(n, x, 642, 42, true, brand);
  });
  write(
    t("Лучшие результаты по темам", "Best scores by topic"),
    72,
    748,
    28,
    true,
  );
  const lineHeight = Math.min(34, 410 / c.results.length);
  c.results.forEach((r, i) => {
    const y = 802 + i * lineHeight;
    write(tr(r.title), 72, y, Math.min(19, lineHeight * 0.75), false, ink, 370);
    rect(465, y - lineHeight * 0.38, 340, lineHeight * 0.34, "#dae4e1");
    rect(
      465,
      y - lineHeight * 0.38,
      (340 * r.score) / 100,
      lineHeight * 0.34,
      brand,
    );
    write(r.score + "%", 841, y, Math.min(19, lineHeight * 0.75), true);
  });
  rect(72, 1220, 848, 2, "#c2d5ce");
  write(
    new Date(c.issued).toLocaleDateString(en() ? "en-GB" : "ru-RU"),
    72,
    1270,
    22,
    true,
  );
  write(
    old ? t("Архив · первая версия", "Archive · first edition") : c.id,
    282,
    1270,
    19,
    false,
    ink,
    630,
  );
  write(
    t(
      "Учебный документ. Локальный номер не подтверждает подлинность.",
      "For learning only. The local identifier is not proof of authenticity.",
    ),
    72,
    1324,
    18,
    false,
    mute,
  );
  const doc = await PDFDocument.create();
  doc.setTitle(t("Кибергигиена", "Cyber hygiene"));
  const page = doc.addPage(PageSizes.A4);
  const mark = await doc.embedJpg(canvas.toDataURL("image/jpeg", 0.96));
  page.drawImage(mark, { ...page.getSize(), x: 0, y: 0 });
  download(
    "Kibergigiena.pdf",
    new Blob([new Uint8Array(await doc.save())], { type: "application/pdf" }),
  );
}
