import { t, label, quantity } from "./i18n.js";
import { el, button, field, select, form, submit, show, close, back, toast, attempt } from "./ui.js";
import { state, online, pending, api, accept, networkError, key } from "./sync.js";

export async function download() {
  if (!online()) throw new Error("onlineOnly");
  if (pending() && !window.confirm(t("unsent"))) return;
  const data = await api("export");
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  const link = el("a", { href: url, download: "grocio-" + new Date().toISOString().slice(0, 10) + ".json" });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function checkReady() {
  if (!online()) throw new Error("onlineOnly");
  if (pending()) throw new Error("syncFirst");
}

export function importer() {
  const file = el("input", { type: "file", accept: ".json,application/json", required: true });
  const mode = select(["replace", "merge"], "replace");
  return [t("import"), form(async () => {
    checkReady();
    let data;
    if (file.files[0].size > 12 * 1024 * 1024) throw new Error("invalid");
    try { data = JSON.parse(await file.files[0].text()); }
    catch { throw new Error("invalid"); }
    const base = state();
    const payload = { data, mode: mode.value, rev: base.rev, choices: {}, keep: {} };
    const preview = await api("preview", payload);
    show(() => review(base, payload, preview));
  }, field(t("import"), file), field(t("mode"), mode), submit(t("preview")))];
}

function review(base, payload, initial) {
  const details = el("div", { class: "review" });
  const apply = button(t("importNow"), async () => {
    checkReady();
    if (base.rev !== state().rev) throw new Error("conflict");
    apply.disabled = true;
    try {
      const next = await api("import", { ...payload, confirm: confirmation });
      await accept(next);
      close();
      toast(t("imported"));
    } catch (error) {
      networkError(error);
      if (error.status === 409) back();
      throw error;
    } finally { apply.disabled = !confirmation; }
  }, "primary");
  let confirmation;
  let generation = 0;
  const rerun = () => attempt(async () => {
    const expected = ++generation;
    apply.disabled = true;
    confirmation = "";
    const current = await api("preview", payload);
    if (expected === generation) render(current);
  });
  function render(preview) {
    confirmation = preview.confirm;
    apply.disabled = !confirmation;
    const rows = ["items", "products", "categories"].map(k =>
      el("div", { class: "stat" }, t(k), el("strong", {}, base[k].length + " → " + preview.data[k].length)));
    for (const match of preview.matches) {
      const choices = [["", t("choose")], ["!", t("separate")],
        ...match.options.map((o, i) => [o.id, label(o) + " · " + (i + 1)])];
      rows.push(field(match.name, select(choices, payload.choices[match.key], id => {
        payload.choices[match.key] = id;
        rerun();
      })));
    }
    for (const k of preview.differences) {
      const [type, id] = k.split(":");
      const section = type === "category" ? "categories" : "products";
      const from = payload.data[section].find(row => row.id === id);
      const old = base[section].find(row => row.id === (payload.choices[k] || id));
      const describe = (entry, source) => [label(entry), entry.unit ? t(entry.unit) : t(entry.icon),
        entry.category ? label(source.categories.find(c => c.id === entry.category)) : t(entry.color),
        entry.hidden ? t("hidden") : ""].filter(Boolean).join(" · ");
      rows.push(el("label", { class: "field" }, describe(old, base) + " → " + describe(from, payload.data),
        el("span", { class: "check" }, el("input", { type: "checkbox", checked: payload.keep[k], onchange: e => {
          payload.keep[k] = e.target.checked;
          rerun();
        } }), t("keep"))));
    }
    const products = new Map(preview.data.products.map(p => [p.id, p]));
    const prior = new Map(base.items.map(row => [key(row), row]));
    const list = preview.data.items.map(row => {
      const old = prior.get(key(row));
      return el("div", { class: "stat" }, row.text || label(products.get(row.id)),
        el("strong", {}, old && old.amount !== row.amount ? quantity(old) + " → " + quantity(row) : quantity(row)));
    });
    details.replaceChildren(...rows, el("details", {}, el("summary", {}, t("after")), ...list));
  }
  render(initial);
  return [t("preview"), el("p", {}, t(payload.mode === "merge" ? "mergeInfo" : "overwrite")), details,
    button(t("backup"), () => download(), "secondary"), apply];
}
