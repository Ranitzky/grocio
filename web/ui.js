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
  fish: "M7 12c2.5-5.5 9.5-6.5 14 0-4.5 6.5-11.5 5.5-14 0ZM7 12 3 8v8l4-4M15 8.5a5 5 0 0 0 0 7M17.5 11h.1",
  fridge: "M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM5 10h14M8.5 6v1.5M8.5 13v3.5",
  snowflake: "M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5M4.5 10.5 7.7 9.5 7 6.2M19.5 13.5 16.3 14.5 17 17.8M4.5 13.5 7.7 14.5 7 17.8M19.5 10.5 16.3 9.5 17 6.2",
  jar: "M6 3h12v4H6zM8 7l-3 4v8q0 2 2 2h10q2 0 2-2v-8l-3-4M5 12h14M5 17h14",
  chili: "M17 9.5C17.5 16 11.5 21 4 19.5 8.8 15 11 11.5 13 7c1.3-1.3 4.5 0 4 2.5ZM12.5 8.5l2.3 1.2 2 1.8M16 6.8C17 4.5 18.5 3.5 20.5 3.5",
  whisk: "M4 18.2 8.8 13.4l1.8 1.8-4.8 4.8a1.3 1.3 0 0 1-1.8-1.8ZM9.7 14.3C8.5 9.2 14 2.2 19.8 4.2c2 5.8-5 11.3-10.1 10.1ZM9.7 14.3 19.8 4.2",
  bowl: "M3 11h18a9 8.2 0 0 1-18 0ZM8 20.4h8M6 11a3 2.8 0 0 1 5.2-1.4 3 2.8 0 0 1 5.3 1.4M15.2 10.5 19.5 4.5",
  cookie: "M12 3a9 9 0 1 0 9 9 3.6 3.6 0 0 1-5.2-3.8A3.6 3.6 0 0 1 12 3ZM8.5 8.5h.1M7.5 14h.1M12 12h.1M11.5 16.5h.1M15.5 14.5h.1",
  mug: "M4 9h12v7a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4ZM16 11h2a2.5 2.5 0 0 1 0 5h-2M8 6c0-1.5 1.5-1.5 1.5-3M12 6c0-1.5 1.5-1.5 1.5-3",
  bottle: "M9.5 3h5v2.5h-5ZM10 5.5V8l-3 3.5V19a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-7.5L14 8V5.5M7 13.5h10M7 17.5h10",
  broom: "M20.5 3.5 12.5 11.5M10 9l5 5M10.5 9.5C7 10.5 4.8 12.2 3 14.5l6.5 6.5c2.3-1.8 4-4 5-7.5M5.2 16.7l3-3M7.3 18.8l3-3",
  soap: "M6 10h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2ZM7.5 7.5h4V10h-4ZM9.5 7.5V4.5M6.5 4.5h8.5l2 1.5M18.5 8.5c1.2 1.6 1.8 2.4 1.8 3.2a1.8 1.8 0 0 1-3.6 0c0-.8.6-1.6 1.8-3.2Z",
  medkit: "M5 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2ZM8.5 7V5a1.5 1.5 0 0 1 1.5-1.5h4A1.5 1.5 0 0 1 15.5 5v2M12 10.5v6M9 13.5h6",
  pacifier: "M10 9.5C9 7 9.5 3.5 12 3.5s3 3.5 2 6M5 10.5a2 2 0 0 1 2-1h10a2 2 0 0 1 2 1c.5 1.5-.5 3.5-2.5 3.5h-9c-2 0-3-2-2.5-3.5ZM12 14a3.5 3.5 0 1 0 0 7 3.5 3.5 0 1 0 0-7",
  paw: "M12 12.5c-2.5 0-5 2.5-5 5 0 1.8 1.5 2.8 3 2.5 1.3-.3 2.7-.3 4 0 1.5.3 3-.7 3-2.5 0-2.5-2.5-5-5-5ZM5.2 9a1.6 2 0 1 0 0 4 1.6 2 0 1 0 0-4M9.2 4.5a1.6 2 0 1 0 0 4 1.6 2 0 1 0 0-4M14.8 4.5a1.6 2 0 1 0 0 4 1.6 2 0 1 0 0-4M18.8 9a1.6 2 0 1 0 0 4 1.6 2 0 1 0 0-4",
  home: "M3 11l9-8 9 8M5 10v11h14V10M10 21v-7h4v7",
  basket: "M3 10h18l-2 10H5zM7 10l4-7m6 7-4-7M10 14v2m4-2v2",
  export: "M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5", import: "M12 15V3m-5 5 5-5 5 5M4 16v5h16v-5",
  change: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 5v2",
  unlock: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 7.5-2M12 15v2",
  logout: "M10 4H4v16h6m-1-8h12l-4-4m0 8 4-4",
  edit: "M4 20l5-1L21 7l-4-4L5 15zM14 6l4 4",
  undo: "M9 4L3 10l6 6M3 10h10q7 0 7 9",
};
export const categoryIcons = [
  "basket", "leaf", "apple", "milk", "bread", "fish", "fridge", "snowflake",
  "jar", "chili", "whisk", "bowl", "cookie", "mug", "bottle",
  "broom", "soap", "medkit", "pacifier", "paw", "home",
];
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
let activeAnims = [];
let sheetFill, backButton, titleNode, closeButton, sheetBody;
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
function stopAnimations() {
  for (const anim of activeAnims) anim.cancel();
  activeAnims = [];
  delete dialog.dataset.state;
  delete dialog.dataset.animating;
  dialog.removeAttribute("aria-hidden");
  dialog.inert = false;
}
function animateSettings(opening) {
  stopAnimations();
  if (reducedMotion() || !dialog.animate) {
    if (!opening) dialog.close();
    return;
  }
  const scrollTop = dialog.scrollTop;
  if (!opening) {
    dialog.close();
    dialog.dataset.state = "closing";
    dialog.setAttribute("aria-hidden", "true");
    dialog.inert = true;
    dialog.show();
    dialog.scrollTop = scrollTop;
  }
  const d = dialog.getBoundingClientRect();
  const c = closeButton.getBoundingClientRect();
  const cx = c.left - d.left + c.width / 2;
  const cy = c.top - d.top + c.height / 2;
  const radius = Math.ceil(Math.hypot(Math.max(cx, d.width - cx), Math.max(cy, d.height - cy)));
  const minScale = 22 / 160;
  const maxScale = radius / 160;
  const paper = getComputedStyle(dialog).backgroundColor;
  const soft = getComputedStyle(closeButton).backgroundColor;
  sheetFill.style.left = cx + "px";
  sheetFill.style.top = (cy + dialog.scrollTop) + "px";
  dialog.dataset.animating = "1";
  const circleEase = "cubic-bezier(.4, 0, .2, 1)";
  const iconEase = "cubic-bezier(.32, .72, 0, 1)";
  const [closeSvg, gearSvg] = closeButton.querySelectorAll("svg");
  if (opening) {
    activeAnims = [
      sheetFill.animate([
        { transform: `scale(${minScale})` },
        { transform: `scale(${maxScale})` },
      ], { duration: 360, easing: circleEase }),
      closeButton.animate([{ backgroundColor: paper }, { backgroundColor: soft }], { duration: 240, easing: "ease-out" }),
      gearSvg.animate([
        { opacity: 1, transform: "rotate(0deg) scale(1)" },
        { opacity: 0, transform: "rotate(90deg) scale(.55)" },
      ], { duration: 220, easing: iconEase }),
      closeSvg.animate([
        { opacity: 0, transform: "rotate(-90deg) scale(.55)" },
        { opacity: 1, transform: "rotate(0deg) scale(1)" },
      ], { duration: 260, easing: "cubic-bezier(.22, 1, .36, 1)" }),
      ...[titleNode, sheetBody].map(node => node.animate([
        { opacity: 0, transform: "translate3d(0, 10px, 0)" },
        { opacity: 1, transform: "translate3d(0, 0, 0)" },
      ], { duration: 270, delay: 90, easing: "cubic-bezier(.22, 1, .36, 1)", fill: "backwards" })),
    ];
    activeAnims[0].onfinish = stopAnimations;
  } else {
    activeAnims = [
      sheetFill.animate([
        { transform: `scale(${maxScale})` },
        { transform: `scale(${minScale})` },
      ], { duration: 320, easing: circleEase, fill: "forwards" }),
      closeButton.animate([{ backgroundColor: soft }, { backgroundColor: paper }], { duration: 260, easing: "ease-in-out", fill: "forwards" }),
      closeSvg.animate([
        { opacity: 1, transform: "rotate(0deg) scale(1)" },
        { opacity: 0, transform: "rotate(-90deg) scale(.55)" },
      ], { duration: 220, easing: iconEase, fill: "forwards" }),
      gearSvg.animate([
        { opacity: 0, transform: "rotate(90deg) scale(.55)" },
        { opacity: 1, transform: "rotate(0deg) scale(1)" },
      ], { duration: 260, easing: iconEase, fill: "forwards" }),
      ...[backButton, titleNode, sheetBody].map(node => node.animate([
        { opacity: 1, transform: "translate3d(0, 0, 0)" },
        { opacity: 0, transform: "translate3d(0, 8px, 0)" },
      ], { duration: 150, easing: "ease-out", fill: "forwards" })),
    ];
    activeAnims[0].onfinish = () => {
      stopAnimations();
      dialog.close();
    };
  }
}
export function show(render, replace = false, sheet = "") {
  const wasClosing = dialog.dataset.state === "closing";
  if (wasClosing) {
    stopAnimations();
    if (dialog.open) dialog.close();
  }
  if (replace) screens.pop();
  if (!screens.length) {
    if (sheet) dialog.dataset.sheet = sheet;
    else delete dialog.dataset.sheet;
  }
  screens.push(render);
  refreshPanel();
  dialog.scrollTop = 0;
}
export function refreshPanel() {
  const render = screens.at(-1);
  if (!render) return;
  const [title, ...content] = render();
  if (!sheetBody) {
    sheetFill = el("div", { class: "sheet-fill", "aria-hidden": "true" });
    backButton = tool("back", back);
    titleNode = el("h2", { id: "panel-title" });
    closeButton = el("button", {
      type: "button", class: "tool sheet-close", "aria-label": t("close"), onclick: () => attempt(close),
    }, icon("close"), icon("settings"));
    sheetBody = el("div", { class: "sheet-content" });
    dialog.replaceChildren(sheetFill, el("header", { class: "sheet-head" }, backButton, titleNode, closeButton), sheetBody);
  }
  backButton.hidden = screens.length <= 1;
  backButton.setAttribute("aria-label", t("back"));
  titleNode.textContent = title;
  closeButton.setAttribute("aria-label", t("close"));
  sheetBody.replaceChildren(...content, el("p", { id: "error", role: "alert" }));
  const opening = !dialog.open;
  if (opening) {
    dialog.showModal();
    if (dialog.dataset.sheet === "settings") animateSettings(true);
  }
  dialog.querySelector("[autofocus]")?.focus();
}
export function close(immediate = false) {
  screens = [];
  if (!dialog.open) return;
  if (immediate || dialog.dataset.sheet !== "settings") {
    stopAnimations();
    dialog.close();
    return;
  }
  if (dialog.dataset.state === "closing") return;
  animateSettings(false);
}
export function back() {
  screens.pop();
  if (screens.length) {
    refreshPanel();
    dialog.scrollTop = 0;
  } else close();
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
