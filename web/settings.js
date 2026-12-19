import { t, lang, languages, label, theme, preferences, units, normalize, searchTerms } from "./i18n.js";
import { $, el, button, tool, icon, field, select, form, submit, show, close, back, refreshPanel, toast, report } from "./ui.js";
import { api, state, proxy, hasPassword, signed, accept, online, pending, reconnect, logout, uuid, networkError } from "./sync.js";
import { download, importer } from "./transfer.js";

export function refreshLanguage(language, appearance) {
  preferences(language, appearance);
  window.dispatchEvent(new Event("grocio"));
  refreshPanel();
}

function passwordForm(mode) {
  const loggingIn = mode === "login";
  const changing = mode === "change";
  const setting = mode === "set";
  const removing = mode === "remove";
  const reset = mode === "recover";
  const needsNew = !loggingIn && !removing;
  const password = el("input", { type: "password", required: true,
    minlength: loggingIn ? 1 : 12, maxlength: 128, autocomplete: loggingIn ? "current-password" : "new-password" });
  const current = el("input", { type: reset ? "text" : "password", required: true, autocomplete: reset ? "off" : "current-password" });
  const confirm = el("input", { type: "password", required: true, autocomplete: "new-password" });
  const endpoint = setting ? "change" : mode;
  const labelKey = loggingIn ? "signIn" : mode === "setup" ? "start" : setting ? "setPassword" : removing ? "removePassword" : mode;
  return form(async () => {
    if (needsNew && password.value !== confirm.value) throw new Error("mismatch");
    await api(endpoint, {
      password: removing ? "" : password.value,
      current: changing || removing ? current.value : "",
      key: reset ? current.value.trim() : "",
    });
    close();
    if (changing || setting || reset) {
      await reconnect();
      account("login", setting ? "passwordSet" : "changed");
    } else {
      await reconnect(true);
      if (removing) toast(t("passwordRemoved"));
    }
  }, reset && el("p", {}, t("recoverInfo")),
  removing && el("p", {}, t("removePasswordInfo")),
  (changing || removing || reset) && field(t(reset ? "key" : "current"), current),
  !removing && field(t(loggingIn ? "password" : "newPassword"), password),
  needsNew && el("small", {}, t("length")),
  needsNew && field(t("confirm"), confirm),
  el("p", { id: "auth-error", role: "alert" }),
  submit(t(labelKey)));
}

export function account(mode = "login", message) {
  if (signed()) return;
  close(true);
  const blocked = ["proxy", "https", "offline", "storage", "cleared"].includes(message);
  if (!blocked && mode === "setup" && !localStorage.getItem("grocio.onboarding")) {
    $("actions").replaceChildren();
    const language = select(languages, lang, value => { refreshLanguage(value, theme); account(mode, message); });
    const appearance = select(["system", "light", "dark"], theme, value => { refreshLanguage(lang, value); account(mode, message); });
    const box = el("section", { class: "account" },
      el("img", { class: "art", src: "/groceries.svg", alt: "" }),
      el("h1", {}, t("welcome")),
      el("p", {}, t("onboardingInfo")),
      form(() => { localStorage.setItem("grocio.onboarding", "1"); account(mode, message); },
        field(t("language"), language), field(t("theme"), appearance), submit(t("continue"))));
    $("auth").hidden = false;
    $("auth").replaceChildren(box);
    return;
  }
  const switchLanguage = code => {
    refreshLanguage(code, theme);
    account(mode, message);
  };
  const alternatives = languages.filter(([code]) => code !== lang);
  if (mode === "setup" && !blocked) $("actions").replaceChildren();
  else if (alternatives.length === 1) {
    const [[code, name]] = alternatives;
    $("actions").replaceChildren(button(name, () => switchLanguage(code), "simple"));
  } else {
    const picker = select(languages, lang, switchLanguage);
    picker.setAttribute("aria-label", t("language"));
    $("actions").replaceChildren(picker);
  }
  const box = el("section", { class: "account" },
    el("img", { class: "art", src: "/groceries.svg", alt: "" }),
    el("h1", {}, t(blocked ? message : mode)));
  if (blocked) {
    box.append(button(t(message === "cleared" ? "showList" : "retry"), () => location.reload(), "primary"));
    if (message === "https") box.append(el("a", {
      class: "simple", href: "https://github.com/Ranitzky/grocio#unraid-with-nginx-proxy-manager",
    }, t("httpsGuide")));
  } else {
    if (mode === "setup" || mode === "login") box.append(el("p", {}, t(mode === "setup" ? "setupInfo" : "access")));
    box.append(passwordForm(mode));
    if (mode === "setup") {
      const skip = button(t("skipPassword"), async () => {
        skip.disabled = true;
        try {
          await api("setup", { skip: true });
          await reconnect(true);
        } finally {
          skip.disabled = false;
        }
      }, "simple");
      box.append(skip);
    } else {
      box.append(button(t(mode === "login" ? "forgot" : "signIn"),
        () => account(mode === "login" ? "recover" : "login"), "simple"));
    }
  }
  $("auth").hidden = false;
  $("auth").replaceChildren(box);
  if (message && !blocked && message !== "login") $("auth-error").textContent = t(message);
}

export async function saveCatalog(base, categories, products) {
  if (!online()) throw new Error("onlineOnly");
  try {
    await accept(await api("catalog", { rev: base.rev, categories, products }));
  } catch (error) {
    if (error.state) await accept(error.state);
    networkError(error);
    throw error;
  }
}

const menu = (name, image, action, suffix) => button(icon(image), action, "menu", el("span", {}, t(name)), suffix, icon("next"));
const requireOnline = () => { if (!online()) throw new Error("onlineOnly"); };
const buildID = document.querySelector('meta[name="grocio-build"]')?.content;

export function settings() {
  const appearance = select(["system", "light", "dark"], theme, value => refreshLanguage(lang, value));
  const language = select(languages, lang, value => refreshLanguage(value, theme));
  const list = state();
  return [t("settings"),
    el("div", { class: "pair" }, field(t("language"), language), field(t("theme"), appearance)),
    el("h3", {}, t("catalog")),
    el("section", { class: "stack" },
      menu("products", "basket", () => show(products), list.products.length),
      menu("categories", "leaf", () => show(categories), list.categories.length)),
    el("h3", {}, t("data")),
    el("section", { class: "stack" }, menu("export", "export", () => download()), menu("import", "import", () => {
      requireOnline(); show(importer);
    })),
    el("h3", {}, t("household")),
    el("section", { class: "stack" },
      !proxy() && !hasPassword() && menu("setPassword", "change", () => { requireOnline(); show(() => [t("setPassword"), passwordForm("set")]); }),
      !proxy() && hasPassword() && menu("change", "change", () => { requireOnline(); show(() => [t("change"), passwordForm("change")]); }),
      !proxy() && hasPassword() && menu("removePassword", "unlock", () => { requireOnline(); show(() => [t("removePassword"), passwordForm("remove")]); }),
      menu(hasPassword() ? "logout" : "clear", "logout", async () => {
        if (pending() && !window.confirm(t("discard"))) return;
        const external = proxy();
        const protectedMode = hasPassword();
        await logout();
        account("login", external ? "proxy" : protectedMode ? "" : "cleared");
      })),
    el("h3", {}, t("about")),
    el("small", {}, t("build") + " · ", buildID ? el("code", {}, buildID) : t("buildUnknown"))];
}

function products() {
  const filter = el("input", { type: "search", placeholder: t("filter"), "aria-label": t("filter") });
  const stack = el("section", { class: "stack" });
  const refresh = () => {
    const query = normalize(filter.value.trim());
    const matches = state().products.filter(p => searchTerms(p).some(term => term.includes(query)));
    stack.replaceChildren(...matches.sort((a,b) => label(a).localeCompare(label(b), lang)).map(p =>
      button(el("span", {}, label(p)), () => openProduct(p), "menu", p.hidden && t("hidden"), t(p.unit), icon("edit"))));
  };
  filter.addEventListener("input", refresh);
  refresh();
  return [t("products"), filter, button(t("newProduct"), () => openProduct(), "secondary", icon("add")), stack];
}

function categories() {
  const base = state();
  const reorder = async (index, delta) => {
    const cats = base.categories.slice();
    cats.splice(index + delta, 0, ...cats.splice(index, 1));
    await saveCatalog(base, cats, base.products);
    refreshPanel();
  };
  return [t("categories"), button(t("newCategory"), () => openCategory(), "secondary", icon("add")),
    el("section", { class: "stack" }, base.categories.map((cat, i) =>
      el("div", { class: "category-setting" },
        button(badge(cat), () => openCategory(cat), "menu", el("span", {}, label(cat)), cat.hidden && t("hidden")),
        i > 0 && tool("up", () => reorder(i, -1), t("up") + " · " + label(cat)),
        i < base.categories.length - 1 && tool("down", () => reorder(i, 1), t("down") + " · " + label(cat)))))];
}

export const badge = cat => el("span", { class: "badge " + cat.color }, icon(cat.icon));

const openProduct = p => { requireOnline(); show(() => editor("product", p)); };
const openCategory = c => { requireOnline(); show(() => editor("category", c)); };

export function saveFreeText(item) {
  requireOnline();
  show(() => editor("product", null, item), true);
}

function editor(type, original, free) {
  const base = state();
  const product = type === "product";
  const name = el("input", { value: label(original) || free?.text || "", maxlength: 120, required: true });
  const hidden = el("input", { type: "checkbox", checked: original?.hidden });
  const category = select(base.categories.map(c => [c.id, label(c)]), original?.category);
  const unit = select(units, original?.unit || free?.unit);
  const color = select(["sage","peach","sky","honey","lilac","teal"], original?.color);
  const symbol = select(["basket","leaf","apple","bread","milk","jar","home"], original?.icon);
  const title = original ? t(type) : t(product ? "newProduct" : "newCategory");
  return [title, form(async () => {
    const value = name.value.trim();
    if (!value) throw new Error("invalid");
    const details = value === label(original) ? original : { name: value };
    const entry = { ...details, id: original?.id || uuid(), hidden: hidden.checked };
    const replace = rows => original ? rows.map(row => row.id === entry.id ? entry : row) : [...rows, entry];
    if (product) {
      Object.assign(entry, { category: category.value, unit: unit.value });
      await saveCatalog(base, base.categories, replace(base.products));
    } else {
      Object.assign(entry, { color: color.value, icon: symbol.value });
      await saveCatalog(base, replace(base.categories), base.products);
    }
    back();
  }, field(t("name"), name),
  product ? field(t("category"), category) : field(t("color"), color),
  product ? field(t("standard"), unit) : field(t("icon"), symbol),
  el("label", { class: "check" }, hidden, t("hide")), submit(t("save")))];
}
