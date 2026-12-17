const messages = {
  en: ["English", "Englisch"], de: ["German", "Deutsch"],
  settings: ["Settings", "Einstellungen"], close: ["Close", "Schließen"], back: ["Back", "Zurück"],
  language: ["Language", "Sprache"], theme: ["Appearance", "Farbschema"], system: ["System", "System"],
  light: ["Light", "Hell"], dark: ["Dark", "Dunkel"], save: ["Save", "Speichern"],
  setup: ["Set up your household", "Haushalt einrichten"],
  setupInfo: ["Protect your shared list with a password, or continue without one. You can change this later in Settings.", "Schütze eure gemeinsame Liste mit einem Passwort oder nutze sie ohne Passwort. Das lässt sich später in den Einstellungen ändern."],
  skipPassword: ["Continue without password", "Ohne Passwort nutzen"],
  login: ["Welcome back", "Willkommen zurück"], access: ["Open your shared shopping list.", "Öffne eure gemeinsame Einkaufsliste."],
  start: ["Create my list", "Liste erstellen"], signIn: ["Sign in", "Anmelden"],
  recover: ["Reset password", "Passwort zurücksetzen"], forgot: ["Forgot your password?", "Passwort vergessen?"],
  key: ["Recovery key", "Wiederherstellungsschlüssel"],
  recoverInfo: ["Run docker compose exec grocio /grocio recover on the host. The key expires after ten minutes.", "Führe docker compose exec grocio /grocio recover auf dem Host aus. Der Schlüssel gilt zehn Minuten."],
  password: ["Password", "Passwort"], current: ["Current password", "Bisheriges Passwort"],
  newPassword: ["New password", "Neues Passwort"], confirm: ["Confirm password", "Passwort bestätigen"],
  mismatch: ["The passwords do not match.", "Die Passwörter stimmen nicht überein."],
  length: ["Use at least 12 characters.", "Mindestens 12 Zeichen verwenden."],
  credentials: ["Check your password or recovery key.", "Prüfe dein Passwort oder den Wiederherstellungsschlüssel."],
  setPassword: ["Set password", "Passwort festlegen"], passwordSet: ["Password set. Sign in again.", "Passwort festgelegt. Bitte anmelden."],
  change: ["Change password", "Passwort ändern"], changed: ["Password updated. Sign in again.", "Passwort geändert. Bitte erneut anmelden."],
  removePassword: ["Remove password", "Passwort entfernen"],
  removePasswordInfo: ["Anyone who can reach this address will be able to open and edit the list without signing in.", "Alle, die diese Adresse erreichen, können die Liste ohne Anmeldung öffnen und bearbeiten."],
  passwordRemoved: ["Password removed", "Passwort entfernt"],
  unprotected: ["No password is set.", "Es ist kein Passwort festgelegt."],
  logout: ["Sign out", "Abmelden"], clear: ["Clear local data", "Lokale Daten löschen"],
  cleared: ["Local data cleared", "Lokale Daten gelöscht"],
  discard: ["Unsent changes will be lost on this browser. Continue?", "Nicht gesendete Änderungen in diesem Browser gehen verloren. Fortfahren?"],
  configured: ["Already set up. Reload to continue.", "Bereits eingerichtet. Zum Fortfahren neu laden."],
  rate: ["Too many attempts. Try again in a minute.", "Zu viele Versuche. Bitte in einer Minute erneut versuchen."],
  https: ["Open Grocio over HTTPS to continue.", "Bitte öffne Grocio über HTTPS."],
  proxy: ["Sign in through the configured proxy.", "Über den eingerichteten Proxy anmelden."],
  storage: ["Cannot save on this device. Check browser storage.", "Speichern fehlgeschlagen. Prüfe den Browserspeicher."],
  failure: ["Something went wrong. Please try again.", "Etwas ist schiefgegangen. Bitte erneut versuchen."],
  offline: ["Offline", "Offline"], ready: ["Offline ready", "Offline bereit"], synced: ["Synced", "Synchronisiert"],
  pending: ["Waiting to sync", "Abgleich ausstehend"], retry: ["Retry", "Erneut versuchen"],
  onlineOnly: ["Connect to the server to continue.", "Bitte stelle eine Verbindung zum Server her."],
  conflict: ["The list changed. Review it again.", "Die Liste wurde geändert. Bitte erneut prüfen."],
  list: ["Shopping list", "Einkaufsliste"], open: ["open", "offen"],
  empty: ["Your list is empty", "Deine Liste ist leer"],
  hint: ["Search for a product or type your own item below.", "Suche unten nach einem Produkt oder gib einen eigenen Artikel ein."],
  search: ["What do you need?", "Was brauchst du?"], add: ["Add", "Hinzufügen"],
  other: ["Other", "Sonstiges"], suggestions: ["Suggestions", "Vorschläge"], quick: ["Quick add", "Schnell hinzufügen"],
  done: ["Checked off", "Abgehakt"], remove: ["Remove", "Entfernen"], undo: ["Undo", "Rückgängig"],
  edit: ["Edit item", "Artikel bearbeiten"], amount: ["Quantity", "Menge"], unit: ["Unit", "Einheit"],
  invalidAmount: ["Enter a positive quantity. Use whole pieces and packs.", "Gib eine positive Menge ein. Stück und Packung nur ganzzahlig."],
  pc: ["pc", "Stk."], pack: ["pack", "Packung"], kg: ["kg","kg"], g: ["g","g"], l: ["l","l"], ml: ["ml","ml"],
  review: ["Review changes", "Änderungen klären"], remaining: ["How much is still needed?", "Wie viel ist noch offen?"],
  local: ["Your change", "Deine Änderung"], server: ["Shared list", "Gemeinsame Liste"], nothing: ["Nothing left", "Nichts mehr"],
  keepServer: ["Keep shared list", "Gemeinsamen Stand behalten"], apply: ["Apply", "Übernehmen"],
  catalog: ["Catalog", "Katalog"], categories: ["Categories", "Kategorien"], products: ["Products", "Produkte"],
  category: ["Category", "Kategorie"], product: ["Product", "Produkt"], standard: ["Default unit", "Standardeinheit"],
  newProduct: ["New product", "Neues Produkt"], newCategory: ["New category", "Neue Kategorie"],
  saveProduct: ["Save to catalog", "Im Katalog speichern"], name: ["Name", "Name"], hidden: ["Hidden", "Ausgeblendet"],
  hide: ["Hide from suggestions", "In Vorschlägen ausblenden"], up: ["Move up", "Nach oben"], down: ["Move down", "Nach unten"],
  color: ["Color", "Farbe"], icon: ["Icon", "Symbol"], filter: ["Find a product", "Produkt suchen"],
  sage: ["Sage","Salbei"], peach: ["Peach","Pfirsich"], sky: ["Sky","Himmelblau"], honey: ["Honey","Honig"],
  lilac: ["Lilac","Flieder"], teal: ["Teal","Türkis"], leaf: ["Leaf","Blatt"], apple: ["Apple","Apfel"],
  milk: ["Milk","Milch"], bread: ["Bread","Brot"], jar: ["Jar","Glas"], home: ["House","Haus"], basket: ["Basket","Korb"],
  household: ["Household", "Haushalt"], data: ["Data", "Daten"], export: ["Export JSON", "JSON exportieren"],
  import: ["Import JSON", "JSON importieren"], mode: ["Import mode", "Importmodus"],
  replace: ["Replace", "Ersetzen"], merge: ["Merge", "Zusammenführen"], preview: ["Preview", "Vorschau"],
  invalid: ["Invalid data. Check the values or the Grocio file.", "Ungültige Daten. Prüfe die Werte oder die Grocio-Datei."],
  choose: ["Choose a match", "Zuordnung wählen"], separate: ["Keep separate", "Getrennt behalten"],
  keep: ["Keep current details", "Bisherige Angaben behalten"], importNow: ["Confirm import", "Import bestätigen"],
  backup: ["Download current backup", "Aktuellen Stand herunterladen"], imported: ["Import complete", "Import abgeschlossen"],
  overwrite: ["The file will replace the shared list and catalog.", "Die Datei ersetzt die gemeinsame Liste und den Katalog."],
  mergeInfo: ["The file determines quantities and order. Other entries are kept.", "Die Datei bestimmt Mengen und Reihenfolge. Sonstige Einträge bleiben erhalten."],
  unsent: ["Only synced data is included. Export anyway?", "Nur abgeglichene Daten sind enthalten. Trotzdem exportieren?"],
  syncFirst: ["Sync pending changes first.", "Gleiche zuerst ausstehende Änderungen ab."],
  before: ["Current", "Aktuell"], after: ["After import", "Nach Import"], items: ["Items", "Artikel"],
  saved: ["Saved", "Gespeichert"], showList: ["View list", "Liste anzeigen"], added: ["Added", "Hinzugefügt"],
};

export let lang = localStorage.getItem("grocio.language") || "en";
export let theme = localStorage.getItem("grocio.appearance") || "system";
export const t = key => messages[key]?.[lang === "de" ? 1 : 0] || key;
export const label = entry => lang === "de" && entry?.de || entry?.name || "";
export const quantity = item => new Intl.NumberFormat(lang, { useGrouping: false }).format(item.amount) + " " + t(item.unit);
export const units = ["pc", "pack", "kg", "g", "l", "ml"];

export function preferences(language, appearance) {
  lang = language;
  theme = appearance;
  document.documentElement.lang = lang;
  document.documentElement.dataset.theme = theme;
  localStorage.setItem("grocio.language", lang);
  localStorage.setItem("grocio.appearance", theme);
}
preferences(lang, theme);
