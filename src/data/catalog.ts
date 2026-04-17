import type { Category, Product, QuantityUnit, ShoppingItem } from "../types";

export const categories: Category[] = [
  {
    id: "vegetables",
    label: "Gemuese",
    icon: "broccoli",
    accent: "#4c9b63",
    surface: "linear-gradient(135deg, rgba(104, 178, 117, 0.30), rgba(222, 245, 213, 0.95))",
    surfaceDark: "linear-gradient(135deg, rgba(58, 115, 74, 0.75), rgba(30, 58, 42, 0.95))"
  },
  {
    id: "fruit",
    label: "Obst",
    icon: "banana",
    accent: "#d69d2d",
    surface: "linear-gradient(135deg, rgba(249, 217, 120, 0.30), rgba(255, 243, 207, 0.95))",
    surfaceDark: "linear-gradient(135deg, rgba(150, 107, 31, 0.72), rgba(66, 51, 14, 0.96))"
  },
  {
    id: "dairy",
    label: "Milchprodukte",
    icon: "milk",
    accent: "#6aa7d7",
    surface: "linear-gradient(135deg, rgba(155, 206, 245, 0.30), rgba(226, 243, 255, 0.96))",
    surfaceDark: "linear-gradient(135deg, rgba(58, 94, 126, 0.80), rgba(28, 42, 56, 0.96))"
  },
  {
    id: "bakery",
    label: "Backwaren",
    icon: "bread",
    accent: "#c68954",
    surface: "linear-gradient(135deg, rgba(230, 186, 141, 0.32), rgba(252, 238, 223, 0.96))",
    surfaceDark: "linear-gradient(135deg, rgba(133, 86, 46, 0.72), rgba(55, 33, 17, 0.96))"
  },
  {
    id: "pantry",
    label: "Vorrat",
    icon: "pantry-jar",
    accent: "#8a7cf6",
    surface: "linear-gradient(135deg, rgba(180, 171, 253, 0.26), rgba(236, 233, 255, 0.96))",
    surfaceDark: "linear-gradient(135deg, rgba(83, 71, 149, 0.76), rgba(34, 28, 62, 0.96))"
  },
  {
    id: "household",
    label: "Haushalt",
    icon: "paper-roll",
    accent: "#7c8a97",
    surface: "linear-gradient(135deg, rgba(216, 223, 230, 0.45), rgba(248, 250, 252, 0.96))",
    surfaceDark: "linear-gradient(135deg, rgba(87, 95, 107, 0.78), rgba(42, 47, 57, 0.96))"
  }
];

const stk = "Stk" as QuantityUnit;
const packung = "Packung" as QuantityUnit;

export const products: Product[] = [
  { id: "apfel", name: "Apfel", categoryId: "fruit", icon: "apple", defaultUnit: stk },
  { id: "banane", name: "Banane", categoryId: "fruit", icon: "banana", defaultUnit: stk },
  { id: "zitrone", name: "Zitrone", categoryId: "fruit", icon: "lemon", defaultUnit: stk },
  { id: "erdbeeren", name: "Erdbeeren", categoryId: "fruit", icon: "strawberry", defaultUnit: packung },
  { id: "trauben", name: "Trauben", categoryId: "fruit", icon: "grapes", defaultUnit: packung },
  { id: "orange", name: "Orange", categoryId: "fruit", icon: "orange", defaultUnit: stk },
  { id: "brokkoli", name: "Brokkoli", categoryId: "vegetables", icon: "broccoli", defaultUnit: stk },
  { id: "karotte", name: "Karotte", categoryId: "vegetables", icon: "carrot", defaultUnit: stk },
  { id: "gurke", name: "Gurke", categoryId: "vegetables", icon: "cucumber", defaultUnit: stk },
  { id: "tomate", name: "Tomate", categoryId: "vegetables", icon: "tomato", defaultUnit: stk },
  { id: "paprika", name: "Paprika", categoryId: "vegetables", icon: "pepper", defaultUnit: stk },
  { id: "salat", name: "Salat", categoryId: "vegetables", icon: "lettuce", defaultUnit: stk },
  { id: "kartoffel", name: "Kartoffel", categoryId: "vegetables", icon: "potato", defaultUnit: "kg" },
  { id: "zwiebel", name: "Zwiebel", categoryId: "vegetables", icon: "onion", defaultUnit: "kg" },
  { id: "champignons", name: "Champignons", categoryId: "vegetables", icon: "mushroom", defaultUnit: packung },
  { id: "milch", name: "Milch", categoryId: "dairy", icon: "milk", defaultUnit: "l" },
  { id: "eier", name: "Eier", categoryId: "dairy", icon: "egg", defaultUnit: stk },
  { id: "joghurt", name: "Joghurt", categoryId: "dairy", icon: "bowl", defaultUnit: packung },
  { id: "kaese", name: "Kaese", categoryId: "dairy", icon: "cheese", defaultUnit: packung },
  { id: "butter", name: "Butter", categoryId: "dairy", icon: "butter", defaultUnit: packung },
  { id: "quark", name: "Quark", categoryId: "dairy", icon: "bowl", defaultUnit: packung },
  { id: "brot", name: "Brot", categoryId: "bakery", icon: "bread", defaultUnit: stk },
  { id: "broetchen", name: "Broetchen", categoryId: "bakery", icon: "croissant", defaultUnit: stk },
  { id: "toast", name: "Toast", categoryId: "bakery", icon: "bread", defaultUnit: packung },
  { id: "croissant", name: "Croissant", categoryId: "bakery", icon: "croissant", defaultUnit: stk },
  { id: "nudeln", name: "Nudeln", categoryId: "pantry", icon: "pasta", defaultUnit: packung },
  { id: "reis", name: "Reis", categoryId: "pantry", icon: "rice", defaultUnit: "kg" },
  { id: "passata", name: "Passata", categoryId: "pantry", icon: "tomato", defaultUnit: packung },
  { id: "olivenoel", name: "Olivenoel", categoryId: "pantry", icon: "olive-oil", defaultUnit: "l" },
  { id: "kaffee", name: "Kaffee", categoryId: "pantry", icon: "coffee", defaultUnit: packung },
  { id: "muesli", name: "Muesli", categoryId: "pantry", icon: "bowl", defaultUnit: packung },
  { id: "toilettenpapier", name: "Toilettenpapier", categoryId: "household", icon: "paper-roll", defaultUnit: packung },
  { id: "kuechenrolle", name: "Kuechenrolle", categoryId: "household", icon: "paper-roll", defaultUnit: packung },
  { id: "spuelmittel", name: "Spuelmittel", categoryId: "household", icon: "soap", defaultUnit: packung },
  { id: "waschmittel", name: "Waschmittel", categoryId: "household", icon: "bubbles", defaultUnit: packung },
  { id: "muellbeutel", name: "Muellbeutel", categoryId: "household", icon: "trash-bag", defaultUnit: packung }
];

export const initialItems: ShoppingItem[] = [
  {
    productId: "brokkoli",
    name: "Brokkoli",
    categoryId: "vegetables",
    icon: "broccoli",
    amount: 1,
    unit: "Stk",
    checked: false,
    createdAt: "2026-04-16T08:00:00.000Z",
    updatedAt: "2026-04-16T08:00:00.000Z"
  },
  {
    productId: "karotte",
    name: "Karotte",
    categoryId: "vegetables",
    icon: "carrot",
    amount: 6,
    unit: "Stk",
    checked: false,
    createdAt: "2026-04-16T08:01:00.000Z",
    updatedAt: "2026-04-16T08:01:00.000Z"
  },
  {
    productId: "milch",
    name: "Milch",
    categoryId: "dairy",
    icon: "milk",
    amount: 2,
    unit: "l",
    checked: false,
    createdAt: "2026-04-16T08:02:00.000Z",
    updatedAt: "2026-04-16T08:02:00.000Z"
  },
  {
    productId: "eier",
    name: "Eier",
    categoryId: "dairy",
    icon: "egg",
    amount: 10,
    unit: "Stk",
    checked: false,
    createdAt: "2026-04-16T08:03:00.000Z",
    updatedAt: "2026-04-16T08:03:00.000Z"
  },
  {
    productId: "banane",
    name: "Banane",
    categoryId: "fruit",
    icon: "banana",
    amount: 6,
    unit: "Stk",
    checked: false,
    createdAt: "2026-04-16T08:04:00.000Z",
    updatedAt: "2026-04-16T08:04:00.000Z"
  },
  {
    productId: "toilettenpapier",
    name: "Toilettenpapier",
    categoryId: "household",
    icon: "paper-roll",
    amount: 1,
    unit: "Packung",
    checked: true,
    createdAt: "2026-04-16T08:05:00.000Z",
    updatedAt: "2026-04-16T08:05:00.000Z"
  }
];
