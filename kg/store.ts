import {
  type Data,
  type Pref,
  empty,
  credit,
  topics,
  migrate,
  pack,
  parseBackup,
  now,
  version,
  merge,
} from "./domain";
import { useSyncExternalStore } from "react";
import type { Pair } from "./schema";
export const NS = "kg2-beta";
const store = "records";
let database: IDBDatabase | undefined,
  rev = 0,
  sequence = 0,
  pending = Promise.resolve();
export let data = empty();
let counter = 0;
const listeners = new Set<() => void>();
function emit() {
  counter++;
  listeners.forEach((f) => f());
}
export const useData = () =>
  useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    () => counter,
  );
export type Status =
  "saved" | "failed" | "saving" | "memory" | "conflict" | "invalid";
export let status: Status = "saving";
export const en = () => data.prefs.lang === "en";
export const t = (ru: string, eng: string) => (en() ? eng : ru);
export const tr = (x: Pair) => t(x[0], x[1] || "[RU] " + x[0]);
export const dark = matchMedia("(prefers-color-scheme:dark)"),
  reduce = matchMedia("(prefers-reduced-motion:reduce)");
export function apply() {
  const p = data.prefs,
    r = document.documentElement;
  r.lang = p.lang;
  r.dataset.color = String(p.color);
  r.dataset.theme =
    p.theme === "system" ? (dark.matches ? "dark" : "light") : p.theme;
  r.dataset.static = String(!p.seen || p.motion === "lite" || reduce.matches);
  r.style.setProperty("--reading", p.size + "px");
}
for (const media of [dark, reduce])
  media.addEventListener("change", () => {
    apply();
    emit();
  });
function request<T>(q: IDBRequest<T>) {
  return new Promise<T>((ok, fail) => {
    q.onsuccess = () => ok(q.result);
    q.onerror = () => fail(q.error);
  });
}
function done(tx: IDBTransaction) {
  return new Promise<void>((ok, fail) => {
    tx.oncomplete = () => ok();
    tx.onabort = () => fail(tx.error);
  });
}
export const read = async (key: string) =>
  database
    ? request(database.transaction(store).objectStore(store).get(key))
    : undefined;
export async function put(key: string, v: unknown) {
  if (!database) throw Error("memory");
  const tx = database.transaction(store, "readwrite");
  tx.objectStore(store).put(v, key);
  await done(tx);
}
export async function init() {
  try {
    const q = indexedDB.open(NS, 1);
    q.onupgradeneeded = () => q.result.createObjectStore(store);
    database = await request(q);
    const current = await read("current");
    if (current) {
      rev = current.rev;
      data = current.data;
      status = "saved";
    } else {
      data = migrate((key) => {
        try {
          let raw = localStorage.getItem(key);
          if (raw && raw.length < 5000000) return JSON.parse(raw);
        } catch {}
      });
      // Only the allow-listed, validated legacy state is copied, never unrelated origin data.
      const snapshot = pack(data, true);
      await put("before-migration", snapshot);
      const validated = parseBackup(await read("before-migration"));
      if (
        validated.attempts.length !== data.attempts.length ||
        validated.lessons.length !== data.lessons.length ||
        Object.keys(validated.legacy).length !== Object.keys(data.legacy).length
      )
        throw Error("migration");
      await save();
    }
  } catch {
    database = undefined;
    status = "memory";
  }
  apply();
  emit();
}
export function change(fn: (d: Data) => void) {
  fn(data);
  return save();
}
export function save() {
  data.updated = now();
  data.version = version;
  for (const m of topics)
    if (credit(data, m))
      data.passedAt[m.id] ??= data.legacy[m.id]?.date || data.updated;
  apply();
  if (!database || status === "conflict") {
    emit();
    return Promise.resolve();
  }
  status = "saving";
  emit();
  const order = ++sequence,
    copy = structuredClone(data);
  pending = pending.then(async () => {
    if (status === "conflict") return;
    try {
      const tx = database!.transaction(store, "readwrite"),
        s = tx.objectStore(store);
      const prev = await request(s.get("current"));
      if ((prev?.rev || 0) !== rev) {
        status = "conflict";
        emit();
        return;
      }
      s.put({ rev: rev + 1, data: copy }, "current");
      await done(tx);
      rev++;
      if (order === sequence) status = "saved";
    } catch {
      status = "failed";
    }
    emit();
  });
  return pending;
}
export const flush = () => pending;
export const pref = (v: Partial<Pref>) =>
  change((d) => Object.assign(d.prefs, v));
export async function refresh(combine = false) {
  await pending;
  const db = await read("current");
  if (!db) return;
  const next = combine ? merge(db.data, data) : db.data;
  data = next;
  rev = db.rev;
  status = "saved";
  apply();
  emit();
  if (combine) await save();
}
export async function replace(next: Data, all = false) {
  if (database) {
    await pending;
    const tx = database.transaction(store, "readwrite"),
      s = tx.objectStore(store);
    if ((await request(s.get("current")))?.rev !== rev) {
      status = "conflict";
      emit();
      return false;
    }
    if (all) {
      for (const k of ["draft", "before-migration", "rollback"]) s.delete(k);
    } else s.put(pack(data, true), "rollback");
    s.put({ rev: rev + 1, data: next }, "current");
    try {
      await done(tx);
      rev++;
      status = "saved";
    } catch {
      status = "failed";
      emit();
      return false;
    }
  }
  data = next;
  apply();
  emit();
  return true;
}
addEventListener("beforeunload", (e) => {
  if (["failed", "conflict", "saving"].includes(status)) {
    e.preventDefault();
    e.returnValue = true;
  }
});
