import { useState, useEffect } from "react";
import { t, flush, status } from "./store";
let registration: ServiceWorkerRegistration | undefined;
export async function register() {
  if (
    !("serviceWorker" in navigator) ||
    !location.pathname.startsWith("/beta/")
  )
    throw Error("unsupported");
  if (!registration)
    registration = await navigator.serviceWorker.register("/beta/sw.js", {
      scope: "/beta/",
      updateViaCache: "none",
    });
  return registration;
}
export async function task(cmd: string) {
  const reg = await register();
  const worker = reg.active || (await navigator.serviceWorker.ready).active!;
  return new Promise<{ available: boolean; build?: string }>((ok, fail) => {
    const channel = new MessageChannel();
    const timeout = setTimeout(() => fail(Error("timeout")), 90000);
    channel.port1.onmessage = ({ data: v }) => {
      clearTimeout(timeout);
      v?.ok ? ok(v) : fail(Error("download"));
    };
    worker.postMessage(cmd, [channel.port2]);
  });
}
export function Offline() {
  const [ready, set] = useState(""),
    [size, bytes] = useState(0),
    [fail, error] = useState(false),
    [busy, wait] = useState(false),
    [update, show] = useState(false);
  async function run(cmd: string) {
    wait(true);
    error(false);
    try {
      await flush();
      if (
        cmd === "download" &&
        ["saving", "failed", "conflict"].includes(status)
      )
        throw Error();
      const reg = await register();
      if (cmd === "download" && reg.waiting) {
        const activated = new Promise<void>((resolve) =>
          navigator.serviceWorker.addEventListener(
            "controllerchange",
            () => resolve(),
            { once: true },
          ),
        );
        reg.waiting.postMessage("activate");
        await activated;
      }
      const r = await task(cmd);
      set(r.available ? r.build || "" : "");
      if (update && cmd === "download") location.reload();
    } catch {
      error(true);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    run("status");
    fetch("/beta/offline.json")
      .then((r) => r.json())
      .then((v) =>
        bytes(
          v.files.reduce((n: number, f: { size: number }) => n + f.size, 0),
        ),
      )
      .catch(() => error(true));
    register()
      .then((r) => {
        const check = () => show(!!r.waiting);
        check();
        r.addEventListener("updatefound", () =>
          r.installing?.addEventListener("statechange", check),
        );
        if (navigator.onLine) r.update().catch(() => {});
      })
      .catch(() => error(true));
  }, []);
  return (
    <section className="box stack">
      <h2>{t("Доступ без сети", "Offline access")}</h2>
      <span role="status">
        {busy
          ? t("Проверяем файлы…", "Checking files…")
          : fail
            ? t(
                "Не удалось проверить пакет. Проверь свободное место и сеть, повтори загрузку.",
                "Check storage and connection, then retry.",
              )
            : ready
              ? t("Доступен без сети", "Available offline") + " · " + ready
              : t(
                  "Предварительно скачай курс на это устройство.",
                  "Download the course on this device first.",
                )}
      </span>
      <div className="row">
        <button
          id="download"
          className="primary"
          disabled={busy || !navigator.onLine || !size}
          onClick={() => run("download")}
        >
          {update
            ? t("Применить обновление", "Apply update")
            : t("Скачать курс", "Download course")}{" "}
          · {(size / 1000000).toFixed(2)} MB
        </button>
        {ready && (
          <button
            disabled={busy}
            onClick={() => {
              if (
                confirm(
                  t(
                    "Удалить только скачанные файлы беты? Прогресс сохранится.",
                    "Remove beta course files only? Progress stays.",
                  ),
                )
              )
                run("remove");
            }}
          >
            {t("Удалить скачанный курс", "Remove download")}
          </button>
        )}
      </div>
      <p>
        {t(
          "Для установки открой меню браузера и выбери «Установить» или «На экран Домой». Без установки курс тоже работает.",
          "Choose Install or Add to Home Screen in the browser menu. Installation is optional.",
        )}
      </p>
    </section>
  );
}
