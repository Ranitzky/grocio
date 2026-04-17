export type QuantityUnit = "Stk" | "kg" | "g" | "l" | "ml" | "Packung";

export type ThemeMode = "light" | "dark";

export type Category = {
  id: string;
  label: string;
  emoji: string;
  accent: string;
  surface: string;
  surfaceDark: string;
};

export type Product = {
  id: string;
  name: string;
  categoryId: string;
  emoji: string;
  defaultUnit?: QuantityUnit;
};

export type ShoppingItem = {
  productId: string;
  name: string;
  categoryId: string;
  emoji: string;
  amount: number;
  unit: QuantityUnit;
  checked: boolean;
  createdAt: string;
  updatedAt: string;
};

export type QuantityDraft = {
  product: Product;
  amount: number;
  unit: QuantityUnit;
};
