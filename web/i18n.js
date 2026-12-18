import locales from "./locales.js";

export const languages = Object.entries(locales).map(([code, locale]) => [code, locale.name]);
export const units = ["pc", "pack", "kg", "g", "l", "ml"];
export let lang;
export let theme;
let numbers;

export const t = key => locales[lang].messages[key] || locales.en.messages[key] || key;
export const formatAmount = amount => numbers.format(amount);
export const quantity = item => formatAmount(item.amount) + " " + t(item.unit);

export function preferences(language, appearance) {
  lang = Object.hasOwn(locales, language) ? language : "en";
  theme = appearance;
  numbers = new Intl.NumberFormat(lang, { useGrouping: false, numberingSystem: "latn" });
  document.documentElement.lang = lang;
  document.documentElement.dataset.theme = theme;
  localStorage.setItem("grocio.language", lang);
  localStorage.setItem("grocio.appearance", theme);
}
const browserLanguage = () => (navigator.languages?.length ? navigator.languages : [navigator.language])
  .map(code => code?.split("-")[0].toLowerCase()).find(code => Object.hasOwn(locales, code));
preferences(localStorage.getItem("grocio.language") || browserLanguage(), localStorage.getItem("grocio.appearance") || "system");

// Pre-index all translations once for language switches and multilingual search.
const catalog = new Map();
for (const [code, locale] of Object.entries(locales)) {
  for (const [id, name] of Object.entries(locale.catalog)) {
    if (!catalog.has(id)) catalog.set(id, {});
    catalog.get(id)[code] = name;
  }
}

function translations(entry) {
  if (entry.builtin) return catalog.get(entry.builtin);
  // Cached snapshots and grocio/1 import previews may still contain inline names.
  if (entry.de) {
    const names = catalog.get(entry.id);
    if (names?.en === entry.name && names.de === entry.de) return names;
    return { en: entry.name, de: entry.de };
  }
}

export function label(entry) {
  if (!entry) return "";
  const names = translations(entry);
  return names?.[lang] || names?.en || entry.name;
}

export function normalize(text) {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

export function searchTerms(entry) {
  const names = translations(entry);
  return names ? Object.values(names).map(normalize) : [normalize(entry.name)];
}
