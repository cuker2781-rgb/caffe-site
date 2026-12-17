export const LOCALES = ["uk", "en"] as const;
export type Locale = (typeof LOCALES)[number];

export type CategoryId = "coffee" | "mains" | "desserts";
export type AllergenId = "milk" | "hazelnut" | "celery";
export type PortionUnit = "g" | "ml";

// The scene, its accessible controls and the poster share these anchor names.
export const HOTSPOTS = {
  cortado: ["espresso", "foam", "honey"],
  oysterMushrooms: ["edges", "polenta", "jus"],
  pear: ["glaze", "cream", "praline"],
} as const;

export type DishId = keyof typeof HOTSPOTS;
export type HotspotId<D extends DishId> = (typeof HOTSPOTS)[D][number];

export interface Dish {
  readonly id: DishId;
  readonly category: CategoryId;
  readonly portion: { readonly amount: number; readonly unit: PortionUnit };
  readonly kcal: number;
  readonly preparationMinutes: number;
  readonly priceKopiyky: number;
  readonly allergens: readonly AllergenId[];
}

export interface DishCopy<D extends DishId> {
  name: string;
  description: string;
  alt: string;
  ingredients: string;
  pairing: string;
  hotspots: Record<HotspotId<D>, { title: string; description: string }>;
}

export type MenuCopy = { [D in DishId]: DishCopy<D> };

export type ZoneId = "window" | "hearth" | "alcove";
export type TableId = "01" | "02" | "03" | "04" | "05";
export type TableStatus = "available" | "reserved" | "selected";

export interface DiningTable {
  readonly id: TableId;
  readonly zone: ZoneId;
  readonly capacity: number;
  readonly shape: "round" | "square" | "rectangle";
}

// Calendar values use the bistro's local clock. Validate dates at the API boundary.
export type VisitDate = `${number}-${number}-${number}`;
type Digit = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
type Hour = `${0 | 1}${Digit}` | `2${0 | 1 | 2 | 3}`;
export type VisitTime = `${Hour}:${0 | 1 | 2 | 3 | 4 | 5}${Digit}`;

export interface VisitSlot {
  date: VisitDate;
  time: VisitTime;
}

export interface HallSnapshot {
  status: "open" | "closed";
  availableTables: number;
  updatedAt: string;
}

// Selection belongs to the current guest, never to the shared availability record.
export interface Availability extends VisitSlot {
  reservedTableIds: readonly TableId[];
}

export interface PreorderItem {
  dishId: DishId;
  quantity: number;
}

export interface BookingDraft {
  date: VisitDate | null;
  time: VisitTime | null;
  guests: number;
  zone: ZoneId | "all";
  tableId: TableId | null;
  guestName: string;
  wishes: string;
  includePreorder: boolean;
  preorder: readonly PreorderItem[];
}

// Send an empty list when the guest opts out. Only the server sets prices.
export interface BookingRequest extends VisitSlot {
  requestId: string;
  guests: number;
  tableId: TableId;
  guestName: string;
  wishes?: string;
  preorder: readonly PreorderItem[];
}

export interface BookingConfirmation extends VisitSlot {
  code: `#${string}`;
  guests: number;
  tableId: TableId;
  guestName: string;
  wishes?: string;
  preorder: readonly (PreorderItem & { unitPriceKopiyky: number })[];
  totalKopiyky: number;
}

export type BookingError =
  | "invalidDate" | "invalidTime" | "invalidGuests" | "missingTable"
  | "insufficientSeats" | "tableTaken" | "invalidName" | "longWishes"
  | "invalidPreorder" | "tooLate" | "network" | "server";

export type BookingResult =
  | { ok: true; booking: BookingConfirmation }
  | { ok: false; error: BookingError };
