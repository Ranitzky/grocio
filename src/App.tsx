import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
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

function GrocioLogo() {
  return (
    <svg
      className="grocio-logo"
      viewBox="0 0 256 256"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="grocioGradient" x1="40" y1="32" x2="216" y2="224" gradientUnits="userSpaceOnUse">
          <stop stopColor="#9fcb8a" />
          <stop offset="1" stopColor="#7FBF6A" />
        </linearGradient>
        <filter
          id="grocioShadow"
          x="24"
          y="28"
          width="208"
          height="200"
          filterUnits="userSpaceOnUse"
          colorInterpolationFilters="sRGB"
        >
          <feDropShadow dx="0" dy="8" stdDeviation="10" floodOpacity="0.16" />
        </filter>
      </defs>
      <rect x="16" y="16" width="224" height="224" rx="56" fill="#F6FBF4" />
      <g filter="url(#grocioShadow)">
        <path
          d="M64 92C64 83.1634 71.1634 76 80 76H176C184.837 76 192 83.1634 192 92V176C192 189.255 181.255 200 168 200H88C74.7452 200 64 189.255 64 176V92Z"
          fill="url(#grocioGradient)"
        />
        <path
          d="M92 92V80C92 60.1177 108.118 44 128 44C147.882 44 164 60.1177 164 80V92"
          stroke="#5A9E4C"
          strokeWidth="12"
          strokeLinecap="round"
        />
      </g>
      <path
        d="M96 142L120 166L160 126"
        stroke="white"
        strokeWidth="16"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CategoryChevronIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path
        d="M5 8L10 13L15 8"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function App() {
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [query, setQuery] = useState("");
  const [items, setItems] = useState(loadStoredItems);
  const [draft, setDraft] = useState<QuantityDraft | null>(null);
  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>({});
  const previousCompletion = useRef<Record<string, boolean>>({});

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
                    <span>{statusLabel}</span>
                  </span>
                  <span className="category-trailing">
                    <span className="category-emoji" aria-hidden="true">
                      {category.emoji}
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
