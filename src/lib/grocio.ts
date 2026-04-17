import { categories, initialItems, products } from "../data/catalog";
import type { IconName, Product, QuantityDraft, QuantityUnit, ShoppingItem, ThemeMode } from "../types";

export const STORAGE_KEY = "grocio:list:v1";
export const THEME_STORAGE_KEY = "grocio:theme:v1";

export const quantityUnits: QuantityUnit[] = ["Stk", "kg", "g", "l", "ml", "Packung"];

type StoredShoppingItem = Partial<ShoppingItem> & {
  emoji?: string;
};

export function createSeedItems(): ShoppingItem[] {
  return initialItems.map((item) => ({ ...item }));
}

export function loadStoredItems(): ShoppingItem[] {
  if (typeof window === "undefined") {
    return createSeedItems();
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);

    if (!raw) {
      return createSeedItems();
    }

    const parsed = JSON.parse(raw) as StoredShoppingItem[];
    return Array.isArray(parsed) ? parsed.map(normalizeStoredItem) : createSeedItems();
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

function getFallbackIcon(categoryId: string): IconName {
  return findCategory(categoryId)?.icon ?? "pantry-jar";
}

function normalizeStoredItem(item: StoredShoppingItem): ShoppingItem {
  const matchingProduct = item.productId ? products.find((product) => product.id === item.productId) : undefined;
  const categoryId = item.categoryId ?? matchingProduct?.categoryId ?? "pantry";

  return {
    productId: item.productId ?? matchingProduct?.id ?? "unknown",
    name: item.name ?? matchingProduct?.name ?? "Artikel",
    categoryId,
    icon: item.icon ?? matchingProduct?.icon ?? getFallbackIcon(categoryId),
    amount: typeof item.amount === "number" ? item.amount : 1,
    unit: quantityUnits.includes(item.unit as QuantityUnit) ? (item.unit as QuantityUnit) : matchingProduct?.defaultUnit ?? "Stk",
    checked: Boolean(item.checked),
    createdAt: item.createdAt ?? new Date(0).toISOString(),
    updatedAt: item.updatedAt ?? item.createdAt ?? new Date(0).toISOString()
  };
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

export function findCategory(categoryId: string) {
  return categories.find((category) => category.id === categoryId);
}

export function searchProducts(query: string): Product[] {
  const normalized = query.trim().toLocaleLowerCase("de-DE");

  if (!normalized) {
    return [];
  }

  return products
    .filter((product) => product.name.toLocaleLowerCase("de-DE").includes(normalized))
    .slice(0, 8);
}

export function createQuantityDraft(product: Product): QuantityDraft {
  return {
    product,
    amount: 1,
    unit: product.defaultUnit ?? "Stk"
  };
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

export function itemsByCategory(items: ShoppingItem[]) {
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
