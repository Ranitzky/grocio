import { t } from "./i18n.js";

export const $ = id => document.getElementById(id);

export function el(tag, attrs, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else if (value !== false && value != null) node.setAttribute(key, value === true ? "" : value);
  }
  node.append(...children.flat().filter(c => c != null && c !== false));
  return node;
}

const shapes = {
  settings: "M10 3h4l.6 2.2 2 1.2 2.3-.6 2 3.5-1.6 1.7v2l1.6 1.7-2 3.5-2.3-.6-2 1.2L14 21h-4l-.6-2.2-2-1.2-2.3.6-2-3.5L4.7 13v-2L3.1 9.3l2-3.5 2.3.6 2-1.2z M15.2 12a3.2 3.2 0 1 1-6.4 0 3.2 3.2 0 1 1 6.4 0",
  back: "M15 5l-7 7 7 7", next: "M9 5l7 7-7 7", down: "M5 9l7 7 7-7", up: "M5 15l7-7 7 7",
  close: "M6 6l12 12M6 18L18 6", check: "M4 13l5 5L20 6", add: "M12 5v14M5 12h14",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6",
  cloud: "M6 18a5 5 0 0 1-.7-10A7 7 0 0 1 18 9a4.5 4.5 0 0 1 0 9M9 15l2 2 4-5",
  leaf: "M20 3C18 6 5 3 4 13c-1 9 18 12 16-10ZM3 21l12-12M10 14v-4",
  apple: "M12 8C1 2 2 21 9 21l3-1 3 1c7 0 8-19-3-13ZM12 8l-1-5m2 2q2-4 5-2-1 4-5 2",
  milk: "M8 3h8v4l3 5v9H5v-9l3-5ZM8 7h8m0 0-3 5v9m-8-9h8",
  bread: "M6 20v-9C-2 2 26 2 18 11v9ZM9 13h.1m3-4h.1m3 6h.1",
  jar: "M6 3h12v4H6zM8 7l-3 4v8q0 2 2 2h10q2 0 2-2v-8l-3-4M5 12h14M5 17h14",
  home: "M3 11l9-8 9 8M5 10v11h14V10M10 21v-7h4v7",
  basket: "M3 10h18l-2 10H5zM7 10l4-7m6 7-4-7M10 14v2m4-2v2",
  export: "M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5", import: "M12 15V3m-5 5 5-5 5 5M4 16v5h16v-5",
  change: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 5v2",
  unlock: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 7.5-2M12 15v2",
  logout: "M10 4H4v16h6m-1-8h12l-4-4m0 8 4-4",
  edit: "M4 20l5-1L21 7l-4-4L5 15zM14 6l4 4",
  undo: "M9 4L3 10l6 6M3 10h10q7 0 7 9",
};
export function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(svg.namespaceURI, "path");
  path.setAttribute("d", shapes[name] || shapes.basket);
  svg.append(path);
  return svg;
}

export const button = (text, action, cls = "", ...more) => el("button", {
  type: "button", class: cls, onclick: () => attempt(action),
}, text, ...more);
export const tool = (name, action, title = t(name)) => el("button", {
  type: "button", class: "tool", "aria-label": title, onclick: () => attempt(action),
}, icon(name));
export const field = (title, input) => el("label", { class: "field" }, title, input);
export function select(options, current, onChange) {
  return el("select", { onchange: event => onChange?.(event.target.value) },
    options.map(value => {
      const [id, text] = Array.isArray(value) ? value : [value, t(value)];
      return el("option", { value: id, selected: id === current }, text);
    }));
}
export function form(action, ...children) {
  const node = el("form", { onsubmit: async event => {
    event.preventDefault();
    const submit = event.submitter;
    if (submit) submit.disabled = true;
    try { await attempt(action); }
    finally { if (submit) submit.disabled = false; }
  } }, children);
  return node;
}
export const submit = title => el("button", { class: "primary", type: "submit" }, title);

const dialog = $("panel");
let screens = [];
export function show(render, replace = false) {
  if (replace) screens.pop();
  screens.push(render);
  refreshPanel();
}
export function refreshPanel() {
  const render = screens.at(-1);
  if (!render) return;
  const [title, ...content] = render();
  dialog.replaceChildren(el("header", { class: "sheet-head" },
    screens.length > 1 ? tool("back", back) : null, el("h2", { id: "panel-title" }, title), tool("close", close)),
    el("div", { class: "sheet-content" }, ...content, el("p", { id: "error", role: "alert" })));
  if (!dialog.open) dialog.showModal();
  dialog.querySelector("[autofocus]")?.focus();
}
export function close() { screens = []; dialog.close(); }
export function back() {
  screens.pop();
  if (screens.length) refreshPanel();
  else close();
}
dialog.addEventListener("cancel", e => { e.preventDefault(); back(); });
dialog.addEventListener("click", e => {
  if (e.target === dialog) {
    const rect = dialog.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) close();
  }
});
const TOAST_FADE = 300;
let toastTimer;
let fadeTimer;
export function clearToast() {
  clearTimeout(toastTimer);
  clearTimeout(fadeTimer);
  const box = $("toast");
  box.classList.remove("fading");
  box.replaceChildren();
}
export function hideToast() {
  clearTimeout(toastTimer);
  const box = $("toast");
  if (!box.childNodes.length || box.classList.contains("fading")) return;
  box.classList.add("fading");
  clearTimeout(fadeTimer);
  fadeTimer = setTimeout(clearToast, TOAST_FADE);
}
export function toast(text, action, duration = 3000) {
  const box = $("toast");
  clearTimeout(toastTimer);
  clearTimeout(fadeTimer);
  box.classList.remove("fading");
  box.replaceChildren(text, ...(action ? [action] : []));
  if (duration > 0) toastTimer = setTimeout(hideToast, Math.max(0, duration - TOAST_FADE));
}
export function report(error) {
  const message = error.status >= 500 ? t("failure") : error instanceof TypeError ? t("onlineOnly") : t(error.message);
  if (dialog.open) $("error").textContent = message;
  else if (!$("auth").hidden && $("auth-error")) $("auth-error").textContent = message;
  else toast(message);
}
export async function attempt(fn) {
  if ($("error")) $("error").textContent = "";
  try { await fn(); } catch (error) { report(error); }
}
