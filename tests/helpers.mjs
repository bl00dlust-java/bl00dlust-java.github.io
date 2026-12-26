export async function state(p) {
  return p.evaluate(async () => {
    const db = await new Promise((r) => {
      const a = indexedDB.open("kg2-beta");
      a.onsuccess = () => r(a.result);
    });
    return new Promise((r) => {
      const v = db.transaction("records").objectStore("records").get("current");
      v.onsuccess = () => r(v.result.data);
    });
  });
}
export async function quiz(p, key, n = Infinity) {
  await p.waitForSelector("#question");
  const a = (await state(p)).draft[key];
  for (let i = a.step; i < a.items.length; i++) {
    const q = a.items[i];
    if (i < n)
      for (const id of q.correct)
        await p.locator('input[value="' + id + '"]').check();
    await p.locator(i < n ? "#next" : "#skip-question").click();
  }
  await p.locator("#submit").click();
  await p.waitForURL("**/#/review?*");
  await p.waitForFunction(() =>
    document
      .querySelector("footer [role=status]")
      ?.textContent.includes("Сохранено"),
  );
}
