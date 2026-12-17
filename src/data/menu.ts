import type {
  BookingConfirmation,
  CategoryId,
  Dish,
  DishId,
} from "../types/bistro";

export const SIGNATURE_DISH_ID = "pear" satisfies DishId;

// Prices are in kopiyky. Names, pairings and model annotations live in the dictionaries.
export const MENU = {
  cortado: {
    id: "cortado",
    category: "coffee",
    portion: { amount: 120, unit: "ml" },
    kcal: 62,
    preparationMinutes: 5,
    priceKopiyky: 12_500,
    allergens: ["milk"],
  },
  oysterMushrooms: {
    id: "oysterMushrooms",
    category: "mains",
    portion: { amount: 310, unit: "g" },
    kcal: 395,
    preparationMinutes: 22,
    priceKopiyky: 38_500,
    allergens: ["milk", "celery"],
  },
  pear: {
    id: "pear",
    category: "desserts",
    portion: { amount: 190, unit: "g" },
    kcal: 316,
    preparationMinutes: 35,
    priceKopiyky: 24_500,
    allergens: ["milk", "hazelnut"],
  },
} as const satisfies { [Id in DishId]: Dish & { id: Id } };

export const DISHES: readonly Dish[] = Object.values(MENU);
export const CATEGORIES: readonly CategoryId[] = [...new Set(DISHES.map((dish) => dish.category))];

export function getDishes(category: CategoryId | "all" = "all"): readonly Dish[] {
  return category === "all" ? DISHES : DISHES.filter((dish) => dish.category === category);
}

export function isDishId(value: unknown): value is DishId {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(MENU, value);
}

export type PreorderQuote = Pick<BookingConfirmation, "preorder" | "totalKopiyky"> & {
  preparationMinutes: number;
};

// Reprice every line from the current menu. An empty order is valid for a table-only visit.
export function quotePreorder(items: unknown): PreorderQuote | null {
  if (!Array.isArray(items)) return null;

  const quantities = new Map<DishId, number>();
  for (const item of items) {
    if (item === null || typeof item !== "object" || Array.isArray(item)) return null;
    const { dishId, quantity } = item;
    if (!isDishId(dishId) || !Number.isSafeInteger(quantity) || quantity < 1) return null;
    quantities.set(dishId, (quantities.get(dishId) ?? 0) + quantity);
  }

  const preorder: BookingConfirmation["preorder"][number][] = [];
  let totalKopiyky = 0;
  let preparationMinutes = 0;

  for (const [dishId, quantity] of quantities) {
    const dish = MENU[dishId];
    totalKopiyky += dish.priceKopiyky * quantity;
    if (!Number.isSafeInteger(totalKopiyky)) return null;
    preorder.push({ dishId, quantity, unitPriceKopiyky: dish.priceKopiyky });
    // The kitchen prepares the dishes in parallel for one arrival time.
    preparationMinutes = Math.max(preparationMinutes, dish.preparationMinutes);
  }
  return { preorder, totalKopiyky, preparationMinutes };
}
