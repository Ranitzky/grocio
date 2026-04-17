import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { categories } from "./data/catalog";
import GrocioLogo from "./GrocioLogo";
import {
  createQuantityDraft,
  findCategory,
  itemsByCategory,
  loadStoredTheme,
  loadStoredItems,
  quantityUnits,
  saveItems,
  saveTheme,
  searchProducts,
  toggleItem,
  upsertItem
} from "./lib/grocio";
import { AppIcon, categoryQuickPickIcon, CategoryChevronIcon } from "./lucide-icons";
import type { QuantityDraft, ThemeMode } from "./types";

function App() {
  const [theme, setTheme] = useState<ThemeMode>(loadStoredTheme);
  const [query, setQuery] = useState("");
  const [items, setItems] = useState(loadStoredItems);
  const [draft, setDraft] = useState<QuantityDraft | null>(null);
  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>({});
  const previousCompletion = useRef<Record<string, boolean>>({});

  const suggestions = useMemo(() => searchProducts(query), [query]);
  const groupedItems = useMemo(() => itemsByCategory(items), [items]);
  const hasQuery = query.trim().length > 0;

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    saveItems(items);
  }, [items]);

  useEffect(() => {
    const nextCompletion = Object.fromEntries(
      groupedItems.map(({ category, items: categoryItems }) => [
        category.id,
        categoryItems.every((item) => item.checked)
      ])
    );
    const priorCompletion = previousCompletion.current;

    previousCompletion.current = nextCompletion;

    setCollapsedCategories((current) => {
      const nextState = { ...current };
      let hasChanges = false;

      for (const [categoryId, isComplete] of Object.entries(nextCompletion)) {
        if (isComplete && !priorCompletion[categoryId] && !nextState[categoryId]) {
          nextState[categoryId] = true;
          hasChanges = true;
        }
      }

      return hasChanges ? nextState : current;
    });
  }, [groupedItems]);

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
            <div className="brand-lockup">
              <GrocioLogo />
              <span className="brand-wordmark">Grocio</span>
            </div>
            <button
              type="button"
              className="theme-switch"
              onClick={() => setTheme((current) => (current === "light" ? "dark" : "light"))}
              aria-label="Theme wechseln"
              aria-pressed={theme === "dark"}
            >
              <AppIcon name={theme === "light" ? "moon" : "sun"} strokeWidth={2.1} />
            </button>
          </div>

          <div className="quick-picks" aria-label="Kategorien">
            {quickPicks.map((category) => (
              <span key={category.id} className="quick-pick">
                <AppIcon
                  name={categoryQuickPickIcon[category.id] ?? category.icon}
                  className="quick-pick-icon"
                  strokeWidth={2.1}
                />
                {category.label}
              </span>
            ))}
          </div>
        </header>

        <section className="search-dock" aria-label="Artikel suchen und hinzufuegen">
          <label className="search-card" htmlFor="grocio-search">
            <span className="search-icon" aria-hidden="true">
              <AppIcon name="search" strokeWidth={2.1} />
            </span>
            <input
              id="grocio-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Was brauchst du?"
              autoComplete="off"
              aria-autocomplete="list"
              aria-controls="grocio-suggestions"
              aria-expanded={hasQuery}
            />
          </label>

          {hasQuery ? (
            <section id="grocio-suggestions" className="suggestions-panel" aria-label="Suchvorschlaege">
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
                        <span className="suggestion-icon" aria-hidden="true">
                          <AppIcon name={product.icon} strokeWidth={2.1} />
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
        </section>

        <section className="list-section">
          {groupedItems.map(({ category, items: categoryItems }) => {
            const openCount = categoryItems.filter((item) => !item.checked).length;
            const isCollapsed = collapsedCategories[category.id] ?? false;
            const statusLabel = openCount === 0 ? "alles erledigt" : `${openCount} offen`;

            return (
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
                <button
                  type="button"
                  className={`category-header ${isCollapsed ? "collapsed" : ""}`}
                  aria-expanded={!isCollapsed}
                  aria-controls={`category-items-${category.id}`}
                  aria-label={`Kategorie ${category.label} ${isCollapsed ? "aufklappen" : "zuklappen"}`}
                  onClick={() =>
                    setCollapsedCategories((current) => ({
                      ...current,
                      [category.id]: !(current[category.id] ?? false)
                    }))
                  }
                >
                  <span className="category-copy">
                    <span className="category-title">{category.label}</span>
                    <span className="category-status">{statusLabel}</span>
                  </span>
                  <span className="category-trailing">
                    <span className="category-icon" aria-hidden="true">
                      <AppIcon name={categoryQuickPickIcon[category.id] ?? category.icon} strokeWidth={2.1} />
                    </span>
                    <span className={`category-chevron ${isCollapsed ? "collapsed" : ""}`} aria-hidden="true">
                      <CategoryChevronIcon />
                    </span>
                  </span>
                </button>

                {!isCollapsed ? (
                  <div id={`category-items-${category.id}`} className="category-items">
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
                            {item.checked ? (
                              <AppIcon name="check" strokeWidth={2.5} />
                            ) : (
                              <AppIcon name={item.icon} className="item-icon" strokeWidth={2.1} />
                            )}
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
                ) : null}
              </article>
            );
          })}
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
                  <span className="dialog-title-icon" aria-hidden="true">
                    <AppIcon name={draft.product.icon} strokeWidth={2.1} />
                  </span>
                  {draft.product.name}
                </h2>
              </div>
              <button type="button" className="dialog-close" onClick={() => setDraft(null)}>
                <AppIcon name="close" strokeWidth={2.2} />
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
