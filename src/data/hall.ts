import type {
  Availability,
  BookingConfirmation,
  DiningTable,
  HallSnapshot,
  TableId,
  TableStatus,
  VisitDate,
  VisitSlot,
  VisitTime,
  ZoneId,
} from "../types/bistro";

export const TABLES = {
  "01": { id: "01", zone: "window", capacity: 2, shape: "round" },
  "02": { id: "02", zone: "window", capacity: 4, shape: "square" },
  "03": { id: "03", zone: "hearth", capacity: 2, shape: "square" },
  "04": { id: "04", zone: "hearth", capacity: 4, shape: "round" },
  "05": { id: "05", zone: "alcove", capacity: 6, shape: "rectangle" },
} as const satisfies { [Id in TableId]: DiningTable & { id: Id } };

export const DINING_TABLES: readonly DiningTable[] = Object.values(TABLES);
export const ZONES: readonly ZoneId[] = [...new Set(DINING_TABLES.map((table) => table.zone))];
export const MAX_GUESTS = Math.max(...DINING_TABLES.map((table) => table.capacity));

export const SERVICE = {
  timeZone: "Europe/Kyiv",
  opens: "09:00",
  closes: "22:00",
  stepMinutes: 30,
  visitMinutes: 90,
} as const;

// Only these fields are needed to compute occupancy. Guest details stay private.
export type Reservation = Pick<BookingConfirmation, "date" | "time" | "tableId">;

export interface SlotOptions {
  guests?: number;
  zone?: ZoneId | "all";
  preparationMinutes?: number;
  now?: Date;
}

export function isTableId(value: unknown): value is TableId {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(TABLES, value);
}

export function isVisitDate(value: unknown): value is VisitDate {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

function minutes(time: VisitTime): number {
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
}

function clockTime(value: number): VisitTime {
  const hour = String(Math.floor(value / 60)).padStart(2, "0");
  const minute = String(value % 60).padStart(2, "0");
  return `${hour}:${minute}` as VisitTime;
}

const opening = minutes(SERVICE.opens);
const closing = minutes(SERVICE.closes);
const lastStart = closing - SERVICE.visitMinutes;

export const SERVICE_TIMES: readonly VisitTime[] = Array.from(
  { length: Math.floor((lastStart - opening) / SERVICE.stepMinutes) + 1 },
  (_, index) => clockTime(opening + index * SERVICE.stepMinutes),
);

export function isServiceTime(value: unknown): value is VisitTime {
  return SERVICE_TIMES.some((time) => time === value);
}

const localClock = new Intl.DateTimeFormat("en-GB", {
  timeZone: SERVICE.timeZone,
  year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

export function getBistroClock(now = new Date()) {
  const parts = Object.fromEntries(localClock.formatToParts(now).map(({ type, value }) => [type, value]));
  const date = `${parts.year}-${parts.month}-${parts.day}` as VisitDate;
  const time = `${parts.hour}:${parts.minute}` as VisitTime;
  const minuteOfDay = minutes(time) + now.getUTCSeconds() / 60 + now.getUTCMilliseconds() / 60_000;
  return { date, time, minuteOfDay };
}

// Visits occupy half-open intervals. A new party may arrive when the previous visit ends.
export function getAvailability(slot: VisitSlot, reservations: readonly Reservation[]): Availability {
  if (!isVisitDate(slot.date) || !isServiceTime(slot.time)) throw new RangeError("slot");
  const start = minutes(slot.time);
  const reserved = new Set<TableId>();
  for (const booking of reservations) {
    if (booking.date !== slot.date) continue;
    if (Math.abs(minutes(booking.time) - start) < SERVICE.visitMinutes) {
      reserved.add(booking.tableId);
    }
  }
  return { date: slot.date, time: slot.time, reservedTableIds: [...reserved] };
}

export function getTableStatus(
  tableId: TableId,
  availability: Availability,
  selected: TableId | null = null,
): TableStatus {
  if (availability.reservedTableIds.includes(tableId)) return "reserved";
  return tableId === selected ? "selected" : "available";
}

export function getAvailableTables(
  availability: Availability,
  guests: number,
  zone: ZoneId | "all" = "all",
): readonly DiningTable[] {
  if (!Number.isInteger(guests) || guests < 1 || guests > MAX_GUESTS) return [];
  return DINING_TABLES.filter((table) =>
    (zone === "all" || table.zone === zone) &&
    table.capacity >= guests &&
    !availability.reservedTableIds.includes(table.id),
  );
}

export function getAvailableSlots(
  date: VisitDate,
  reservations: readonly Reservation[],
  { guests = 1, zone = "all", preparationMinutes = 0, now = new Date() }: SlotOptions = {},
): readonly Availability[] {
  if (!isVisitDate(date) || !Number.isSafeInteger(preparationMinutes) || preparationMinutes < 0) return [];
  const local = getBistroClock(now);
  if (date < local.date) return [];

  const slots: Availability[] = [];
  const daily = reservations.filter((booking) => booking.date === date);
  for (const time of SERVICE_TIMES) {
    if (date === local.date) {
      const remaining = minutes(time) - local.minuteOfDay;
      if (remaining <= 0 || remaining < preparationMinutes) continue;
    }
    const slot = getAvailability({ date, time }, daily);
    if (getAvailableTables(slot, guests, zone).length > 0) slots.push(slot);
  }
  return slots;
}

// The hero reports occupancy at this instant, independent of future booking searches.
export function getHallSnapshot(reservations: readonly Reservation[], now = new Date()): HallSnapshot {
  const { date, minuteOfDay } = getBistroClock(now);
  const updatedAt = now.toISOString();
  if (minuteOfDay < opening || minuteOfDay >= closing) {
    return { status: "closed", availableTables: 0, updatedAt };
  }

  const occupied = new Set<TableId>();
  for (const booking of reservations) {
    if (booking.date !== date) continue;
    const elapsed = minuteOfDay - minutes(booking.time);
    if (elapsed >= 0 && elapsed < SERVICE.visitMinutes) occupied.add(booking.tableId);
  }
  return { status: "open", availableTables: DINING_TABLES.length - occupied.size, updatedAt };
}
