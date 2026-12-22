const prefix = "kg2-beta-course-",
  root = "/beta/",
  meta = "kg2-beta-meta",
  key = "/beta/offline.json";
const manifest = __FILES__;
const absolute = (url) => new URL(root + url, self.location.origin).href;
const current = async () => {
  const r = await (await caches.open(meta)).match(key);
  return r ? await r.json() : null;
};
async function verify(files, cache, fetching) {
  for (const { url, hash } of files) {
    const req = absolute(url);
    const res = fetching
      ? await fetch(req, { cache: "reload", redirect: "error" })
      : await cache.match(req);
    if (!res?.ok) throw Error("missing");
    const bytes = await res.clone().arrayBuffer();
    const digest = Array.from(
      new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
      (x) => x.toString(16).padStart(2, "0"),
    ).join("");
    if (digest !== hash) throw Error("integrity");
    if (fetching) await cache.put(req, res);
  }
}
async function operate(task) {
  if (task === "remove") {
    for (const name of await caches.keys())
      if (name === meta || name.startsWith(prefix)) await caches.delete(name);
    return { ok: true, available: false };
  }
  const info = await current();
  if (task === "status") {
    if (info) await verify(info.files, await caches.open(info.cache), false);
    return { ok: true, available: !!info, build: info?.build };
  }
  if (task !== "download") throw Error();
  const cacheName = prefix + manifest.build + "-" + Date.now();
  try {
    const cache = await caches.open(cacheName);
    await verify(manifest.files, cache, true);
    await verify(manifest.files, cache, false);
    const next = { ...manifest, cache: cacheName };
    await (
      await caches.open(meta)
    ).put(
      key,
      new Response(JSON.stringify(next), {
        headers: { "Content-Type": "application/json" },
      }),
    );
    if (info?.cache?.startsWith(prefix) && info.cache !== cacheName)
      await caches.delete(info.cache);
    return { ok: true, available: true, build: manifest.build };
  } catch {
    await caches.delete(cacheName);
    return { ok: false };
  }
}
let queue = Promise.resolve();
self.addEventListener("message", (e) => {
  if (e.data === "activate") {
    e.waitUntil(self.skipWaiting());
    return;
  }
  if (!e.ports[0]) return;
  queue = queue
    .then(() => operate(e.data))
    .then((v) => e.ports[0].postMessage(v))
    .catch(() => e.ports[0].postMessage({ ok: false }));
  e.waitUntil(queue);
});
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (
    e.request.method !== "GET" ||
    u.origin !== location.origin ||
    !u.pathname.startsWith(root) ||
    u.search
  )
    return;
  e.respondWith(
    (async () => {
      const info = await current().catch(() => null);
      if (!info || !info.cache.startsWith(prefix)) return fetch(e.request);
      if (u.pathname === key)
        return new Response(JSON.stringify(info), {
          headers: { "Content-Type": "application/json" },
        });
      if (u.pathname.endsWith("/")) u.pathname += "index.html";
      const cached = await (await caches.open(info.cache)).match(u.href);
      return cached || fetch(e.request);
    })(),
  );
});
