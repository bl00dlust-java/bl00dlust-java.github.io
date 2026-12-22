(() => {
  const doc = document.documentElement;
  const system = matchMedia("(prefers-color-scheme: dark)");
  function read(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  }
  function write(key, v) {
    try {
      localStorage.setItem(key, JSON.stringify(v));
      return true;
    } catch {
      return false;
    }
  }
  const pref = read("cyber-appearance-v1", {});
  const mode = read("cyberhygiene-course-v2", {})?.theme;
  let current = ["light", "dark", "system"].includes(pref.mode)
    ? pref.mode
    : ["light", "dark"].includes(mode)
      ? mode
      : "system";
  let color =
    Number.isInteger(pref.color) && pref.color >= 0 && pref.color < 6
      ? pref.color
      : 0;
  function apply() {
    doc.dataset.theme =
      current === "system" ? (system.matches ? "dark" : "light") : current;
    doc.dataset.color = String(color);
    doc.style.colorScheme = doc.dataset.theme;
    const meta = document.querySelector("meta[name=theme-color]");
    if (meta)
      meta.content = getComputedStyle(doc)
        .getPropertyValue("--md-sys-color-surface")
        .trim();
  }
  apply();
  system.addEventListener("change", apply);
  window.UI = {
    read,
    write,
    apply,
    get theme() {
      return current;
    },
    get color() {
      return color;
    },
    set(mode, c) {
      current = mode;
      color = c;
      apply();
      return write("cyber-appearance-v1", { mode, color });
    },
  };
})();
