import { categories as seedCategories, initialItems, products as seedProducts } from "../data/catalog";
import type {
  CatalogState,
  Category,
  IconName,
  Product,
  QuantityDraft,
  QuantityUnit,
  ShoppingItem,
  ThemeMode
} from "../types";

export const STORAGE_KEY = "grocio:list:v1";
export const THEME_STORAGE_KEY = "grocio:theme:v1";
export const CATALOG_STORAGE_KEY = "grocio:catalog:v1";

export const quantityUnits: QuantityUnit[] = ["Stk", "kg", "g", "l", "ml", "Packung"];
export const predefinedCategoryColors = [
  "#5c9d62",
  "#6aa7d7",
  "#8a7cf6",
  "#d85c63",
  "#f08c2e",
  "#f2c94c",
  "#2d9d7f",
  "#214ce5",
  "#b54be0",
  "#111827"
] as const;

const defaultCategoryOrder = seedCategories.map((category) => category.id);
const defaultCatalogState: CatalogState = {
  categories: seedCategories.map((category) => ({ ...category })),
  products: seedProducts.map((product) => ({ ...product })),
  categoryOrder: [...defaultCategoryOrder]
};

type StoredShoppingItem = Partial<ShoppingItem> & {
  emoji?: string;
};

type StoredCatalogState = Partial<CatalogState>;

export function createSeedCatalog(): CatalogState {
  return {
    categories: defaultCatalogState.categories.map((category) => ({ ...category })),
    products: defaultCatalogState.products.map((product) => ({ ...product })),
    categoryOrder: [...defaultCatalogState.categoryOrder]
  };
}

export function createSeedItems(): ShoppingItem[] {
  return initialItems.map((item) => ({ ...item }));
}

export function loadStoredCatalog(): CatalogState {
  if (typeof window === "undefined") {
    return createSeedCatalog();
  }

  try {
    const raw = window.localStorage.getItem(CATALOG_STORAGE_KEY);

    if (!raw) {
      return createSeedCatalog();
    }

    return normalizeCatalogState(JSON.parse(raw) as StoredCatalogState);
  } catch {
    return createSeedCatalog();
  }
}

export function saveCatalog(catalog: CatalogState): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(CATALOG_STORAGE_KEY, JSON.stringify(catalog));
  } catch {
    // Keep the catalog usable when persistence is unavailable.
  }
}

export function loadStoredItems(products: Product[], categories: Category[]): ShoppingItem[] {
  if (typeof window === "undefined") {
    return createSeedItems();
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);

    if (!raw) {
      return createSeedItems();
    }

    const parsed = JSON.parse(raw) as StoredShoppingItem[];
    return Array.isArray(parsed)
      ? parsed.map((item) => normalizeStoredItem(item, products, categories))
      : createSeedItems();
  } catch {
    return createSeedItems();
  }
}

export function saveItems(items: ShoppingItem[]): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Keep the list usable when persistence is unavailable.
  }
}

export function loadStoredTheme(): ThemeMode {
  if (typeof window === "undefined") {
    return "light";
  }

  try {
    const storedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);

    if (storedTheme === "light" || storedTheme === "dark") {
      return storedTheme;
    }
  } catch {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function saveTheme(theme: ThemeMode): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Keep theme switching usable when persistence is unavailable.
  }
}

export function getDefaultCategoryId(categories: Category[]): string {
  return categories.find((category) => category.id === "pantry")?.id ?? categories[0]?.id ?? "";
}

export function findCategory(categories: Category[], categoryId: string) {
  return categories.find((category) => category.id === categoryId);
}

export function findProductByName(products: Product[], query: string) {
  const normalized = normalizeLabel(query);

  return products.find((product) => normalizeLabel(product.name) === normalized);
}

export function searchProducts(query: string, products: Product[]): Product[] {
  const normalized = normalizeLabel(query);

  if (!normalized) {
    return [];
  }

  return [...products]
    .filter((product) => normalizeLabel(product.name).includes(normalized))
    .sort((left, right) => {
      const leftNormalized = normalizeLabel(left.name);
      const rightNormalized = normalizeLabel(right.name);
      const leftStarts = leftNormalized.startsWith(normalized);
      const rightStarts = rightNormalized.startsWith(normalized);

      if (leftStarts !== rightStarts) {
        return leftStarts ? -1 : 1;
      }

      return left.name.localeCompare(right.name, "de-DE");
    })
    .slice(0, 8);
}

export function createQuantityDraft(product: Product): QuantityDraft {
  return {
    product,
    amount: 1,
    unit: product.defaultUnit ?? "Stk"
  };
}

export function addCategory(catalog: CatalogState, input: { label: string; accent: string; icon: IconName }) {
  const trimmedLabel = input.label.trim();

  if (!trimmedLabel) {
    return null;
  }

  const safeAccent = isHexColor(input.accent) ? input.accent : predefinedCategoryColors[0];
  const category: Category = {
    id: createUniqueId(trimmedLabel, catalog.categories.map((entry) => entry.id), "category"),
    label: trimmedLabel,
    icon: input.icon,
    accent: safeAccent,
    ...createCategorySurfaces(safeAccent)
  };

  const nextOrder = [...catalog.categoryOrder, category.id];

  return {
    catalog: {
      categories: sortCategories([...catalog.categories, category], nextOrder),
      products: catalog.products,
      categoryOrder: nextOrder
    },
    category
  };
}

export function addProduct(
  catalog: CatalogState,
  input: { name: string; categoryId: string; defaultUnit: QuantityUnit; icon?: IconName }
) {
  const trimmedName = input.name.trim();
  const category = findCategory(catalog.categories, input.categoryId);

  if (!trimmedName || !category) {
    return null;
  }

  const existingProduct = findProductByName(catalog.products, trimmedName);

  if (existingProduct) {
    return {
      catalog,
      product: existingProduct,
      isNew: false
    };
  }

  const product: Product = {
    id: createUniqueId(trimmedName, catalog.products.map((entry) => entry.id), "product"),
    name: trimmedName,
    categoryId: category.id,
    icon: input.icon ?? category.icon,
    defaultUnit: input.defaultUnit
  };

  return {
    catalog: {
      ...catalog,
      products: [...catalog.products, product]
    },
    product,
    isNew: true
  };
}

export function reorderCategory(catalog: CatalogState, categoryId: string, direction: -1 | 1): CatalogState {
  const index = catalog.categoryOrder.indexOf(categoryId);

  if (index === -1) {
    return catalog;
  }

  const nextIndex = index + direction;

  if (nextIndex < 0 || nextIndex >= catalog.categoryOrder.length) {
    return catalog;
  }

  const nextOrder = [...catalog.categoryOrder];
  const [moved] = nextOrder.splice(index, 1);
  nextOrder.splice(nextIndex, 0, moved);

  return {
    ...catalog,
    categoryOrder: nextOrder,
    categories: sortCategories(catalog.categories, nextOrder)
  };
}

export function updateCategory(
  catalog: CatalogState,
  categoryId: string,
  updates: { accent?: string; icon?: IconName }
): CatalogState {
  return {
    ...catalog,
    categories: catalog.categories.map((category) => {
      if (category.id !== categoryId) {
        return category;
      }

      const accent = updates.accent && isHexColor(updates.accent) ? updates.accent : category.accent;

      return {
        ...category,
        icon: updates.icon ?? category.icon,
        accent,
        ...createCategorySurfaces(accent)
      };
    })
  };
}

export function updateProduct(catalog: CatalogState, productId: string, updates: { icon?: IconName }): CatalogState {
  return {
    ...catalog,
    products: catalog.products.map((product) =>
      product.id === productId
        ? {
            ...product,
            icon: updates.icon ?? product.icon
          }
        : product
    )
  };
}

export function syncItemsWithProduct(items: ShoppingItem[], product: Product): ShoppingItem[] {
  return items.map((item) =>
    item.productId === product.id
      ? {
          ...item,
          name: product.name,
          categoryId: product.categoryId,
          icon: product.icon
        }
      : item
  );
}

export function upsertItem(items: ShoppingItem[], draft: QuantityDraft): ShoppingItem[] {
  const timestamp = new Date().toISOString();
  const match = items.find((item) => item.productId === draft.product.id && item.unit === draft.unit);

  if (!match) {
    return [
      ...items,
      {
        productId: draft.product.id,
        name: draft.product.name,
        categoryId: draft.product.categoryId,
        icon: draft.product.icon,
        amount: draft.amount,
        unit: draft.unit,
        checked: false,
        createdAt: timestamp,
        updatedAt: timestamp
      }
    ];
  }

  return items.map((item) =>
    item === match
      ? {
          ...item,
          amount: item.amount + draft.amount,
          checked: false,
          updatedAt: timestamp
        }
      : item
  );
}

export function toggleItem(items: ShoppingItem[], createdAt: string): ShoppingItem[] {
  const timestamp = new Date().toISOString();

  return items.map((item) =>
    item.createdAt === createdAt
      ? {
          ...item,
          checked: !item.checked,
          updatedAt: timestamp
        }
      : item
  );
}

export function itemsByCategory(items: ShoppingItem[], categories: Category[]) {
  return categories
    .map((category) => ({
      category,
      items: items
        .filter((item) => item.categoryId === category.id)
        .sort((left, right) => {
          if (left.checked !== right.checked) {
            return Number(left.checked) - Number(right.checked);
          }

          return left.name.localeCompare(right.name, "de-DE");
        })
    }))
    .filter((group) => group.items.length > 0);
}

function normalizeCatalogState(value: StoredCatalogState): CatalogState {
  const fallback = createSeedCatalog();
  const categories = Array.isArray(value.categories)
    ? value.categories
        .map((category) => normalizeCategory(category))
        .filter((category): category is Category => category !== null)
    : fallback.categories;
  const categoryIds = new Set(categories.map((category) => category.id));
  const products = Array.isArray(value.products)
    ? value.products
        .map((product) => normalizeProduct(product))
        .filter((product): product is Product => product !== null && categoryIds.has(product.categoryId))
    : fallback.products;
  const categoryOrder = ensureCategoryOrder(
    categories,
    Array.isArray(value.categoryOrder) ? value.categoryOrder.filter(isString) : undefined
  );

  return {
    categories: sortCategories(categories, categoryOrder),
    products,
    categoryOrder
  };
}

function normalizeStoredItem(item: StoredShoppingItem, products: Product[], categories: Category[]): ShoppingItem {
  const matchingProduct = item.productId ? products.find((product) => product.id === item.productId) : undefined;
  const categoryId = item.categoryId ?? matchingProduct?.categoryId ?? getDefaultCategoryId(categories);

  return {
    productId: item.productId ?? matchingProduct?.id ?? "unknown",
    name: item.name ?? matchingProduct?.name ?? "Artikel",
    categoryId,
    icon: item.icon ?? matchingProduct?.icon ?? getFallbackIcon(categoryId, categories),
    amount: typeof item.amount === "number" ? item.amount : 1,
    unit: quantityUnits.includes(item.unit as QuantityUnit) ? (item.unit as QuantityUnit) : matchingProduct?.defaultUnit ?? "Stk",
    checked: Boolean(item.checked),
    createdAt: item.createdAt ?? new Date(0).toISOString(),
    updatedAt: item.updatedAt ?? item.createdAt ?? new Date(0).toISOString()
  };
}

function normalizeCategory(value: unknown): Category | null {
  if (!isRecord(value) || !isString(value.id) || !isString(value.label)) {
    return null;
  }

  const accent = isHexColor(value.accent) ? value.accent : predefinedCategoryColors[0];

  return {
    id: value.id,
    label: value.label,
    icon: isIconName(value.icon) ? value.icon : "pantry-jar",
    accent,
    surface: isString(value.surface) ? value.surface : createCategorySurfaces(accent).surface,
    surfaceDark: isString(value.surfaceDark) ? value.surfaceDark : createCategorySurfaces(accent).surfaceDark
  };
}

function normalizeProduct(value: unknown): Product | null {
  if (!isRecord(value) || !isString(value.id) || !isString(value.name) || !isString(value.categoryId)) {
    return null;
  }

  return {
    id: value.id,
    name: value.name,
    categoryId: value.categoryId,
    icon: isIconName(value.icon) ? value.icon : "pantry-jar",
    defaultUnit: quantityUnits.includes(value.defaultUnit as QuantityUnit) ? (value.defaultUnit as QuantityUnit) : "Stk"
  };
}

function ensureCategoryOrder(categories: Category[], storedOrder?: string[]) {
  const knownIds = new Set(categories.map((category) => category.id));
  const nextOrder = (storedOrder ?? []).filter((id, index, source) => knownIds.has(id) && source.indexOf(id) === index);

  for (const category of categories) {
    if (!nextOrder.includes(category.id)) {
      nextOrder.push(category.id);
    }
  }

  return nextOrder;
}

function sortCategories(categories: Category[], categoryOrder: string[]) {
  const rank = new Map(categoryOrder.map((categoryId, index) => [categoryId, index]));

  return [...categories].sort((left, right) => (rank.get(left.id) ?? Number.MAX_SAFE_INTEGER) - (rank.get(right.id) ?? Number.MAX_SAFE_INTEGER));
}

function getFallbackIcon(categoryId: string, categories: Category[]): IconName {
  return findCategory(categories, categoryId)?.icon ?? "pantry-jar";
}

function createCategorySurfaces(accent: string) {
  const { red, green, blue } = hexToRgb(accent);

  return {
    surface: `linear-gradient(135deg, rgba(${red}, ${green}, ${blue}, 0.28), rgba(255, 255, 255, 0.94))`,
    surfaceDark: `linear-gradient(135deg, rgba(${red}, ${green}, ${blue}, 0.52), rgba(27, 33, 40, 0.96))`
  };
}

function hexToRgb(hex: string) {
  const normalized = hex.replace("#", "");
  const expanded = normalized.length === 3 ? normalized.split("").map((part) => `${part}${part}`).join("") : normalized;
  const value = Number.parseInt(expanded, 16);

  return {
    red: (value >> 16) & 255,
    green: (value >> 8) & 255,
    blue: value & 255
  };
}

function createUniqueId(value: string, existingIds: string[], prefix: string) {
  const base = slugify(value) || prefix;
  let nextId = base;
  let counter = 2;

  while (existingIds.includes(nextId)) {
    nextId = `${base}-${counter}`;
    counter += 1;
  }

  return nextId;
}

function slugify(value: string) {
  return value
    .toLocaleLowerCase("de-DE")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function normalizeLabel(value: string) {
  return value.trim().toLocaleLowerCase("de-DE");
}

function isHexColor(value: unknown): value is string {
  return typeof value === "string" && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/iu.test(value);
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isIconName(value: unknown): value is IconName {
  return (
    typeof value === "string" &&
    [
      "apple",
      "banana",
      "lemon",
      "strawberry",
      "grapes",
      "orange",
      "broccoli",
      "carrot",
      "cucumber",
      "tomato",
      "pepper",
      "lettuce",
      "potato",
      "onion",
      "mushroom",
      "milk",
      "egg",
      "bowl",
      "cheese",
      "butter",
      "bread",
      "croissant",
      "pasta",
      "rice",
      "pantry-jar",
      "olive-oil",
      "coffee",
      "paper-roll",
      "soap",
      "bubbles",
      "trash-bag",
      "beef",
      "ham",
      "fish",
      "drumstick",
      "pizza",
      "hamburger",
      "cookie",
      "candy",
      "glass-water",
      "shopping-basket",
      "chef-hat",
      "beer",
      "wine",
      "sun",
      "moon",
      "settings",
      "pencil",
      "plus",
      "arrow-up",
      "arrow-down",
      "search",
      "check",
      "close"
    ].includes(value)
  );
}
