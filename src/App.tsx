import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { categories } from "./data/catalog";
import {
  createQuantityDraft,
  findCategory,
  itemsByCategory,
  loadStoredItems,
  quantityUnits,
  saveItems,
  searchProducts,
  toggleItem,
  upsertItem
} from "./lib/grocio";
import type { QuantityDraft, ThemeMode } from "./types";

function App() {
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [query, setQuery] = useState("");
  const [items, setItems] = useState(loadStoredItems);
  const [draft, setDraft] = useState<QuantityDraft | null>(null);

  const suggestions = useMemo(() => searchProducts(query), [query]);
  const groupedItems = useMemo(() => itemsByCategory(items), [items]);
  const openItemsCount = items.filter((item) => !item.checked).length;

  useEffect(() => {
    const preferredDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    setTheme(preferredDark ? "dark" : "light");
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    saveItems(items);
  }, [items]);

  const quickPicks = useMemo(() => categories.slice(0, 4), []);

  function handleAddItem() {
    if (!draft) {
      return;
    }

    setItems((currentItems) => upsertItem(currentItems, draft));
    setDraft(null);
    setQuery("");
  }

  return (
    <div className="app-shell">
      <div className="backdrop backdrop-a" />
      <div className="backdrop backdrop-b" />
      <main className="phone-frame">
        <header className="hero-card">
          <div className="hero-topline">
            <div>
              <p className="brand">Grocio</p>
              <h1>Weekly Groceries</h1>
            </div>
            <button
              type="button"
              className="theme-switch"
              onClick={() => setTheme((current) => (current === "light" ? "dark" : "light"))}
              aria-label="Theme wechseln"
            >
              {theme === "light" ? "☾" : "☀"}
            </button>
          </div>

          <div className="hero-stats">
            <span>{openItemsCount} offen</span>
            <span>{groupedItems.length} Kategorien</span>
          </div>

          <label className="search-card" htmlFor="grocio-search">
            <span className="search-icon" aria-hidden="true">
              ⌕
            </span>
            <input
              id="grocio-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Was brauchst du?"
              autoComplete="off"
            />
          </label>

          <div className="quick-picks" aria-label="Kategorien">
            {quickPicks.map((category) => (
              <span key={category.id} className="quick-pick">
                <span aria-hidden="true">{category.emoji}</span>
                {category.label}
              </span>
            ))}
          </div>

          {query.trim() ? (
            <section className="suggestions-panel" aria-label="Suchvorschlaege">
              {suggestions.length > 0 ? (
                suggestions.map((product) => {
                  const category = findCategory(product.categoryId);

                  return (
                    <button
                      key={product.id}
                      type="button"
                      className="suggestion-item"
                      aria-label={`Vorschlag ${product.name} in ${category?.label ?? "Kategorie"}`}
                      onClick={() => setDraft(createQuantityDraft(product))}
                    >
                      <span className="suggestion-main">
                        <span className="suggestion-emoji" aria-hidden="true">
                          {product.emoji}
                        </span>
                        <span>
                          <strong>{product.name}</strong>
                          <small>{category?.label}</small>
                        </span>
                      </span>
                      <span className="suggestion-action">Menge</span>
                    </button>
                  );
                })
              ) : (
                <div className="empty-state">
                  <strong>Kein Treffer</strong>
                  <span>Grocio schlaegt in v1 nur Artikel aus dem Katalog vor.</span>
                </div>
              )}
            </section>
          ) : null}
        </header>

        <section className="list-section">
          {groupedItems.map(({ category, items: categoryItems }) => (
            <article
              key={category.id}
              className="category-card"
              aria-label={`Kategorie ${category.label}`}
              style={
                {
                  "--category-accent": category.accent,
                    "--category-surface": theme === "light" ? category.surface : category.surfaceDark
                  } as CSSProperties
              }
            >
              <div className="category-header">
                <div>
                  <p>{category.label}</p>
                  <span>{categoryItems.filter((item) => !item.checked).length} offen</span>
                </div>
                <span className="category-emoji" aria-hidden="true">
                  {category.emoji}
                </span>
              </div>

              <div className="category-items">
                {categoryItems.map((item) => (
                  <button
                    key={`${item.productId}:${item.createdAt}`}
                    type="button"
                    className={`item-card ${item.checked ? "checked" : ""}`}
                    onClick={() => setItems((currentItems) => toggleItem(currentItems, item.createdAt))}
                    aria-label={`${item.name} ${item.amount} ${item.unit}`}
                    aria-pressed={item.checked}
                  >
                    <span className="item-main">
                      <span className="item-check" aria-hidden="true">
                        {item.checked ? "✓" : item.emoji}
                      </span>
                      <span className="item-copy">
                        <strong>{item.name}</strong>
                        <small>
                          {item.amount} {item.unit}
                        </small>
                      </span>
                    </span>
                    <span className="item-toggle" aria-hidden="true">
                      {item.checked ? "Erledigt" : "Tippen zum Abhaken"}
                    </span>
                  </button>
                ))}
              </div>
            </article>
          ))}
        </section>
      </main>

      {draft ? (
        <div className="dialog-backdrop" role="presentation" onClick={() => setDraft(null)}>
          <section
            className="quantity-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="quantity-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="dialog-topline">
              <div>
                <p className="dialog-eyebrow">Artikel hinzufuegen</p>
                <h2 id="quantity-title">
                  {draft.product.emoji} {draft.product.name}
                </h2>
              </div>
              <button type="button" className="dialog-close" onClick={() => setDraft(null)}>
                ✕
              </button>
            </div>

            <div className="dialog-body">
              <div className="amount-stepper" aria-label="Menge auswaehlen">
                <button
                  type="button"
                  onClick={() =>
                    setDraft((current) =>
                      current
                        ? {
                            ...current,
                            amount: Math.max(1, current.amount - 1)
                          }
                        : current
                    )
                  }
                >
                  −
                </button>
                <strong>{draft.amount}</strong>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((current) =>
                      current
                        ? {
                            ...current,
                            amount: current.amount + 1
                          }
                        : current
                    )
                  }
                >
                  +
                </button>
              </div>

              <div className="unit-grid">
                {quantityUnits.map((unit) => (
                  <button
                    key={unit}
                    type="button"
                    className={draft.unit === unit ? "active" : ""}
                    onClick={() =>
                      setDraft((current) =>
                        current
                          ? {
                              ...current,
                              unit
                            }
                          : current
                      )
                    }
                  >
                    {unit}
                  </button>
                ))}
              </div>
            </div>

            <button type="button" className="confirm-button" onClick={handleAddItem}>
              Zur Liste hinzufuegen
            </button>
          </section>
        </div>
      ) : null}
    </div>
  );
}

export default App;
