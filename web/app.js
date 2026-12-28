import { t, lang, label, quantity, units, formatAmount, normalize, searchTerms } from "./i18n.js";
import { $, el, button, tool, field, select, form, submit, show, close, toast, hideToast, clearToast, report, icon, attempt } from "./ui.js";
import { init, signed, state, pending, online, reconnect, items, key, byKey, edit, rowKey,
  round, uuid, conflicts, conflictGroups, resolveGroup } from "./sync.js";
import { settings, account, badge, saveFreeText } from "./settings.js";

const query = $("query");
const picker = $("picker");
const strip = $("suggestions");
const cancel = $("cancel");
const folded = new Set();
const history = [];
let undoTimer;
let offlineReady = false;
let catalog = new Map();
let visible = [];
let indexed;
let epoch;

function nameOf(item) { return item.text || label(catalog.get(item.id)); }
function indexCatalog() {
  const base = state();
  if (indexed === base.products) return;
  indexed = base.products;
  catalog = new Map(base.products.map(p => [p.id, p]));
  const hidden = new Set(base.categories.filter(c => c.hidden).map(c => c.id));
  visible = base.products.filter(p => !p.hidden && !hidden.has(p.category))
    .map(product => ({ product, terms: searchTerms(product) }));
}
function amountField(value) {
  return el("input", { inputmode: "decimal", required: true, maxlength: 10, value: formatAmount(value) });
}
function readAmount(input, unit, zero = false) {
  const text = input.value.trim().replace(",", ".");
  const value = Number(text);
  if (!/^\d+(\.\d{1,3})?$/.test(text) || value > 999999 || (!zero && !value) ||
    (["pc","pack"].includes(unit) && !Number.isInteger(value))) throw new Error("invalidAmount");
  return value;
}
function checkedChanges(changes) {
  const current = items();
  for (const change of changes) {
    if (conflictGroups().some(g => g.keys.has(rowKey(change)))) throw new Error("review");
    if (byKey(current, rowKey(change))?.stamp !== change.before?.stamp) throw new Error("conflict");
    if (change.after?.amount > 999999) throw new Error("invalidAmount");
  }
}

function pruneHistory() {
  const now = Date.now();
  while (history.length && history[0].expires <= now) history.shift();
}

async function commit(changes, title) {
  checkedChanges(changes);
  const names = Object.fromEntries(changes.map(c => [rowKey(c), nameOf(c.after || c.before)]));
  const op = await edit(changes, names);
  if (!title) return;
  history.push({ title, expires: Date.now() + 6000, op });
  showUndo();
}

function showUndo() {
  clearTimeout(undoTimer);
  pruneHistory();
  const entry = history.at(-1);
  if (!entry) {
    if ($("toast").querySelector("button")) hideToast();
    return;
  }
  const remaining = entry.expires - Date.now();
  toast(el("span", {}, entry.title), button(t("undo"), async () => {
    const index = history.lastIndexOf(entry);
    if (index < 0) return;
    history.splice(index, 1);
    showUndo();
    const inverse = entry.op.changes.map(c => ({ before: c.after, after: c.before }));
    await commit(inverse);
  }, "link"), remaining);
  undoTimer = setTimeout(showUndo, remaining + 20);
}

function editItem(row) {
  return () => {
    const input = amountField(row.amount);
    const unit = select(units, row.unit);
    const remove = async () => {
      await commit([{ before: row }], nameOf(row));
      close();
    };
    return [nameOf(row), form(async () => {
      const after = { ...row, amount: readAmount(input, unit.value), unit: unit.value };
      if (row.unit === after.unit) await commit([{ before: row, after }]);
      else {
        const target = byKey(items(), key(after));
        after.amount = round(after.amount + (target?.amount || 0));
        await commit([{ before: row }, { before: target, after }]);
      }
      close();
    }, el("div", { class: "pair" }, field(t("amount"), input), field(t("unit"), unit)), submit(t("save"))),
    row.text && button(t("saveProduct"), () => saveFreeText(row), "secondary"),
    button(t("remove"), remove, "danger")];
  };
}

function resolveDialog() {
  const group = conflictGroups()[0];
  if (!group) return [t("synced"), button(t("close"), close, "primary")];
  const base = state();
  const changes = new Map();
  for (const entry of group.entries) {
    for (const change of entry.op.changes) {
      const k = rowKey(change);
      changes.set(k, { ...change, original: changes.get(k)?.original || change.before, fallback: entry.names[k] });
    }
  }
  const fields = [];
  const decisions = [];
  for (const [k, change] of changes) {
    const row = change.after || change.before;
    const before = byKey(base.items, k);
    const shared = before?.amount || 0;
    const local = change.after?.amount || 0;
    const difference = Math.max(0, round(shared + local - (change.original?.amount || 0)));
    const input = amountField(local);
    const title = nameOf(row) || change.fallback;
    const value = amount => amount ? quantity({ ...row, amount }) : t("nothing");
    const choices = [...new Set([local, shared, difference, 0])];
    fields.push(el("h3", {}, title), el("p", {}, t("local") + " · " + value(local) + " / " + t("server") + " · " + value(shared)),
      field(t("remaining") + " (" + t(row.unit) + ")", input), el("div", { class: "chips" },
        choices.map(v => button(value(v), () => { input.value = formatAmount(v); }, "secondary"))));
    decisions.push(() => {
      const amount = readAmount(input, row.unit, true);
      if (amount === shared) return null;
      const after = { ...row, amount };
      if (!row.text && !catalog.has(row.id)) { after.text = title; after.id = uuid(); }
      return { before, after: amount ? after : null };
    });
  }
  async function resolve(useLocal) {
    await resolveGroup(group, useLocal ? decisions.map(fn => fn()).filter(Boolean) : [], base.rev);
    close();
    if (conflicts().length) show(resolveDialog);
  }
  return [t("review"), form(() => resolve(true), ...fields, submit(t("apply"))),
    button(t("keepServer"), () => resolve(false), "secondary")];
}

function renderRow(row) {
  const name = nameOf(row);
  const check = button(el("span", { class: "circle" }, icon("check")), () =>
    commit([{ before: row }], t("done") + " · " + name), "check-item", el("span", {}, name));
  const amount = button(quantity(row), () => show(editItem(row)), "amount");
  amount.setAttribute("aria-label", t("edit") + " · " + name + " · " + quantity(row));
  return el("li", { class: "row" }, check, amount);
}

// Retain the elements for untouched rows, including their keyboard focus.
const rowNodes = new Map();
const sectionNodes = new Map();

function reconcile(parent, children) {
  const wanted = new Set(children);
  for (const child of [...parent.children]) if (!wanted.has(child)) child.remove();
  for (const [index, node] of children.entries()) {
    if (parent.children[index] !== node) parent.insertBefore(node, parent.children[index] || null);
  }
}

function rowNode(row) {
  const id = key(row);
  const signature = JSON.stringify([row, nameOf(row), lang]);
  const previous = rowNodes.get(id);
  if (previous?.signature === signature) return previous.node;
  const node = renderRow(row);
  rowNodes.set(id, { signature, node });
  return node;
}

function drawGroups(rows) {
  const groups = new Map();
  for (const row of rows) {
    const id = row.text ? "" : catalog.get(row.id)?.category || "";
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(row);
  }
  const sections = [];
  const other = { id: "", name: t("other"), icon: "basket", color: "sage" };
  for (const cat of [...state().categories, other]) {
    const group = groups.get(cat.id);
    if (!group) continue;
    const expanded = !folded.has(cat.id);
    let section = sectionNodes.get(cat.id);
    if (!section) {
      section = el("section", { class: "group" }, el("h2"), el("ul"));
      sectionNodes.set(cat.id, section);
    }
    const head = button(badge(cat), () => {
      if (expanded) folded.add(cat.id);
      else folded.delete(cat.id);
      drawGroups(items());
    }, "group-name", el("span", {}, label(cat)), el("small", {}, group.length), icon(expanded ? "up" : "down"));
    head.setAttribute("aria-expanded", expanded);
    section.firstElementChild.replaceChildren(head);
    section.lastElementChild.hidden = !expanded;
    reconcile(section.lastElementChild, group.map(rowNode));
    sections.push(section);
  }
  if (!rows.length && !conflicts().length) sections.push(el("section", { class: "empty" },
    el("img", { class: "art", src: "/groceries.svg", alt: "" }), el("h2", {}, t("empty")), el("p", {}, t("hint"))));
  const active = new Set(rows.map(key));
  for (const id of rowNodes.keys()) if (!active.has(id)) rowNodes.delete(id);
  for (const id of sectionNodes.keys()) if (!groups.has(id)) sectionNodes.delete(id);
  reconcile($("groups"), sections);
}

let lastList;
let lastActions;
function render() {
  const active = signed();
  $("list").hidden = $("dock").hidden = !active;
  if (!active) {
    lastList = lastActions = null;
    clearTimeout(undoTimer);
    history.length = 0;
    rowNodes.clear();
    sectionNodes.clear();
    $("groups").replaceChildren();
    clearToast();
    query.value = "";
    hidePicker();
    return;
  }
  $("auth").hidden = true;
  $("auth").replaceChildren();
  if (epoch !== state().epoch) {
    epoch = state().epoch;
    clearTimeout(undoTimer);
    history.length = 0;
    folded.clear();
    clearToast();
  }
  indexCatalog();
  const status = !online() ? "offline" : pending() ? "pending" : offlineReady ? "ready" : "synced";
  if (lastActions !== status + lang) {
    lastActions = status + lang;
    $("actions").replaceChildren(button(icon("cloud"), () => reconnect(), "status " + status, t(status)),
      tool("settings", () => { query.blur(); show(settings, false, "settings"); }));
  }
  $("heading").textContent = t("list");
  query.placeholder = t("search");
  query.setAttribute("aria-label", t("search"));
  $("add").setAttribute("aria-label", t("add"));
  previous.setAttribute("aria-label", t("previousSuggestions"));
  next.setAttribute("aria-label", t("nextSuggestions"));
  const rows = items();
  $("count").textContent = rows.length + " " + t("open");
  $("review").hidden = !conflicts().length;
  $("review").textContent = t("review") + " · " + conflictGroups().length;
  const signature = JSON.stringify([lang, state().epoch, state().categories, state().products, rows, conflicts().length]);
  if (signature !== lastList) {
    lastList = signature;
    drawGroups(rows);
    if (document.activeElement === query) suggestions();
  }
}

function exactMatch(term) {
  return visible.find(entry => entry.terms.includes(term))?.product;
}

function matches(raw, term, exact) {
  const prefix = raw.toLowerCase();
  const local = [];
  const hits = [];
  const rest = [];
  for (const { product, terms } of visible) {
    if (product === exact) continue;
    // Prefer the displayed spelling (e.g. "Kä" for "Käse") before accent-insensitive translations.
    if (!prefix || label(product).toLowerCase().startsWith(prefix)) local.push(product);
    else if (terms.some(n => n.startsWith(term))) hits.push(product);
    else if (terms.some(n => n.includes(term))) rest.push(product);
    if (local.length === 8) break;
  }
  if (exact) local.unshift(exact);
  return [...local, ...hits, ...rest].slice(0, 8);
}

function suggestions() {
  if (!signed()) return;
  const raw = query.value.trim();
  const term = normalize(raw);
  const exact = raw && exactMatch(term);
  const rows = items();
  const options = matches(raw, term, exact).map(p => {
    const cat = state().categories.find(c => c.id === p.category);
    const existing = rows.find(row => row.id === p.id && row.unit === p.unit);
    const option = button(badge(cat), () => add(p), "option", el("span", {}, label(p)),
      existing && el("small", {}, quantity(existing)));
    option.id = "suggestion-" + p.id;
    option.title = label(p) + " · " + t(p.unit);
    return option;
  });
  if (raw && !exact) options.push(button(icon("add"), () => add(null, raw), "option free",
    el("span", {}, t("add") + " “" + raw + "”")));
  // Keep the keyboard choice through live list updates, even if the catalog order changes.
  const active = query.getAttribute("aria-activedescendant");
  for (const option of options) {
    if (!option.id) option.id = "free-text";
    option.tabIndex = -1;
    option.setAttribute("role", "option");
    option.setAttribute("aria-selected", String(option.id === active));
  }
  picker.setAttribute("aria-label", t(raw ? "suggestions" : "quick"));
  picker.replaceChildren(...options);
  strip.hidden = !options.length;
  query.setAttribute("aria-expanded", String(!strip.hidden));
  if (active && !$(active)) query.removeAttribute("aria-activedescendant");
  cancel.hidden = false;
  cancel.setAttribute("aria-label", t(query.value ? "clearSearch" : "close"));
  updateScrollButtons();
}

function refreshSearch(resetScroll = true) {
  query.removeAttribute("aria-activedescendant");
  if (resetScroll) picker.scrollLeft = 0;
  suggestions();
}

async function add(product, text) {
  const old = items().find(row => product ? row.id === product.id && row.unit === product.unit :
    row.text && normalize(row.text) === normalize(text) && row.unit === "pc");
  const after = old ? { ...old, amount: round(old.amount + 1) } :
    product ? { id: product.id, amount: 1, unit: product.unit } : { id: uuid(), text, amount: 1, unit: "pc" };
  folded.delete(product?.category || "");
  const typed = !!query.value;
  query.value = "";
  if (document.activeElement === query) refreshSearch(typed);
  else query.focus({ preventScroll: true });
  await commit([{ before: old, after }]);
  pruneHistory();
  if (!history.length) toast(el("span", { class: "added" }, t("added") + " · " + nameOf(after)));
  const node = rowNodes.get(key(after))?.node;
  if (node) {
    node.classList.add("added");
    node.scrollIntoView({ block: "nearest" });
  }
}
function hidePicker() {
  strip.hidden = cancel.hidden = true;
  query.setAttribute("aria-expanded", "false");
  query.removeAttribute("aria-activedescendant");
  picker.replaceChildren();
}

const previous = tool("back", () => picker.scrollBy(-picker.clientWidth, 0));
const next = tool("next", () => picker.scrollBy(picker.clientWidth, 0));
previous.tabIndex = next.tabIndex = -1;
strip.prepend(previous);
strip.append(next);
function updateScrollButtons() {
  if (strip.hidden) return;
  strip.classList.toggle("overflow", picker.scrollWidth > strip.clientWidth);
  previous.disabled = picker.scrollLeft < 1;
  next.disabled = picker.scrollLeft + picker.clientWidth >= picker.scrollWidth - 1;
}
picker.addEventListener("scroll", updateScrollButtons);
new ResizeObserver(updateScrollButtons).observe(picker);

query.addEventListener("focus", () => refreshSearch());
query.addEventListener("input", () => refreshSearch());
query.addEventListener("blur", hidePicker);
query.addEventListener("keydown", event => {
  if (event.isComposing) return;
  if (event.key === "Escape") return query.blur();
  if (strip.hidden || !["ArrowDown", "ArrowUp"].includes(event.key)) return;
  event.preventDefault();
  const options = [...picker.children];
  const active = picker.querySelector("[aria-selected=true]");
  const index = options.indexOf(active);
  const down = event.key === "ArrowDown";
  const selected = options[index + (down ? 1 : -1)] || (down ? options[0] : options.at(-1));
  active?.setAttribute("aria-selected", "false");
  selected.setAttribute("aria-selected", "true");
  query.setAttribute("aria-activedescendant", selected.id);
  selected.scrollIntoView({ block: "nearest", inline: "nearest" });
});
// Keep the keyboard open for suggestions. When checking off a row, collapsing
// the strip on mousedown would move the last rows away from the pointer.
$("shell").addEventListener("mousedown", event => {
  if (document.activeElement === query && event.target.closest("button, #suggestions")) event.preventDefault();
});
$("shell").addEventListener("click", event => {
  if (event.target.closest("#content, #toast")) query.blur();
}, true);
cancel.append(icon("close"));
cancel.addEventListener("click", () => {
  if (!query.value) return query.blur();
  query.value = "";
  refreshSearch();
});
$("searchbar").prepend(icon("search"));
$("add").append(icon("add"));
$("searchbar").addEventListener("submit", event => {
  event.preventDefault();
  const selected = picker.querySelector("[aria-selected=true]");
  if (selected) return selected.click();
  const value = query.value.trim();
  if (!value) return query.focus();
  attempt(() => add(exactMatch(normalize(value)), value));
});
$("review").onclick = () => show(resolveDialog);
window.addEventListener("grocio", render);
window.addEventListener("account", e => account(e.detail.setup ? "setup" : "login", e.detail.error));
window.addEventListener("unhandledrejection", e => report(e.reason));

let fullHeight = 0;
let viewportWidth = 0;

function isTextInput(node) {
  return Boolean(node && (node.isContentEditable || node.tagName === "TEXTAREA" ||
    (node.tagName === "INPUT" && !/^(checkbox|radio|button|submit|reset|file|range|color)$/i.test(node.type))));
}

function fitKeyboard() {
  if (!window.visualViewport) return;
  const viewport = window.visualViewport;
  const root = document.documentElement;
  const width = Math.round(viewport.width);
  const editing = isTextInput(document.activeElement);
  const layoutHeight = Math.max(innerHeight, viewport.height);
  if (width !== viewportWidth) {
    viewportWidth = width;
    fullHeight = layoutHeight;
  } else if (layoutHeight > fullHeight || (!editing && !root.hasAttribute("data-keyboard"))) {
    fullHeight = layoutHeight;
  }
  const hiddenHeight = Math.max(0, innerHeight - viewport.height);
  const shrunkHeight = Math.max(hiddenHeight, editing ? fullHeight - viewport.height : 0);
  const offset = Math.max(0, hiddenHeight - viewport.offsetTop);
  // Treat both visual-only and resizes-content keyboard shrinks as an open keyboard.
  const keyboard = Math.abs(viewport.scale - 1) < 0.02 && shrunkHeight > 100;
  const style = root.style;
  style.setProperty("--inset", offset + "px");
  style.setProperty("--visible", viewport.height + "px");
  style.setProperty("--viewport-top", Math.max(0, viewport.offsetTop) + "px");
  root.toggleAttribute("data-keyboard", keyboard);
}
window.visualViewport?.addEventListener("resize", fitKeyboard);
window.visualViewport?.addEventListener("scroll", fitKeyboard);
window.addEventListener("resize", fitKeyboard);
document.addEventListener("focusin", () => requestAnimationFrame(fitKeyboard));
document.addEventListener("focusout", () => requestAnimationFrame(fitKeyboard));
fitKeyboard();
if (window.isSecureContext && "serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").then(() => navigator.serviceWorker.ready).then(() => {
    offlineReady = true;
    render();
  }).catch(() => report(new Error("storage")));
}
if (!window.isSecureContext) account("login", "https");
else init().catch(() => account("login", "storage"));
