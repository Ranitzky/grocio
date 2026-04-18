export type QuantityUnit = "Stk" | "kg" | "g" | "l" | "ml" | "Packung";

export type ThemeMode = "light" | "dark";

export type IconName =
  | "apple"
  | "banana"
  | "lemon"
  | "strawberry"
  | "grapes"
  | "orange"
  | "broccoli"
  | "carrot"
  | "cucumber"
  | "tomato"
  | "pepper"
  | "lettuce"
  | "potato"
  | "onion"
  | "mushroom"
  | "milk"
  | "egg"
  | "bowl"
  | "cheese"
  | "butter"
  | "bread"
  | "croissant"
  | "pasta"
  | "rice"
  | "pantry-jar"
  | "olive-oil"
  | "coffee"
  | "paper-roll"
  | "soap"
  | "bubbles"
  | "trash-bag"
  | "beef"
  | "ham"
  | "fish"
  | "drumstick"
  | "pizza"
  | "hamburger"
  | "cookie"
  | "candy"
  | "glass-water"
  | "shopping-basket"
  | "chef-hat"
  | "beer"
  | "wine"
  | "sun"
  | "moon"
  | "settings"
  | "pencil"
  | "plus"
  | "arrow-up"
  | "arrow-down"
  | "search"
  | "check"
  | "close";

export type Category = {
  id: string;
  label: string;
  icon: IconName;
  accent: string;
  surface: string;
  surfaceDark: string;
};

export type Product = {
  id: string;
  name: string;
  categoryId: string;
  icon: IconName;
  defaultUnit?: QuantityUnit;
};

export type ShoppingItem = {
  productId: string;
  name: string;
  categoryId: string;
  icon: IconName;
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

export type CatalogState = {
  categories: Category[];
  products: Product[];
  categoryOrder: string[];
};
