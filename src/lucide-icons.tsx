import type { LucideProps } from "lucide-react";
import {
  Apple,
  Banana,
  Bean,
  BottleWine,
  Carrot,
  Check,
  Cherry,
  ChevronDown,
  Citrus,
  Coffee,
  CookingPot,
  Croissant,
  Droplets,
  Egg,
  Grape,
  LeafyGreen,
  type LucideIcon,
  Milk,
  Moon,
  Package2,
  Salad,
  Scroll,
  Sandwich,
  Search,
  SoapDispenserDroplet,
  Sprout,
  Sun,
  Soup,
  Toilet,
  Trash2,
  Wheat,
  X
} from "lucide-react";
import type { IconName } from "./types";

type AppIconProps = Omit<LucideProps, "ref"> & {
  name: IconName;
};

const iconMap: Record<IconName, LucideIcon> = {
  apple: Apple,
  banana: Banana,
  lemon: Citrus,
  strawberry: Cherry,
  grapes: Grape,
  orange: Citrus,
  broccoli: Sprout,
  carrot: Carrot,
  cucumber: Salad,
  tomato: Cherry,
  pepper: Sprout,
  lettuce: LeafyGreen,
  potato: Bean,
  onion: Sprout,
  mushroom: Sprout,
  milk: Milk,
  egg: Egg,
  bowl: Soup,
  cheese: Package2,
  butter: Package2,
  bread: Sandwich,
  croissant: Croissant,
  pasta: CookingPot,
  rice: Wheat,
  "pantry-jar": Package2,
  "olive-oil": BottleWine,
  coffee: Coffee,
  "paper-roll": Scroll,
  soap: SoapDispenserDroplet,
  bubbles: Droplets,
  "trash-bag": Trash2,
  sun: Sun,
  moon: Moon,
  search: Search,
  check: Check,
  close: X
};

export function AppIcon({ name, strokeWidth = 2, ...props }: AppIconProps) {
  const Icon = iconMap[name];
  return <Icon strokeWidth={strokeWidth} {...props} />;
}

export function CategoryChevronIcon(props: Omit<LucideProps, "ref">) {
  return <ChevronDown strokeWidth={2.5} {...props} />;
}

export const categoryQuickPickIcon: Record<string, IconName> = {
  vegetables: "carrot",
  fruit: "apple",
  dairy: "milk",
  bakery: "croissant",
  pantry: "pantry-jar",
  household: "paper-roll"
};
