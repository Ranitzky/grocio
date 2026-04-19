import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { categories as defaultCategories, products as defaultProducts } from "./data/catalog";
import GrocioLogo from "./GrocioLogo";
import {
  addCategory,
  addProduct,
  createQuantityDraft,
  findCategory,
  findProductByName,
  getDefaultCategoryId,
  itemsByCategory,
  loadStoredCatalog,
  loadStoredItems,
  loadStoredTheme,
  predefinedCategoryColors,
  quantityUnits,
  reorderCategory,
  saveCatalog,
  saveItems,
  saveTheme,
  searchProducts,
  syncItemsWithProduct,
  toggleItem,
  updateCategory,
  updateProduct,
  upsertItem
} from "./lib/grocio";
import { AppIcon, CategoryChevronIcon, categoryQuickPickIcon, iconChoices } from "./lucide-icons";
import type { CatalogState, IconName, QuantityDraft, QuantityUnit, ThemeMode } from "./types";

type SearchCreateDraft = {
  name: string;
  categoryId: string;
  icon: IconName;
  amount: number;
  unit: QuantityUnit;
};

type CategoryFormState = {
  label: string;
  accent: string;
  icon: IconName;
};

type ProductFormState = {
  name: string;
  categoryId: string;
  icon: IconName;
  unit: QuantityUnit;
};

const defaultCategoryColor = predefinedCategoryColors[0];
const defaultCategoryIcon: IconName = "pantry-jar";
const iconLabelMap = new Map(iconChoices.map((choice) => [choice.name, choice.label]));

function getIconLabel(icon: IconName) {
  return iconLabelMap.get(icon) ?? icon;
}

function getCategoryIcon(categories: CatalogState["categories"], categoryId: string): IconName {
  return findCategory(categories, categoryId)?.icon ?? defaultCategoryIcon;
}

function maybeCarryCategoryIcon(
  categories: CatalogState["categories"],
  previousCategoryId: string,
  nextCategoryId: string,
  currentIcon: IconName
) {
  return currentIcon === getCategoryIcon(categories, previousCategoryId)
    ? getCategoryIcon(categories, nextCategoryId)
    : currentIcon;
}

function createCategoryFormState(): CategoryFormState {
  return {
    label: "",
    accent: defaultCategoryColor,
    icon: defaultCategoryIcon
  };
}

function createProductFormState(categories: CatalogState["categories"], categoryId?: string): ProductFormState {
  const resolvedCategoryId = categoryId ?? getDefaultCategoryId(categories);

  return {
    name: "",
    categoryId: resolvedCategoryId,
    icon: getCategoryIcon(categories, resolvedCategoryId),
    unit: "Stk"
  };
}

function createSearchCreateDraft(name: string, categories: CatalogState["categories"]): SearchCreateDraft {
  const categoryId = getDefaultCategoryId(categories);

  return {
    name,
    categoryId,
    icon: getCategoryIcon(categories, categoryId),
    amount: 1,
    unit: "Stk"
  };
}

type IconChoiceGridProps = {
  value: IconName;
  onChange: (icon: IconName) => void;
  labelPrefix: string;
};

function IconChoiceGrid({ value, onChange, labelPrefix }: IconChoiceGridProps) {
  const [query, setQuery] = useState("");
  const normalizedQuery = query.trim().toLocaleLowerCase("de-DE");
  const matchingChoices = useMemo(
    () =>
      normalizedQuery
        ? iconChoices
            .filter((choice) =>
              `${choice.label} ${choice.lucideName} ${choice.name}`.toLocaleLowerCase("de-DE").includes(normalizedQuery)
            )
            .slice(0, 12)
        : iconChoices.filter((choice) => choice.name === value),
    [normalizedQuery, value]
  );

  return (
    <div className="icon-choice-picker" role="group" aria-label={labelPrefix}>
      <input
        className="icon-search-input"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Icon suchen, z.B. Pizza oder Fisch"
        aria-label={`${labelPrefix} Suche`}
      />

      <div className="icon-choice-grid">
        {matchingChoices.map((choice) => (
          <button
            key={choice.name}
            type="button"
            className={`icon-choice-button ${value === choice.name ? "active" : ""}`}
            aria-label={`${labelPrefix}: ${choice.label}`}
            aria-pressed={value === choice.name}
            title={`${choice.label} (${choice.lucideName})`}
            onClick={() => onChange(choice.name)}
          >
            <AppIcon name={choice.name} strokeWidth={2.1} />
          </button>
        ))}
      </div>

      {!normalizedQuery ? (
        <small className="choice-caption">Suche nach Lucide-Namen wie `ham`, `pizza` oder `shopping`.</small>
      ) : null}

      {normalizedQuery && matchingChoices.length === 0 ? (
        <small className="choice-caption">Kein passendes Icon gefunden.</small>
      ) : null}
    </div>
  );
}

type ColorChoiceGridProps = {
  value: string;
  onChange: (color: string) => void;
  labelPrefix: string;
};

function ColorChoiceGrid({ value, onChange, labelPrefix }: ColorChoiceGridProps) {
  return (
    <div className="color-choice-grid" role="group" aria-label={labelPrefix}>
      {predefinedCategoryColors.map((color, index) => (
        <button
          key={color}
          type="button"
          className={`color-choice-button ${value === color ? "active" : ""}`}
          aria-label={`${labelPrefix}: Farbe ${index + 1}`}
          aria-pressed={value === color}
          style={{ "--swatch": color } as CSSProperties}
          onClick={() => onChange(color)}
        />
      ))}
    </div>
  );
}

function App() {
  const [theme, setTheme] = useState<ThemeMode>(loadStoredTheme);
  const [catalog, setCatalog] = useState<CatalogState>(loadStoredCatalog);
  const [query, setQuery] = useState("");
  const [items, setItems] = useState(() => loadStoredItems(catalog.products, catalog.categories));
  const [draft, setDraft] = useState<QuantityDraft | null>(null);
  const [searchCreateDraft, setSearchCreateDraft] = useState<SearchCreateDraft | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [categoryForm, setCategoryForm] = useState<CategoryFormState>(createCategoryFormState);
  const [productForm, setProductForm] = useState<ProductFormState>(() => createProductFormState(catalog.categories));
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>({});
  const previousCompletion = useRef<Record<string, boolean>>({});
  const categoryRefs = useRef<Record<string, HTMLElement | null>>({});

  const defaultCategoryIds = useMemo(() => new Set(defaultCategories.map((category) => category.id)), []);
  const defaultProductIds = useMemo(() => new Set(defaultProducts.map((product) => product.id)), []);
  const suggestions = useMemo(() => searchProducts(query, catalog.products), [catalog.products, query]);
  const groupedItems = useMemo(() => itemsByCategory(items, catalog.categories), [catalog.categories, items]);
  const quickPicks = useMemo(
    () =>
      groupedItems
        .filter(({ items: categoryItems }) => categoryItems.some((item) => !item.checked))
        .map(({ category }) => category),
    [groupedItems]
  );
  const customProducts = useMemo(
    () =>
      catalog.products
        .filter((product) => !defaultProductIds.has(product.id))
        .sort((left, right) => left.name.localeCompare(right.name, "de-DE")),
    [catalog.products, defaultProductIds]
  );
  const normalizedQuery = query.trim();
  const hasQuery = normalizedQuery.length > 0;
  const exactProductMatch = useMemo(
    () => findProductByName(catalog.products, normalizedQuery),
    [catalog.products, normalizedQuery]
  );
  const showCreateSuggestion = normalizedQuery.length >= 2 && !exactProductMatch;

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    saveCatalog(catalog);
  }, [catalog]);

  useEffect(() => {
    saveItems(items);
  }, [items]);

  useEffect(() => {
    const fallbackCategoryId = getDefaultCategoryId(catalog.categories);

    setProductForm((current) =>
      catalog.categories.some((category) => category.id === current.categoryId)
        ? current
        : createProductFormState(catalog.categories, fallbackCategoryId)
    );

    setSearchCreateDraft((current) =>
      !current || catalog.categories.some((category) => category.id === current.categoryId)
        ? current
        : createSearchCreateDraft(current.name, catalog.categories)
    );

    setEditingCategoryId((current) =>
      current && !catalog.categories.some((category) => category.id === current) ? null : current
    );
  }, [catalog.categories]);

  useEffect(() => {
    setEditingProductId((current) =>
      current && !catalog.products.some((product) => product.id === current) ? null : current
    );
  }, [catalog.products]);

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

  function handleAddItem() {
    if (!draft) {
      return;
    }

    setItems((currentItems) => upsertItem(currentItems, draft));
    setDraft(null);
    setQuery("");
  }

  function openCreateSuggestion() {
    if (!normalizedQuery) {
      return;
    }

    setSearchCreateDraft(createSearchCreateDraft(normalizedQuery, catalog.categories));
  }

  function handleCreateFromSearch() {
    if (!searchCreateDraft) {
      return;
    }

    const result = addProduct(catalog, {
      name: searchCreateDraft.name,
      categoryId: searchCreateDraft.categoryId,
      defaultUnit: searchCreateDraft.unit,
      icon: searchCreateDraft.icon
    });

    if (!result) {
      return;
    }

    setCatalog(result.catalog);
    setItems((currentItems) =>
      upsertItem(currentItems, {
        product: result.product,
        amount: searchCreateDraft.amount,
        unit: searchCreateDraft.unit
      })
    );
    setSearchCreateDraft(null);
    setQuery("");
  }

  function handleAddCategory() {
    const result = addCategory(catalog, categoryForm);

    if (!result) {
      return;
    }

    setCatalog(result.catalog);
    setProductForm(createProductFormState(result.catalog.categories, result.category.id));
    setCategoryForm(createCategoryFormState());
  }

  function handleAddProductFromSettings() {
    const result = addProduct(catalog, {
      name: productForm.name,
      categoryId: productForm.categoryId,
      defaultUnit: productForm.unit,
      icon: productForm.icon
    });

    if (!result) {
      return;
    }

    setCatalog(result.catalog);
    setProductForm(createProductFormState(result.catalog.categories, productForm.categoryId));
  }

  function handleCustomCategoryUpdate(categoryId: string, updates: { accent?: string; icon?: IconName }) {
    setCatalog((current) => updateCategory(current, categoryId, updates));
  }

  function handleCustomProductIconUpdate(productId: string, icon: IconName) {
    const nextCatalog = updateProduct(catalog, productId, { icon });
    const updatedProduct = nextCatalog.products.find((product) => product.id === productId);

    if (!updatedProduct) {
      return;
    }

    setCatalog(nextCatalog);
    setItems((currentItems) => syncItemsWithProduct(currentItems, updatedProduct));
  }

  function handleQuickPickClick(categoryId: string) {
    setCollapsedCategories((current) => ({
      ...current,
      [categoryId]: false
    }));

    requestAnimationFrame(() => {
      categoryRefs.current[categoryId]?.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    });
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
            <div className="hero-actions">
              <button
                type="button"
                className="theme-switch"
                onClick={() => setSettingsOpen(true)}
                aria-label="Einstellungen öffnen"
              >
                <AppIcon name="settings" strokeWidth={2.1} />
              </button>
            </div>
          </div>

          <div className="quick-picks" aria-label="Kategorien">
            {quickPicks.map((category) => (
              <button
                key={category.id}
                type="button"
                className="quick-pick"
                onClick={() => handleQuickPickClick(category.id)}
                aria-label={`Zur Kategorie ${category.label} springen`}
              >
                <AppIcon
                  name={categoryQuickPickIcon[category.id] ?? category.icon}
                  className="quick-pick-icon"
                  strokeWidth={2.1}
                />
                {category.label}
              </button>
            ))}
          </div>

          <p className="storage-banner" role="note">
            Deine Daten bleiben in diesem Browser auf diesem Gerät gespeichert.
          </p>
        </header>

        <section className="search-dock" aria-label="Artikel suchen und hinzufügen">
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
            <section id="grocio-suggestions" className="suggestions-panel" aria-label="Suchvorschläge">
              {suggestions.map((product) => {
                const category = findCategory(catalog.categories, product.categoryId);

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
              })}

              {showCreateSuggestion ? (
                <button
                  type="button"
                  className="suggestion-item suggestion-create"
                  onClick={openCreateSuggestion}
                  aria-label={`Eigenes Produkt ${normalizedQuery} anlegen`}
                >
                  <span className="suggestion-main">
                    <span className="suggestion-icon" aria-hidden="true">
                      <AppIcon name="plus" strokeWidth={2.1} />
                    </span>
                    <span>
                      <strong>{normalizedQuery}</strong>
                      <small>Als eigenes Produkt speichern</small>
                    </span>
                  </span>
                  <span className="suggestion-action">Neu</span>
                </button>
              ) : null}

              {!suggestions.length ? (
                <div className="empty-state">
                  <strong>{showCreateSuggestion ? "Noch nicht im Katalog" : "Kein Treffer"}</strong>
                  <span>
                    {showCreateSuggestion
                      ? "Du kannst den Artikel direkt anlegen und sofort zur Liste hinzufügen."
                      : "Versuche einen anderen Suchbegriff."}
                  </span>
                </div>
              ) : null}
            </section>
          ) : null}
        </section>

        <section className="list-section">
          {groupedItems.length === 0 ? (
            <div className="empty-state list-empty-state">
              <strong>Deine Liste ist noch leer</strong>
              <span>Suche oben nach einem Produkt oder lege direkt ein eigenes an.</span>
            </div>
          ) : null}

          {groupedItems.map(({ category, items: categoryItems }) => {
            const openCount = categoryItems.filter((item) => !item.checked).length;
            const isCollapsed = collapsedCategories[category.id] ?? false;
            const statusLabel = openCount === 0 ? "alles erledigt" : `${openCount} offen`;

            return (
              <article
                key={category.id}
                className="category-card"
                aria-label={`Kategorie ${category.label}`}
                ref={(node) => {
                  categoryRefs.current[category.id] = node;
                }}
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
                            <AppIcon name={item.icon} className="item-icon" strokeWidth={2.1} />
                          </span>
                          <span className="item-copy">
                            <strong>{item.name}</strong>
                            <small>
                              {item.amount} {item.unit}
                            </small>
                          </span>
                        </span>
                        <span className="item-toggle" aria-hidden="true">
                          {item.checked ? <AppIcon name="check" strokeWidth={2.5} /> : null}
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
                <p className="dialog-eyebrow">Artikel hinzufügen</p>
                <h2 id="quantity-title">
                  <span className="dialog-title-icon" aria-hidden="true">
                    <AppIcon name={draft.product.icon} strokeWidth={2.1} />
                  </span>
                  {draft.product.name}
                </h2>
              </div>
              <button
                type="button"
                className="dialog-close"
                aria-label="Dialog schließen"
                onClick={() => setDraft(null)}
              >
                <AppIcon name="close" strokeWidth={2.2} />
              </button>
            </div>

            <div className="dialog-body">
              <div className="amount-stepper" aria-label="Menge auswählen">
                <button
                  type="button"
                  aria-label="Menge verringern"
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
                  aria-label="Menge erhöhen"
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
              Zur Liste hinzufügen
            </button>
          </section>
        </div>
      ) : null}

      {searchCreateDraft ? (
        <div className="dialog-backdrop" role="presentation" onClick={() => setSearchCreateDraft(null)}>
          <section
            className="quantity-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="custom-product-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="dialog-topline">
              <div>
                <p className="dialog-eyebrow">Eigenes Produkt</p>
                <h2 id="custom-product-title">
                  <span className="dialog-title-icon" aria-hidden="true">
                    <AppIcon name={searchCreateDraft.icon} strokeWidth={2.1} />
                  </span>
                  Produkt anlegen
                </h2>
              </div>
              <button
                type="button"
                className="dialog-close"
                aria-label="Dialog schließen"
                onClick={() => setSearchCreateDraft(null)}
              >
                <AppIcon name="close" strokeWidth={2.2} />
              </button>
            </div>

            <div className="dialog-body dialog-form-grid">
              <label className="field-group">
                <span>Name</span>
                <input
                  value={searchCreateDraft.name}
                  onChange={(event) =>
                    setSearchCreateDraft((current) =>
                      current
                        ? {
                            ...current,
                            name: event.target.value
                          }
                        : current
                    )
                  }
                />
              </label>

              <label className="field-group">
                <span>Kategorie</span>
                <select
                  value={searchCreateDraft.categoryId}
                  onChange={(event) =>
                    setSearchCreateDraft((current) =>
                      current
                        ? {
                            ...current,
                            categoryId: event.target.value,
                            icon: maybeCarryCategoryIcon(
                              catalog.categories,
                              current.categoryId,
                              event.target.value,
                              current.icon
                            )
                          }
                        : current
                    )
                  }
                >
                  {catalog.categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.label}
                    </option>
                  ))}
                </select>
              </label>

              <div className="field-group">
                <span>Icon</span>
                <small className="choice-caption">Aktuell: {getIconLabel(searchCreateDraft.icon)}</small>
                <IconChoiceGrid
                  value={searchCreateDraft.icon}
                  onChange={(icon) =>
                    setSearchCreateDraft((current) =>
                      current
                        ? {
                            ...current,
                            icon
                          }
                        : current
                    )
                  }
                  labelPrefix="Produkt-Icon"
                />
              </div>

              <div className="amount-stepper" aria-label="Menge auswählen">
                <button
                  type="button"
                  aria-label="Menge verringern"
                  onClick={() =>
                    setSearchCreateDraft((current) =>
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
                <strong>{searchCreateDraft.amount}</strong>
                <button
                  type="button"
                  aria-label="Menge erhöhen"
                  onClick={() =>
                    setSearchCreateDraft((current) =>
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
                    className={searchCreateDraft.unit === unit ? "active" : ""}
                    onClick={() =>
                      setSearchCreateDraft((current) =>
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

            <button
              type="button"
              className="confirm-button"
              onClick={handleCreateFromSearch}
              disabled={!searchCreateDraft.name.trim()}
            >
              Produkt anlegen und hinzufügen
            </button>
          </section>
        </div>
      ) : null}

      {settingsOpen ? (
        <div className="dialog-backdrop" role="presentation" onClick={() => setSettingsOpen(false)}>
          <section
            className="settings-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="settings-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="dialog-topline">
              <div>
                <h2 id="settings-title">
                  <span className="dialog-title-icon" aria-hidden="true">
                    <AppIcon name="settings" strokeWidth={2.1} />
                  </span>
                  Einstellungen
                </h2>
              </div>
              <button
                type="button"
                className="dialog-close"
                aria-label="Dialog schließen"
                onClick={() => setSettingsOpen(false)}
              >
                <AppIcon name="close" strokeWidth={2.2} />
              </button>
            </div>

            <div className="settings-layout">
              <section className="settings-panel">
                <div className="settings-section-header">
                  <div>
                    <h3>Darstellung</h3>
                    <p>Wähle, ob Grocio im hellen oder dunklen Modus angezeigt wird.</p>
                  </div>
                </div>

                <button
                  type="button"
                  className="settings-theme-toggle"
                  onClick={() => setTheme((current) => (current === "light" ? "dark" : "light"))}
                  aria-label="Theme wechseln"
                  aria-pressed={theme === "dark"}
                >
                  <span className="settings-theme-copy">
                    <strong>{theme === "dark" ? "Dunkler Modus" : "Heller Modus"}</strong>
                    <small>{theme === "dark" ? "Zu hellem Modus wechseln" : "Zu dunklem Modus wechseln"}</small>
                  </span>
                  <span className="settings-theme-icon" aria-hidden="true">
                    <AppIcon name={theme === "light" ? "moon" : "sun"} strokeWidth={2.1} />
                  </span>
                </button>
              </section>

              <section className="settings-panel">
                <div className="settings-section-header">
                  <div>
                    <h3>Speicherung</h3>
                    <p>Grocio speichert Deine Daten nur lokal in diesem Browser.</p>
                  </div>
                </div>

                <p className="settings-note">
                  Wenn Du Browserdaten löschst oder einen anderen Browser oder ein anderes Gerät nutzt, beginnt die
                  Liste dort neu. Das Hosting auf einem Server sorgt nur dafür, dass die App erreichbar ist, nicht für
                  eine zentrale Datenspeicherung.
                </p>
              </section>

              <section className="settings-panel">
                <div className="settings-section-header">
                  <div>
                    <h3>Kategorien</h3>
                    <p>Lege eigene Kategorien an, wähle ein Icon, eine Farbe und sortiere die Reihenfolge.</p>
                  </div>
                </div>

                <div className="settings-form">
                  <label className="field-group">
                    <span>Kategoriename</span>
                    <input
                      value={categoryForm.label}
                      placeholder="Zum Beispiel Tiefkühlkost"
                      onChange={(event) =>
                        setCategoryForm((current) => ({
                          ...current,
                          label: event.target.value
                        }))
                      }
                    />
                  </label>

                  <div className="field-group">
                    <span>Icon</span>
                    <small className="choice-caption">Aktuell: {getIconLabel(categoryForm.icon)}</small>
                    <IconChoiceGrid
                      value={categoryForm.icon}
                      onChange={(icon) =>
                        setCategoryForm((current) => ({
                          ...current,
                          icon
                        }))
                      }
                      labelPrefix="Kategorie-Icon"
                    />
                  </div>

                  <div className="field-group">
                    <span>Farbe</span>
                    <small className="choice-caption">Aktuell: {categoryForm.accent}</small>
                    <ColorChoiceGrid
                      value={categoryForm.accent}
                      onChange={(color) =>
                        setCategoryForm((current) => ({
                          ...current,
                          accent: color
                        }))
                      }
                      labelPrefix="Kategorienfarbe"
                    />
                  </div>

                  <button
                    type="button"
                    className="secondary-button"
                    onClick={handleAddCategory}
                    disabled={!categoryForm.label.trim()}
                  >
                    Kategorie anlegen
                  </button>
                </div>

                <div className="settings-list">
                  {catalog.categories.map((category, index) => {
                    const isCustomCategory = !defaultCategoryIds.has(category.id);

                    return (
                      <div key={category.id} className="settings-stack">
                        <div className="settings-row">
                          <span className="category-swatch" style={{ "--swatch": category.accent } as CSSProperties} />
                          <span className="settings-product-icon" aria-hidden="true">
                            <AppIcon name={category.icon} strokeWidth={2.1} />
                          </span>
                          <div className="settings-row-copy">
                            <strong>{category.label}</strong>
                            <small>{isCustomCategory ? "Eigen" : "Standard"}</small>
                          </div>
                          <div className="settings-row-actions">
                            {isCustomCategory ? (
                              <button
                                type="button"
                                className={`icon-button ${editingCategoryId === category.id ? "active" : ""}`}
                                aria-label={`Kategorie ${category.label} bearbeiten`}
                                onClick={() =>
                                  setEditingCategoryId((current) => (current === category.id ? null : category.id))
                                }
                              >
                                <AppIcon name="pencil" strokeWidth={2.1} />
                              </button>
                            ) : null}
                            <button
                              type="button"
                              className="icon-button"
                              aria-label={`Kategorie ${category.label} nach oben`}
                              onClick={() => setCatalog((current) => reorderCategory(current, category.id, -1))}
                              disabled={index === 0}
                            >
                              <AppIcon name="arrow-up" strokeWidth={2.1} />
                            </button>
                            <button
                              type="button"
                              className="icon-button"
                              aria-label={`Kategorie ${category.label} nach unten`}
                              onClick={() => setCatalog((current) => reorderCategory(current, category.id, 1))}
                              disabled={index === catalog.categories.length - 1}
                            >
                              <AppIcon name="arrow-down" strokeWidth={2.1} />
                            </button>
                          </div>
                        </div>

                        {isCustomCategory && editingCategoryId === category.id ? (
                          <div className="settings-inline-editor">
                            <div className="field-group">
                              <span>Icon ändern</span>
                              <IconChoiceGrid
                                value={category.icon}
                                onChange={(icon) => handleCustomCategoryUpdate(category.id, { icon })}
                                labelPrefix={`Kategorie ${category.label} Icon`}
                              />
                            </div>

                            <div className="field-group">
                              <span>Farbe ändern</span>
                              <ColorChoiceGrid
                                value={category.accent}
                                onChange={(accent) => handleCustomCategoryUpdate(category.id, { accent })}
                                labelPrefix={`Kategorie ${category.label} Farbe`}
                              />
                            </div>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="settings-panel">
                <div className="settings-section-header">
                  <div>
                    <h3>Eigene Produkte</h3>
                    <p>Lege Produkte einmal an, wähle direkt ein Icon und ändere es später jederzeit.</p>
                  </div>
                </div>

                <div className="settings-form">
                  <label className="field-group">
                    <span>Produktname</span>
                    <input
                      value={productForm.name}
                      placeholder="Zum Beispiel Salami"
                      onChange={(event) =>
                        setProductForm((current) => ({
                          ...current,
                          name: event.target.value
                        }))
                      }
                    />
                  </label>

                  <label className="field-group">
                    <span>Kategorie</span>
                    <select
                      value={productForm.categoryId}
                      onChange={(event) =>
                        setProductForm((current) => ({
                          ...current,
                          categoryId: event.target.value,
                          icon: maybeCarryCategoryIcon(
                            catalog.categories,
                            current.categoryId,
                            event.target.value,
                            current.icon
                          )
                        }))
                      }
                    >
                      {catalog.categories.map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="field-group">
                    <span>Icon</span>
                    <small className="choice-caption">Aktuell: {getIconLabel(productForm.icon)}</small>
                    <IconChoiceGrid
                      value={productForm.icon}
                      onChange={(icon) =>
                        setProductForm((current) => ({
                          ...current,
                          icon
                        }))
                      }
                      labelPrefix="Produkt-Icon"
                    />
                  </div>

                  <label className="field-group">
                    <span>Standard-Einheit</span>
                    <select
                      value={productForm.unit}
                      onChange={(event) =>
                        setProductForm((current) => ({
                          ...current,
                          unit: event.target.value as QuantityUnit
                        }))
                      }
                    >
                      {quantityUnits.map((unit) => (
                        <option key={unit} value={unit}>
                          {unit}
                        </option>
                      ))}
                    </select>
                  </label>

                  <button
                    type="button"
                    className="secondary-button"
                    onClick={handleAddProductFromSettings}
                    disabled={!productForm.name.trim()}
                  >
                    Produkt anlegen
                  </button>
                </div>

                <div className="settings-note">
                  Bestehende Produktnamen werden nicht doppelt angelegt. Eigene Produkte behalten ihr eigenes Icon auch dann, wenn du später die Kategorie änderst.
                </div>

                <div className="settings-list">
                  {customProducts.length > 0 ? (
                    customProducts.map((product) => {
                      const category = findCategory(catalog.categories, product.categoryId);

                      return (
                        <div key={product.id} className="settings-stack">
                          <div className="settings-row">
                            <span className="settings-product-icon" aria-hidden="true">
                              <AppIcon name={product.icon} strokeWidth={2.1} />
                            </span>
                            <div className="settings-row-copy">
                              <strong>{product.name}</strong>
                              <small>
                                {category?.label ?? "Ohne Kategorie"} · {product.defaultUnit ?? "Stk"}
                              </small>
                            </div>
                            <div className="settings-row-actions">
                              <button
                                type="button"
                                className={`icon-button ${editingProductId === product.id ? "active" : ""}`}
                                aria-label={`Produkt ${product.name} bearbeiten`}
                                onClick={() =>
                                  setEditingProductId((current) => (current === product.id ? null : product.id))
                                }
                              >
                                <AppIcon name="pencil" strokeWidth={2.1} />
                              </button>
                            </div>
                          </div>

                          {editingProductId === product.id ? (
                            <div className="settings-inline-editor">
                              <div className="field-group">
                                <span>Icon ändern</span>
                                <IconChoiceGrid
                                  value={product.icon}
                                  onChange={(icon) => handleCustomProductIconUpdate(product.id, icon)}
                                  labelPrefix={`Produkt ${product.name} Icon`}
                                />
                              </div>
                            </div>
                          ) : null}
                        </div>
                      );
                    })
                  ) : (
                    <div className="empty-state empty-state-compact">
                      <strong>Noch keine eigenen Produkte</strong>
                      <span>Du kannst Produkte hier anlegen oder direkt aus der Suche heraus speichern.</span>
                    </div>
                  )}
                </div>
              </section>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}

export default App;
